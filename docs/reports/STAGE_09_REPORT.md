# Stage 09 Report: Platform Administration

- Date: 2026-12-04
- Branch: `stage-09-platform-admin`
- Scope: tenant operations, support access, audit explorer, access reviews, and
  feature flags
- Gate: access review and audit verification pass

## 1. Scope and non-goals

Completed:

- Separate platform staff roles: `platform_admin`, `support`, `auditor`.
- Tenant list, detail, and reason-coded activate/suspend/archive operations.
- Time-boxed support access with standard and break-glass grants.
- Read-only support tenant view with a durable `support_access.used` audit event.
- Append-only audit hash chain with a verification endpoint and explorer.
- Access review findings and recorded review snapshots.
- Feature flag CRUD, deterministic percentage rollout, public flags, and
  per-tenant overrides.
- Real `community.talk_pages` kill switch consumed by the community API and the
  article page.
- Bootstrap CLI for granting or revoking platform staff access.

Not in scope:

- MFA, step-up authentication, or passkey enforcement for platform staff.
- Tenant content editing from the platform surface.
- Support access approval workflows or customer-facing access notices.
- Audit retention, export, external anchoring, or WORM storage.
- Full-text audit search beyond indexed SQL filters and cursor pagination.
- Production deployment, DNS, TLS, or production data migration.

## 2. Database

Migration `apps/api/db/migrations/010_platform_admin.sql` adds:

- `platform_staff` - user, role, status, grantor, grant/revoke timestamps, with a
  unique row per user and an updated-at trigger.
- `support_access_grants` - tenant, grantee, grantor, kind, reason code/text,
  expiry, revocation, and a partial unique index for one active grant per tenant
  and grantee.
- `platform_access_reviews` - reviewer, notes, findings JSONB, and creation time.
- `feature_flags` - key, name, description, enabled, rollout percentage, public
  visibility, and actor references.
- `feature_flag_overrides` - flag, tenant, enabled value, actor, and update time.
- `notifications` type expansion for `platform.break_glass` and
  `platform.support_access`.
- `audit_events.chain_sequence`, `prev_hash`, `event_hash`, a unique sequence
  index, and the singleton `audit_chain_state`.
- `audit_event_canonical()`, `audit_events_chain()`, and `audit_verify_chain()`.

The migration backfills existing audit rows in `(created_at, id)` order, then
installs the insert trigger. The seeded `community.talk_pages` flag is enabled at
100% rollout and public. The migration was applied to `kuroha` and `kuroha_test`.

## 3. API

### Platform session and tenants

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/platform/session` | Session |
| `GET` | `/api/v1/platform/overview` | Any active platform staff |
| `GET` | `/api/v1/platform/tenants` | `platform:tenants_read` |
| `GET` | `/api/v1/platform/tenants/{wikiId}` | `platform:tenants_read` |
| `POST` | `/api/v1/platform/tenants/{wikiId}/lifecycle` | `platform:tenants_manage` |

The session route returns `{ access: null }` for signed-in non-staff users and
never exposes tenant data. Every other platform route requires both a session
and an active platform role. Tenant responses include owner identity, member,
page, and open-report counts, and the last audit timestamp.

### Staff and access review

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/platform/staff` | `platform:staff_manage` |
| `POST` | `/api/v1/platform/staff` | `platform:staff_manage` |
| `PATCH` | `/api/v1/platform/staff/{userId}` | `platform:staff_manage` |
| `GET` | `/api/v1/platform/access-review` | `platform:access_review` |
| `POST` | `/api/v1/platform/access-review` | `platform:access_review` |

The last active platform administrator cannot be demoted or revoked. Staff
changes and access reviews write audit events. Review findings are computed from
current staff, tenant, grant, and audit state.

### Audit

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/platform/audit` | `platform:audit_read` |
| `GET` | `/api/v1/platform/audit/actions` | `platform:audit_read` |
| `GET` | `/api/v1/platform/audit/verification` | `platform:audit_read` |

The explorer supports action, actor, tenant, target type, date range, cursor,
and limit filters. Events include sequence, actor email/name, tenant slug,
previous hash, event hash, and redacted metadata. Verification reports the first
broken sequence and the last good hash.

### Support access

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/platform/support-access` | `platform:support_access` |
| `POST` | `/api/v1/platform/wikis/{wikiId}/support-access` | `platform:support_access` |
| `POST` | `/api/v1/platform/support-access/{grantId}/revoke` | `platform:support_access` |
| `GET` | `/api/v1/platform/wikis/{wikiId}/support-view` | `platform:support_access` |

Support users see their own grants; platform administrators see all grants. A
grant must target an active staff member with `platform:support_access`.
Standard grants are capped at 480 minutes, break-glass grants at 60, and both
require at least 5 minutes and a reason of at least 10 characters. Break-glass
grants notify other platform administrators in-app.

The support view is read-only and requires an active, non-expired grant for the
caller. It returns the tenant summary, members, page titles/statuses, domains,
community switches, and recent audit events. Every view writes
`support_access.used`.

