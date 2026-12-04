# ADR 0011: Enterprise operations and release readiness

- Status: accepted for local Stage 10
- Date: 2026-12-04
- Scope: Stage 10 enterprise operations

## Context

Stages 01–09 produced a working local product with strong tenant, content,
community, and platform controls. Stage 10 must make the system operable:
observability, backups and restore evidence, load-test evidence, CI security
gates, incident runbooks, and a release-readiness review.

There is no production environment, staging deployment, DNS change, or spent
infrastructure budget. This ADR therefore separates **implemented local
capability** from **production readiness**. It does not claim production SLAs,
RPO, or RTO.

## Decisions

### Structured request logs and Prometheus metrics

Every API request emits one JSON line on completion with `event`, `requestId`,
`method`, route pattern, status, and duration. Query strings, cookies, request
bodies, tokens, and article content are not logged. Tests suppress the log line
but still record metrics.

`GET /api/v1/metrics` exposes counters and a latency histogram by method, route,
and status, plus process uptime and memory gauges. The route is no-store. When
`METRICS_TOKEN` is set, the endpoint requires `Authorization: Bearer <token>`.
Non-local environments must set it.

### Readiness is separate from liveness

`GET /api/v1/health` remains a cheap liveness response. `GET
/api/v1/health/ready` performs `select 1` and returns 503 with
`{status:"error",checks:{database:"error"}}` when the database is unavailable.
Load balancers should use readiness; process supervisors should use liveness.

### Backups are custom-format dumps and restores are guarded

`db:backup` writes a compressed custom-format `pg_dump` under
`apps/api/var/backups` and prints the file path and size. It supports local
PostgreSQL tools and a Docker-hosted server. `db:restore` refuses a target
database whose name does not contain `_restore` or `_drill` unless
`RESTORE_ALLOW=1`.

`db:drill` creates a disposable database, dumps the source, restores it, compares
migration, Wiki, and user counts, verifies the audit chain, prints JSON evidence,
and drops the target. Backup success is not accepted without a restore drill.

### Load tests are evidence, not capacity promises

`pnpm load:test` runs a bounded, dependency-free concurrent HTTP test and reports
requests per second, error rate, and p50/p95/p99 latency. Default thresholds are
5% errors and 1,000 ms p95. Results are committed with the environment and
workload. Local loopback numbers are explicitly not production capacity.

### CI blocks on quality, dependency, and secret checks

CI runs install, migrations, format, lint, typecheck, production dependency
audit (`high` and above), repository secret scan, unit tests, API tests, build,
and Playwright. Dependabot proposes weekly npm and GitHub Actions updates. A
failed required check blocks release.

### Release readiness is a human review

The gate is a signed release-readiness review covering quality, security, data
recovery, observability, incident procedures, and known blockers. Automation
produces evidence; it does not approve a release.

## Consequences

- Operability is testable locally without pretending a production deployment
  exists.
- Metrics are opt-in protected but still public in local development.
- Restore drills are reproducible and produce comparable counts.
- Capacity numbers are transparent about their environment.
- Production still needs MFA, RLS, managed backups with approved RPO/RTO, TLS
  automation, object storage, antivirus, and a real staging environment.

## Follow-ups

- Add staging deployment, secret management, and managed backup scheduling.
- Add trace propagation across web, API, and worker.
- Add alert rules for error rate, p95, readiness, audit-chain failure, and
  break-glass use.
- Add queue and worker metrics when a real queue exists.
- Replace local media storage with versioned object storage.
- Run the realistic mixed load test against staging and record approved capacity
  thresholds.
