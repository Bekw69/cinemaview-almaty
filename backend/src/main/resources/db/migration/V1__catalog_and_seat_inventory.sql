CREATE TABLE cinemas (
    id UUID PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    city VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE halls (
    id UUID PRIMARY KEY,
    cinema_id UUID NOT NULL REFERENCES cinemas(id),
    name VARCHAR(100) NOT NULL,
    UNIQUE (cinema_id, name)
);

CREATE TABLE hall_layout_versions (
    id UUID PRIMARY KEY,
    hall_id UUID NOT NULL REFERENCES halls(id),
    version INTEGER NOT NULL CHECK (version > 0),
    screen_width_m DOUBLE PRECISION NOT NULL CHECK (screen_width_m > 0),
    screen_height_m DOUBLE PRECISION NOT NULL CHECK (screen_height_m > 0),
    screen_center_y_m DOUBLE PRECISION NOT NULL,
    geometry_verified BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (hall_id, version)
);

-- Coordinate convention: metres; X across the hall, Y up, screen at Z=0.
CREATE TABLE seats (
    id UUID PRIMARY KEY,
    layout_version_id UUID NOT NULL REFERENCES hall_layout_versions(id),
    row_number INTEGER NOT NULL CHECK (row_number > 0),
    seat_number INTEGER NOT NULL CHECK (seat_number > 0),
    x_m DOUBLE PRECISION NOT NULL,
    y_m DOUBLE PRECISION NOT NULL,
    z_m DOUBLE PRECISION NOT NULL CHECK (z_m > 0),
    eye_height_m DOUBLE PRECISION NOT NULL DEFAULT 1.15 CHECK (eye_height_m > 0),
    UNIQUE (layout_version_id, row_number, seat_number),
    UNIQUE (id, layout_version_id)
);

CREATE TABLE movies (
    id UUID PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0)
);

CREATE TABLE showtimes (
    id UUID PRIMARY KEY,
    layout_version_id UUID NOT NULL REFERENCES hall_layout_versions(id),
    movie_id UUID NOT NULL REFERENCES movies(id),
    starts_at TIMESTAMPTZ NOT NULL,
    base_price_kzt INTEGER NOT NULL CHECK (base_price_kzt >= 0),
    UNIQUE (layout_version_id, starts_at),
    UNIQUE (id, layout_version_id)
);

CREATE INDEX showtimes_starts_at_idx ON showtimes(starts_at);

CREATE TABLE showtime_seats (
    showtime_id UUID NOT NULL,
    seat_id UUID NOT NULL,
    layout_version_id UUID NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'FREE' CHECK (status IN ('FREE', 'HELD', 'SOLD')),
    reserved_until TIMESTAMPTZ,
    PRIMARY KEY (showtime_id, seat_id),
    FOREIGN KEY (showtime_id, layout_version_id) REFERENCES showtimes(id, layout_version_id),
    FOREIGN KEY (seat_id, layout_version_id) REFERENCES seats(id, layout_version_id),
    CHECK ((status = 'HELD' AND reserved_until IS NOT NULL)
        OR (status IN ('FREE', 'SOLD') AND reserved_until IS NULL))
);
