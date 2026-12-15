package kz.cinemaview.backend.catalog;

import org.jooq.DSLContext;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("local & !worker")
public class DemoSchedule {
    private final DSLContext db;

    public DemoSchedule(DSLContext db) {
        this.db = db;
    }

    // Extend only the fictional layout. Existing showtimes and orders stay intact.
    @Scheduled(fixedDelay = 3600000)
    @Transactional
    public void extend() {
        db.execute(
                """
WITH added AS (
    INSERT INTO showtimes (id,layout_version_id,movie_id,starts_at,base_price_kzt)
    SELECT gen_random_uuid(), v.id, '40000000-0000-0000-0000-000000000001',
           ((now() AT TIME ZONE 'Asia/Almaty')::date + day_no + slot) AT TIME ZONE 'Asia/Almaty',
           2500
    FROM hall_layout_versions v
    CROSS JOIN generate_series(0,7) AS day_no
    CROSS JOIN (VALUES (TIME '14:00'),(TIME '19:00'),(TIME '21:30')) slots(slot)
    WHERE v.id='30000000-0000-0000-0000-000000000001'
    ON CONFLICT (layout_version_id,starts_at) DO NOTHING
    RETURNING id,layout_version_id
)
INSERT INTO showtime_seats(showtime_id,seat_id,layout_version_id)
SELECT a.id,s.id,a.layout_version_id FROM added a JOIN seats s USING(layout_version_id)
""");
    }
}
