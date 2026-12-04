# Stage 11 Performance Report

- Date: 2026-12-04
- Environment: local Windows host, Node.js 26.13.0, pnpm 12.16.1
- Database: PostgreSQL 18.7 in Docker (`kuroha-postgres`), localhost
- API: `tsx watch src/main.ts`, single process, port 3001
- Client: `scripts/load-test.mjs`, `fetch`, loopback network
- Workload: 25 concurrent workers, 10 seconds
- Thresholds: error rate <= 5%, p95 <= 1,000 ms

## Result

Paths: `/public/search?q=anime`, `/public/features`, `/health/ready`

| Metric | Stage 11 |
|---|---:|
| Requests | 34,360 |
| Errors | 0 |
| Error rate | 0% |
| Requests/sec | 3,434.63 |
| p50 | 6.09 ms |
| p95 | 10.99 ms |
| p99 | 13.22 ms |
| Max | 101.69 ms |

Raw evidence: `docs/reports/STAGE_11_LOAD_TEST_READ_MIX.json`.

### Against the Stage 10 baseline

Stage 10 run 2, same paths, concurrency, and duration:

| Metric | Stage 10 | Stage 11 | Difference |
|---|---:|---:|---:|
| Requests | 36,318 | 34,360 | -5.4% |
| Requests/sec | 3,629.99 | 3,434.63 | -5.4% |
| p50 | 5.79 ms | 6.09 ms | +5.2% |
| p95 | 10.53 ms | 10.99 ms | +4.4% |
| Errors | 0 | 0 | 0 |

The difference is within run-to-run loopback variance and is **not** evidence of
a regression or an improvement. Both runs are single-process microbenchmarks.
No claim about production throughput is made.

## Changes made for performance

### Indexes (`apps/api/db/migrations/012_performance_indexes.sql`)

Added after reviewing query shapes in the audit, notification, membership, and
revision paths:

- `audit_events_created_id_idx (created_at desc, id desc)` - platform audit
  list and keyset-style pagination ordering.
- `audit_events_action_idx (action)` - audit action filter.
- `wiki_memberships_wiki_status_idx (wiki_id, status)` - member lists and
  permission checks scoped by `wiki_id`.
- `notifications_unread_idx (recipient_user_id) where read_at is null` - partial
  index for unread counts and the notification badge.
- `page_revisions_page_number_idx (page_id, revision_number desc)` - latest
  revision and history ordering.

The public read mix exercises none of these paths, so the load number cannot
demonstrate their benefit. They are justified by query shape and by the existing
integration tests, not by a measured public improvement.

### Deliberately not done

- No response caching was added. Public Wiki and page reads are already
  `no-store` for correctness and visibility changes; introducing a cache needs a
  tenant-scoped invalidation design and a staging test.
- No connection-pool or process tuning was changed. The pool is 10 connections
  per process; production sizing depends on the database plan and instance
  count, which do not exist.
- No image or media optimization was added; media delivery is a controlled
  route over local files.
- Session validation still makes one HTTP call to the web auth service per
  request. Caching it risks stale revocation and needs a token design.

## Interpretation and limits

These results show that the health, readiness, public feature, and public search
paths stay under the configured threshold on this host. They do **not**
establish production capacity: the workload has no TLS, authenticated writes,
media upload, Markdown rendering, moderation, email, or cross-region database
latency.

## Reproduce

```bash
pnpm --filter @kuroha/api dev
LOAD_BASE_URL=http://localhost:3001/api/v1 \
LOAD_DURATION_SECONDS=10 \
LOAD_CONCURRENCY=25 \
LOAD_PATHS='/public/search?q=anime,/public/features,/health/ready' \
LOAD_REPORT_PATH=docs/reports/STAGE_11_LOAD_TEST_READ_MIX.json \
pnpm load:test
```

Run against staging with production-like data before approving capacity.
