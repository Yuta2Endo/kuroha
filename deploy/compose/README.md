# Local staging compose

This directory holds a **local, single-host staging topology** built from the
same Dockerfile targets used for a real deployment. It is for smoke-testing
release artefacts before handing them to an infrastructure team.

It is not a production deployment:

- no TLS terminator and no HTTPS;
- no managed database, no PITR, no off-site backups;
- no object storage, no antivirus, no CDN;
- no paging, no on-call, no external alerting;
- everything runs on one Docker host with named volumes.

Do not put real user data in it. `docker compose down -v` deletes the database
and media volumes.

## Prerequisites

- Docker Engine 29 or newer with Compose v2.
- About 4 GB of free memory for the build.
- The repository checkout at the commit being tested.

## Configure

```bash
cd deploy/compose
cp .env.staging.example .env
```

Generate real local values instead of the placeholders:

```bash
openssl rand -base64 32   # POSTGRES_PASSWORD
openssl rand -base64 32   # KUROHA_APP_PASSWORD
openssl rand -base64 48   # BETTER_AUTH_SECRET (at least 32 characters)
openssl rand -base64 24   # METRICS_TOKEN (at least 16 characters)
```

Edit `.env` and paste them. `.env` is ignored by git.

## Build and start

```bash
docker compose -f staging.compose.yml up --build -d
```

This builds three runtime images (`web`, `api`, `worker`) from the root
`Dockerfile`, starts PostgreSQL 18, runs migrations as the database owner,
provisions the non-owner `kuroha_app` runtime role and table grants, then starts
the API, web, and worker. The API and web connect as `kuroha_app` so the RLS role
split is exercised locally.

Check status and logs:

```bash
docker compose -f staging.compose.yml ps
docker compose -f staging.compose.yml logs -f api
```

## URLs

| Surface | URL |
|---|---|
| Web | <http://localhost:8080> |
| API readiness | <http://localhost:8081/api/v1/health/ready> |
| API metrics | <http://localhost:8081/api/v1/metrics> |
| PostgreSQL | internal only, not published |

Metrics require the bearer token from `.env`:

```bash
curl -H "Authorization: Bearer $METRICS_TOKEN" \
  http://localhost:8081/api/v1/metrics
```

## Create the first account

Registration works, but this topology has no verified email sender, so no
verification link is delivered. For a local smoke test, register through the
web UI and then mark the account verified directly:

```bash
docker compose -f staging.compose.yml exec postgres \
  psql -U kuroha -d kuroha \
  -c "update \"user\" set \"emailVerified\" = true where email = 'you@example.test';"
```

Sign in at <http://localhost:8080/login>.

If you have a real Resend key, set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in
the `web` service environment and use the normal verification email instead.

## Grant platform access

Platform administration requires a platform role. After the account exists:

```bash
docker compose -f staging.compose.yml exec api \
  node scripts/grant-platform-role.mjs you@example.test platform_admin
```

The same script accepts `support` or `auditor`, and `--revoke`.

Because the compose file sets `REQUIRE_PLATFORM_MFA=true` and
`REQUIRE_WIKI_OWNER_MFA=true`, privileged actions return
`PLATFORM_MFA_REQUIRED` or `WIKI_MFA_REQUIRED` until the account enrols TOTP at
<http://localhost:8080/account>.

## Migrations and RLS roles

The `migrate` service applies `apps/api/db/migrations` transactionally as the
database owner and exits. The `provision-rls` service then creates or updates
the non-owner runtime roles (`kuroha_app`, `kuroha_migrator`) and grants the
table privileges the API needs. On a later release:

```bash
docker compose -f staging.compose.yml run --rm migrate
docker compose -f staging.compose.yml run --rm provision-rls
```

Do not edit applied migration files. Add a new numbered migration. If a migration
adds a public table, update `apps/api/scripts/rls-inventory.mjs` and run
`db:verify-rls` before release.

## Common operations

```bash
# API logs (structured JSON request lines)
docker compose -f staging.compose.yml logs -f api

# Database backup into the API container's var/backups
docker compose -f staging.compose.yml exec api \
  env BACKUP_DIR=/app/var/backups node scripts/backup-db.mjs

# Audit-chain verification
docker compose -f staging.compose.yml exec api node scripts/verify-audit-chain.mjs

# Tear down and delete all local data
docker compose -f staging.compose.yml down -v
```

## Known limitations of this topology

- Cookies are `Secure` because `NODE_ENV=production`; browsers accept them on
  `http://localhost`, but this will not work on a plain-HTTP remote host.
- The web container renders server-side requests through `API_INTERNAL_URL`;
  the browser talks to the API through `NEXT_PUBLIC_API_BASE_URL`.
- The API and web share one PostgreSQL instance and one media volume.
- The API and web connect as `kuroha_app`; migrations and role provisioning use
  the owner connection. This matches the RLS design but is not a production
  secret-manager setup.
- Media files live in a Docker volume, not object storage.
- There is no TLS, WAF, CDN, or rate limiting at the edge.
- The worker is a heartbeat process; it does not process a queue yet.

For a real staging or production environment, follow
`docs/handover/ENVIRONMENTS.md`, `docs/handover/DEPLOYMENT.md`, and
`docs/handover/ACCEPTANCE_CHECKLIST.md`.
