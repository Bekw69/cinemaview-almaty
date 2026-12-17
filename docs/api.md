# HTTP and event contracts

The API listens at `http://127.0.0.1:8080/api` in the local stack. Prices are integer KZT. Interpret timestamps as instants and display them in `Asia/Almaty`. The browser uses a same-origin Next.js proxy with an explicit allowlist. Raw guest credentials and the reporting endpoint stay outside the browser API.

## Catalogue and reporting

| Request relative to /api | Response |
| --- | --- |
| GET /cinemas | Cinema identifiers, names and demo flag |
| GET /cinemas/{id}/halls | Hall capacity and latest layout version |
| GET /showtimes?cinemaId={id} | Future shows ordered by time, with price, duration, title, genres, rating, synopsis and artwork key |
| GET /showtimes/{id}/seats | Screen dimensions, geometry verification flag and a snapshot of seats with coordinates in metres |
| GET /showtimes/{id}/events | SSE stream. A `seats` event carries a full snapshot. Reconnect on timeout and replace the displayed map |
| GET /analytics/sales | Local API only. Returns `source`, `orders`, `seats` and `revenueKzt`. Aggregates can lag behind checkout |

A map shows `FREE`, `HELD` or `SOLD`. Match seat IDs against the current order to identify your own hold. Another buyer can act between receiving the map and submitting a request.

## Booking commands

1. Send `POST /guest-sessions`. The direct API returns HTTP 201 with a random token. The web proxy stores this token in an HttpOnly cookie and returns 204. Keep the token out of URLs and logs.
2. Supply `Authorization: Bearer <token>` on all booking requests. The server stores an owner hash. This guest model has no account recovery or revocation.
3. On every new write, use `Content-Type: application/json` and a fresh UUID in `Idempotency-Key`. After a timeout retry the identical request with its original key. Replays return the saved result, including UTC expiry. Fetch the order again for its latest version and tickets.

| Request | Body | Success |
| --- | --- | --- |
| POST /bookings | `{"showtimeId":"<uuid>","seatIds":["<uuid>"]}` | 201 |
| GET /bookings/{id} | None | 200 |
| PUT /bookings/{id}/seats | `{"version":1,"seatIds":["<uuid>"]}` | 200 |
| POST /bookings/{id}/cancel | `{"version":1}` | 200 |
| POST /bookings/{id}/confirm | `{"version":2}` | 200 |

Use the returned `version` for the next change. A booking contains `id`, `showtimeId`, `version`, `status`, `expiresAt`, `seatIds`, `totalKzt` and `tickets`. Tickets have an ID and a seat ID. A confirmed booking can temporarily have an empty tickets array.

| HTTP and detail | Client action |
| --- | --- |
| 400 | Check headers, UUIDs, version and distinct seat IDs |
| 401 | Establish a guest session |
| 403 from the proxy | Send writes from the same origin |
| 404 | Check the resource and guest ownership |
| 409 SEAT_TAKEN | Refresh the map. A failed swap preserves the previous hold until expiry |
| 409 STALE_VERSION | Reload the booking |
| 409 KEY_REUSED | A different command needs a new key |
| 409 BOOKING_EXPIRED or SHOWTIME_STARTED | Start over with a future show |
| 429 HOLD_LIMIT | Cancel unused holds or wait for expiry. A guest may hold ten active seats in total |
| 503 RETRY_LATER | Back off and repeat with the same key |

## Confirmation event

The Kafka topic `cinemaview.confirmations.v1` carries JSON keyed by booking ID. The [record](../backend/src/main/java/kz/cinemaview/backend/events/Confirmation.java) defines `eventId`, `type` (BookingConfirmed), `schemaVersion` (1), `occurredAt`, `bookingId`, `bookingVersion`, `showtimeId`, `seatIds` and `amountKzt`. Consumers check each event against the saved outbox payload. Preserve that payload for replay. Inspect `failed_events` before repairing a missing projection.
