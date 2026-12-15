package kz.cinemaview.backend.catalog;

import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.*;

@RestController
@org.springframework.context.annotation.Profile("!worker")
public class SeatUpdates {
    private final CatalogRepository catalog;
    private final ConcurrentMap<UUID, CopyOnWriteArraySet<Client>> streams =
            new ConcurrentHashMap<>();

    private static class Client {
        final SseEmitter emitter = new SseEmitter(120000L);
        CatalogViews.SeatMap last;
        long heartbeat;
    }

    public SeatUpdates(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    @GetMapping(value = "/api/showtimes/{id}/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter subscribe(@PathVariable UUID id) throws IOException {
        var client = new Client();
        send(client, catalog.seatMap(id));
        Runnable cleanup =
                () ->
                        streams.computeIfPresent(
                                id,
                                (k, list) -> {
                                    list.remove(client);
                                    return list.isEmpty() ? null : list;
                                });
        client.emitter.onCompletion(cleanup);
        client.emitter.onTimeout(cleanup);
        client.emitter.onError(e -> cleanup.run());
        streams.compute(
                id,
                (k, list) -> {
                    if (list == null) list = new CopyOnWriteArraySet<>();
                    list.add(client);
                    return list;
                });
        return client.emitter;
    }

    // Read once per watched showtime and share the snapshot across its viewers.
    @Scheduled(fixedDelay = 1000)
    public void refresh() {
        streams.forEach(
                (id, clients) -> {
                    CatalogViews.SeatMap map;
                    try {
                        map = catalog.seatMap(id);
                    } catch (RuntimeException e) {
                        clients.forEach(c -> c.emitter.complete());
                        return;
                    }
                    for (Client client : clients) {
                        try {
                            send(client, map);
                        } catch (IOException | IllegalStateException e) {
                            client.emitter.complete();
                        }
                    }
                });
    }

    private void send(Client client, CatalogViews.SeatMap map) throws IOException {
        if (!map.equals(client.last)) {
            client.emitter.send(SseEmitter.event().name("seats").data(map));
            client.last = map;
        } else if (System.nanoTime() - client.heartbeat > TimeUnit.SECONDS.toNanos(15)) {
            client.emitter.send(SseEmitter.event().comment("keepalive"));
            client.heartbeat = System.nanoTime();
        }
    }
}