### Feature flags

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/public/features?wiki={slug}` | Public |
| `GET` | `/api/v1/platform/feature-flags` | `platform:flags_manage` |
| `POST` | `/api/v1/platform/feature-flags` | `platform:flags_manage` |
| `PATCH` | `/api/v1/platform/feature-flags/{key}` | `platform:flags_manage` |
| `PUT` | `/api/v1/platform/feature-flags/{key}/overrides/{wikiId}` | `platform:flags_manage` |
| `DELETE` | `/api/v1/platform/feature-flags/{key}/overrides/{wikiId}` | `platform:flags_manage` |

Evaluation order is tenant override, global disabled, then deterministic
rollout. The public endpoint returns only flags marked public. The
`community.talk_pages` flag is enforced by `publicForum`, `createThread`, and
`createPost`, and hides the article talk link when disabled.

### Bootstrap CLI

`pnpm --filter @kuroha/api platform:grant <email> <role>` grants or updates
platform access; add `--revoke` to revoke. The CLI writes the same audit events
as the API and refuses to remove the last active administrator unless `--force`
is supplied.

## 4. Web

- `/platform` - aggregate tenant counts, staff count, active support grants,
  last review, and audit-chain status.
- `/platform/tenants` - tenant filters, counts, detail links, and a reason-coded
  lifecycle form.
- `/platform/tenants/[wikiId]` - tenant summary, domains, flag overrides, active
  support grants, and recent audit events.
- `/platform/audit` - filters, cursor pagination, action suggestions, event
  metadata, hashes, and a verify-chain action.
- `/platform/access-review` - findings, staff matrix, staff grant/update,
  recorded reviews, and active grants.
- `/platform/flags` - flag creation, global state, rollout, public visibility,
  and tenant overrides.
- `/platform/support` - grant creation, grant history, revoke, and support-view
  links.
- `/platform/support/[wikiId]` - read-only support view.
- The platform layout forwards the session cookie to the API, redirects
  unauthenticated visitors to login, and renders an access-required state for
  signed-in non-staff users. Navigation is filtered by permission.
- The public article page hides `Discuss this article` when the talk-page flag is
  disabled.

## 5. Tests

New API suite `apps/api/test/platform.e2e-spec.ts` covers:

- platform session null/staff behavior and the role matrix;
- non-staff denial, support/auditor permission boundaries, and last-admin
  protection;
- tenant list, detail, lifecycle transitions, invalid transitions, and audit
  filters/cursor pagination;
- support grant duration limits, duplicate grants, invalid grantee, read-only
  support view, revocation, expired access, and break-glass notifications;
- feature flag creation, public evaluation, tenant overrides, and the community
  kill switch;
- access review findings, review recording, and audit tamper detection.

All API test suites now reset `audit_chain_state` after truncating audit rows so
the hash chain starts at sequence 1 in each test.

New Playwright coverage verifies anonymous redirect, non-staff denial, the
access-required state, and axe checks on the platform denial page at desktop and
mobile widths.

## 6. Verification

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean (Next Pages-directory warning only) |
| `pnpm typecheck` | all 7 workspace projects pass |
| `pnpm test` | 5 files / 16 tests pass |
| `pnpm test:api` | 6 suites / 28 tests pass |
| `pnpm build` | Next.js 43 routes; API and worker compile |
| `pnpm test:e2e` | 33 passed, 1 intentionally skipped |

## 7. Limitations and follow-ups

- No MFA or step-up authentication for platform staff. This is a production
  blocker and must be implemented before enterprise use.
- No approval workflow for support access; grants are self-service within the
  permission bound and audited.
- Support view exposes page titles but not article bodies and is strictly
  read-only.
- Audit exploration uses SQL filters and cursor pagination; there is no
  full-text search or export UI.
- Audit retention, external anchoring, and WORM storage are not implemented.
- Feature flag changes are audited but not approval-gated.
- No PostgreSQL RLS; platform and tenant isolation remain application-enforced.
- No production deployment, DNS, TLS, or production migration was performed.

## 8. Gate checklist

- [x] Platform roles and permissions are explicit and deny-by-default.
- [x] The last active platform administrator cannot be removed through the API.
- [x] Tenant lifecycle actions require a reason and write audit events.
- [x] Support access is time-boxed, tenant-scoped, reason-coded, audited, and
      read-only.
- [x] Break-glass grants are limited to 60 minutes and notify administrators.
- [x] The audit chain verifies successfully, and tampering is detected.
- [x] Access review findings cover staff, tenant ownership, grants, and audit
      state; reviews can be recorded.
- [x] Feature flags are real controls with deterministic rollout and tenant
      overrides.
- [x] Cross-role and cross-tenant negative cases pass.
- [x] No deployment, DNS change, production migration, or push was performed.

## 9. Next step

Stage 10 has not started. Await owner review of the Stage 09 gate and approval
before proceeding.
