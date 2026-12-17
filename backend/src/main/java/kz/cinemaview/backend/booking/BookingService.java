package kz.cinemaview.backend.booking;

import kz.cinemaview.backend.events.Confirmation;

import org.jooq.DSLContext;
import org.jooq.Record;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.*;

@Service
@org.springframework.context.annotation.Profile("!worker")
public class BookingService {
    public record Ticket(UUID id, UUID seatId) {}

    public record View(
            UUID id,
            UUID showtimeId,
            int version,
            String status,
            OffsetDateTime expiresAt,
            List<UUID> seatIds,
            long totalKzt,
            List<Ticket> tickets) {
        public View {
            expiresAt = expiresAt.withOffsetSameInstant(ZoneOffset.UTC);
        }
    }

    private final DSLContext db;
    private final ObjectMapper json;

    public BookingService(DSLContext db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    private static String owner(String auth) {
        if (!auth.matches("Bearer [0-9a-f]{64}")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "GUEST_TOKEN_REQUIRED");
        }
        try {
            byte[] hash =
                    MessageDigest.getInstance("SHA-256")
                            .digest(auth.getBytes(StandardCharsets.US_ASCII));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Transactional(isolation = Isolation.READ_COMMITTED, timeout = 12)
    public View apply(
            String auth, UUID key, String action, UUID target, int version, List<UUID> seats) {
        String user = owner(auth);
        var wanted = seats.stream().distinct().sorted().toList();
        if (wanted.size() != seats.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "DUPLICATE_SEAT");
        }
        String fingerprint = action + "/" + target + "/" + version + "/" + wanted;
        // Concurrent retries wait here for the original transaction to commit or roll back.
        db.execute("SET LOCAL lock_timeout = '4s'");
        if (db.execute(
                        """
                        INSERT INTO booking_commands(owner_hash,key,request) VALUES (?,?,?)
                        ON CONFLICT DO NOTHING
                        """,
                        user,
                        key,
                        fingerprint)
                == 0) {
            Record replay =
                    db.fetchSingle(
                            """
                            SELECT request,response::text AS result FROM booking_commands
                            WHERE owner_hash=? AND key=?
                            """,
                            user,
                            key);
            if (!fingerprint.equals(replay.get("request"))) throw conflict("KEY_REUSED");
            return json.readValue(replay.get("result", String.class), View.class);
        }

        UUID id = action.equals("create") ? create(user, target, wanted) : target;
        if (!action.equals("create")) modify(user, id, action, version, wanted);
        View answer = snapshot(user, id);
        if (action.equals("confirm")) payAndEnqueue(answer);
        db.execute(
                "UPDATE booking_commands SET response=?::jsonb WHERE owner_hash=? AND key=?",
                json.writeValueAsString(answer),
                user,
                key);
        return answer;
    }

    private UUID create(String user, UUID show, List<UUID> seats) {
        Record session =
                db.fetchOne(
                        "SELECT starts_at,base_price_kzt FROM showtimes WHERE id=? FOR SHARE",
                        show);
        if (session == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "SHOWTIME_NOT_FOUND");
        // Serialize quota checks across all API instances. A fresh READ COMMITTED
        // statement after the lock sees the previous request's committed hold.
        db.fetch("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", user);
        int active = db.fetchSingle("""
                SELECT count(*) FROM bookings b JOIN booking_items i ON i.booking_id=b.id
                WHERE b.owner_hash=? AND b.status='HELD' AND b.expires_at>clock_timestamp()
                """, user).get(0, Integer.class);
        if (active + seats.size() > 10)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "HOLD_LIMIT");
        lockSeats(show, seats, null);
        UUID id = UUID.randomUUID();
        OffsetDateTime now = clock();
        OffsetDateTime start = session.get("starts_at", OffsetDateTime.class);
        if (!start.isAfter(now)) throw conflict("SHOWTIME_STARTED");
        OffsetDateTime expiry = start.isBefore(now.plusMinutes(5)) ? start : now.plusMinutes(5);
        db.execute(
                """
                INSERT INTO bookings(id,showtime_id,owner_hash,status,expires_at,unit_price_kzt)
                VALUES (?,?,?,'HELD',?::timestamptz,?)
                """,
                id,
                show,
                user,
                expiry,
                session.get("base_price_kzt"));
        reserve(id, show, seats, expiry);
        return id;
    }

    private void modify(String user, UUID id, String action, int version, List<UUID> wanted) {
        Record booking =
                db.fetchOne(
                        "SELECT * FROM bookings WHERE id=? AND owner_hash=? FOR UPDATE", id, user);
        if (booking == null) throw missing();
        if (version != booking.get("version", Integer.class)) throw conflict("STALE_VERSION");
        if (!"HELD".equals(booking.get("status")))
            throw conflict("BOOKING_" + booking.get("status"));
        UUID show = booking.get("showtime_id", UUID.class);
        OffsetDateTime expiry = booking.get("expires_at", OffsetDateTime.class);
        if (!expiry.isAfter(clock())) throw conflict("BOOKING_EXPIRED");
        List<UUID> current = items(id);
        if (action.equals("replace") && wanted.size() != current.size())
            throw conflict("SEAT_COUNT_CHANGED");
        Set<UUID> all = new HashSet<>(current);
        all.addAll(wanted);
        lockSeats(show, all, id);
        if (!expiry.isAfter(clock())) throw conflict("BOOKING_EXPIRED");

        String state =
                switch (action) {
                    case "replace" -> {
                        release(id);
                        db.execute("DELETE FROM booking_items WHERE booking_id=?", id);
                        reserve(id, show, wanted, expiry);
                        yield "HELD";
                    }
                    case "cancel" -> {
                        release(id);
                        yield "CANCELLED";
                    }
                    case "confirm" -> {
                        int sold =
                                db.execute(
                                        """
                                        UPDATE showtime_seats SET status='SOLD',reserved_until=NULL
                                        WHERE booking_id=? AND status='HELD'
                                        """,
                                        id);
                        if (sold != current.size()) throw conflict("HOLD_LOST");
                        yield "CONFIRMED";
                    }
                    default -> throw new IllegalArgumentException(action);
                };
        db.execute("UPDATE bookings SET status=?,version=version+1 WHERE id=?", state, id);
    }

