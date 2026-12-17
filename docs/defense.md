# Live defense walkthrough

## Before the call

Run the [startup command](../README.md) early. Check `docker compose ps`, the [sales source](http://127.0.0.1:8080/api/analytics/sales) and [Grafana](http://127.0.0.1:3001/d/cinemaview). Open the same future show in two independent browser sessions. Leave time for the graph to collect samples. Avoid benchmarking during the presentation.

## Five-minute demonstration

1. **The problem.** Show the [architecture](architecture.md). Two people can see the same seat as free. The primary database decides which buyer can hold it.
2. **The race.** Hold a seat in the first window. The second viewer should see it become unavailable. Show `onlyOneOfFiftyConcurrentBuyersWins` and the [k6 results](load.md).
3. **The view.** Drag the 3D camera, change seats and verify that the clock did not reset. Explain how a failed move preserves the original seat.
4. **The sale.** Confirm once, reopen My tickets and check the sales report. Explain why a ticket may arrive after confirmation.
5. **The evidence.** Show the pending outbox, sales and latency panels. Run the following commands from the root in PowerShell. The Python scenario creates one additional demo sale.

```powershell
python scripts/demo.py
Get-Content scripts/inspect.sql | docker compose exec -T postgres psql -U cinemaview -d cinemaview
```

Use your configured DB_USER if different. Look for streaming replication, the pending event count and the partition selected by a showtime predicate. Replication lag can be zero on an idle system.

## Failure rehearsal

Only run these experiments on a local demo. Restore each service before moving on.

| Experiment | Expectation | Recovery |
| --- | --- | --- |
| `docker compose stop standby` | Sales returns PRIMARY_FALLBACK. Booking remains on the primary | `docker compose up -d --wait standby` and check for REPLICA |
| `docker compose stop worker` then buy a ticket | The order is confirmed. The worker has yet to issue the ticket | `docker compose start worker` and refresh the order after consumers catch up |
| `docker compose stop kafka` with API already running, then confirm | The transaction commits and the pending count increases | `docker compose start kafka` and watch the publisher retry |

A primary outage stops writes. Never promote a stale standby by simply changing the booking URL. The local stack has no automatic database failover.

## Questions for both participants

- **Why use an outbox?** A database commit and a broker send can fail independently. Storing the event with the payment makes the delivery intent durable.
- **Why lock seats in UUID order?** Consistent ordering prevents a cycle when two requests need overlapping seats. Both requests validate after acquiring the locks.
- **Why exclude the replica from checkout?** Asynchronous replay can show a seat as free after another buyer has taken it.
- **Why two partition keys?** Kafka groups events by booking to preserve their order. PostgreSQL groups sales by showtime to prune partitions for reports.
- **What happens after repeated failures?** Processing exceptions trigger bounded retries and then quarantine. A database outage can also prevent quarantine. In that case the consumer must retry without losing the record.
- **What would you change live?** Trace the ten-seat limit through controller validation, the transactional quota, the interface and regression tests. Explain how to change all four consistently.

## Verification commands

```powershell
Set-Location backend
.\mvnw.cmd -B verify
Set-Location ..\frontend
npm ci
npm run check
npm run build
npx playwright install chromium
npm test
Set-Location ..
```

Use JDK 21 and Node.js 24 for these local checks. Keep the Compose stack running for browser tests. The four flows cover mobile selection, cross-browser SSE updates, a complete 3D booking and switching languages through checkout and ticket restoration. Each checkout test consumes one seat on the demo schedule.
