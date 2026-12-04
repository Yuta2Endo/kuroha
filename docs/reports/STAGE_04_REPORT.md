# Stage 04 Report — Tenant and Domain Foundation

- **Date:** 2026-12-04
- **Stage:** 04
- **Status:** Complete locally; awaiting owner review at the stage gate
- **Stack:** Next.js web + NestJS API + worker (owner-selected shape B)
- **Repository:** `G:\Developing\kuroha`
- **Branch:** `stage-04-tenant-domain`
- **Remote:** `https://github.com/Yuta2Endo/kuroha` (not pushed)

## 1. Scope

Stage 04 establishes the tenant boundary before Wiki content and workspaces:

- Wiki lifecycle and visibility.
- Server-side tenant context from the request host.
- Wiki membership and a fixed role/permission matrix.
- Custom-domain ownership challenges and verification state.
- Append-only audit events for privileged actions.
- Cross-tenant negative tests.

Explicitly out of scope:

- Wiki article content, editing, revisions, media, search, and moderation.
- Wiki workspace UI, theming, settings screens, and subdomain routing (Stage 05).
- PostgreSQL RLS, automated TLS issuance, and a DNS verification worker.
- Invitations, Wiki deletion/retention, slug redirects, billing, and production
  deployment.

## 2. Database

Migration `003_tenancy.sql` creates:

- `wikis` — UUID tenant ID, unique slug, name, description, visibility,
  lifecycle status, owner, locale, and timestamps. Slug format and reserved
  names are enforced by database checks.
- `wiki_domains` — normalized globally unique hostnames, verification and TLS
  status, primary-domain flag, SHA-256 challenge hash, and timestamps.
- `wiki_memberships` — unique `(wiki_id, user_id)` with invited/active/suspended
  status.
- `wiki_role_assignments` — fixed roles with a composite foreign key to
  membership.
- `audit_events` — actor, Wiki, action, target, reason, redacted metadata, and
  timestamp, protected by an append-only trigger.

Migration `004_audit_fk_restrict.sql` changes audit foreign keys to `RESTRICT` so
a cascading delete cannot rewrite append-only history.

The test database was migrated with both files. `reset-test-db.mjs` truncates all
tenant tables in dependency order.

## 3. Tenant context and host resolution

`GET /api/v1/tenant/context` derives context from the normalized `Host` header:

| Host | Result |
|---|---|
| `kuroha.org`, `www.kuroha.org` | portal |
| `{slug}.kuroha.org` | Wiki only when slug exists and Wiki status is `active` |
| Verified custom host with TLS `active` | Wiki only when the Wiki is `active` |
| Unknown, draft, suspended, archived, unverified, or TLS-pending host | `404 TENANT_NOT_FOUND` |

There is no fallback tenant. A caller-supplied Wiki ID is never treated as proof
of tenant scope; API controllers resolve the Wiki and then authorize membership.

## 4. Role matrix

| Role | read | update | manage members | manage domains | manage lifecycle | audit read |
|---|---:|---:|---:|---:|---:|---:|
| owner | yes | yes | yes | yes | yes | yes |
| admin | yes | yes | yes | yes | no | yes |
| editor | yes | yes | no | no | no | no |
| moderator | yes | no | no | no | no | yes |
| member | yes | no | no | no | no | no |

Non-members receive `404 WIKI_NOT_FOUND`. Missing permission returns
`403 WIKI_PERMISSION_DENIED`. Owners cannot be removed or demoted through member
endpoints.

## 5. API

All routes use `SessionGuard` and are under `/api/v1`.

### Wikis

- `GET /wikis`
- `POST /wikis`
- `GET /wikis/:wikiId`
- `PATCH /wikis/:wikiId`
- `POST /wikis/:wikiId/activate`
- `POST /wikis/:wikiId/suspend`
- `POST /wikis/:wikiId/archive`
- `GET /wikis/:wikiId/audit`

### Members

- `GET /wikis/:wikiId/members`
- `POST /wikis/:wikiId/members`
- `PATCH /wikis/:wikiId/members/:userId`
- `DELETE /wikis/:wikiId/members/:userId`

### Domains

