package kz.cinemaview.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.jayway.jsonpath.JsonPath;

import kz.cinemaview.backend.booking.BookingService;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.core.KafkaTemplate;

import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

class BookingIntegrationTests extends IntegrationSupport {
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private final UUID show = UUID.randomUUID();
    private String owner;
    private List<UUID> seats;
    @Autowired ObjectMapper json;
    @Autowired BookingService booking;
    @Autowired KafkaTemplate<String, String> producer;
    @Autowired org.springframework.kafka.config.KafkaListenerEndpointRegistry listeners;

    @Test
    void cannotBuyAfterStartAndUnknownSeatsDoNotHoldAnyInventory() throws Exception {
        assertThat(
                        create(owner, UUID.randomUUID(), List.of(seats.get(0), UUID.randomUUID()))
                                .statusCode())
                .isEqualTo(400);
        assertThat(status(0)).isEqualTo("FREE");
        sql.execute(
                "UPDATE showtimes SET starts_at=clock_timestamp()-interval '1 minute' WHERE id=?",
                show);
        assertThat(create(owner, UUID.randomUUID(), List.of(seats.get(0))).statusCode())
                .isEqualTo(409);
    }

    @Test
    void seatStreamReflectsAnotherBuyersHold() throws Exception {
        var url = URI.create("http://localhost:" + port + "/api/showtimes/" + show + "/events");
        var stream =
                HTTP.send(
                        HttpRequest.newBuilder(url).GET().build(),
                        HttpResponse.BodyHandlers.ofLines());
        assertThat(stream.statusCode()).isEqualTo(200);
        try (var lines = stream.body()) {
            var data = lines.filter(l -> l.startsWith("data:")).map(l -> l.substring(5)).iterator();
            String query = "$.seats[?(@.id == '" + seats.get(0) + "')].status";
            assertThat((List<String>) JsonPath.<List<String>>read(data.next(), query))
                    .containsExactly("FREE");
            hold(0);
            var changed = CompletableFuture.supplyAsync(data::next).get(10, TimeUnit.SECONDS);
            assertThat(JsonPath.<List<String>>read(changed, query)).containsExactly("HELD");
        }
    }

    @Test
    void checkoutSurvivesUnavailableBroker() throws Exception {
        var held = hold(0);
        var path = "bookings/" + held.id();
        var docker = BROKER.getDockerClient();
        docker.pauseContainerCmd(BROKER.getContainerId()).exec();
        try {
            assertThat(
                            view(
                                            request(
                                                    "POST",
                                                    path + "/confirm",
                                                    owner,
                                                    UUID.randomUUID(),
                                                    Map.of("version", 1)),
                                            200)
                                    .status())
                    .isEqualTo("CONFIRMED");
            await().atMost(Duration.ofSeconds(15))
                    .until(
                            () ->
                                    sql.fetchOne(
                                                    """
SELECT 1 FROM outbox WHERE booking_id=? AND sent_at IS NULL AND attempts>0
  AND next_attempt < clock_timestamp()+interval '4 seconds'
""",
                                                    held.id())
                                            != null);
            assertThat(view(request("GET", path, owner, null, null), 200).tickets()).isEmpty();
        } finally {
            docker.unpauseContainerCmd(BROKER.getContainerId()).exec();
        }
        await().atMost(Duration.ofSeconds(45))
                .untilAsserted(
                        () -> {
                            assertThat(view(request("GET", path, owner, null, null), 200).tickets())
                                    .hasSize(1);
                            assertThat(
                                            sql.fetchOne(
                                                    "SELECT 1 FROM outbox WHERE booking_id=? AND"
                                                        + " sent_at IS NOT NULL",
                                                    held.id()))
                                    .isNotNull();
                        });
    }

