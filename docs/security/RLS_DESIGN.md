# Row-Level Security Design

- Status: Stages A/C/D installed locally; RLS is **not enforced** and remains a
  production blocker
- Date: 2026-12-04
- Related: ADR 0013, `docs/07_SECURITY_AND_PRIVACY.md`,
  `apps/api/db/migrations/016_rls.sql`,
  `apps/api/db/migrations/017_rls_content.sql`,
  `apps/api/db/migrations/018_rls_stage_d.sql`

Tenant isolation currently relies on server-side authorization, explicit
`wiki_id` predicates, foreign keys, and negative cross-tenant tests. This
document describes how PostgreSQL row-level security (RLS) adds a second layer,
what is installed today, and why it is not switched on in one pass.

## Implementation status

**Stage B** (`016_rls.sql`) added context helpers
`app_tenant_user_id()`, `app_tenant_wiki_id()`, `app_tenant_is_platform()`, and
`app_tenant_is_system()`, plus policies for `beta_feedback`, `notifications`,
`notification_preferences`, and append-only `audit_events`.

**Stage A/C** added:

- `RequestContextService` (AsyncLocalStorage) and a global
  `RequestContextInterceptor` that reads the authenticated user and the UUID
  `:wikiId` or `WikiPermissionGuard` result;
- `DatabaseService.query()` and `withTransaction()` apply `app.user_id` and
  `app.wiki_id` with `set_config(..., true)` inside the transaction;
- `017_rls_content.sql` policies for `wikis`, `wiki_memberships`,
  `wiki_role_assignments`, `wiki_domains`, `wiki_themes`, `pages`,
  `page_revisions`, `wiki_categories`, `page_categories`, `wiki_tags`,
  `page_tags`, `media_assets`, `search_documents`, `wiki_community_settings`,
  `discussion_threads`, `discussion_posts`, `content_reports`,
  `moderation_actions`, `support_access_grants`, `feature_flag_overrides`,
  `feature_flags`, `platform_staff`, `platform_access_reviews`, and
  `step_up_grants`;
- an `rls_status` view for verification;
- `db:provision-rls`, which creates `kuroha_app` and `kuroha_migrator` without
  switching the API to them;
- `db:verify-rls`, which creates a temporary non-owner role and proves
  cross-tenant isolation for isolated and content tables inside a rolled-back
  transaction.

**Stage D** (`018_rls_stage_d.sql`) added:

- `app.public` and `@PublicRead()` on public pages, search, and media
  controllers;
- public select policies for active public/unlisted Wikis and their published
  pages, revisions, taxonomy, themes, community settings, ready media, search
  documents, and visible discussions;
- platform context only on platform routes without a UUID Wiki parameter, so
  support-view routes stay Wiki-scoped;
- authorization lookups in `WikiPermissionGuard`, `PlatformPermissionGuard`,
  and `TenantContextService` run in `{ system: true }`;
- `audit_events_chain()` and `audit_verify_chain()` are `SECURITY DEFINER`
  with a fixed `search_path`, so a non-owner role can append audit events
  without direct `audit_chain_state` access.

Deliberately not done:

- `FORCE ROW LEVEL SECURITY` is off and the API still connects as the table
  owner (`kuroha`), so the policies do not affect runtime queries.
- The full API and Playwright suites have not run as `kuroha_app`.
- Worker and background jobs do not have a dedicated role. The current worker
  has no tenant database queries.
- Restore and migration scripts still run as the owner.
- Identity tables used by better-auth (`user`, `session`, `account`, `passkey`,
  `twoFactor`) are intentionally excluded until the web runtime has its own
  role and context.
- Upload-token lookups and restore paths still need a system context in
  Stage E.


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
  select set_config('app.system', $4, true);
  select set_config('app.public', $5, true);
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
   *Request context and transaction-local settings are wired; missing-context
   logging and the full gap sweep are not done.*
2. **Stage B - isolated tables.** Enable RLS with permissive policies for
   `beta_feedback`, `notifications`, and `audit_events` in a branch, and run the
   full API suite as `kuroha_app`.
   *Policies installed locally; the full API suite has not run as `kuroha_app`
   yet. Cross-tenant policy checks pass as a temporary non-owner role.*
3. **Stage C - content and community.** Add policies for `wikis`,
   `wiki_memberships`, `wiki_role_assignments`, `pages`, `page_revisions`,
   `media_assets`, `discussion_threads`, `discussion_posts`,
   `content_reports`, `moderation_actions`, `search_documents`.
   *Policies installed locally for content, community, media, search, tenant
   flags, and platform bookkeeping. Public read and platform contexts are now
   installed in Stage D.*
4. **Stage D - platform and background.** Explicit platform context, worker role,
   and restore/migration bypass. Add negative tests that attempt cross-tenant
   reads and writes as the runtime role and expect zero rows or an error.
   *Public read context, scoped platform/support context, and SECURITY DEFINER
   audit functions are installed. A worker role and restore/migration bypass
   remain.*
5. **Stage E - enforce.** Set `FORCE ROW LEVEL SECURITY`, remove owner-runtime
   access, and require the full suite plus a restore drill to pass.
   *Not started.*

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
