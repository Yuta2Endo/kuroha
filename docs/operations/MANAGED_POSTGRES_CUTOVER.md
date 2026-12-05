# Managed PostgreSQL Cutover + Restore Drill (KUROHA)

Status: **not executed** (owner/external access required). This document is the execution checklist.

## Current state (facts)
- Prod DB is local PostgreSQL 18 on VPS1 (`185.175.156.196`), fresh (no production data migration required unless owner decides otherwise).
- Staging DB is local PostgreSQL 18 on VPS2 (`82.147.89.193`).
- App uses `DATABASE_URL` (runtime, non-owner `kuroha_app`) and `MIGRATION_DATABASE_URL` (owner) per `deploy/compose/staging.compose.yml` and `.env.example`.
- RLS is mandatory; provisioning/verification scripts exist: `apps/api/scripts/provision-rls-roles.mjs`, `apps/api/scripts/migrate.mjs`.
- Backup/restore scripts exist: `apps/api/scripts/backup-db.mjs`, `restore-db.mjs`, `restore-drill.mjs`. Runbook: `docs/runbooks/database-restore.md`.

## Decision needed (owner)
- Provider (managed PostgreSQL 18 compatible), region, HA tier.
- RPO / RTO targets.
- Migration scope: **fresh start** (recommended given current prod is fresh) or migrate existing data.
- Maintenance window and rollback owner.

## Provisioning
- Create managed PostgreSQL 18 instance with automated backups + PITR enabled.
- Create DB `kuroha` (or agreed name).
- Create roles equivalent to local init:
  - owner role for migrations/admin (`kuroha`/owner equivalent) -> `MIGRATION_DATABASE_URL`
  - runtime role `kuroha_app` (NO superuser/NO bypass RLS) -> `DATABASE_URL`
- Store connection strings in secret manager / VPS root-only env (never git/chat).

## Cutover (fresh-prod path)
1. Confirm staging release is the target commit and gates pass.
2. Put prod in maintenance (optional but preferred): stop web/api writes or show maintenance.
3. Set prod `.env` (VPS1 `/opt/kuroha/deploy/compose/.env`):
   - `DATABASE_URL=postgresql://kuroha_app:<secret>@<managed-host>:5432/kuroha`
   - `MIGRATION_DATABASE_URL=postgresql://<owner>:<secret>@<managed-host>:5432/kuroha`
4. Run migrations (owner):
   - `docker compose -f staging.compose.yml -f docker-compose.override.yml run --rm migrate`
5. Provision/verify RLS:
   - `docker compose -f staging.compose.yml -f docker-compose.override.yml run --rm provision-rls`
   - run `pnpm --filter @kuroha/api db:verify-rls` equivalent / existing verification command used by ops.
6. Recreate api/web/worker:
   - `docker compose -f staging.compose.yml -f docker-compose.override.yml up -d --no-build api web worker`
7. Smoke:
   - `GET /api/v1/health/ready` ok
   - sign-in
   - tenant isolation negative checks
   - media upload/download/delete (R2)
   - audit write path
8. Keep old local DB stopped but intact for rollback window; do not delete until owner sign-off.

## Restore drill (required before relying on backups)
- Run on an isolated restore DB (never on live DB).
- For Docker/local drill:
  - `PG_DOCKER_CONTAINER=kuroha-postgres DRILL_DATABASE_URL=<source> RESTORE_DRILL_DATABASE=kuroha_restore_drill pnpm --filter @kuroha/api db:drill`
- For managed provider:
  - restore PITR/snapshot to a new isolated DB instance/database
  - run app read-only smoke against restored DB
  - verify counts/migrations and `select * from audit_verify_chain()` returns valid
  - record RPO/RTO and evidence in `docs/reports/`.

## Evidence to record (no secrets)
- provider/instance class/region/HA
- backup schedule + PITR window
- RPO/RTO target vs measured
- drill timestamp, source point, restore target, validation result
- owner sign-off

## Rollback
- Point `DATABASE_URL`/`MIGRATION_DATABASE_URL` back to previous DB, recreate services.
- Keep failed restore target for investigation.
