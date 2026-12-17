# High Load Applications evidence map

[Course assignment](https://canvas.narxoz.kz/courses/7425/assignments/174259) · [Backend CI](https://github.com/Bekw69/cinemaview-almaty/actions/workflows/backend.yml) · [Frontend CI](https://github.com/Bekw69/cinemaview-almaty/actions/workflows/frontend.yml)

The weights below describe the review criteria. The instructor assigns the marks.

| Area | Weight | Evidence to demonstrate |
| --- | ---: | --- |
| Architecture | 10 | [Deployment diagram](architecture.md), API and worker profiles, Dockerfiles and health checks |
| Data modelling, queries and storage | 15 | [Migrations](../backend/src/main/resources/db), layout versions, constraints, parameterized jOOQ SQL, partial indexes and persistent volumes |
| Encoding | 5 | [HTTP and events](api.md), JSON, SSE, versioned Kafka payload and rejection of incompatible records |
| Replication and partitioning | 10 | Standby reporting, source fallback, Kafka partitions, hash-partitioned sales and [query plans](../scripts/inspect.sql) |
| Transactions and consistency | 15 | [Seat locks and atomic swaps](booking-flow.md), isolation levels, idempotency and 50 simultaneous buyers |
| Distributed systems | 10 | Broker outage, worker recovery, replay, asynchronous replication and single-controller KRaft limits |
| Event-driven architecture | 15 | Transactional outbox, two consumer groups, bounded processing retries and quarantine |
| Implementation | 10 | [Tests](../backend/src/test/java/kz/cinemaview/backend), [browser flows](../frontend/tests/flow.spec.ts), [write load](load.md) and Grafana |
| Demonstration and explanation | 10 | [Live walkthrough and questions](defense.md) for both presenters |

## Submission checklist

The team has two participants. Each participant should check access to the repository and submit their own entry in Canvas. Rehearse the booking path and a small code change. This guide does not record a Canvas submission.
