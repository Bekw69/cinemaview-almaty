package kz.cinemaview.backend.events;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record Confirmation(
        UUID eventId,
        String type,
        int schemaVersion,
        OffsetDateTime occurredAt,
        UUID bookingId,
        int bookingVersion,
        UUID showtimeId,
        List<UUID> seatIds,
        long amountKzt) {}
