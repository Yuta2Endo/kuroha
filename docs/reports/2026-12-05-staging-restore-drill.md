# Restore Drill Report (staging rehearsal)

- Date (UTC): 2026-12-05
- Operator: agent (automated via SSH)
- Owner sign-off: pending

## Source
- Environment: staging
- Database/provider: local PostgreSQL 18 Docker container (`kuroha-staging-postgres-1` on VPS2)
- Source point-in-time / backup id: live staging DB dump at drill time (`pg_dump --format=custom --no-owner --no-privileges`)
- Source DB identifier (no secrets): `kuroha`

## Restore target
- Isolated restore target (new DB/instance): `kuroha_restore_drill` (same container, isolated DB)
- Restore method: pg_dump/pg_restore
- Start time (UTC): ~2026-12-05T11:35:00Z
- End time (UTC): ~2026-12-05T11:35:30Z

## Validation
- Migrations count matches: yes (`25` / `25`)
- Wiki/user counts match (if applicable): yes (`wikis 0/0`, `users 0/0`; fresh staging)
- `audit_verify_chain()` valid: yes (`t` / `t`)
- Read-only app smoke: not run (DB-level drill only)
- Media metadata/read smoke: not run
- Tenant isolation negative check: not run

## Metrics
- RPO target / actual: not defined (local rehearsal)
- RTO target / actual: not defined; restore+verify completed within ~30s for empty/small DB

## Result
- PASS (rehearsal)
- Notes: This validates dump/restore mechanics and audit chain on local staging only. It does **not** satisfy managed-DB PITR/restore drill requirement. A real drill must be performed on the managed PostgreSQL provider (PITR/snapshot restore to isolated target) with owner-defined RPO/RTO.
- Follow-up actions: provision managed PostgreSQL, enable PITR/backups, repeat drill on managed target, record RPO/RTO evidence.
