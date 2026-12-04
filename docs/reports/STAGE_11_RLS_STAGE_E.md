# Stage E - RLS enforcement

- Date: 2026-12-04
- Branch: `stage-11-beta`
- Scope: local enforcement only. No push, deployment, DNS change, or production
  migration.
- Design: `docs/security/RLS_DESIGN.md`

## Outcome

The API, web runtime, Playwright API, and Playwright web now connect as the
non-owner `kuroha_app` role. `FORCE ROW LEVEL SECURITY` is on for every public
table that has RLS enabled. Owner credentials are limited to
`MIGRATION_DATABASE_URL` for migrations, backups, restore drills, and operator
scripts.

All local gates pass with the app role: 57 API tests, 17 unit tests, 46 Next.js
routes, 41 Playwright tests (1 skipped), the RLS verification harness, the
restore drill, and the audit chain.

## Migrations

### `019_rls_enforce.sql`

- Sets `FORCE ROW LEVEL SECURITY` on every `public` table where
  `relrowsecurity` is already true.
- Adds `rls_enforcement_status(table_name, enabled, forced)` so a missing force
  is visible. The view is empty when every RLS table is forced.

### `020_rls_stage_e_fixes.sql`

- Adds `feature_flag_overrides_public_select` for `app.public` and a public or
  unlisted active Wiki, so public feature evaluation sees tenant overrides
  without opening private Wikis.
- Replaces `app_tenant_public_page(uuid)` to accept any non-archived page with a
  published revision, matching the public page queries.

### `021_rls_stage_e_public_visibility.sql`

- Recreates `pages_public_select` with `published_revision_id is not null` and
  `status <> 'archived'`, so restoring an older revision leaves the last
  published revision publicly readable while the working copy is a draft.
- Treats a missing `wiki_community_settings` row as discussions enabled in
  `app_tenant_public_thread(uuid)` and
  `discussion_threads_public_select`, matching the service's `coalesce(..., true)`
  behaviour.

## Runtime and tooling changes

- `db:provision-rls` now sets a login password on `kuroha_app` when
  `KUROHA_APP_PASSWORD` is provided and reports that FORCE RLS is on.
- Operator scripts prefer `MIGRATION_DATABASE_URL`:
  migrations, backup, restore drill, feedback pruning, search reindexing,
  platform role grants, audit verification, and RLS verification.
- API and web local env files use the app role; `.env.example` documents the
  split between runtime and migration URLs.
- Playwright starts both servers with `TEST_APP_DATABASE_URL`.
- CI provisions the roles, verifies RLS, resets the test database, and runs every
  suite with the app role.
- `reset-test-db.mjs` grants the app role test-only `TRUNCATE` and
  `SELECT, UPDATE` on `audit_chain_state` so fixture cleanup works. Production
  grants remain narrower.

## Context fixes found by the app-role suites

- Wiki creation sets `app.wiki_id` to the new Wiki before inserting its owner
  membership and role, keeping the bootstrap RLS-compliant.
- Notifications are delivered in a system context because the recipient is
  chosen by the server, not by the caller.
- Platform break-glass recipient lookup runs in a system context because the
  support route is Wiki-scoped and must still find other platform admins.
- Public community, wiki theme, and feature-flag controllers are marked with
  `@PublicRead()`.
- Media upload completion runs in a system context and uses the upload token as
  its credential.
- `POST /reports` derives the tenant from the validated Wiki body and scopes the
  remaining reads and writes to that Wiki.
- E2E fixtures use a test-only trusted database proxy; application requests stay
  RLS-enforced.
- Audit tamper tests use an owner connection because the runtime role cannot
  alter tables, and append-only rejection is still verified as owner.

## Verification

| Gate | Result |
|---|---|
| `pnpm test` | 5 files / 17 tests |
| `pnpm test:api` as `kuroha_app` | 13 suites / 57 tests |
| `pnpm build` | 46 routes, API and worker compile |
| `pnpm test:e2e` with app-role API and web | 41 passed, 1 skipped |
| `db:verify-rls` | cross-tenant, missing-context, public, platform, system, audit checks pass |
| `db:drill` | 21 migrations, 3 users, audit valid, source and restored counts match |
| `pnpm security:secrets` | 419 tracked files, clean |
| `pnpm audit:prod` | high passes, 5 moderate |
| `format` / `lint` / `typecheck` | clean / clean / 7 packages |

## Remaining limitations

- This is local evidence. A managed PostgreSQL restore drill with approved
  RPO/RTO, production backups, and an independent review are still owner
  actions.
- Identity tables used by better-auth are not tenant-scoped and remain outside
  RLS.
- The worker has no tenant database queries. A future worker needs an explicit
  context and a reviewed role.
- A new public route without `@PublicRead()` will fail closed.
- Test-only grants on `kuroha_test` are deliberately broader than production.
- RLS is defense in depth, not a substitute for application authorization.

## Reproduce

```bash
export KUROHA_APP_PASSWORD=...
export MIGRATION_DATABASE_URL=postgresql://kuroha:...@localhost:5432/kuroha_test
pnpm --filter @kuroha/api db:provision-rls
pnpm --filter @kuroha/api db:migrate
pnpm --filter @kuroha/api db:verify-rls
pnpm --filter @kuroha/api db:reset-test
pnpm test
pnpm test:api
pnpm build
pnpm test:e2e
PG_DOCKER_CONTAINER=kuroha-postgres pnpm --filter @kuroha/api db:drill
```
