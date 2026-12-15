package kz.cinemaview.backend.catalog;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class CatalogController {
    private final CatalogRepository catalog;

    public CatalogController(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/cinemas")
    public List<CatalogViews.Cinema> cinemas() {
        return catalog.cinemas();
    }

    @GetMapping("/cinemas/{cinemaId}/halls")
    public List<CatalogViews.Hall> halls(@PathVariable UUID cinemaId) {
        return catalog.halls(cinemaId);
    }

    @GetMapping("/showtimes")
    public List<CatalogViews.Showtime> showtimes(@RequestParam UUID cinemaId) {
        return catalog.showtimes(cinemaId);
    }

    @GetMapping("/showtimes/{showtimeId}/seats")
    public CatalogViews.SeatMap seats(@PathVariable UUID showtimeId) {
        return catalog.seatMap(showtimeId);
    }
}
