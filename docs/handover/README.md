# KUROHA Handover Package

- Prepared: 2026-12-04
- Repository state: branch `stage-11-beta`, commit `373ce9a`
- Status: local implementation only; no staging or production environment exists
- Audience: an external infrastructure, security, or operations team taking over
  deployment and launch readiness

## What this package is

A working description of what exists in the repository, what must be built around
it, and the evidence required before public launch. It is not a deployment guide
for an environment that already exists, because none does.

Nothing here claims managed backups, TLS, object storage, staging, monitoring
retention, an on-call rotation, or a completed security audit. Those are owner
decisions and external work, listed in `OWNER_DECISIONS.md` and
`ACCEPTANCE_CHECKLIST.md`.

## Read in this order

| # | Document | Use |
|---|---|---|
| 1 | [`ARCHITECTURE.md`](ARCHITECTURE.md) | Components, request flows, data, failure modes |
| 2 | [`ENVIRONMENTS.md`](ENVIRONMENTS.md) | Proposed staging/production topology, DNS and TLS |
| 3 | [`CONFIGURATION.md`](CONFIGURATION.md) | Every environment variable, secret, and validation rule |
| 4 | [`DEPLOYMENT.md`](DEPLOYMENT.md) | Build artefacts, release order, migrations, smoke tests, rollback |
| 5 | [`BACKUP_RESTORE.md`](BACKUP_RESTORE.md) | Backup tooling, proposed RPO/RTO, restore drill |
| 6 | [`OBSERVABILITY.md`](OBSERVABILITY.md) | Logs, metrics, alert rules, dashboards, audit verification |
| 7 | [`SECURITY.md`](SECURITY.md) | Implemented controls, pentest scope, residual risk |
| 8 | [`ACCEPTANCE_CHECKLIST.md`](ACCEPTANCE_CHECKLIST.md) | Launch blockers and required evidence |
| 9 | [`OWNER_DECISIONS.md`](OWNER_DECISIONS.md) | Decisions only the owner can make |

## Source-of-truth documents

The handover summarises; these remain authoritative:

- `docs/adr/` - architecture decisions 0001-0013.
- `docs/RELEASE_READINESS.md` - current gate and blockers.
- `docs/operations/EXTERNAL_BLOCKERS.md` - owner-action register.
- `docs/operations/BACKUP_POLICY.md` - proposed backup policy.
- `docs/security/RLS_DESIGN.md` - staged row-level-security design.
- `docs/security/STAGE_11_SECURITY_REVIEW.md` - internal security review.
- `docs/ACCESSIBILITY_AUDIT.md` - automated and manual accessibility coverage.
- `docs/runbooks/` - incident and recovery procedures.

## Repository map

```
apps/web      Next.js 16.5 portal, account, Wiki UI, Better Auth host
apps/api      NestJS 11 API under /api/v1
apps/worker   heartbeat worker process
packages/     contracts (zod/types), config (brand/nav), ui (components)
deploy/       observability/alerts.yml only; no IaC or container images
scripts/      secret scan, load test
docs/         product, architecture, operations, security, reports
```

## Local verification before handover

```bash
pnpm install
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:api
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm security:secrets
pnpm audit:prod
```

Latest local results are recorded in `docs/reports/STAGE_11_BLOCKER_CLOSURE.md`.

## Ground rules for the receiving team

1. Treat this repository as the product specification, not as a deployed system.
2. Do not expose a staging or production environment until the security and data
   recovery items in `ACCEPTANCE_CHECKLIST.md` have evidence.
3. Use a non-owner database role for the API in any shared environment. The
   local setup uses `kuroha_app` at runtime and keeps owner credentials only in
   `MIGRATION_DATABASE_URL` for migrations, backups, and restore drills.
4. Keep the web app and API reachable from each other: the API validates sessions
   by calling the web app's Better Auth endpoint.
5. Do not enable `AUTH_DEV_EXPOSE_TOKENS` outside local development.
