package kz.cinemaview.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.UUID;

import org.jooq.DSLContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;

import com.jayway.jsonpath.JsonPath;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class CatalogIntegrationTests {
    private static final String CINEMA = "10000000-0000-0000-0000-000000000001";
    private static final String SHOWTIME = "50000000-0000-0000-0000-000000000001";
    private static final String LAYOUT = "30000000-0000-0000-0000-000000000001";
    private static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18.7");
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    static {
        POSTGRES.start();
    }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        properties.add("spring.datasource.username", POSTGRES::getUsername);
        properties.add("spring.datasource.password", POSTGRES::getPassword);
        properties.add("spring.flyway.locations", () -> "classpath:db/migration,classpath:db/local");
    }

    @LocalServerPort
    private int port;

    @Autowired
    private DSLContext sql;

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
        assertThat(get("/api/showtimes/" + UUID.randomUUID() + "/seats").statusCode()).isEqualTo(404);
        assertThat(get("/api/cinemas/not-a-uuid/halls").statusCode()).isEqualTo(400);
        assertThat(get("/api/showtimes").statusCode()).isEqualTo(400);
    }

    @Test
    void databaseRejectsDuplicateSeatInventory() {
        assertThatThrownBy(() -> sql.execute("""
                INSERT INTO showtime_seats (showtime_id, seat_id, layout_version_id)
                SELECT showtime_id, seat_id, layout_version_id FROM showtime_seats LIMIT 1
                """)).isInstanceOf(DuplicateKeyException.class);
    }

    @Test
    void databaseRejectsSeatFromADifferentLayout() {
        UUID otherLayout = UUID.randomUUID();
        UUID otherSeat = UUID.randomUUID();
        sql.execute("""
                INSERT INTO hall_layout_versions
                    (id, hall_id, version, screen_width_m, screen_height_m, screen_center_y_m)
                SELECT ?, hall_id, 2, 12, 5, 3.5 FROM hall_layout_versions WHERE id = ?
                """, otherLayout, UUID.fromString(LAYOUT));
        sql.execute("""
                INSERT INTO seats (id, layout_version_id, row_number, seat_number, x_m, y_m, z_m)
                VALUES (?, ?, 1, 1, 0, 0, 4)
                """, otherSeat, otherLayout);
        try {
            assertThatThrownBy(() -> sql.execute("""
                    INSERT INTO showtime_seats (showtime_id, seat_id, layout_version_id)
                    VALUES (?, ?, ?)
                    """, UUID.fromString(SHOWTIME), otherSeat, UUID.fromString(LAYOUT)))
                    .isInstanceOf(DataIntegrityViolationException.class);
        } finally {
            sql.execute("DELETE FROM seats WHERE id = ?", otherSeat);
            sql.execute("DELETE FROM hall_layout_versions WHERE id = ?", otherLayout);
        }
    }

    @Test
    void expiredHoldsAreAvailableButActiveHoldsAndSalesRemainUnavailable() throws Exception {
        UUID seat = sql.fetchOne("SELECT seat_id FROM showtime_seats ORDER BY seat_id LIMIT 1")
                .get("seat_id", UUID.class);
        try {
            sql.execute("""
                    UPDATE showtime_seats SET status = 'HELD',
                        reserved_until = CURRENT_TIMESTAMP - INTERVAL '1 second'
                    WHERE showtime_id = ? AND seat_id = ?
                    """, UUID.fromString(SHOWTIME), seat);
            assertThat(statusOf(seat)).isEqualTo("FREE");

            sql.execute("""
                    UPDATE showtime_seats SET reserved_until = CURRENT_TIMESTAMP + INTERVAL '5 minutes'
                    WHERE showtime_id = ? AND seat_id = ?
                    """, UUID.fromString(SHOWTIME), seat);
            assertThat(statusOf(seat)).isEqualTo("HELD");

            sql.execute("""
                    UPDATE showtime_seats SET status = 'SOLD', reserved_until = NULL
                    WHERE showtime_id = ? AND seat_id = ?
                    """, UUID.fromString(SHOWTIME), seat);
            assertThat(statusOf(seat)).isEqualTo("SOLD");
        } finally {
            sql.execute("""
                    UPDATE showtime_seats SET status = 'FREE', reserved_until = NULL
                    WHERE showtime_id = ? AND seat_id = ?
                    """, UUID.fromString(SHOWTIME), seat);
        }
    }

    private String statusOf(UUID seatId) throws Exception {
        var response = get("/api/showtimes/" + SHOWTIME + "/seats");
        List<String> statuses = JsonPath.read(response.body(), "$.seats[?(@.id == '" + seatId + "')].status");
        assertThat(statuses).hasSize(1);
        return statuses.getFirst();
    }

    private HttpResponse<String> get(String path) throws Exception {
        return HTTP.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
    }
}
