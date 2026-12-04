# Stage 10 Restore Drill

- Date: 2026-12-04
- Tooling: `apps/api/scripts/backup-db.mjs`,
  `apps/api/scripts/restore-drill.mjs`
- PostgreSQL: 18.7 in Docker (`kuroha-postgres`)
- Source database: `kuroha_test`
- Target database: `kuroha_restore_drill` (created and dropped by the drill)

## Commands

```bash
PG_DOCKER_CONTAINER=kuroha-postgres \
BACKUP_DATABASE_URL=postgresql://kuroha:...@localhost:5432/kuroha_test \
pnpm --filter @kuroha/api db:backup

PG_DOCKER_CONTAINER=kuroha-postgres \
RESTORE_DRILL_DATABASE=kuroha_restore_drill \
DRILL_DATABASE_URL=postgresql://kuroha:...@localhost:5432/kuroha_test \
pnpm --filter @kuroha/api db:drill
```

## Backup evidence

```json
{"event":"backup.completed","database":"kuroha_test","file":"apps/api/var/backups/kuroha_test-2026-12-04T13-51-08-577Z.dump","bytes":120205,"method":"docker","createdAt":"2026-12-04T13:51:08.857Z"}
```

## Drill evidence

```json
{
  "event": "restore.drill",
  "sourceDatabase": "kuroha_test",
  "targetDatabase": "kuroha_restore_drill",
  "sourceCounts": {
    "migrations": 10,
    "wikis": 1,
    "users": 1,
    "auditValid": true
  },
  "restoredCounts": {
    "migrations": 10,
    "wikis": 1,
    "users": 1,
    "auditValid": true
  },
  "matches": true,
  "kept": false,
  "completedAt": "2026-12-04T13:51:01.986Z"
}
```

## Result

The restored database preserved the migration count, Wiki count, user count, and
a valid audit hash chain. The drill database was dropped after verification.

## Limitations

- The source was a small local test database, not a production-sized dataset.
- Restore timing is not a production RTO measurement.
- Managed backup schedules, encryption-at-rest, retention, and off-site copies
  are not implemented because no production environment exists.
- A production drill must use the provider's backup artifact and an approved
  RPO/RTO.
