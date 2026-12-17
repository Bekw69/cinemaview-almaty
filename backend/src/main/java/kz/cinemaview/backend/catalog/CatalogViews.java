package kz.cinemaview.backend.catalog;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class CatalogViews {
    private CatalogViews() {}

    public record Cinema(UUID id, String slug, String name, String city, String description, boolean demo) {}

    public record Hall(UUID id, String name, UUID layoutVersionId, int layoutVersion,
                       int capacity, boolean geometryVerified) {}

    public record Showtime(UUID id, UUID hallId, String hallName, UUID movieId, String movieTitle,
                           String genre, String secondaryGenre, String ageRating, String artKey, String description,
                           int durationMinutes, OffsetDateTime startsAt, int priceKzt) {}

    public record Screen(double widthM, double heightM, double centerYM) {}

    public record Seat(UUID id, int rowNumber, int seatNumber, double xM, double yM, double zM,
                       double eyeHeightM, String status) {}

    public record SeatMap(UUID showtimeId, UUID layoutVersionId, int layoutVersion,
                          boolean geometryVerified, String coordinateSystem, Screen screen,
                          List<Seat> seats) {}
}
