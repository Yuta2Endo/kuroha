# Stage 11 RLS, Stage A/C

- Date: 2026-12-04
- Scope: request-scoped database context and content/community policies
- Status: implemented locally; not enforced; not deployed
- Superseded by: `docs/reports/STAGE_11_RLS_STAGE_E.md` (local enforcement)

This increment adds the API request context planned in Stage A and the
content/community policies planned in Stage C. The API still connects as the
table owner, so RLS is not enforced and the production blocker remains open.

## Request context

- `RequestContextService` stores `{userId, wikiId, platform, system}` in
  `AsyncLocalStorage`.
- Global `RequestContextInterceptor` runs after guards and takes:
  - `userId` from `request.auth.user.id`;
  - `wikiId` from a UUID `:wikiId` route param or from the Wiki resolved by
    `WikiPermissionGuard`.
- Anonymous requests and routes with no Wiki id run without a context, keeping
  the previous single-statement database path.
- `DatabaseService.query()` opens a short transaction when a context exists and
  applies:
  ```sql
  select set_config('app.user_id', $1, true),
         set_config('app.wiki_id', $2, true),
         set_config('app.platform', $3, true),
         set_config('app.system', $4, true);
  ```
- `withTransaction()` applies the same settings immediately after `BEGIN`.
- Settings are transaction-local, so a pooled connection cannot leak one
  request's tenant into another.
- `app.platform` and `app.system` are always `off` from the interceptor. A
  platform-wide bypass needs the scoped Stage D design.

Cost: authenticated queries now pay for `BEGIN`, `set_config`, the query, and
`COMMIT`. This is acceptable for the local beta and must be measured before a
runtime role cut-over.

## Policies added in `017_rls_content.sql`

Wiki-scoped (`wiki_id = app_tenant_wiki_id()`, or platform/system):

`wiki_domains`, `wiki_themes`, `wiki_categories`, `page_categories`,
`wiki_tags`, `page_tags`, `pages`, `page_revisions`, `media_assets`,
`search_documents`, `wiki_community_settings`, `discussion_threads`,
`discussion_posts`, `content_reports`, `moderation_actions`,
`support_access_grants`, `feature_flag_overrides`.

Special cases:

- `wikis`: owner, member, current Wiki, or platform/system on select; insert
  requires the caller to be the owner; update is limited to the current Wiki or
  owner; delete is platform/system only.
- `wiki_memberships` and `wiki_role_assignments`: a user can read their own rows
  across Wikis; writes require the Wiki context.
- `feature_flags`: public flags are readable without a tenant; private flags
  need platform/system or a per-Wiki override.
- `platform_staff`: a user can read their own staff row; writes need
  platform/system.
- `platform_access_reviews`: platform/system only.
- `step_up_grants`: own user, or platform/system.

`page_revisions` remains protected by its immutability trigger in addition to
the policy.

## Verification

Extended `apps/api/scripts/verify-rls.mjs` with `pages` and `wikis` fixtures and
checks. The harness runs as a temporary non-owner role inside a transaction that
is rolled back.

| Case | Expected | Result |
|---|---|---|
| User A selects own feedback/notifications/audit | own rows only | pass |
| User A without Wiki context selects pages | zero rows | pass |
| User A without Wiki context selects Wikis | only owned Wiki | pass |
| User A updates user B feedback/page | zero rows | pass |
| User A deletes user B notification | zero rows | pass |
| User A inserts feedback for user B | `42501` | pass |
| User A inserts a page into user B's Wiki | `42501` | pass |
| Wiki B context | only Wiki B pages plus own audit rows | pass |
| No context | zero rows from every checked table | pass |
| Platform/system context | all fixture rows | pass |

New `apps/api/test/request-context.e2e-spec.ts` covers:

- user and UUID Wiki param propagation;
- fallback to the guard-resolved Wiki while ignoring a slug param;
- empty context for anonymous requests.

## Results

- `pnpm typecheck`: 7/7 projects.
- `pnpm lint`: clean (known Next.js pages warning only).
- `pnpm test:api`: 13 suites / 55 tests.
- Migrations `016_rls.sql` and `017_rls_content.sql` applied to `kuroha` and
  `kuroha_test`.

## Remaining blockers

- `FORCE ROW LEVEL SECURITY` is off; the API connects as owner `kuroha`.
- `app.platform` is not wired to `PlatformAccessService`; support access is not
  yet Wiki-scoped at the database layer.
- Public slug/hostname reads, media upload tokens, and the feature-flag read
  path do not set a public context.
- Background worker and restore/migration bypass are not provisioned.
- Audit-chain triggers run with invoker rights.
- The full API and Playwright suites have not run as `kuroha_app`.
- Identity tables used by better-auth are excluded.

## Next

Stage D: public read context, scoped platform/support context, worker role, and
`SECURITY DEFINER` audit-chain triggers. Then Stage E: run the full suite as
`kuroha_app`, enable `FORCE ROW LEVEL SECURITY`, and complete a restore drill.

## Reproduce

```bash
pnpm --filter @kuroha/api db:migrate
pnpm --filter @kuroha/api db:verify-rls
pnpm --filter @kuroha/api test -- rls.e2e-spec.ts request-context.e2e-spec.ts
```
