# Stage 11: RLS Table Inventory Guard

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: fail closed when a public table is neither protected nor explicitly exempt

## Why

`db:verify-rls` proved cross-tenant behavior for a small set of fixtures and
checked that six named tables had RLS enabled. It did not notice a new table that
shipped with no RLS at all, and the existing `rls_status` and
`rls_enforcement_status` views only listed tables that already had RLS. The
production review is still blocked on a managed database and real data, but the
local gap was avoidable: every current table could be classified once and every
future table forced through the same decision.

## Design

`apps/api/scripts/rls-inventory.mjs` now owns two explicit lists:

- `RLS_PROTECTED_TABLES`: 28 tenant or user-scoped tables. Each must have RLS
  enabled, `FORCE ROW LEVEL SECURITY`, and at least one policy.
- `RLS_EXEMPT_TABLES`: 16 tables with a written reason. Better Auth identity
  tables are queried before a user context exists; five legacy tables from
  `001_identity.sql` have no runtime queries; `audit_chain_state`,
  `auth_rate_limits`, and `schema_migrations` are owner or service state; and
  `step_up_passkey_challenges` remains the documented session-scoped exception.

`db:verify-rls` queries every ordinary table in `public` and compares it with the
inventory before creating the temporary role. It fails when:

- a table is not in either list;
- a listed table is missing from the database;
- a protected table is not enabled, not forced, or has no policy;
- an exempt table unexpectedly has RLS enabled.

The check runs in CI before `db:reset-test` and the app-role suites, so a future
migration that adds a public table must update the inventory or the build fails.

## Tests

`apps/api/scripts/rls-inventory.test.mjs` exercises the comparator directly with
synthetic inventory rows:

- the documented protected and exempt lists are accepted;
- an unclassified table is rejected with its name;
- a missing inventory table is rejected with its name;
- a protected table without RLS, without forced RLS, or without a policy is
  rejected;
- an exempt table that unexpectedly has RLS is rejected.

This locks the fail-closed branches that the database command can only exercise by
creating and dropping a real table.

## Verification

- `pnpm --filter @kuroha/api db:verify-rls` passes with 28 protected tables and
  16 documented exemptions.
- A temporary unclassified table makes the command fail with the table name and
  the required action; dropping it restores the pass.
- The existing cross-tenant select/update/delete, insert rejection, missing
  context, public visibility, platform/system, and audit-trigger checks still
  pass.

## Gates

- Formatting: clean.
- Lint: only the known Next “Pages directory cannot be found” warning.
- Typecheck: 7/7 packages.
- Unit tests: 15 files / 102 tests.
- API tests: 17 suites / 118 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- RLS verification: 28 protected / 16 exempt, plus the unclassified-table failure.
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68 (desktop, mobile, and step-up projects).
- Secret scan: clean, 509 tracked files.

## Residual gaps

- This is not the production RLS review: the managed database, real data, actual
  policies, and role grants are still unreviewed.
- The inventory is a manual list. The guard forces a decision for every new
  table, but a wrong classification still needs human review.
- Better Auth identity tables and the legacy identity tables remain outside RLS.
- The guard checks that a policy exists, not that it is correctly scoped or that
  every route uses the right context.
- There is no independent review of the inventory or the policies.

## Reproduce

```powershell
pnpm --filter @kuroha/api db:verify-rls
```

To exercise the failure path, create any unclassified table in the verification
database, rerun the command, then drop the table.

## Files

- `apps/api/scripts/rls-inventory.mjs`
- `apps/api/scripts/rls-inventory.test.mjs`
- `apps/api/scripts/verify-rls.mjs`
- `vitest.config.ts`
- `docs/security/RLS_DESIGN.md`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_RLS_INVENTORY.md`
