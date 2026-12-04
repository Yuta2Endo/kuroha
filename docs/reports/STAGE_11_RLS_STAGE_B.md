# Stage 11 RLS, Stage B

- Date: 2026-12-04
- Scope: first staged row-level-security increment
- Status: policies installed locally; not enforced; not deployed
- Superseded by: `docs/reports/STAGE_11_RLS_STAGE_E.md` (local enforcement)

This report covers Stage B of `docs/security/RLS_DESIGN.md`. It is a foundation,
not a runtime cut-over. The API still connects as the table owner, so the
production blocker remains open.

## What was added

**Migration `016_rls.sql`**

- Transaction-scoped context helpers:
  - `app_tenant_user_id()` reads `app.user_id`;
  - `app_tenant_wiki_id()` reads `app.wiki_id`;
  - `app_tenant_is_platform()` reads `app.platform`;
  - `app_tenant_is_system()` reads `app.system`.
- Every helper returns null/false when its setting is missing or empty, so a
  forgotten context fails closed.
- `ENABLE ROW LEVEL SECURITY` (not `FORCE`) on four isolated tables:
  `beta_feedback`, `notifications`, `notification_preferences`, `audit_events`.
- Policies:
  - feedback: own rows for users, everything for platform/system, triage
    updates only for platform/system;
  - notifications: recipient rows for users, everything for platform/system;
  - notification preferences: own row for users, everything for platform/system;
  - audit events: actor or Wiki context for users, everything for
    platform/system; insert requires a matching actor and Wiki. No update or
    delete policy, because the append-only trigger already rejects both.
- `rls_status` view lists enabled/forced tables and policy counts.

**Operator scripts**

- `pnpm --filter @kuroha/api db:provision-rls` creates `kuroha_app` and
  `kuroha_migrator` and grants table/function privileges. It refuses non-local
  databases unless `RLS_PROVISION_CONFIRM=yes`. It does **not** switch the API
  connection or change table ownership.
- `pnpm --filter @kuroha/api db:verify-rls` creates a temporary non-owner role,
  inserts fixtures, switches the role, and proves the policies. The transaction
  is rolled back and the role is dropped.

**Test**

- `apps/api/test/rls.e2e-spec.ts` spawns the verification script against the
  test database. CI applies migrations before `pnpm test:api`, so the check runs
  there too.

## Verified behaviour

The harness asserts, as a temporary non-owner role:

| Case | Expected | Result |
|---|---|---|
| User A selects feedback | only A's row | pass |
| User A selects notifications | only A's rows | pass |
| User A selects audit events | only own actor/Wiki rows | pass |
| User A updates user B feedback | zero rows | pass |
| User A deletes user B notification | zero rows | pass |
| User A inserts feedback for user B | rejected with `42501` | pass |
| No context | zero rows from every table | pass |
| `app.platform=on` | all fixture rows | pass |
| `app.system=on` | all fixture rows | pass |

Local command output:

```text
RLS verification passed:
  - cross-tenant select/update/delete returned no rows
  - cross-tenant insert was rejected with 42501
  - missing context returned no rows
  - platform and system contexts saw all fixtures
```

Migrations `016_rls.sql` were applied to both local databases (`kuroha` and
`kuroha_test`).

## Why the blocker stays open

- `FORCE ROW LEVEL SECURITY` is off; the API connects as `kuroha`, which owns the
  tables and bypasses the policies.
- No API request sets `app.user_id`, `app.wiki_id`, or `app.platform` yet.
- Only four tables have policies. Content, community, media, search, platform,
  and identity tables do not.
- The full API suite has not run as `kuroha_app`. Doing so needs request-context
  wiring and a worker/system role first.
- Audit-chain trigger functions run with invoker rights. A runtime cut-over
  needs `SECURITY DEFINER` trigger functions or a reviewed grant, otherwise the
  app role cannot advance the chain cursor safely.
- Public Wiki resolution looks up domains and published content before a tenant
  context exists. Those paths need a public read context in Stage C/D.

## Next stages

1. **Stage A/C:** add a request-context service, set context inside each
   transaction, and add policies for tenant content and community tables.
2. **Stage D:** provision the worker role, a public read context, and a
   platform context that is set only after `PlatformAccessService` authorizes the
   request.
3. **Stage E:** run the full API and Playwright suites as `kuroha_app`, enable
   `FORCE ROW LEVEL SECURITY`, run a restore drill, and remove owner-runtime
   access.

## Reproduce

```bash
pnpm --filter @kuroha/api db:migrate
pnpm --filter @kuroha/api db:verify-rls
pnpm --filter @kuroha/api test -- rls.e2e-spec.ts
```

The harness is non-destructive: all fixtures and role switches are rolled back.
