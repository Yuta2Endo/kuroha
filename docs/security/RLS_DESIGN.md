# Row-Level Security Design

- Status: design only; RLS is **not enabled** and remains a production blocker
- Date: 2026-12-04
- Related: ADR 0013, `docs/07_SECURITY_AND_PRIVACY.md`

Tenant isolation currently relies on server-side authorization, explicit
`wiki_id` predicates, foreign keys, and negative cross-tenant tests. This
document describes how PostgreSQL row-level security (RLS) would add a second
layer, and why it is not switched on in one pass.

## Why RLS is not enabled yet

1. The application connects as the database owner (`kuroha`). Table owners
   bypass RLS unless `FORCE ROW LEVEL SECURITY` is set.
2. Several flows run without a tenant context: registration, platform-wide
   administration, public search, background jobs, and restore scripts. They
   need an explicit, reviewed bypass.
3. Every query that touches a tenant table must set a request-scoped context.
   Missing context must fail closed, not return all rows.
4. Applying policies to 20+ tables at once, with existing migrations and tests,
   would create a large unverified change with real data-exposure risk if a
   policy is wrong.

A staged rollout with tests is required.

## Target model

- Two roles:
  - `kuroha_app` - non-owner, used by the API at runtime, subject to RLS;
  - `kuroha_migrator` - owns schema and migrations, not used by the API.
- Request context, set inside the transaction that serves the request:
  ```sql
  select set_config('app.user_id', $1, true);
  select set_config('app.wiki_id', $2, true);
  select set_config('app.platform', $3, true);
  ```
  `true` makes the setting transaction-local so it cannot leak through the
  connection pool.
- Policies on tenant tables compare `wiki_id` with
  `current_setting('app.wiki_id', true)::uuid`, and membership checks use
  `app.user_id`.
- Public read paths set a read-only public context; they never set a user id.
- Platform administration sets `app.platform = 'on'` only after
  `PlatformAccessService` authorizes the request, and only for the duration of
  that transaction.

## Staged plan

1. **Stage A - observability.** Add a request-context helper and log when a
   tenant query runs without context. No policy yet. Fix every gap.
2. **Stage B - isolated tables.** Enable RLS with permissive policies for
   `beta_feedback`, `notifications`, and `audit_events` in a branch, and run the
   full API suite as `kuroha_app`.
3. **Stage C - content and community.** Add policies for `wikis`,
   `wiki_memberships`, `wiki_role_assignments`, `pages`, `page_revisions`,
   `media_assets`, `discussion_threads`, `discussion_posts`,
   `content_reports`, `moderation_actions`, `search_documents`.
4. **Stage D - platform and background.** Explicit platform context, worker role,
   and restore/migration bypass. Add negative tests that attempt cross-tenant
   reads and writes as the runtime role and expect zero rows or an error.
5. **Stage E - enforce.** Set `FORCE ROW LEVEL SECURITY`, remove owner-runtime
   access, and require the full suite plus a restore drill to pass.

Each stage needs a backup, a restore drill, and a rollback path before merge.

## Tests required

- Cross-tenant `select`, `update`, and `delete` return zero rows as
  `kuroha_app`.
- A missing context raises rather than returning data.
- Platform support access reads only the granted Wiki.
- Public search returns published public content only.
- Restore and migration scripts still work with the migrator role.
- Connection pooling does not leak context between requests.

## Residual risks until complete

- A forgotten `where wiki_id = ...` is caught only by application review and
  tests.
- A compromised API process can read every tenant.
- Restore scripts run with owner privileges.

These are why RLS stays an open production blocker.
