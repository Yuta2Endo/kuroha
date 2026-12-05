# Production RLS Review Checklist

- Status: draft checklist, not completed
- Date: 2026-12-05
- Scope: review KUROHA PostgreSQL RLS before any production enablement claim
- Related: `docs/security/RLS_DESIGN.md`, `docs/operations/EXTERNAL_BLOCKERS.md`,
  `apps/api/scripts/rls-inventory.mjs`, `apps/api/scripts/verify-rls.mjs`

This checklist does not approve production RLS. It records the evidence that must
exist before the owner can accept the residual risk.

## Preconditions

- [ ] Managed PostgreSQL staging/production target is available.
- [ ] A disposable restore database exists for the review; no production writes.
- [ ] The reviewer has the owner/migration role and can create a temporary
      non-owner role for verification.
- [ ] The exact migration set being reviewed is identified by commit hash.

## Inventory and role split

- [ ] Run migrations as the owner role.
- [ ] Run `node scripts/provision-rls-roles.mjs` (or the managed equivalent) and
      confirm `kuroha_app` is non-owner and has only the intended table grants.
- [ ] Run `node scripts/verify-rls.mjs` against the target. Expected result:
      every public table is classified, protected tables have RLS enabled/forced
      and at least one policy, exempt tables match `rls-inventory.mjs`.
- [ ] Confirm the runtime connection string uses `kuroha_app`, not the owner.
- [ ] Confirm `audit_chain_state` and `schema_migrations` remain owner-only.

## Policy review

For every protected table, review the policy predicate against real queries:

- [ ] `wiki_id`/tenant tables: reads and writes require the request wiki context
      (`app.current_wiki_id`) and cannot cross tenants.
- [ ] User-scoped tables (`notifications`, `notification_preferences`,
      `beta_feedback`, `audit_events` as applicable): rows are limited to
      `app.current_user_id` where intended.
- [ ] Public read paths: only published/public rows are reachable under
      `app.public_read=true`; drafts/private/unlisted data is not.
- [ ] Platform tables: platform policies require `app.current_platform_role` and
      the operation matches the intended permission model.
- [ ] Support access: read-only scope is limited to the granted wiki and grant
      expiry is enforced by the application path.
- [ ] `step_up_passkey_challenges` remains exempt only if no tenant-scoped query
      path is added; re-review if its access pattern changes.

## Negative checks on managed DB

- [ ] Cross-tenant select/update/delete returns no row as `kuroha_app`.
- [ ] Cross-tenant insert fails with `42501`.
- [ ] Missing request context fails closed.
- [ ] Public context cannot read private wiki rows.
- [ ] Platform context cannot write tenant content.
- [ ] Audit trigger blocks UPDATE/DELETE on `audit_events`.

## Restore and operations

- [ ] Restore drill passes on a production-sized disposable database.
- [ ] Post-restore `db:verify-rls` passes.
- [ ] Post-restore audit chain verification passes.
- [ ] Migration + provision + verify steps are documented in the deployment runbook.

## Sign-off

| Role | Name | Decision | Date | Evidence |
|---|---|---|---|---|
| DBA/Infra owner | pending | pending | pending | |
| Application owner | pending | pending | pending | |
| Security reviewer | pending | pending | pending | |

## Exit criteria

Production RLS can be called "reviewed" only when every box above has evidence,
open findings are accepted in writing, and the runtime role split is active in the
target environment. Local test passes do not satisfy this checklist.
