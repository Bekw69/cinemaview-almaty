CREATE TABLE bookings (
    id uuid PRIMARY KEY,
    showtime_id uuid NOT NULL REFERENCES showtimes(id),
    owner_hash char(64) NOT NULL,
    status text NOT NULL CHECK (status IN ('HELD','CANCELLED','EXPIRED','CONFIRMED')),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    version int NOT NULL DEFAULT 1 CHECK (version > 0),
    unit_price_kzt int NOT NULL CHECK (unit_price_kzt >= 0),
    UNIQUE (id, showtime_id)
);
CREATE INDEX bookings_due ON bookings(expires_at) WHERE status='HELD';
CREATE INDEX bookings_owner ON bookings(owner_hash,created_at DESC);

ALTER TABLE showtime_seats ADD COLUMN booking_id uuid,
    ADD FOREIGN KEY (booking_id,showtime_id) REFERENCES bookings(id,showtime_id),
    ADD CHECK ((status='FREE') = (booking_id IS NULL));
CREATE INDEX inventory_booking ON showtime_seats(booking_id) WHERE booking_id IS NOT NULL;

CREATE TABLE booking_items (
    booking_id uuid NOT NULL,
    showtime_id uuid NOT NULL,
    seat_id uuid NOT NULL,
    PRIMARY KEY (booking_id,seat_id),
    FOREIGN KEY (booking_id,showtime_id) REFERENCES bookings(id,showtime_id),
    FOREIGN KEY (showtime_id,seat_id) REFERENCES showtime_seats(showtime_id,seat_id)
);

CREATE TABLE booking_commands (
    owner_hash char(64) NOT NULL,
    key uuid NOT NULL,
    request text NOT NULL,
    response jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_hash,key)
);

CREATE TABLE payments (
    booking_id uuid PRIMARY KEY REFERENCES bookings(id),
    amount_kzt bigint NOT NULL CHECK (amount_kzt >= 0),
    provider text NOT NULL CHECK (provider='DEMO'),
    paid_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE outbox (
    event_id uuid PRIMARY KEY,
    booking_id uuid UNIQUE NOT NULL REFERENCES payments(booking_id),
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    next_attempt timestamptz NOT NULL DEFAULT now(),
    attempts int NOT NULL DEFAULT 0,
    sent_at timestamptz
);
CREATE INDEX outbox_pending ON outbox(next_attempt) WHERE sent_at IS NULL;

CREATE TABLE tickets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id uuid NOT NULL,
    seat_id uuid NOT NULL,
    issued_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(booking_id,seat_id),
    FOREIGN KEY(booking_id,seat_id) REFERENCES booking_items(booking_id,seat_id)
);

CREATE TABLE sales (
    showtime_id uuid NOT NULL,
    booking_id uuid NOT NULL,
    event_id uuid NOT NULL,
    seats int NOT NULL CHECK (seats > 0),
    revenue_kzt bigint NOT NULL CHECK (revenue_kzt >= 0),
    PRIMARY KEY (showtime_id,booking_id),
    FOREIGN KEY(booking_id,showtime_id) REFERENCES bookings(id,showtime_id)
) PARTITION BY HASH (showtime_id);
CREATE TABLE sales_0 PARTITION OF sales FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE sales_1 PARTITION OF sales FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE sales_2 PARTITION OF sales FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE sales_3 PARTITION OF sales FOR VALUES WITH (MODULUS 4, REMAINDER 3);

CREATE TABLE failed_events (
    consumer_name text NOT NULL,
    topic text NOT NULL,
    partition_no int NOT NULL,
    offset_no bigint NOT NULL,
    payload text,
    reason text NOT NULL,
    failed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (consumer_name,topic,partition_no,offset_no)
);
