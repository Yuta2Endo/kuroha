# Row-Level Security Design

- Status: Stages A-E installed locally; RLS is **enforced** for the API and web
  runtimes. Production deployment is still not approved.
- Date: 2026-12-04
- Related: ADR 0013, `docs/07_SECURITY_AND_PRIVACY.md`,
  `apps/api/db/migrations/016_rls.sql`,
  `apps/api/db/migrations/017_rls_content.sql`,
  `apps/api/db/migrations/018_rls_stage_d.sql`,
  `apps/api/db/migrations/019_rls_enforce.sql`,
  `apps/api/db/migrations/020_rls_stage_e_fixes.sql`,
  `apps/api/db/migrations/021_rls_stage_e_public_visibility.sql`

Tenant isolation relies on server-side authorization, explicit `wiki_id`
predicates, foreign keys, negative cross-tenant tests, and PostgreSQL row-level
security (RLS) as a second layer. The runtime connects as a non-owner role, so a
missing tenant predicate fails closed instead of returning every tenant.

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
- `db:provision-rls`, which creates `kuroha_app` and `kuroha_migrator`.

**Stage D** (`018_rls_stage_d.sql`) added:

- `app.public` and `@PublicRead()` on public pages, search, media, community,
  wiki theme, and feature-flag controllers;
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

**Stage E** (`019`-`021`) made the policies effective:

- `019_rls_enforce.sql` sets `FORCE ROW LEVEL SECURITY` on every public table
  that already had RLS enabled, and adds `rls_enforcement_status` for checking
  that no table was missed.
- The API and web runtimes connect as `kuroha_app`; the owner `kuroha` is used
  only through `MIGRATION_DATABASE_URL` for migrations, backups, restores, and
  operator scripts. The runtime URLs no longer contain owner credentials.
- `kuroha_app` is a login role with data grants but no schema ownership. It
  cannot disable RLS, alter policies, or read `schema_migrations` and
  `audit_chain_state` directly.
- `020_rls_stage_e_fixes.sql` lets public feature-flag overrides be read for a
  public Wiki and allows a page with a draft revision to stay public through its
  last published revision.
- `021_rls_stage_e_public_visibility.sql` aligns public page and discussion
  policies with the application queries: published revision rather than current
  status, and a missing community-settings row means discussions are enabled.
- Wiki creation sets `app.wiki_id` to the new Wiki inside its transaction, so
  the owner bootstrap membership and role rows satisfy the same tenant policies
  as normal writes instead of using a system bypass.
- Notifications, platform break-glass recipient lookup, media upload completion,
  host resolution, permission guards, and report creation now run under an
  explicit trusted context where the operation is legitimately cross-tenant.
- Public routes must be marked with `@PublicRead()`. An unmarked public route
  returns no tenant rows when RLS is on.

Deliberately unchanged:

- better-auth identity tables (`user`, `session`, `account`, `verification`,
  `rateLimit`, `twoFactor`, `passkey`) are not tenant-scoped and stay outside
  RLS. `step_up_passkey_challenges` is session-scoped and stays outside RLS for
  the same reason. The same non-owner `kuroha_app` role serves them.
- The worker has no database queries today. When it gains tenant work it needs
  an explicit worker/system context and its own reviewed role.
- `kuroha_test` grants `kuroha_app` `TRUNCATE` and `SELECT, UPDATE` on
  `audit_chain_state` for test resets only. Production grants stay narrower.
- Audit tamper testing uses the owner connection in tests because the runtime
  role intentionally cannot alter tables or see rows outside its context.
- RLS protects data access, not every operational action. A compromised process
  with the app credentials can still read data inside the contexts it can
  legitimately request.

## Runtime roles

- `kuroha_app` - login role used by the API and web runtime. Not a table owner,
  not `BYPASSRLS`. Subject to every policy.
- `kuroha_migrator` - schema/migration role. Not used by the API.
- `kuroha` - local owner/superuser for migrations, backups, restore drills, and
  verification. Never used as a runtime URL.

