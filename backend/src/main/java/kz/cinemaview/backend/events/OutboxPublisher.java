package kz.cinemaview.backend.events;

import io.micrometer.core.instrument.MeterRegistry;

import org.apache.kafka.clients.admin.NewTopic;
import org.jooq.DSLContext;
import org.slf4j.*;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Component
@org.springframework.context.annotation.Profile("!worker")
public class OutboxPublisher {
    static final String TOPIC = "cinemaview.confirmations.v1";
    private static final Logger LOG = LoggerFactory.getLogger(OutboxPublisher.class);
    private final DSLContext db;
    private final KafkaTemplate<String, String> producer;
    private final MeterRegistry metrics;

    public OutboxPublisher(
            DSLContext db, KafkaTemplate<String, String> producer, MeterRegistry metrics) {
        this.db = db;
        this.producer = producer;
        this.metrics = metrics;
        metrics.gauge(
                "cinema.outbox.pending",
                this,
                p ->
                        p.db.fetchSingle("SELECT count(*) FROM outbox WHERE sent_at IS NULL")
                                .get(0, Long.class));
    }

    @Bean
    NewTopic confirmations() {
        return TopicBuilder.name(TOPIC).partitions(3).build();
    }

    @Scheduled(fixedDelayString = "${cinema.publish-delay:300}")
    public void publish() {
        for (int i = 0; i < 50; i++) {
            // Claim one event for a bounded interval. Never hold a DB lock across Kafka I/O.
            var entry =
                    db.fetchOne(
                            """
UPDATE outbox SET next_attempt=now()+interval '15 seconds', attempts=attempts+1
WHERE event_id=(
    SELECT event_id FROM outbox WHERE sent_at IS NULL AND next_attempt<=now()
    ORDER BY next_attempt LIMIT 1 FOR UPDATE SKIP LOCKED
) RETURNING event_id,booking_id,payload::text AS body,attempts
""");
            if (entry == null) return;
            UUID id = entry.get("event_id", UUID.class);
            try {
                producer.send(
                                TOPIC,
                                entry.get("booking_id", String.class),
                                entry.get("body", String.class))
                        .get(8, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (Exception e) {
                metrics.counter("cinema.publish.errors").increment();
                LOG.warn(
                        "Kafka delivery delayed for event {} ({})",
                        id,
                        e.getClass().getSimpleName());
                int seconds = 1 << Math.min(5, entry.get("attempts", Integer.class));
                db.execute(
                        "UPDATE outbox SET next_attempt=now()+? * interval '1 second' WHERE"
                            + " event_id=?",
                        seconds,
                        id);
                return;
            }
            db.execute("UPDATE outbox SET sent_at=clock_timestamp() WHERE event_id=?", id);
            metrics.counter("cinema.published").increment();
        }
    }
}
