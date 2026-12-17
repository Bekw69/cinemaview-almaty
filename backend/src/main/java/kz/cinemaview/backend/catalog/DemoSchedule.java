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
INSERT INTO movies (id,title,duration_minutes) VALUES
    ('40000000-0000-0000-0000-000000000002','Demo: Redline',99),
    ('40000000-0000-0000-0000-000000000003','Demo: Summer by the Lake',105),
    ('40000000-0000-0000-0000-000000000004','Demo: The Hidden Forest',92),
    ('40000000-0000-0000-0000-000000000005','Demo: In the Mist',101)
ON CONFLICT (id) DO NOTHING
""");
        db.execute(
                """
WITH added AS (
    INSERT INTO showtimes (id,layout_version_id,movie_id,starts_at,base_price_kzt)
    SELECT gen_random_uuid(), v.id, ('40000000-0000-0000-0000-00000000000' || movie_no)::uuid,
           ((now() AT TIME ZONE 'Asia/Almaty')::date + day_no + slot) AT TIME ZONE 'Asia/Almaty',
           price
    FROM hall_layout_versions v
    CROSS JOIN generate_series(0,7) AS day_no
    CROSS JOIN (VALUES
        (TIME '09:30',4,1500),(TIME '11:30',3,2000),(TIME '14:00',1,2500),
        (TIME '16:30',2,2300),(TIME '19:00',1,2500),(TIME '21:30',1,2500),
        (TIME '23:45',5,2200)
    ) slots(slot,movie_no,price)
    WHERE v.id='30000000-0000-0000-0000-000000000001'
    ON CONFLICT (layout_version_id,starts_at) DO NOTHING
    RETURNING id,layout_version_id
)
INSERT INTO showtime_seats(showtime_id,seat_id,layout_version_id)
SELECT a.id,s.id,a.layout_version_id FROM added a JOIN seats s USING(layout_version_id)
""");
    }
}
