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
        final SseEmitter emitter;

        Client(SseEmitter emitter) {
            this.emitter = emitter;
        }
        CatalogViews.SeatMap last;
        long heartbeat;
    }

    public SeatUpdates(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    SseEmitter newEmitter() {
        return new SseEmitter(120000L);
    }

    private void remove(UUID id, Client client) {
        streams.computeIfPresent(id, (key, clients) -> {
            clients.remove(client);
            return clients.isEmpty() ? null : clients;
        });
    }

    @GetMapping(value = "/api/showtimes/{id}/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter subscribe(@PathVariable UUID id) throws IOException {
        var client = new Client(newEmitter());
        send(client, catalog.seatMap(id));
        Runnable cleanup = () -> remove(id, client);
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
                        for (Client client : clients) {
                            remove(id, client);
                            try {
                                client.emitter.complete();
                            } catch (IllegalStateException alreadyClosed) {
                                // A concurrent disconnect already completed the servlet request.
                            }
                        }
                        return;
                    }
                    for (Client client : clients) {
                        try {
                            send(client, map);
                        } catch (IOException | IllegalStateException e) {
                            // The servlet container owns completion after a failed write.
                            remove(id, client);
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
