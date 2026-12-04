# Backup and Recovery Policy (proposed)

- Status: proposal for owner approval
- Date: 2026-12-04
- Scope: KUROHA PostgreSQL database and uploaded media
- Related: `docs/runbooks/database-restore.md`,
  `docs/reports/STAGE_10_RESTORE_DRILL.md`

This policy is **not approved** and has not been validated against a production
dataset. It records a concrete proposal so the owner can accept, change, or
reject the numbers. Until approval, KUROHA has local backup tooling but no
production recovery commitment.

## Current local capability

- `pnpm --filter @kuroha/api db:backup` writes a compressed custom-format
  `pg_dump` under `apps/api/var/backups`, or uses a Docker-hosted server.
- `db:restore` refuses targets that do not contain `_restore` or `_drill` unless
  `RESTORE_ALLOW=1`.
- `db:drill` creates a disposable database, restores a dump, compares migration,
  Wiki, and user counts, verifies the audit chain, then drops the target.
- The last local drill preserved 10 migrations, 1 Wiki, 1 user, and a valid audit
  chain from a 120,205-byte dump.
- Media files live on the local filesystem and are **not** included in database
  backups. There is no object storage or media backup yet.

## Proposed objectives

| Objective | Proposal | Notes |
|---|---|---|
| Recovery point objective (RPO) | 24 hours | Daily full backup; up to one day of writes may be lost |
| Recovery time objective (RTO) | 4 hours | Restore database, verify readiness, resume traffic |
| Backup frequency | Daily full, plus a dump before every migration | Migration dumps are kept 7 days |
| Retention | 7 daily, 4 weekly, 6 monthly | Owner and legal must confirm |
| Off-site copies | Required | Encrypted, in a different provider region |
| Restore verification | Monthly drill | Plus a production-sized drill before launch |

These numbers are placeholders. A 24-hour RPO is only acceptable if the owner
accepts losing a day of content. If not, continuous WAL archiving or a managed
provider with point-in-time recovery is required.

## Required production properties

1. **Managed or automated scheduling.** A scheduler runs the dump daily and
   alerts on failure. A backup that silently stops is worse than none.
2. **Encryption at rest and in transit.** The custom dump format is not
   encrypted by itself. Use provider encryption plus an encrypted artifact, or
   wrap the dump with an approved tool before upload.
3. **Off-site and immutable storage.** Store copies in versioned object storage
   with retention lock or a separate account. Ransomware and credential theft
   must not be able to delete both the database and every backup.
4. **Access control.** Only the backup job and named responders can read
   artifacts. Restores require the runbook and a second person for production.
5. **Media coverage.** Database dumps do not include uploaded files. Object
   storage versioning or a separate media backup is mandatory before launch.
6. **Monitoring.** Alert when the last successful backup is older than the RPO,
   and when a restore drill fails.

## Restore procedure

Follow `docs/runbooks/database-restore.md`. In summary:

1. Declare an incident and stop writes if data integrity is at risk.
2. Identify the newest backup that meets the RPO.
3. Restore into a disposable database first and verify counts and the audit
   chain.
4. Only then restore the production target, with approval.
5. Verify readiness, a smoke request, and the audit chain before reopening
   writes.
6. Record the actual restore duration; it is the only valid RTO evidence.

## Open decisions

- Accept or change the proposed RPO/RTO.
- Choose the managed database or self-managed backup scheduler.
- Approve retention and legal hold requirements.
- Approve encryption tooling and key ownership.
- Fund object storage for database and media backups.
- Name the responder authorized to approve a production restore.
