package kz.cinemaview.backend.analytics;

import io.micrometer.core.instrument.MeterRegistry;
import org.jooq.DSLContext;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.SQLException;

@Component
@Profile("local & !worker")
public class SalesMetrics {
    private final SalesController report;
    private final DSLContext db;
    private volatile SalesController.Summary latest;
    private volatile double failed = Double.NaN;

    public SalesMetrics(MeterRegistry registry, SalesController report, DSLContext db) {
        this.report = report;
        this.db = db;
        registry.gauge("cinema.sales.seats", this, m -> m.value(SalesController.Summary::seats));
        registry.gauge("cinema.sales.revenue.kzt", this, m -> m.value(SalesController.Summary::revenueKzt));
        registry.gauge("cinema.sales.replica", this, m -> m.value(s -> s.source().equals("REPLICA") ? 1 : 0));
        registry.gauge("cinema.events.quarantined", this, m -> m.failed);
    }

    private double value(java.util.function.ToDoubleFunction<SalesController.Summary> field) {
        var snapshot = latest;
        return snapshot == null ? Double.NaN : field.applyAsDouble(snapshot);
    }

    // Scrapes read a snapshot, so a slow replica cannot block Prometheus.
    @Scheduled(fixedDelay = 10000)
    void refresh() throws SQLException {
        try {
            latest = report.sales();
            failed = db.fetchSingle("SELECT count(*) FROM failed_events").get(0, Long.class);
        } catch (SQLException | RuntimeException failure) {
            latest = null;
            failed = Double.NaN;
            throw failure;
        }
    }
}
