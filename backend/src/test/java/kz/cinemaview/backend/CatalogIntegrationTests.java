package kz.cinemaview.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;

import java.util.List;
import java.util.UUID;

class CatalogIntegrationTests extends IntegrationSupport {
    @Test
    void salesSummaryUsesPrimaryWithoutReplicaAndRespectsPrivacy() throws Exception {
        var response = get("/api/analytics/sales");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat((String) JsonPath.read(response.body(), "$.source")).isEqualTo("PRIMARY");
        assertThat(response.body()).contains("seats", "revenueKzt").doesNotContain("bookingId", "owner");
    }

    @Test
    void healthChecksTheActualDatabase() throws Exception {
        var response = get("/actuator/health");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat((String) JsonPath.read(response.body(), "$.status")).isEqualTo("UP");
        assertThat(response.body()).doesNotContain("password", "jdbc:");
    }

    @Test
    void returnsExplicitlyMarkedDemoCinema() throws Exception {
        var response = get("/api/cinemas");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat((String) JsonPath.read(response.body(), "$[0].id")).isEqualTo(CINEMA);
        assertThat((Boolean) JsonPath.read(response.body(), "$[0].demo")).isTrue();
    }

    @Test
    void derivesCapacityFromSeatsOfTheLayout() throws Exception {
        var response = get("/api/cinemas/" + CINEMA + "/halls");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat((Integer) JsonPath.read(response.body(), "$[0].capacity")).isEqualTo(96);
        assertThat((Boolean) JsonPath.read(response.body(), "$[0].geometryVerified")).isFalse();
    }

    @Test
    void returnsShowtimeWithOffsetAndServerSidePrice() throws Exception {
        var response = get("/api/showtimes?cinemaId=" + CINEMA);
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat((String) JsonPath.read(response.body(), "$[0].id")).isEqualTo(SHOWTIME);
        assertThat((String) JsonPath.read(response.body(), "$[0].movieTitle")).isEqualTo("Beyond the Horizon");
        assertThat((String) JsonPath.read(response.body(), "$[0].genre")).isEqualTo("Science fiction");
        assertThat((String) JsonPath.read(response.body(), "$[0].artKey")).isEqualTo("horizon");
        assertThat((Integer) JsonPath.read(response.body(), "$[0].priceKzt")).isEqualTo(2500);
        assertThat((String) JsonPath.read(response.body(), "$[0].startsAt")).contains("T");
    }

    @Test
    void seatMapContainsStableIdsAndCoordinatesForEverySeat() throws Exception {
        var response = get("/api/showtimes/" + SHOWTIME + "/seats");
        assertThat(response.statusCode()).isEqualTo(200);
        List<String> ids = JsonPath.read(response.body(), "$.seats[*].id");
        assertThat(ids).hasSize(96).doesNotHaveDuplicates();
        assertThat((Integer) JsonPath.read(response.body(), "$.seats[0].rowNumber")).isEqualTo(1);
        assertThat((Double) JsonPath.read(response.body(), "$.seats[0].zM")).isGreaterThan(0);
        assertThat((String) JsonPath.read(response.body(), "$.seats[0].status")).isEqualTo("FREE");
    }

    @Test
    void unknownResourcesReturn404AndMalformedIdsReturn400() throws Exception {
        assertThat(get("/api/cinemas/" + UUID.randomUUID() + "/halls").statusCode()).isEqualTo(404);
        assertThat(get("/api/showtimes/" + UUID.randomUUID() + "/seats").statusCode())
                .isEqualTo(404);
        assertThat(get("/api/cinemas/not-a-uuid/halls").statusCode()).isEqualTo(400);
        assertThat(get("/api/showtimes").statusCode()).isEqualTo(400);
    }

    @Test
    void databaseRejectsDuplicateSeatInventory() {
        assertThatThrownBy(
                        () ->
                                sql.execute(
                                        """
INSERT INTO showtime_seats (showtime_id, seat_id, layout_version_id)
SELECT showtime_id, seat_id, layout_version_id FROM showtime_seats LIMIT 1
"""))
                .isInstanceOf(DuplicateKeyException.class);
    }

    @Test
    void databaseRejectsSeatFromADifferentLayout() {
        UUID otherLayout = UUID.randomUUID();
        UUID otherSeat = UUID.randomUUID();
        sql.execute(
                """
                INSERT INTO hall_layout_versions
                    (id, hall_id, version, screen_width_m, screen_height_m, screen_center_y_m)
                SELECT ?, hall_id, 2, 12, 5, 3.5 FROM hall_layout_versions WHERE id = ?
                """,
                otherLayout,
                UUID.fromString(LAYOUT));
        sql.execute(
                """
                INSERT INTO seats (id, layout_version_id, row_number, seat_number, x_m, y_m, z_m)
                VALUES (?, ?, 1, 1, 0, 0, 4)
                """,
                otherSeat,
                otherLayout);
        try {
            assertThatThrownBy(
                            () ->
                                    sql.execute(
                                            """
INSERT INTO showtime_seats (showtime_id, seat_id, layout_version_id)
VALUES (?, ?, ?)
""",
                                            UUID.fromString(SHOWTIME),
                                            otherSeat,
                                            UUID.fromString(LAYOUT)))
                    .isInstanceOf(DataIntegrityViolationException.class);
        } finally {
            sql.execute("DELETE FROM seats WHERE id = ?", otherSeat);
            sql.execute("DELETE FROM hall_layout_versions WHERE id = ?", otherLayout);
        }
    }
}
