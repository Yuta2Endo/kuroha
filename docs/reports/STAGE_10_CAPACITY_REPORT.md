# Stage 10 Capacity Report

- Date: 2026-12-04
- Environment: local Windows host, Node.js 26.13.0, pnpm 12.16.1
- Database: PostgreSQL 18.7 in Docker (`postgres:18-alpine`), localhost
- API: `tsx watch src/main.ts`, single process, port 3001
- Client: `scripts/load-test.mjs`, `fetch`, loopback network
- Workload: 25 concurrent workers, 10 seconds per run
- Thresholds: error rate <= 5%, p95 <= 1,000 ms

## Run 1: mixed health, public flags, public search

Paths: `/health`, `/health/ready`, `/public/features`, `/public/search?q=anime`

| Metric | Result |
|---|---:|
| Requests | 39,298 |
| Errors | 0 |
| Error rate | 0% |
| Requests/sec | 3,927.84 |
| p50 | 6.05 ms |
| p95 | 11.29 ms |
| p99 | 13.30 ms |
| Max | 73.56 ms |

Raw evidence: `docs/reports/STAGE_10_LOAD_TEST.json`.

## Run 2: read mix without liveness

Paths: `/public/search?q=anime`, `/public/features`, `/health/ready`

| Metric | Result |
|---|---:|
| Requests | 36,318 |
| Errors | 0 |
| Error rate | 0% |
| Requests/sec | 3,629.99 |
| p50 | 5.79 ms |
| p95 | 10.53 ms |
| p99 | 11.67 ms |
| Max | 56.07 ms |

Raw evidence: `docs/reports/STAGE_10_LOAD_TEST_READ_MIX.json`.

## Interpretation

These are **loopback microbenchmark** results from a single local API process and
a local database. They show that the health, readiness, public feature, and public
search paths return consistently under this smoke workload. They do **not**
establish production capacity.

The mix is intentionally light: no TLS, no authenticated writes, no media upload,
no Markdown rendering, no moderation, no email, and no cross-region database
latency. Health and readiness are cheaper than realistic tenant traffic and
dominated the first run.

Production capacity must be measured against a staging deployment with a
production-like database size, realistic read/write ratios, TLS termination,
multiple API instances, and the actual media/search backends. Approved capacity
thresholds and RPO/RTO remain owner decisions.

## Reproduce

```bash
pnpm --filter @kuroha/api dev
LOAD_BASE_URL=http://localhost:3001/api/v1 \
LOAD_DURATION_SECONDS=10 \
LOAD_CONCURRENCY=25 \
LOAD_PATHS='/public/search?q=anime,/public/features,/health/ready' \
pnpm load:test
```
