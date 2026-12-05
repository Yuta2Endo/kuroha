# Managed Services Cutover Runbook

This runbook prepares production for external managed services. Do not execute destructive or data-moving steps without owner confirmation and a verified rollback point.

## 1) Managed PostgreSQL (production)

### Preconditions
- Staging validated on current release.
- Maintenance window agreed; owner confirms data migration scope (fresh prod vs migration).
- Secrets/connection strings stored in secret manager (not in git/chat).

### Cutover checklist
- Provision managed PostgreSQL (same major version family as validated: PostgreSQL 18).
- Create roles: migration/owner role and limited runtime role (`kuroha_app`) equivalent to `docker/postgres/init/01-create-roles.sh`.
- Set env: `DATABASE_URL` (app role), `MIGRATION_DATABASE_URL` (migration role), `DB_AUTO_MIGRATE=false` in runtime.
- Run migrations from trusted operator context.
- Run RLS provisioning/verification (`db:verify-rls` equivalent) and confirm inventory guard passes.
- Point API/worker to managed DB; keep old DB read-only snapshot until smoke passes.
- Smoke: `/api/v1/health/ready`, sign-in, tenant isolation negative checks, uploads/media metadata path, audit write.

### Backup / restore
- Enable automated backups + PITR.
- Define RPO/RTO with owner.
- Perform restore drill to isolated DB and record result in `docs/reports/`.

## 2) Object storage + CDN + AV

### Preconditions
- S3-compatible bucket or provider chosen; CDN policy defined.
- AV scanning path decided (worker/queue) before public media exposure.

### Checklist
- Configure storage env (`STORAGE_*`) and credentials in secret manager.
- Keep uploads private by default; serve via signed/public policy only as intended.
- Run upload/download/delete smoke with tenant isolation.
- Enable AV scan/quarantine flow; confirm infected sample is blocked.
- Verify CDN caching rules do not leak private objects.

## 3) Secrets / rotation

- Move `.env` secrets to secret manager / host secret store.
- Rotate DB, Better Auth, metrics, cursor HMAC secrets per `docs/operations/SECRET_ROTATION.md`.
- Record rotation date/owner (no secret values) in report.

## 4) Email / DNS / TLS

- Configure verified sender (Resend/SMTP) and test verification/reset mail.
- Confirm SPF/DKIM/DMARC.
- Confirm Cloudflare TLS mode and origin cert renewal owner.
- Confirm redirect/canonical policy (`kuroha.org`/`www`).

## 5) Observability / on-call

- Centralize API/web/worker logs.
- Alert on healthcheck failures, 5xx rate, DB readiness, backup failures.
- Define on-call owner and escalation path.

## 6) Release gate

- Run full local gates on release candidate.
- Confirm no secrets in git (`pnpm secret-scan`).
- Owner sign-off for deploy/migration.
- After deploy: smoke + rollback readiness confirmed.
