# Architecture

```mermaid
flowchart LR
    B[Browser and Three.js] -->|HTTPS or local HTTP| W[Next.js]
    W -->|JSON and SSE| A[Spring Boot API]
    A -->|booking transactions| P[(PostgreSQL primary)]
    P -->|WAL streaming| R[(Read-only standby)]
    A -->|sales summary| R
    P -->|pending outbox rows| A
    A -->|booking ID key| K[Kafka]
    K --> T[Ticket consumer]
    K --> S[Sales consumer]
    T --> P
    S --> P
    M[Prometheus] -->|scrape| A
    G[Grafana] --> M
```

## Where consistency matters

The API and worker run the same image with different Spring profiles. They share one PostgreSQL schema. This lets the worker validate confirmations against the outbox and enforce foreign keys. It also couples migrations, permissions and availability. The API runs the outbox publisher. The worker hosts two independent Kafka consumer groups.

Flyway V1 defines cinemas, halls, versioned layouts, seats and per-show inventory. V3 adds orders, commands, payments, the outbox, tickets, sales and failed events. V4 stores film metadata. Local-only V2 and V5 seed the fictional cinema and programme. The scheduler extends the local calendar hourly. Existing shows retain their layout version.

Every booking reads and writes the primary. The map uses REPEATABLE READ so geometry and seat state share a snapshot. SSE sends full snapshots on change, polling once per watched show each second. A heartbeat keeps idle streams active. A failed send removes that viewer, leaving other streams active.

## Where delay is acceptable

Compose starts an asynchronous standby on port 5433 in the primary container's network namespace. A separate read-only pool checks `pg_is_in_recovery()` when querying total sales. Reports identify the active path as REPLICA, PRIMARY_FALLBACK or PRIMARY. The standby holds a temporary base backup on the same machine. It cannot protect against host loss. Automatic promotion would require independent failure domains and fencing of the former primary.

The API writes a JSON confirmation with schema version 1. The publisher claims pending rows with `FOR UPDATE SKIP LOCKED`, leases them for 15 seconds and waits for Kafka outside the database lock. It marks delivery after acknowledgement. A crash between those steps can duplicate a message. The unique ticket and sales keys make redelivery safe.

Kafka routes each booking ID to one of three partitions. Each consumer group reads the entire topic. Sales use four PostgreSQL hash partitions by showtime ID so a report for one show can prune unrelated partitions. A single Kafka node runs both broker and KRaft controller roles. Three partitions on one broker give ordering and parallelism without broker redundancy.

## Operations

Prometheus scrapes the API every five seconds. Grafana uses a provisioned, read-only viewer dashboard. Sales gauges refresh every ten seconds, independently of the scrape. The API limits Tomcat request threads to 48 to bound contention for ten primary database connections. Slow clients can still queue. A local connection acquisition failure returns 503 with a retry hint. See the [measurements](load.md) for the tested conditions.
