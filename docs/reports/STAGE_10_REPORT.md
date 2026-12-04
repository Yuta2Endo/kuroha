# Stage 10 Report: Enterprise Operations

- Date: 2026-12-04
- Branch: `stage-10-enterprise-ops`
- Scope: CI/CD hardening, observability, backups and restore drills, load
  testing, capacity evidence, incident runbooks, and release readiness
- Gate: release readiness review

## 1. Scope and non-goals

Completed:

- Structured JSON request logging with request IDs, route patterns, status, and
  duration; no bodies, cookies, query strings, or content.
- Prometheus metrics for request counts, latency histograms, process uptime, and
  memory, with optional bearer-token protection.
- Separate liveness and database readiness endpoints.
- Backup, guarded restore, and automated restore-drill tooling.
- Restore drill against PostgreSQL 18 with count and audit-chain verification.
- Reproducible load-test tooling and two recorded local runs.
- CI dependency audit and repository secret scan; Dependabot configuration.
- Incident runbooks and a release-readiness checklist.
- ADR 0011 documenting the operational decisions and limits.

Not in scope:

- Production or staging deployment, DNS, TLS issuance, or production data.
- Managed backup schedules, RPO/RTO approval, or production restore timing.
- MFA, RLS, production antivirus, object storage, or a security review.
- Queue implementation or worker job metrics.
- Fabricated production capacity or availability claims.

## 2. Observability

- `httpObservabilityMiddleware` emits one JSON line per completed request:
  `event`, `requestId`, `method`, route pattern, status, and `durationMs`.
- Metrics are recorded even when logs are suppressed in tests.
- `GET /api/v1/metrics` returns Prometheus text with:
  - `kuroha_http_requests_total`;
  - `kuroha_http_request_duration_seconds` histogram;
  - `kuroha_process_uptime_seconds`;
  - `kuroha_process_resident_memory_bytes`;
  - `kuroha_process_heap_used_bytes`.
- `METRICS_TOKEN` enables `Authorization: Bearer` protection. The endpoint is
  no-store and returns 401 with `METRICS_UNAUTHORIZED` when protected.
- `GET /api/v1/health` is liveness. `GET /api/v1/health/ready` executes
  `select 1`, returns 200 on success, and 503 with a structured readiness body on
  database failure.

## 3. Backups and restore

- `pnpm --filter @kuroha/api db:backup` writes a compressed custom-format dump,
  prints the path and byte size, and supports local PostgreSQL tools or a Docker
  container.
- `db:restore` requires `RESTORE_DATABASE_URL` and refuses targets without
  `_restore` or `_drill` unless `RESTORE_ALLOW=1`.
- `db:drill` creates a disposable database, dumps the source, restores it,
  compares migration/Wiki/user counts, verifies `audit_verify_chain()`, prints
  JSON evidence, and drops the target unless kept.
- The recorded drill preserved 10 migrations, 1 Wiki, 1 user, and a valid audit
  chain. Backup size was 120,205 bytes.
- Evidence: `docs/reports/STAGE_10_RESTORE_DRILL.md`.

## 4. Load testing and capacity

- `pnpm load:test` runs a bounded concurrent HTTP workload with configurable
  base URL, duration, concurrency, paths, timeout, and thresholds.
- Default gate: error rate <= 5% and p95 <= 1,000 ms.
- Recorded local run 1 (mixed health/public/search): 39,298 requests, 0 errors,
  3,927.84 req/s, p95 11.29 ms.
- Recorded local run 2 (read mix without liveness): 36,318 requests, 0 errors,
  3,629.99 req/s, p95 10.53 ms.
- Both runs are loopback microbenchmarks on a single local API process. They are
  not production capacity. Evidence: `docs/reports/STAGE_10_CAPACITY_REPORT.md`
  and the two JSON files under `docs/reports/`.

## 5. CI/CD and supply chain

- CI still runs install, migrations, format, lint, typecheck, unit tests, API
  tests, build, and Playwright.
- Added `pnpm audit --prod --audit-level high` and `pnpm security:secrets` as
  required CI steps.
- Added `security:secrets`, `audit:prod`, and `load:test` root scripts.
- Added weekly Dependabot updates for npm and GitHub Actions.
- No deployment job was added because no remote, staging target, cloud account,
  or owner-approved production environment exists.

## 6. Runbooks and release review

Runbooks added under `docs/runbooks/`:

- database restore;
- compromised account;
- leaked secret;
- tenant suspension;
- domain verification/TLS failure;
- search index rebuild;
- queue poison;
- incident communication;
- rollback and forward fix.

`docs/RELEASE_READINESS.md` records the local gate as **local evidence complete;
production release not approved**, with explicit production blockers.

## 7. Tests

- New readiness and metrics assertions in `apps/api/test/health.e2e-spec.ts`.
- New `apps/api/test/observability.e2e-spec.ts` verifies that a configured
  `METRICS_TOKEN` blocks unauthenticated metrics access and allows the bearer
  token.
- Existing API, unit, build, and Playwright suites continue to run.
- Playwright now always starts dedicated API and web servers against
  `kuroha_test` instead of reusing a developer's running server. Reuse could
  point the API at the development database and produce misleading failures
  (for example a foreign-key error on Wiki creation).

## 8. Verification

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean (Next Pages-directory warning only) |
| `pnpm typecheck` | all 7 workspace projects pass |
| `pnpm test` | 5 files / 16 tests pass |
| `pnpm test:api` | 7 suites / 31 tests pass |
| `pnpm audit --prod --audit-level high` | passes; 5 moderate advisories remain |
| `pnpm security:secrets` | passes for 341 tracked files |
| `pnpm build` | Next.js 43 routes; API and worker compile |
| `pnpm test:e2e` | 33 passed, 1 intentionally skipped |
| `pnpm --filter @kuroha/api db:drill` | counts match; audit valid |
| `pnpm load:test` | two runs pass configured thresholds |

## 9. Limitations and follow-ups

- No production/staging deployment, managed backups, RPO/RTO approval, or
  production restore timing.
- No MFA, RLS, production antivirus, object storage, TLS automation, or verified
  production email sender.
- Metrics are process-local; scaling out requires a shared scrape target per
  instance and alerting.
- The load test is a loopback API microbenchmark, not a realistic production
  workload.
- No distributed tracing, dashboards, alert rules, or on-call rotation.
- No queue exists; the queue-poison runbook is preparatory.
- Dependency audit reports five moderate advisories; high/critical is the CI
  threshold.

## 10. Gate checklist

- [x] Quality gates pass locally and are represented in CI.
- [x] Dependency audit and repository secret scan are required CI steps.
- [x] Structured logs, metrics, and readiness checks are implemented and tested.
- [x] Backup and guarded restore tooling exists.
- [x] A restore drill preserved counts and audit-chain validity.
- [x] Load-test tooling and recorded local evidence exist.
- [x] Capacity claims are explicitly limited to the measured local environment.
- [x] Required incident runbooks exist.
- [x] Release-readiness review records production blockers and decision.
- [x] No deployment, DNS change, production migration, or push was performed.

## 11. Next step

Stage 11 has not started. Await owner review of the Stage 10 release-readiness
review and approval before proceeding.