    @Test
    void cancelAndConfirmCannotBothSucceed() throws Exception {
        var held = hold(0);
        var path = "bookings/" + held.id();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var cancel =
                    pool.submit(
                            () ->
                                    request(
                                            "POST",
                                            path + "/cancel",
                                            owner,
                                            UUID.randomUUID(),
                                            Map.of("version", 1)));
            var pay =
                    pool.submit(
                            () ->
                                    request(
                                            "POST",
                                            path + "/confirm",
                                            owner,
                                            UUID.randomUUID(),
                                            Map.of("version", 1)));
            assertThat(List.of(cancel.get().statusCode(), pay.get().statusCode()))
                    .containsExactlyInAnyOrder(200, 409);
            boolean confirmed = pay.get().statusCode() == 200;
            assertThat(status(0)).isEqualTo(confirmed ? "SOLD" : "FREE");
            assertThat(
                            sql.fetchSingle(
                                            "SELECT count(*) FROM payments WHERE booking_id=?",
                                            held.id())
                                    .get(0, Integer.class))
                    .isEqualTo(confirmed ? 1 : 0);
        }
    }

    @Test
    void racingRetriesShareOneResponse() throws Exception {
        var key = UUID.randomUUID();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var calls =
                    pool.invokeAll(
                            Collections.nCopies(
                                    8,
                                    (Callable<BookingService.View>)
                                            () ->
                                                    view(
                                                            create(owner, key, seats.subList(0, 2)),
                                                            201)));
            var first = calls.getFirst().get();
            for (var call : calls) assertThat(call.get()).isEqualTo(first);
        }
    }

    @Test
    void ticketWorkerCatchesUpAfterRestart() throws Exception {
        var worker = listeners.getListenerContainer("tickets");
        var held = hold(0);
        String path = "bookings/" + held.id();
        worker.stop();
        try {
            view(
                    request(
                            "POST",
                            path + "/confirm",
                            owner,
                            UUID.randomUUID(),
                            Map.of("version", 1)),
                    200);
            await().atMost(Duration.ofSeconds(30))
                    .until(
                            () ->
                                    sql.fetchOne(
                                                    "SELECT 1 FROM sales WHERE booking_id=?",
                                                    held.id())
                                            != null);
            assertThat(view(request("GET", path, owner, null, null), 200).tickets()).isEmpty();
        } finally {
            worker.start();
        }
        await().atMost(Duration.ofSeconds(35))
                .untilAsserted(
                        () ->
                                assertThat(
                                                view(request("GET", path, owner, null, null), 200)
                                                        .tickets())
                                        .hasSize(1));
    }

    @Test
    void concurrentOrdersCannotExceedTenActiveSeatsAndCancelRestoresQuota() throws Exception {
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var a = pool.submit(() -> create(owner, UUID.randomUUID(), seats.subList(0, 6)));
            var b = pool.submit(() -> create(owner, UUID.randomUUID(), seats.subList(6, 12)));
            var one = a.get(15, TimeUnit.SECONDS);
            var two = b.get(15, TimeUnit.SECONDS);
            assertThat(List.of(one.statusCode(), two.statusCode())).containsExactlyInAnyOrder(201, 429);
            var winner = view(one.statusCode() == 201 ? one : two, 201);
            assertThat(request("POST", "bookings/" + winner.id() + "/cancel", owner,
                    UUID.randomUUID(), Map.of("version", winner.version())).statusCode()).isEqualTo(200);
            assertThat(create(owner, UUID.randomUUID(), seats.subList(0, 10)).statusCode()).isEqualTo(201);
        }
    }

    @Test
    void sameKeyReplaysExactBodyInUtcEvenAtQuota() throws Exception {
        var key = UUID.randomUUID();
        var selected = seats.subList(0, 10);
        var first = create(owner, key, selected);
        assertThat(first.statusCode()).isEqualTo(201);
        assertThat((String) JsonPath.read(first.body(), "$.expiresAt")).endsWith("Z");
        assertThat(create(owner, key, selected).body()).isEqualTo(first.body());
    }

    @Test
    void persistentTicketErrorIsQuarantinedAndNextEventFlows() throws Exception {
        var held = hold(0);
        // Testcontainers only. Fail precisely this order, including all redeliveries.
        sql.execute("ALTER TABLE tickets ADD CONSTRAINT test_ticket_failure "
                + "CHECK (booking_id <> '" + held.id() + "') NOT VALID");
        try {
            var paid = view(request("POST", "bookings/" + held.id() + "/confirm", owner,
                    UUID.randomUUID(), Map.of("version", 1)), 200);
            await().atMost(Duration.ofSeconds(30)).untilAsserted(() ->
                    assertThat(sql.fetchSingle("""
                            SELECT count(*) FROM failed_events WHERE consumer_name='tickets'
                            AND reason='RETRIES_EXHAUSTED' AND payload LIKE ?
                            """, "%" + paid.id() + "%").get(0, Integer.class)).isEqualTo(1));
            var next = hold(1);
            view(request("POST", "bookings/" + next.id() + "/confirm", owner,
                    UUID.randomUUID(), Map.of("version", 1)), 200);
            await().atMost(Duration.ofSeconds(15)).untilAsserted(() ->
                    assertThat(booking.get("Bearer " + owner, next.id()).tickets()).hasSize(1));
        } finally {
            sql.execute("ALTER TABLE tickets DROP CONSTRAINT test_ticket_failure");
        }
    }

    @BeforeEach
    void seed() throws Exception {
        sql.execute(
                """
                INSERT INTO showtimes(id,layout_version_id,movie_id,starts_at,base_price_kzt)
                SELECT ?,layout_version_id,movie_id,clock_timestamp()+interval '10 days',2500
                FROM showtimes WHERE id=?
                """,
                show,
                UUID.fromString(SHOWTIME));
        sql.execute(
                """
                INSERT INTO showtime_seats(showtime_id,seat_id,layout_version_id)
                SELECT ?,id,layout_version_id FROM seats WHERE layout_version_id=?
                """,
                show,
                UUID.fromString(LAYOUT));
        seats =
                sql.fetch("SELECT seat_id FROM showtime_seats WHERE showtime_id=?", show)
                        .getValues(0, UUID.class);
        owner = guest();
    }

    private HttpResponse<String> request(
            String method, String path, String token, UUID key, Object body) throws Exception {
        var builder =
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/" + path))
                        .timeout(Duration.ofSeconds(20))
                        .header("Content-Type", "application/json");
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (key != null) builder.header("Idempotency-Key", key.toString());
        return HTTP.send(
                builder.method(
                                method,
                                body == null
                                        ? HttpRequest.BodyPublishers.noBody()
                                        : HttpRequest.BodyPublishers.ofString(
                                                json.writeValueAsString(body)))
                        .build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private String guest() throws Exception {
        return JsonPath.read(request("POST", "guest-sessions", null, null, null).body(), "$.token");
    }

    private HttpResponse<String> create(String user, UUID key, List<UUID> ids) throws Exception {
        return request("POST", "bookings", user, key, Map.of("showtimeId", show, "seatIds", ids));
    }

    private BookingService.View view(HttpResponse<String> r, int expected) {
        assertThat(r.statusCode()).as(r.body()).isEqualTo(expected);
        return json.readValue(r.body(), BookingService.View.class);
    }

    private BookingService.View hold(int index) throws Exception {
        return view(create(owner, UUID.randomUUID(), List.of(seats.get(index))), 201);
    }

    private String status(int index) throws Exception {
        List<String> states =
                JsonPath.read(
                        get("/api/showtimes/" + show + "/seats").body(),
                        "$.seats[?(@.id == '" + seats.get(index) + "')].status");
        return states.getFirst();
    }

    @Test
    void swapIsAtomicAndNeverResetsTheClock() throws Exception {
        var a = hold(0);
        view(create(guest(), UUID.randomUUID(), List.of(seats.get(1))), 201);
        var path = "bookings/" + a.id() + "/seats";
        assertThat(
                        request(
                                        "PUT",
                                        path,
                                        owner,
                                        UUID.randomUUID(),
                                        Map.of("version", 1, "seatIds", List.of(seats.get(1))))
                                .statusCode())
                .isEqualTo(409);
        assertThat(status(0)).isEqualTo("HELD");
        var next =
                view(
                        request(
                                "PUT",
                                path,
                                owner,
                                UUID.randomUUID(),
                                Map.of("version", 1, "seatIds", List.of(seats.get(2)))),
                        200);
        assertThat(next.expiresAt().toInstant()).isEqualTo(a.expiresAt().toInstant());
        assertThat(next.version()).isEqualTo(2);
        assertThat(status(0)).isEqualTo("FREE");
        assertThat(status(2)).isEqualTo("HELD");
        assertThat(
                        request(
                                        "POST",
                                        "bookings/" + a.id() + "/cancel",
                                        owner,
                                        UUID.randomUUID(),
                                        Map.of("version", 1))
                                .statusCode())
                .isEqualTo(409);
        view(
                request(
                        "POST",
                        "bookings/" + a.id() + "/cancel",
                        owner,
                        UUID.randomUUID(),
                        Map.of("version", 2)),
                200);
        assertThat(status(2)).isEqualTo("FREE");
    }

    @Test
    void noPartialHoldAndNoAccessToOthersOrders() throws Exception {
        var a = hold(1);
        assertThat(create(guest(), UUID.randomUUID(), seats.subList(0, 2)).statusCode())
                .isEqualTo(409);
        assertThat(status(0)).isEqualTo("FREE");
        assertThat(request("GET", "bookings/" + a.id(), guest(), null, null).statusCode())
                .isEqualTo(404);
        assertThat(
                        request(
                                        "POST",
                                        "bookings/" + a.id() + "/confirm",
                                        guest(),
                                        UUID.randomUUID(),
                                        Map.of("version", 1))
                                .statusCode())
                .isEqualTo(404);
        assertThat(create(null, UUID.randomUUID(), seats.subList(0, 1)).statusCode())
                .isEqualTo(401);
        assertThat(
                        create(owner, UUID.randomUUID(), List.of(seats.get(0), seats.get(0)))
                                .statusCode())
                .isEqualTo(400);
        assertThat(create(owner, UUID.randomUUID(), List.of()).statusCode()).isEqualTo(400);
    }

    @Test
    void expiredHoldCannotSellOrReleaseANewOwnersSeat() throws Exception {
        var old = hold(0);
        sql.execute(
                "UPDATE bookings SET expires_at=now()-interval '1 second' WHERE id=?", old.id());
        sql.execute(
                "UPDATE showtime_seats SET reserved_until=now()-interval '1 second' WHERE"
                    + " booking_id=?",
                old.id());
        assertThat(status(0)).isEqualTo("FREE");
        view(create(guest(), UUID.randomUUID(), List.of(seats.get(0))), 201);
        booking.expire();
        assertThat(
                        request(
                                        "POST",
                                        "bookings/" + old.id() + "/confirm",
                                        owner,
                                        UUID.randomUUID(),
                                        Map.of("version", 1))
                                .statusCode())
                .isEqualTo(409);
        assertThat(status(0)).isEqualTo("HELD");
    }

    @Test
    void onlyOneOfFiftyConcurrentBuyersWins() throws Exception {
        var start = new CountDownLatch(1);
        var attempts = new ArrayList<Future<Integer>>();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 50; i++) {
                String user = guest();
                attempts.add(
                        pool.submit(
                                () -> {
                                    start.await(10, TimeUnit.SECONDS);
                                    return create(user, UUID.randomUUID(), List.of(seats.get(0)))
                                            .statusCode();
                                }));
            }
            start.countDown();
            List<Integer> codes = new ArrayList<>();
            for (var attempt : attempts) codes.add(attempt.get(25, TimeUnit.SECONDS));
            assertThat(codes).containsOnly(201, 409);
            assertThat(Collections.frequency(codes, 201)).isOne();
        }
    }

    @Test
    void retryAndKafkaRedeliveryDoNotDuplicateThePurchase() throws Exception {
        UUID key = UUID.randomUUID();
        var first = view(create(owner, key, seats.subList(0, 2)), 201);
        assertThat(view(create(owner, key, seats.subList(0, 2)), 201)).isEqualTo(first);
        assertThat(create(owner, key, seats.subList(1, 3)).statusCode()).isEqualTo(409);
        String path = "bookings/" + first.id();
        UUID paymentKey = UUID.randomUUID();
        var paid =
                view(
                        request("POST", path + "/confirm", owner, paymentKey, Map.of("version", 1)),
                        200);
        assertThat(paid.totalKzt()).isEqualTo(5000);
        assertThat(
                        view(
                                request(
                                        "POST",
                                        path + "/confirm",
                                        owner,
                                        paymentKey,
                                        Map.of("version", 1)),
                                200))
                .isEqualTo(paid);
        assertThat(status(0)).isEqualTo("SOLD");
        assertThat(create(guest(), UUID.randomUUID(), List.of(seats.get(0))).statusCode())
                .isEqualTo(409);
        await().atMost(Duration.ofSeconds(35))
                .untilAsserted(
                        () -> {
                            assertThat(view(request("GET", path, owner, null, null), 200).tickets())
                                    .hasSize(2);
                            assertThat(
                                            sql.fetchOne(
                                                            "SELECT revenue_kzt FROM sales WHERE"
                                                                + " showtime_id=?",
                                                            show)
                                                    .get(0, Long.class))
                                    .isEqualTo(5000L);
                        });
        String topic = "cinemaview.confirmations.v1";
        String payload =
                sql.fetchSingle("SELECT payload::text FROM outbox WHERE booking_id=?", paid.id())
                        .get(0, String.class);
        producer.send(topic, paid.id().toString(), payload).get(10, TimeUnit.SECONDS);
        // Invalid record on the same partition acts as a barrier for both groups.
        var marker =
                producer.send(topic, paid.id().toString(), "bad-json")
                        .get(10, TimeUnit.SECONDS)
                        .getRecordMetadata();
        await().atMost(Duration.ofSeconds(15))
                .untilAsserted(
                        () ->
                                assertThat(
                                                sql.fetchSingle(
                                                                "SELECT count(*) FROM failed_events"
                                                                    + " WHERE partition_no=? AND"
                                                                    + " offset_no=?",
                                                                marker.partition(),
                                                                marker.offset())
                                                        .get(0, Integer.class))
                                        .isEqualTo(2));
        assertThat(view(request("GET", path, owner, null, null), 200).tickets()).hasSize(2);
        assertThat(
                        sql.fetchSingle(
                                        "SELECT sum(revenue_kzt) FROM sales WHERE showtime_id=?",
                                        show)
                                .get(0, Long.class))
                .isEqualTo(5000L);
    }
}
