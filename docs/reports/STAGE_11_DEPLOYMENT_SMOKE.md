# Stage 11 Deployment Artefacts and Compose Smoke Test

- Date: 2026-12-04
- Scope: container images, local staging topology, and end-to-end smoke evidence
- Environment: local Windows host, Docker 29.9.3, Node 26, PostgreSQL 18 Alpine
- Result: images build and the full stack passes a local smoke test; no real
  environment was deployed

This closes the "no artefact exists" gap from the handover package. It does not
create staging or production infrastructure, DNS, TLS, or managed backups.

## Artefacts

- `Dockerfile` builds three targets from one context: `web`, `api`, `worker`.
  Each uses `pnpm deploy --prod`, runs as the `node` user, and excludes source,
  tests, local `var`, and `.env` files.
- `deploy/compose/staging.compose.yml` runs PostgreSQL 18, a one-shot migration
  service, the API, the web app, and the worker on one host.
- `deploy/compose/README.md` documents secrets, account bootstrap, platform role
  granting, operations, and teardown.
- `.dockerignore` keeps the build context small and excludes secrets.

## Defects found and fixed

1. **Undeclared `express` dependency.** `app.setup.ts` imports `express`, but it
   resolved only through hoisting. The deployed API crashed with
   `Cannot find module 'express'`. Added `express@5.2.1` as a direct dependency.
2. **Turbopack hashed external ids.** The web image built but the server failed
   with `Cannot find module '@node-rs/argon2-f3d0e0d933eef867'` and
   `pg-ad45e98bb7b7a165`. Next 16.5's Turbopack build emits external package ids
   with a content hash that the deployed server cannot resolve. The build now
   normalizes those suffixes after `next build`, and `serverExternalPackages`
   remains unset.
3. **PostgreSQL 18 volume path.** Mounting `pgdata` at
   `/var/lib/postgresql/data` makes the 18 image refuse to start. The compose
   volume now mounts `/var/lib/postgresql`.

## Build evidence

```text
docker build --target api    -> success
docker build --target web    -> success
docker build --target worker -> success
```

Each image completed `pnpm deploy --prod` and its assertion checks
(`dist/main.js`, `.next`, migrations, scripts).

## Compose smoke evidence

| Check | Result |
|---|---|
| Migrations | 001–013 applied |
| `GET http://localhost:8080/` | 200 |
| Response CSP | enforcing, per-request nonce, `report-uri /api/csp-report` |
| `GET /api/v1/health/ready` | 200, `database: ok` |
| `GET /api/v1/metrics` without token | 401 |
| `GET /api/v1/metrics` with bearer token | 200 with `kuroha_http_requests_total` |
| Sign-up | 200, Argon2id hashing works |
| Email verification | manual SQL bootstrap for this HTTP-only topology |
| Sign-in | 200, `__Secure-better-auth.session_token` issued |
| `GET /api/v1/users/me` | 200 |
| `POST /api/v1/wikis` | 201 |
| `POST /api/v1/feedback` | 201 |
| Platform overview without TOTP | 403 `PLATFORM_MFA_REQUIRED` |
| `POST /api/v1/wikis` with evil Origin | 403 `CSRF_ORIGIN_REJECTED` |
| `POST /api/csp-report` | 204, JSON `csp.violation` logged |

The API metrics showed both the rejected (401) and successful (201) Wiki write,
confirming that request metrics and status labels record real traffic.

## Limitations

- The topology is HTTP-only and single-host; it is not staging or production.
- There is no TLS terminator, WAF, CDN, object storage, or antivirus.
- No verified email sender is configured; the documented SQL bootstrap is only
  for this disposable local topology.
- Migration and backup schedules are not registered.
- Images are not signed, scanned, or published to a registry.

## Reproduce

```bash
docker build --target api -t kuroha-api:local .
cd deploy/compose
cp .env.staging.example .env
# set POSTGRES_PASSWORD, BETTER_AUTH_SECRET, METRICS_TOKEN
docker compose -f staging.compose.yml up --build -d
curl -fsS http://localhost:8081/api/v1/health/ready
docker compose -f staging.compose.yml down -v
```

See `docs/handover/DEPLOYMENT.md` for the release order and the remaining
external work.
