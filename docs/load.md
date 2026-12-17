# Booking load measurements

Measured on 17 December 2026 using Docker Desktop on Windows, a Linux engine with 12 logical CPUs and about 7.6 GiB of memory, one API, one worker, one PostgreSQL primary and standby, and one Kafka broker. The generator shared the host. These short runs characterize the demo machine. They do not establish production capacity.

## Reproduce in PowerShell

Use a disposable demo project. The race leaves one temporary hold, and the cycle creates persistent booking and idempotency records even after cancellation. The script targets the API over the Compose network. Pass `-Project` if the Compose project name differs from `cinemaview`.

```powershell
.\scripts\load.ps1 -Mode race -Users 50
.\scripts\load.ps1 -Mode cycle -Users 50
.\scripts\load.ps1 -Mode cycle -Users 100
.\scripts\load.ps1 -Mode cycle -Users 500
.\scripts\load.ps1 -Mode cycle -Users 1000
```

The script uses grafana/k6:1.4.2. Its thresholds require no failed requests, no unexpected business outcomes and HTTP p95 below one second. The race also requires exactly one winner. The command exits with an error if any threshold fails.

## One contested seat

Each of 50 buyers attempts to reserve the same free seat exactly once. Both runs produced **one HTTP 201 and 49 HTTP 409 SEAT_TAKEN** responses. The initial test ran alongside browser tests and missed the latency target at 2.95 s p95. After warm-up, p95 was 100.26 ms and p99 was 107.41 ms. Each run included 103 HTTP requests with guest sessions and setup.

## Repeated hold and cancellation

Each virtual user obtains a guest token, picks a future show and a seat, attempts a hold, cancels successful holds and waits one to two seconds. The seeded shows share one layout. Each run ramps up for 15 seconds, holds the target for 20 seconds and ramps down for five seconds. Rates and percentiles include setup, guest sessions and the ramps. A seat conflict counts as expected only when its detail is SEAT_TAKEN. The scenario excludes payment, rendering and ticket delivery.

| Peak users | HTTP requests | Mean req/s | p95 | p99 | Holds | Conflicts | Failed HTTP |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | 1,841 | 44.64 | 404.53 ms | 834.09 ms | 894 | 0 | 0 |
| 100 | 4,091 | 98.72 | 47.25 ms | 65.31 ms | 1,994 | 0 | 0 |
| 500 | 14,240 | 342.55 | 1.22 s | 1.77 s | 6,821 | 95 | 0 |
| 1,000 | 17,069 | 409.76 | 2.74 s | 3.86 s | 7,847 | 371 | 2 |

The first two levels passed. Startup activity overlapped the first run. At 500 users latency exceeded the target. At 1,000 users one hold and one cancellation returned 500. Hikari logged two timeouts after about five seconds with all ten connections busy and about 190 waiting threads.

## Follow-up at 1,000 users

We capped Tomcat at 48 request threads and mapped transaction creation failures to HTTP 503 with Retry-After. We kept the ten-connection pool and the original thresholds.

| Conditions | Requests | Mean req/s | p95 | p99 | Failed HTTP |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fresh API, concurrent Maven integration tests | 6,763 | 134.00 | 7.79 s | 8.23 s | 0 |
| Warm API after tests finished | 13,769 | 330.11 | 2.80 s | 2.97 s | 0 |

The warm follow-up produced 6,197 holds and 372 conflicts. Both follow-ups missed the p95 target. The warm run had fewer requests per second than the original run. Different background workloads prevent a controlled comparison. Repeat on separate generator and database hosts with fixed warm-up and multiple trials before deciding how far to scale the connection pool.
