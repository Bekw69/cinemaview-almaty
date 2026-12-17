package kz.cinemaview.backend.catalog;

import static org.mockito.Mockito.*;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

class SeatUpdatesTests {
    @Test
    void failedWriteDoesNotCompleteTwiceOrInterruptAnotherSubscriber() throws IOException {
        var catalog = mock(CatalogRepository.class);
        var first = mock(SseEmitter.class);
        var second = mock(SseEmitter.class);
        var updates = spy(new SeatUpdates(catalog));
        doReturn(first, second).when(updates).newEmitter();
        var id = UUID.randomUUID();
        var before = new CatalogViews.SeatMap(id, id, 1, false, "", null, List.of());
        var after = new CatalogViews.SeatMap(id, id, 2, false, "", null, List.of());
        when(catalog.seatMap(id)).thenReturn(before, before, after);
        updates.subscribe(id);
        updates.subscribe(id);
        doThrow(new IOException("client gone")).when(first).send(any(SseEmitter.SseEventBuilder.class));
        updates.refresh();
        updates.refresh();
        verify(first, never()).complete();
        verify(first, times(2)).send(any(SseEmitter.SseEventBuilder.class));
        verify(second, atLeast(2)).send(any(SseEmitter.SseEventBuilder.class));
    }
}
