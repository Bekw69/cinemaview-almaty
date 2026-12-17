package kz.cinemaview.backend.analytics;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.SQLException;

@RestController
@Profile("!worker & (local | test)")
public class SalesController {
    public record Summary(String source, long orders, long seats, long revenueKzt) {}

    private final DataSource primary;
    private final HikariDataSource standby;

    public SalesController(DataSource primary,
            @Value("${REPLICA_URL:}") String url,
            @Value("${spring.datasource.username}") String username,
            @Value("${spring.datasource.password}") String password) {
        this.primary = primary;
        if (url.isBlank()) {
            standby = null;
            return;
        }
        // Deliberately outside the application DataSource beans. The booking
        // transaction manager and Flyway must always resolve to the primary.
        var config = new HikariConfig();
        config.setJdbcUrl(url);
        config.setUsername(username);
        config.setPassword(password);
        config.setMaximumPoolSize(2);
        config.setMinimumIdle(0);
        config.setReadOnly(true);
        config.setConnectionTimeout(1000);
        config.setValidationTimeout(500);
        config.setInitializationFailTimeout(-1);
        config.addDataSourceProperty("socketTimeout", "3");
        config.addDataSourceProperty("connectTimeout", "2");
        standby = new HikariDataSource(config);
    }

    @PreDestroy
    void close() {
        if (standby != null) standby.close();
    }

    @GetMapping("/api/analytics/sales")
    public Summary sales() throws SQLException {
        if (standby != null) {
            try {
                return read(standby, "REPLICA");
            } catch (SQLException unavailable) {
                return read(primary, "PRIMARY_FALLBACK");
            }
        }
        return read(primary, "PRIMARY");
    }

    private Summary read(DataSource source, String label) throws SQLException {
        try (var connection = source.getConnection();
             var query = connection.prepareStatement("""
                     SELECT pg_is_in_recovery(), count(*), coalesce(sum(seats),0),
                            coalesce(sum(revenue_kzt),0) FROM sales
                     """)) {
            query.setQueryTimeout(3);
            try (var rows = query.executeQuery()) {
                if (!rows.next() || rows.getBoolean(1) != (source == standby))
                    throw new SQLException("Unexpected reporting database role");
                return new Summary(label, rows.getLong(2), rows.getLong(3), rows.getLong(4));
            }
        }
    }
}