Provision both roles with `pnpm --filter @kuroha/api db:provision-rls` while
connected through `MIGRATION_DATABASE_URL`. Set `KUROHA_APP_PASSWORD` to give
`kuroha_app` a login password; the script is idempotent.

## Request context

Set inside the transaction that serves the request:

```sql
select set_config('app.user_id', $1, true);
select set_config('app.wiki_id', $2, true);
select set_config('app.platform', $3, true);
select set_config('app.system', $4, true);
select set_config('app.public', $5, true);
```

`true` makes the setting transaction-local so it cannot leak through the
connection pool. Policies on tenant tables compare `wiki_id` with
`current_setting('app.wiki_id', true)::uuid`, and membership checks use
`app.user_id`.

- Public read paths set a read-only public context; they never set a user id.
- Platform administration sets `app.platform = 'on'` only after
  `PlatformAccessService` authorizes the request, and only for platform routes
  without a UUID Wiki path parameter.
- Support-view routes stay Wiki-scoped.
- Trusted system work uses `{ system: true }` only where the server, not the
  caller, chooses the recipient or target: permission guards, host resolution,
  upload-token completion, notification delivery, report moderator lookup, and
  operator scripts.

## Inventory guard

`apps/api/scripts/rls-inventory.mjs` classifies every ordinary table in the
`public` schema. `db:verify-rls` compares that inventory with the live database
before it runs the cross-tenant checks:

- every protected table must have RLS enabled, forced, and at least one policy;
- every exempt table must have RLS disabled and a written reason;
- an unclassified table, a missing table, or an exempt table that gained RLS
  fails the check.

The current inventory has 28 protected tables and 16 exemptions. The exemptions
cover Better Auth identity tables, legacy identity tables from `001_identity.sql`
that no runtime code reads, owner/service-only state (`audit_chain_state`,
`auth_rate_limits`, `schema_migrations`), and the session-scoped
`step_up_passkey_challenges` exception described above. A migration that adds or
removes a public table must update the inventory in the same change.

The guard proves classification, not policy correctness. An overly permissive
policy still needs review whenever a table or route is added.

## Staged plan (completed locally)

1. **Stage A - observability.** Request context helper, transaction-local
   settings, and fail-closed behaviour. Done.
2. **Stage B - isolated tables.** Policies for `beta_feedback`,
   `notifications`, `notification_preferences`, and `audit_events`. Done.
3. **Stage C - content and community.** Policies for Wikis, memberships,
   content, media, search, community, and platform bookkeeping. Done.
4. **Stage D - platform and background.** Public read context, scoped platform
   and support context, and `SECURITY DEFINER` audit functions. Done.
5. **Stage E - enforce.** `FORCE ROW LEVEL SECURITY`, non-owner runtime, full
   suites as `kuroha_app`, restore drill, and owner-only operator access. Done
   locally.

## Tests required

- Cross-tenant `select`, `update`, and `delete` return zero rows as
  `kuroha_app`.
- Cross-tenant inserts are rejected with `42501`.
- A missing context returns no rows.
- Platform support access reads only the granted Wiki.
- Public search and public pages return published public content only.
- Restore and migration scripts work with the migrator/owner role.
- Connection pooling does not leak context between requests.
- The full unit, API, build, and Playwright suites pass with the app role.
- Every public table is classified as protected or exempt, every protected table
  has forced RLS and a policy, and every exemption gives a reason.
- The inventory comparator rejects an unclassified table, a missing table, a
  protected table without enabled/forced RLS or a policy, and an exempt table
  that has RLS.

## Residual risks

- The inventory catches a table without RLS, but a policy that is too permissive
  is still a data-exposure bug; policies need review whenever a table or route is
  added.
- Public routes that forget `@PublicRead()` fail closed, but they will return
  404/empty rather than a helpful error.
- Identity tables are not covered by RLS.
- Restore and migration scripts run with owner privileges by design and must
  never be exposed to the runtime.
- Local evidence is not a production restore drill, backup SLA, or independent
  security review.
