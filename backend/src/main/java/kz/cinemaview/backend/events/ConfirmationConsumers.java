package kz.cinemaview.backend.events;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.jooq.DSLContext;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.listener.ConsumerAwareRecordRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.backoff.FixedBackOff;

import tools.jackson.databind.ObjectMapper;

import java.util.*;

@Component
public class ConfirmationConsumers {
    private final DSLContext db;
    private final ObjectMapper json;

    public ConfirmationConsumers(DSLContext db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    @Bean
    DefaultErrorHandler consumerRetries() {
        // Recovery runs after rollback. If quarantine storage is unavailable,
        // let the write throw so Kafka cannot advance the offset and lose a sale.
        ConsumerAwareRecordRecoverer recover = (record, consumer, failure) -> {
            String group = consumer.groupMetadata().groupId();
            String name = switch (group) {
                case "cinemaview-tickets-v1" -> "tickets";
                case "cinemaview-sales-v1" -> "sales";
                default -> group;
            };
            quarantine(name, record, "RETRIES_EXHAUSTED");
        };
        return new DefaultErrorHandler(recover, new FixedBackOff(1000L, 3));
    }

    @KafkaListener(
            id = "tickets",
            topics = OutboxPublisher.TOPIC,
            groupId = "cinemaview-tickets-v1",
            autoStartup = "${cinema.tickets-enabled:true}")
    @Transactional
    public void tickets(ConsumerRecord<String, String> record) {
        var event = verified("tickets", record);
        if (event == null) return;
        db.execute(
                """
                INSERT INTO tickets(booking_id,seat_id)
                SELECT booking_id,seat_id FROM booking_items WHERE booking_id=?
                ON CONFLICT (booking_id,seat_id) DO NOTHING
                """,
                event.bookingId());
    }

    @KafkaListener(
            topics = OutboxPublisher.TOPIC,
            groupId = "cinemaview-sales-v1",
            autoStartup = "${cinema.sales-enabled:true}")
    @Transactional
    public void sales(ConsumerRecord<String, String> record) {
        var event = verified("sales", record);
        if (event == null) return;
        db.execute(
                """
                INSERT INTO sales(showtime_id,booking_id,event_id,seats,revenue_kzt)
                VALUES (?,?,?,?,?) ON CONFLICT (showtime_id,booking_id) DO NOTHING
                """,
                event.showtimeId(),
                event.bookingId(),
                event.eventId(),
                event.seatIds().size(),
                event.amountKzt());
    }

    // This deployment shares a database. Reject forged or incompatible events
    // by comparing them with the immutable confirmation stored at checkout.
    private Confirmation verified(String group, ConsumerRecord<String, String> record) {
        Confirmation event;
        try {
            event = json.readValue(record.value(), Confirmation.class);
        } catch (RuntimeException e) {
            return quarantine(group, record, "INVALID_JSON");
        }
        if (event == null
                || event.schemaVersion() != 1
                || !"BookingConfirmed".equals(event.type())
                || event.bookingId() == null
                || !event.bookingId().toString().equals(record.key())) {
            return quarantine(group, record, "UNSUPPORTED_EVENT");
        }
        var source =
                db.fetchOne("SELECT payload::text FROM outbox WHERE event_id=?", event.eventId());
        if (source == null
                || !event.equals(json.readValue(source.get(0, String.class), Confirmation.class))) {
            return quarantine(group, record, "UNKNOWN_CONFIRMATION");
        }
        return event;
    }

    private Confirmation quarantine(
            String group, ConsumerRecord<?, ?> record, String reason) {
        db.execute(
                """
                INSERT INTO failed_events(consumer_name,topic,partition_no,offset_no,payload,reason)
                VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING
                """,
                group,
                record.topic(),
                record.partition(),
                record.offset(),
                Objects.toString(record.value(), null),
                reason);
        return null;
    }
}
