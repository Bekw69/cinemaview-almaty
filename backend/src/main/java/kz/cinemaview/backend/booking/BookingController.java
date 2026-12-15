package kz.cinemaview.backend.booking;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.util.*;

@RestController
@org.springframework.context.annotation.Profile("!worker")
@RequestMapping("/api")
public class BookingController {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final BookingService bookings;

    public BookingController(BookingService bookings) {
        this.bookings = bookings;
    }

    record Create(
            @NotNull UUID showtimeId,
            @NotNull @Size(min = 1, max = 10) List<@NotNull UUID> seatIds) {}

    record Replace(
            @Positive int version, @NotNull @Size(min = 1, max = 10) List<@NotNull UUID> seatIds) {}

    record Change(@Positive int version) {}

    @PostMapping("/guest-sessions")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> guest() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Map.of("token", HexFormat.of().formatHex(bytes));
    }

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingService.View create(
            @RequestHeader(value = "Authorization", defaultValue = "") String auth,
            @RequestHeader("Idempotency-Key") UUID key,
            @Valid @RequestBody Create body) {
        return bookings.apply(auth, key, "create", body.showtimeId(), 0, body.seatIds());
    }

    @GetMapping("/bookings/{id}")
    public BookingService.View get(
            @RequestHeader(value = "Authorization", defaultValue = "") String auth,
            @PathVariable UUID id) {
        return bookings.get(auth, id);
    }

    @PutMapping("/bookings/{id}/seats")
    public BookingService.View replace(
            @RequestHeader(value = "Authorization", defaultValue = "") String auth,
            @RequestHeader("Idempotency-Key") UUID key,
            @PathVariable UUID id,
            @Valid @RequestBody Replace body) {
        return bookings.apply(auth, key, "replace", id, body.version(), body.seatIds());
    }

    @PostMapping("/bookings/{id}/{action:cancel|confirm}")
    public BookingService.View change(
            @RequestHeader(value = "Authorization", defaultValue = "") String auth,
            @RequestHeader("Idempotency-Key") UUID key,
            @PathVariable UUID id,
            @PathVariable String action,
            @Valid @RequestBody Change body) {
        return bookings.apply(auth, key, action, id, body.version(), List.of());
    }
}
