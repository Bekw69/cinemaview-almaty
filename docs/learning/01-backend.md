# Trace one booking

Start with the [local stack](../../README.md). From the project root, run `python scripts/demo.py`. It buys one simulated ticket and demonstrates a rejected move, cancellation, successful replacement and replay.

1. Open [BookingController](../../backend/src/main/java/kz/cinemaview/backend/booking/BookingController.java). Find the validated request body, bearer header and idempotency key.
2. Follow `apply` in [BookingService](../../backend/src/main/java/kz/cinemaview/backend/booking/BookingService.java). Locate command deduplication, owner and inventory locks, version checks and the stored response.
3. Compare `payAndEnqueue` with [OutboxPublisher](../../backend/src/main/java/kz/cinemaview/backend/events/OutboxPublisher.java). Identify which work is inside checkout and which can retry after commit.
4. Find both listeners in [ConfirmationConsumers](../../backend/src/main/java/kz/cinemaview/backend/events/ConfirmationConsumers.java). Explain why delivery can repeat and why a second ticket does not appear.
5. Read the [integration tests](../../backend/src/test/java/kz/cinemaview/backend/BookingIntegrationTests.java). Predict the winner count for a contested seat, then run the test.

## Local development

Use JDK 21, Docker Desktop and the Maven wrapper. From the root run `powershell -ExecutionPolicy Bypass -File .\scripts\backend.ps1 -Action test`. The tests create temporary PostgreSQL and Kafka containers. For an IDE launch, first stop the Compose API and worker to avoid duplicate processes. Start PostgreSQL and Kafka, then run BackendApplication with the local profile from the backend directory. The default local process combines the web server and consumers. Configure REPLICA_URL only when a reachable standby exists.
