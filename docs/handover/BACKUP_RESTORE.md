# Backup and Restore

- Current reality: scripts exist and a local drill passed; no production backup
  schedule, encryption, or off-site copy exists
- Policy proposal: `docs/operations/BACKUP_POLICY.md` (not approved)

## Tooling

| Script | Command | Purpose |
|---|---|---|
| `apps/api/scripts/backup-db.mjs` | `pnpm --filter @kuroha/api db:backup` | Custom-format compressed `pg_dump` |
| `apps/api/scripts/restore-db.mjs` | `pnpm --filter @kuroha/api db:restore` | Guarded restore into a disposable database |
| `apps/api/scripts/restore-drill.mjs` | `pnpm --filter @kuroha/api db:drill` | Create, restore, verify, drop |

Relevant variables:

- `BACKUP_DATABASE_URL` - source database for backups.
- `BACKUP_DIR` - output directory; defaults under `apps/api/var/backups`.
- `BACKUP_RETENTION_DAYS` - delete older dumps for the same database; default
  `30`, `0` disables pruning.
- `PG_DOCKER_CONTAINER` - run `pg_dump`/`psql` inside a container instead of
  requiring local PostgreSQL tools.
- `RESTORE_DATABASE_URL` - restore target.
- `RESTORE_ALLOW=1` - required to restore into a database whose name lacks
  `_restore` or `_drill`.
- `RESTORE_DRILL_DATABASE` + `DRILL_DATABASE_URL` - drill target and source.

## What the drill verifies

- the dump restores without error;
- migration count matches;
- Wiki count matches;
- user count matches;
- `audit_verify_chain()` reports a valid chain.

Latest local evidence: 120,205-byte backup; 10 migrations, 1 Wiki, 1 user, valid
audit chain on both source and restored database. See
`docs/reports/STAGE_10_RESTORE_DRILL.md`.

## Proposed objectives (owner must approve)

| Objective | Proposal | Notes |
|---|---|---|
| RPO | 24 hours | 5 minutes if managed PITR is enabled |
| RTO | 4 hours | Requires a rehearsed restore and DNS/TLS readiness |
| Retention | 7 daily, 4 weekly, 6 monthly | Plus pre-release dumps for 7 days |
| Drill cadence | Quarterly | Production-sized data |

These are proposals. Do not publish them as commitments until the owner signs
them.

## Production backup design

1. Use the managed database's automated backups and point-in-time recovery where
   available. Keep the `pg_dump` path as a portable secondary copy.
2. Encrypt backups at rest and in transit. Restrict access to the backup account.
3. Store copies in a separate account or region with immutability/object lock for
   the retention window.
4. Back up media separately. Database dumps contain metadata, not file bytes.
5. Monitor backup success and alert on failure or missing backups.
6. Record backup completion time, size, checksum, and the migration version.

## Restore procedure

1. Announce the incident and freeze writes.
2. Choose the newest backup that meets the RPO.
3. Restore into a disposable database first:
   ```bash
   RESTORE_DATABASE_URL=postgresql://.../kuroha_restore \
   pnpm --filter @kuroha/api db:restore --file <backup.dump>
   ```
4. Verify:
   - `schema_migrations` matches the expected version;
   - row counts for `wikis`, `"user"`, `pages`, `media_assets` are plausible;
   - `audit:verify` reports a valid chain;
   - a sample page renders with its media.
5. Promote by pointing the application at the restored database, or rename it
   during a maintenance window.
6. Run smoke tests before reopening writes.
7. Record the actual RPO/RTO achieved and the cause.

## Gaps to close before launch

- No scheduler, encryption, off-site copy, or immutable storage. The script
  prunes old local dumps, but nothing schedules it.
- No production-sized restore drill or measured RTO.
- Media files are not covered by database backups.
- Backups are not tested against a different PostgreSQL minor version.
- No documented key custody for encrypted backups.
