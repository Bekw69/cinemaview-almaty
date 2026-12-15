-- Run against the local CinemaView primary after demo.py.
SELECT status, count(*) FROM bookings GROUP BY status;
SELECT count(*) FILTER (WHERE sent_at IS NULL) AS pending,
       count(*) FILTER (WHERE sent_at IS NOT NULL) AS published FROM outbox;
SELECT consumer_name, reason, count(*) FROM failed_events GROUP BY consumer_name,reason;
SELECT state, sync_state, pg_wal_lsn_diff(sent_lsn, replay_lsn) AS lag_bytes FROM pg_stat_replication;
SELECT tableoid::regclass AS partition, count(*) AS orders, sum(seats) AS seats,
       sum(revenue_kzt) AS revenue_kzt FROM sales GROUP BY tableoid;
EXPLAIN (ANALYZE, BUFFERS)
SELECT sum(revenue_kzt) FROM sales
WHERE showtime_id='50000000-0000-0000-0000-000000000001';
EXPLAIN (ANALYZE, BUFFERS)
SELECT s.row_number, s.seat_number, i.status
FROM showtime_seats i JOIN seats s ON i.seat_id=s.id
WHERE i.showtime_id='50000000-0000-0000-0000-000000000001'
ORDER BY s.row_number,s.seat_number;
