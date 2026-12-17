package kz.cinemaview.backend.catalog;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.jooq.DSLContext;
import org.jooq.Record;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Repository
@Transactional(readOnly = true)
public class CatalogRepository {
    private final DSLContext sql;

    public CatalogRepository(DSLContext sql) {
        this.sql = sql;
    }

    public List<CatalogViews.Cinema> cinemas() {
        return sql.fetch("""
                SELECT id, slug, name, city, description, is_demo
                FROM cinemas ORDER BY name, id
                """).map(r -> new CatalogViews.Cinema(
                        r.get("id", UUID.class), r.get("slug", String.class),
                        r.get("name", String.class), r.get("city", String.class),
                        r.get("description", String.class), r.get("is_demo", Boolean.class)));
    }

    public List<CatalogViews.Hall> halls(UUID cinemaId) {
        requireCinema(cinemaId);
        return sql.fetch("""
                SELECT h.id, h.name, v.id AS layout_id, v.version, v.geometry_verified,
                       (SELECT COUNT(*) FROM seats s WHERE s.layout_version_id = v.id) AS capacity
                FROM halls h
                JOIN hall_layout_versions v ON v.hall_id = h.id
                WHERE h.cinema_id = ?
                  AND v.version = (SELECT MAX(current.version) FROM hall_layout_versions current
                                   WHERE current.hall_id = h.id)
                ORDER BY h.name, h.id
                """, cinemaId).map(r -> new CatalogViews.Hall(
                        r.get("id", UUID.class), r.get("name", String.class),
                        r.get("layout_id", UUID.class), r.get("version", Integer.class),
                        r.get("capacity", Integer.class), r.get("geometry_verified", Boolean.class)));
    }

    public List<CatalogViews.Showtime> showtimes(UUID cinemaId) {
        requireCinema(cinemaId);
        return sql.fetch("""
                SELECT st.id, h.id AS hall_id, h.name AS hall_name, m.id AS movie_id,
                       m.title, m.genre, m.secondary_genre, m.age_rating, m.art_key, m.description,
                       m.duration_minutes, st.starts_at, st.base_price_kzt
                FROM showtimes st
                JOIN hall_layout_versions v ON v.id = st.layout_version_id
                JOIN halls h ON h.id = v.hall_id
                JOIN movies m ON m.id = st.movie_id
                WHERE h.cinema_id = ? AND st.starts_at > CURRENT_TIMESTAMP
                ORDER BY st.starts_at, st.id
                """, cinemaId).map(r -> new CatalogViews.Showtime(
                        r.get("id", UUID.class), r.get("hall_id", UUID.class),
                        r.get("hall_name", String.class), r.get("movie_id", UUID.class),
                        r.get("title", String.class), r.get("genre", String.class),
                        r.get("secondary_genre", String.class), r.get("age_rating", String.class),
                        r.get("art_key", String.class), r.get("description", String.class),
                        r.get("duration_minutes", Integer.class),
                        r.get("starts_at", OffsetDateTime.class), r.get("base_price_kzt", Integer.class)));
    }

    // Layout metadata and its seats must come from the same database snapshot.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public CatalogViews.SeatMap seatMap(UUID showtimeId) {
        Record layout = sql.fetchOne("""
                SELECT v.id, v.version, v.geometry_verified, v.screen_width_m,
                       v.screen_height_m, v.screen_center_y_m
                FROM showtimes st
                JOIN hall_layout_versions v ON v.id = st.layout_version_id
                WHERE st.id = ?
                """, showtimeId);
        if (layout == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Showtime not found");
        }
        List<CatalogViews.Seat> seats = sql.fetch("""
                SELECT s.id, s.row_number, s.seat_number, s.x_m, s.y_m, s.z_m, s.eye_height_m,
                       CASE WHEN i.status = 'HELD' AND i.reserved_until <= CURRENT_TIMESTAMP
                            THEN 'FREE' ELSE i.status END AS effective_status
                FROM showtime_seats i
                JOIN seats s ON s.id = i.seat_id
                WHERE i.showtime_id = ?
                ORDER BY s.row_number, s.seat_number
                """, showtimeId).map(r -> new CatalogViews.Seat(
                        r.get("id", UUID.class), r.get("row_number", Integer.class),
                        r.get("seat_number", Integer.class), r.get("x_m", Double.class),
                        r.get("y_m", Double.class), r.get("z_m", Double.class),
                        r.get("eye_height_m", Double.class), r.get("effective_status", String.class)));
        return new CatalogViews.SeatMap(showtimeId, layout.get("id", UUID.class),
                layout.get("version", Integer.class), layout.get("geometry_verified", Boolean.class),
                "metres: X across hall, Y up, screen at Z=0",
                new CatalogViews.Screen(layout.get("screen_width_m", Double.class),
                        layout.get("screen_height_m", Double.class), layout.get("screen_center_y_m", Double.class)),
                seats);
    }

    private void requireCinema(UUID cinemaId) {
        if (sql.fetchOne("SELECT id FROM cinemas WHERE id = ?", cinemaId) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cinema not found");
        }
    }
}
