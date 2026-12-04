# Database restore

Use for data loss, corruption, a failed migration, or a scheduled restore drill.

## Preconditions

- Identify the source database and the last known-good backup.
- Choose a **new** restore database. Never restore over the live database.
- Confirm the PostgreSQL client tools or the Docker container to use.

## Backup

```bash
# Local PostgreSQL tools
pnpm --filter @kuroha/api db:backup

# Docker-hosted PostgreSQL
PG_DOCKER_CONTAINER=kuroha-postgres pnpm --filter @kuroha/api db:backup
```

The script writes a custom-format dump under `apps/api/var/backups` by default and
prints the file path, byte size, method, and timestamp. Override with
`BACKUP_DIR` and `BACKUP_DATABASE_URL`.

## Restore drill

```bash
PG_DOCKER_CONTAINER=kuroha-postgres \
RESTORE_DRILL_DATABASE=kuroha_restore_drill \
DRILL_DATABASE_URL=postgresql://kuroha:...@localhost:5432/kuroha_test \
pnpm --filter @kuroha/api db:drill
```

The drill creates the target, dumps the source, restores it, compares migration,
Wiki, and user counts, verifies `audit_verify_chain()`, prints JSON evidence, and
drops the target unless `RESTORE_DRILL_KEEP=1`.

## Manual restore

```bash
RESTORE_DATABASE_URL=postgresql://kuroha:...@localhost:5432/kuroha_restore \
PG_DOCKER_CONTAINER=kuroha-postgres \
pnpm --filter @kuroha/api db:restore --file /path/to/backup.dump
```

The restore script refuses a target whose name does not contain `_restore` or
`_drill` unless `RESTORE_ALLOW=1` is set.

## Validation before cutover

1. `schema_migrations` row count matches the source.
2. `select * from audit_verify_chain()` returns `valid = true`.
3. Spot-check tenants, users, pages, media rows, and feature flags.
4. Run a read-only application instance against the restored database.
5. Record RPO/RTO evidence and obtain owner approval for cutover.

## Rollback

If the restored database is bad, keep it for investigation and restore from an
earlier backup into another new database. Do not drop the only good copy.
