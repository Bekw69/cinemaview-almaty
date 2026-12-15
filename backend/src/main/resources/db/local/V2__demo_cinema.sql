-- Fictional data for development only. No real cinema inventory is represented.
INSERT INTO cinemas (id, slug, name, city, description, is_demo)
VALUES ('10000000-0000-0000-0000-000000000001', 'almaty-demo',
        'CinemaView Demo', 'Almaty', 'Demonstration auditorium. Geometry is approximate.', TRUE);

INSERT INTO halls (id, cinema_id, name)
VALUES ('20000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001', 'Hall 1');

INSERT INTO hall_layout_versions
    (id, hall_id, version, screen_width_m, screen_height_m, screen_center_y_m)
VALUES ('30000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001', 1, 12.0, 5.0, 3.5);

INSERT INTO seats (id, layout_version_id, row_number, seat_number, x_m, y_m, z_m)
SELECT md5('cinemaview-seat-' || row_no || '-' || seat_no)::uuid,
       '30000000-0000-0000-0000-000000000001'::uuid,
       row_no, seat_no,
       (seat_no - 6.5) * 0.7 + CASE WHEN seat_no > 6 THEN 0.6 ELSE -0.6 END,
       (row_no - 1) * 0.28,
       4.0 + (row_no - 1) * 1.05
FROM generate_series(1, 8) AS row_no
CROSS JOIN generate_series(1, 12) AS seat_no;

INSERT INTO movies (id, title, duration_minutes)
VALUES ('40000000-0000-0000-0000-000000000001', 'Demo: Beyond the Horizon', 110);

INSERT INTO showtimes (id, layout_version_id, movie_id, starts_at, base_price_kzt)
VALUES ('50000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001',
        '40000000-0000-0000-0000-000000000001',
        ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Almaty')::date + 1 + TIME '19:00')
            AT TIME ZONE 'Asia/Almaty',
        2500);

INSERT INTO showtime_seats (showtime_id, seat_id, layout_version_id)
SELECT st.id, s.id, s.layout_version_id
FROM showtimes st
JOIN seats s ON s.layout_version_id = st.layout_version_id;