- `GET /wikis/:wikiId/domains`
- `POST /wikis/:wikiId/domains`
- `POST /wikis/:wikiId/domains/:domainId/verify`
- `DELETE /wikis/:wikiId/domains/:domainId`

### Tenant context

- `GET /tenant/context`

DTO bodies use explicit `ValidationPipe({ expectedType })` because `tsx`/esbuild
does not emit decorator metadata. Controllers also use explicit `@Inject(...)` for
the same reason.

## 6. Custom-domain verification

1. Owner submits a hostname.
2. The API normalizes it, rejects platform/localhost names, and creates a
   pending domain with a random 32-byte token. Only the SHA-256 hash is stored.
3. The API returns the TXT record name `_kuroha-challenge.<hostname>` and the raw
   token once.
4. `verify` resolves TXT records and compares hashes.
5. A match marks the domain `verified`; TLS stays `pending`.
6. Host resolution requires both `verification_status = verified` and
   `tls_status = active`.

DNS errors mark verification `failed`. The current verification call is
synchronous and has no retry worker.

## 7. Tests

`apps/api/test/tenancy.e2e-spec.ts` overrides `SessionGuard` with a fake
`x-test-user` header and a fake DNS resolver. Five tests cover:

- Cross-tenant read, update, membership, domain, and audit access returning 404.
- Role denial for an editor attempting membership changes (403).
- Draft, suspended, and unknown hosts failing closed; platform hosts resolving to
  portal.
- Reserved slug rejection (400).
- Custom-domain challenge verification and the TLS gate.
- Audit append-only enforcement.

`reset-test-db.mjs` also truncates Better Auth and legacy identity tables.

Playwright signs in, creates a Wiki through the API, reads it back through an
authenticated API request, then signs out and verifies the API rejects the
request.

## 8. Verification

Verified locally on 2026-12-04:

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean |
| `pnpm typecheck` | all 7 workspace projects pass |
| `pnpm test` | 5 files / 16 tests pass |
| `pnpm test:api` | 2 suites / 8 tests pass |
| `pnpm build` | Next.js 21 routes; API and worker compile |
| `pnpm test:e2e` | 21 passed, 1 intentionally skipped |

Migration files were applied to the local development and test databases. No
production database, DNS record, deployment, or push was changed.

## 9. Limitations and risks

1. **No PostgreSQL RLS.** Isolation depends on authorization code and database
   constraints. A missed check would be a critical cross-tenant defect.
2. **No TLS automation.** `tls_status` must be activated externally; the API does
   not request or validate certificates.
3. **Synchronous DNS verification.** There is no worker retry or propagation
   delay handling.
4. **No Wiki workspace UI.** The API exists; Stage 05 adds the workspace,
   theming, settings, and subdomain routing.
5. **No invitation flow.** Members must already have a KUROHA account.
6. **No deletion/retention workflow.** The lifecycle states exist, but hard
   deletion and legal hold are not implemented.
7. **No slug redirects.** Renaming a slug does not yet create canonical redirects.
8. **Rate limits are not yet applied** to Wiki creation or domain verification.
9. **No MFA requirement** for Wiki owners or administrators.
10. **No production email or OIDC provider** has been exercised.

## 10. Gate checklist

- [x] Wiki lifecycle, visibility, owner, and timestamps persisted.
- [x] Tenant context derived from host, not client input.
- [x] Membership and role model with fixed permissions.
- [x] Cross-tenant read/write/member/domain/audit negative tests.
- [x] Draft/suspended/unknown host fail-closed tests.
- [x] Custom-domain challenge and TLS gate tests.
- [x] Append-only audit events.
- [x] Lint, typecheck, unit, API, build, and E2E gates green.
- [x] ADR and report written.
- [ ] Owner review and Stage 05 approval.

## 11. Next step

Owner reviews this report and ADR 0005, then approves Stage 05. Stage 05 should
build the Wiki workspace, theming/settings surfaces, and subdomain routing on top
of the tenant API without weakening the host-derived boundary.

## 12. Attestation

No push, deployment, DNS change, production migration, or spending occurred.
No secrets or production credentials were added. The working tree is committed
locally on `stage-04-tenant-domain` and not pushed.
