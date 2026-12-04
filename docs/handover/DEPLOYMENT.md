# Deployment

- Current reality: no container images, infrastructure-as-code, or deployment job
  exists in the repository
- This document specifies what the receiving team must build and the order of a
  release

## What exists

| Item | Path | Notes |
|---|---|---|
| Web build | `apps/web/.next` | `pnpm --filter @kuroha/web build` |
| API build | `apps/api/dist` | `pnpm --filter @kuroha/api build` |
| Worker build | `apps/worker/dist` | `pnpm --filter @kuroha/worker build` |
| Shared packages | `packages/*/dist` | Built before apps |
| Migrations | `apps/api/db/migrations` | Forward-only SQL |
| Alert rules | `deploy/observability/alerts.yml` | Prometheus format |
| No Dockerfile | - | Must be produced |
| No Terraform/Pulumi | - | Must be produced |
| No deploy job | `.github/workflows/ci.yml` | CI verifies only |

## Artefacts to produce

Recommended: three images from one build context.

- **web**: Node 26, runs `next start --port 3000`, needs `.next`, `public`, and
  runtime public env values.
- **api**: Node 26, runs `node dist/main.js` from `apps/api`, needs `dist` and the
  migration directory (or run migrations from a separate job image).
- **worker**: Node 26, runs `node dist/main.js` from `apps/worker`.

Only the API needs the media volume. The web media route proxies to the API's
`/public/wikis/:slug/media/:assetId` endpoint and streams the response, so the
web container needs network access to the API rather than filesystem access.
Replace local storage with object storage before scaling beyond one API host
with a persistent volume.

## Release order

1. **Pre-flight**
   - Confirm the target environment health and current version.
   - Take a database backup and verify the file exists and is non-zero.
   - Confirm secrets and configuration for the new version.
2. **Migrations**
   - Run `pnpm --filter @kuroha/api db:migrate` once, from `apps/api`.
   - Wait for success; do not start the new API if migrations fail.
   - Migrations are not reversible. Write them backward-compatible with the
     previous application version.
3. **API**
   - Deploy new instances; wait for `/api/v1/health/ready` to return 200.
   - Remove old instances only after readiness passes.
4. **Web**
   - Deploy; verify `/` and `/api/auth/ok` (or the Better Auth health route).
   - Remember `NEXT_PUBLIC_*` changes require a rebuild.
5. **Worker**
   - Deploy; confirm a `worker.started` log line and heartbeats.
6. **Smoke tests**
   - Run the checks below against the deployed environment.
7. **Post-release**
   - Watch error rate, p95 latency, readiness, and memory for at least 30 minutes.
   - Confirm scheduled jobs (backup, audit verify, feedback prune) are registered.

## Smoke tests

Automate these; do not rely on manual clicks alone.

```bash
BASE=https://api.kuroha.org/api/v1
curl -fsS "$BASE/health"
curl -fsS "$BASE/health/ready"
curl -fsS "$BASE/public/features"
curl -fsS "$BASE/public/search?q=test"
curl -fsS -H "Authorization: Bearer $METRICS_TOKEN" "$BASE/metrics" | head
```

Then, with a dedicated staging account:

- register and verify email (check the provider or outbox);
- sign in, enable TOTP, sign out, sign in with TOTP;
- create a Wiki and open it as owner;
- create, publish, and read a page;
- upload an image and load it through the media route;
- post a talk message and file a report;
- submit beta feedback and triage it as platform staff;
- verify the audit chain with `audit:verify`.

## Rollback

- Application rollback: redeploy the previous image digests.
- Database rollback: do **not** run ad-hoc down migrations. Restore from the
  pre-release backup only if the release corrupted data, and accept the RPO loss.
- Prefer a forward fix for schema issues; keep new columns nullable and reads
  backward-compatible for one release.
- Record every rollback in the incident log and the audit trail where relevant.

## Scheduled jobs to register

| Job | Command | Proposed cadence |
|---|---|---|
| Database backup | `pnpm --filter @kuroha/api db:backup` | Daily, plus before each release |
| Restore drill | `pnpm --filter @kuroha/api db:drill` | Quarterly |
| Audit chain verification | `pnpm --filter @kuroha/api audit:verify` | Hourly |
| Feedback pruning | `pnpm --filter @kuroha/api db:prune-feedback` | Weekly |
| Search reindex (if needed) | `pnpm --filter @kuroha/api search:reindex` | On demand |

The repository provides the commands but no scheduler. The receiving team must
run them under the platform scheduler with alerting on failure.

## Pre-flight checklist

- [ ] Secrets injected from a secret manager, not baked into images.
- [ ] `NODE_ENV=production` for web and API.
- [ ] `METRICS_TOKEN` set (at least 16 characters).
- [ ] `REQUIRE_PLATFORM_MFA=true` and `REQUIRE_WIKI_OWNER_MFA=true`.
- [ ] `BETTER_AUTH_SECRET` at least 32 characters and unique per environment.
- [ ] `DATABASE_URL` uses a non-owner application role.
- [ ] Media volume mounted read-write on the API (web proxies media to the API).
- [ ] Reverse proxy forwards `Origin`, `X-Forwarded-Proto`, `X-Forwarded-For`.
- [ ] TLS certificate valid for apex and wildcard.
- [ ] Readiness probe configured, not liveness-only.
- [ ] Logs shipped off-host with retention.
- [ ] Alert rules loaded and routed to a real destination.
- [ ] Backup and audit-verify schedules registered.
