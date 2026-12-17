# CinemaView Almaty

The CineSight web interface lets a viewer hold a seat, see the screen from that seat in 3D and move to another seat before checkout. A failed move preserves the original reservation. The demo models one fictional Almaty cinema with 96 seats, five films and a rolling schedule in Almaty time. Payment is simulated.

## Run locally

Install Docker Desktop with Linux containers and Docker Compose v2. From the repository root in PowerShell, run

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

The script creates a random local database password in an ignored `.env` on first launch. It keeps any existing configuration. On other platforms, copy `.env.example` to `.env`, replace the sample password and run `docker compose up -d --build --wait`. Leave previously initialized database credentials unchanged. The first build downloads dependencies.

| Open | What to check |
| --- | --- |
| [CinemaView](http://127.0.0.1:3000) | Choose **Get tickets**, select a show and hold a seat |
| [API health](http://127.0.0.1:8080/actuator/health) | Status UP |
| [Sales](http://127.0.0.1:8080/api/analytics/sales) | Source, orders, seats sold and revenue in KZT |
| [Grafana](http://127.0.0.1:3001/d/cinemaview) | Ten panels for API traffic, sales, latency and database connections |
| [Prometheus targets](http://127.0.0.1:9090/targets) | The cinema target should be up |

Allow the worker and dashboards to finish starting. Check `docker compose ps` and `docker compose logs --tail 50 api worker` if tickets stay pending. Stop with `docker compose down`. Named database and Kafka volumes survive this command. The standby takes a fresh copy on startup.

## Languages

Choose **English**, **Русский** or **Қазақша** in the header or booking dialog. English is the default. The language preference is stored in a cookie for one year. Changing the language keeps the selected show, seats and hold deadline intact.

## Try a booking

Open a second private browser window on the same show. Hold a seat in the first window and watch the second map update. Preview the screen, choose **Change seats**, pick a replacement and save. The five-minute deadline stays fixed. Choose **Pay · Demo**, then reload and open **My tickets**. No money changes hands.

## Participants

The focus areas below summarize changes recorded under each GitHub account. Both participants should be able to explain the full booking path.

| Participant | GitHub | Focus areas in the repository |
| --- | --- | --- |
| Kadylbek Beknazar | [Bekw69](https://github.com/Bekw69) | Initial architecture, PostgreSQL catalogue, concurrency safeguards, monitoring and load tests |
| Pulatova Ayazhan | [ayazhan222](https://github.com/ayazhan222) | Booking and Kafka flow, web interface, 3D preview, container setup and project guide |

## Engineering guide

- [Architecture and data flow](docs/architecture.md) covers Java 21, Spring Boot, jOOQ, Flyway, PostgreSQL, Kafka, Next.js and Three.js.
- [Booking invariants](docs/booking-flow.md) and the [API contract](docs/api.md) explain ownership, retries and seat replacement.
- [Defense walkthrough](docs/defense.md) includes reproducible checks and questions for both presenters.
- [Load measurements](docs/load.md) record latency, contention and saturation.
- [Requirements map](docs/requirements-audit.md), [backend guide](docs/learning/01-backend.md) and [remaining work](docs/roadmap.md) describe evidence and boundaries.

This is a local teaching deployment. Loopback ports, guest sessions, a shared database and one Kafka broker are deliberate constraints. The standby supports reporting and does not promote itself. The hall geometry is approximate.