    // Lock the union of old and new seats in a canonical order before changing any row.
    private void lockSeats(UUID show, Collection<UUID> seats, UUID own) {
        var rows =
                db.fetch(
                        """
                        SELECT status,booking_id,reserved_until FROM showtime_seats
                        WHERE showtime_id=? AND seat_id=ANY(?::uuid[]) ORDER BY seat_id FOR UPDATE
                        """,
                        show,
                        seats.toArray(UUID[]::new));
        if (rows.size() != seats.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "UNKNOWN_SEAT");
        var now = clock();
        for (var row : rows) {
            if ("SOLD".equals(row.get("status"))
                    || ("HELD".equals(row.get("status"))
                            && !Objects.equals(row.get("booking_id"), own)
                            && row.get("reserved_until", OffsetDateTime.class).isAfter(now))) {
                throw conflict("SEAT_TAKEN");
            }
        }
    }

    private void reserve(UUID id, UUID show, List<UUID> seats, OffsetDateTime expiry) {
        db.execute(
                """
                UPDATE showtime_seats SET status='HELD',booking_id=?,reserved_until=?::timestamptz
                WHERE showtime_id=? AND seat_id=ANY(?::uuid[])
                """,
                id,
                expiry,
                show,
                seats.toArray(UUID[]::new));
        db.execute(
                """
                INSERT INTO booking_items(booking_id,showtime_id,seat_id)
                SELECT ?,?,unnest(?::uuid[])
                """,
                id,
                show,
                seats.toArray(UUID[]::new));
    }

    private void release(UUID id) {
        db.execute(
                """
                UPDATE showtime_seats SET status='FREE',booking_id=NULL,reserved_until=NULL
                WHERE booking_id=? AND status='HELD'
                """,
                id);
    }

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void expire() {
        var due =
                db.fetch(
                                """
                                SELECT id FROM bookings WHERE status='HELD' AND expires_at<=now()
                                ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
                                """)
                        .getValues("id", UUID.class);
        if (due.isEmpty()) return;
        var ids = due.toArray(UUID[]::new);
        db.fetch(
                """
                SELECT seat_id FROM showtime_seats WHERE booking_id=ANY(?::uuid[])
                ORDER BY showtime_id,seat_id FOR UPDATE
                """,
                (Object) ids);
        db.execute(
                """
                UPDATE showtime_seats SET status='FREE',booking_id=NULL,reserved_until=NULL
                WHERE booking_id=ANY(?::uuid[]) AND status='HELD'
                """,
                (Object) ids);
        db.execute(
                "UPDATE bookings SET status='EXPIRED',version=version+1 WHERE id=ANY(?::uuid[])",
                (Object) ids);
    }

    private void payAndEnqueue(View order) {
        db.execute(
                "INSERT INTO payments(booking_id,amount_kzt,provider) VALUES (?,?,'DEMO')",
                order.id(),
                order.totalKzt());
        var event =
                new Confirmation(
                        UUID.randomUUID(),
                        "BookingConfirmed",
                        1,
                        clock(),
                        order.id(),
                        order.version(),
                        order.showtimeId(),
                        order.seatIds(),
                        order.totalKzt());
        db.execute(
                "INSERT INTO outbox(event_id,booking_id,payload) VALUES (?,?,?::jsonb)",
                event.eventId(),
                order.id(),
                json.writeValueAsString(event));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public View get(String auth, UUID id) {
        return snapshot(owner(auth), id);
    }

    private View snapshot(String user, UUID id) {
        var b = db.fetchOne("SELECT * FROM bookings WHERE id=? AND owner_hash=?", id, user);
        if (b == null) throw missing();
        var expiry = b.get("expires_at", OffsetDateTime.class);
        String state = b.get("status", String.class);
        if (state.equals("HELD") && !expiry.isAfter(clock())) state = "EXPIRED";
        List<UUID> seats = items(id);
        var tickets =
                db.fetch("SELECT id,seat_id FROM tickets WHERE booking_id=? ORDER BY seat_id", id)
                        .map(
                                r ->
                                        new Ticket(
                                                r.get("id", UUID.class),
                                                r.get("seat_id", UUID.class)));
        return new View(
                id,
                b.get("showtime_id", UUID.class),
                b.get("version", Integer.class),
                state,
                expiry,
                seats,
                b.get("unit_price_kzt", Long.class) * seats.size(),
                tickets);
    }

    private List<UUID> items(UUID id) {
        return db.fetch("SELECT seat_id FROM booking_items WHERE booking_id=? ORDER BY seat_id", id)
                .getValues("seat_id", UUID.class);
    }

    private OffsetDateTime clock() {
        return db.fetchSingle("SELECT clock_timestamp()").get(0, OffsetDateTime.class);
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND");
    }

    private ResponseStatusException conflict(String code) {
        return new ResponseStatusException(HttpStatus.CONFLICT, code);
    }
}
