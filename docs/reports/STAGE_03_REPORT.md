# Stage 03 Report — Identity and Account Security

- **Date:** 2026-12-04
- **Stage:** 03
- **Status:** Complete locally; awaiting owner review at the stage gate
- **Stack:** Next.js web + NestJS API + worker (owner-selected shape B)
- **Repository:** `G:\Developing\kuroha`
- **Branch:** `stage-03-identity`
- **Remote:** `https://github.com/Yuta2Endo/kuroha` (not pushed)

> **Revision 2 — Better Auth (2026-12-04).** After the first Stage 03 review, the
> owner resolved D-09 in favour of Better Auth, requested OIDC support, and chose
> Resend for email. The active design is
> `docs/adr/0004-better-auth-and-resend.md`. Sections below describe the retired
> custom identity implementation and are retained for history.
>
> Active implementation:
>
> - Better Auth 1.7.29 is hosted by Next.js at `/api/auth/*`.
> - The NestJS API exposes `GET /api/v1/users/me` and validates sessions through
>   Better Auth introspection; it no longer owns registration, login, recovery,
>   or session storage.
> - `002_better_auth.sql` creates `user`, `session`, `account`, `verification`,
>   and `rateLimit`; `001_identity.sql` is retained but inactive.
> - Resend is used when `RESEND_API_KEY` is set; otherwise the development
>   outbox at `/dev/outbox` captures verification and recovery links.
> - Generic OIDC is environment-gated and has not been tested against a live
>   provider.
> - Current verification: 5 Vitest files / 16 tests; 1 Jest suite / 3 tests;
>   21 Playwright tests passed and 1 intentionally skipped; production build
>   succeeds with 21 routes.
>
> The custom `/api/v1/auth/*`, CSRF, Origin, rate-limit, and session endpoints
> listed in the historical sections are removed.

## 1. Scope

Stage 03 introduces the first real account surface:

- Email/password registration with email verification.
- Sign-in, sign-out, and server-side sessions.
- Password recovery with single-use, expiring reset tokens.
- Profile display name, locale, and preferences.
- Session listing and revocation.
- Security and session tests at the API and browser levels.
- A written auth threat model.

Explicitly out of scope:

- Tenant membership, Wiki roles, and cross-tenant authorization.
- Wiki creation, content, editing, media, search, or moderation.
- MFA, passkeys, or a live provider-tested OIDC deployment.
- A verified production Resend sender.
- Deployment, DNS changes, production database migration, or spending.
- Account deletion, data export, or legal retention policy.

The owner selected Better Auth for D-09 after the first revision. The active
identity design is recorded in `docs/adr/0004-better-auth-and-resend.md`.

## 2. Delivered workstreams

### 2.1 API

All routes are under `/api/v1`.

| Method | Route | Behaviour |
|---|---|---|
| `GET` | `/auth/csrf` | Issues a CSRF cookie and returns the token |
| `POST` | `/auth/register` | Creates an unverified account; generic 202 response |
| `POST` | `/auth/login` | Verifies credentials and creates an opaque session |
| `POST` | `/auth/logout` | Revokes the current session and clears cookies |
| `POST` | `/auth/verify-email` | Consumes a single-use verification token |
| `POST` | `/auth/recovery` | Requests a reset token; generic 202 response |
| `POST` | `/auth/recovery/confirm` | Resets the password and revokes all sessions |
| `GET` | `/users/me` | Returns the authenticated public profile |
| `PATCH` | `/users/me` | Updates display name, locale, and preferences |
| `GET` | `/users/me/sessions` | Lists the current user's sessions |
| `DELETE` | `/users/me/sessions/:id` | Revokes one session owned by the user |

The existing `GET /health` remains outside the auth surface.

### 2.2 Persistence

`apps/api/db/migrations/001_identity.sql` creates:

- `users` — UUID, normalized unique email, display email, display name, Argon2id
  hash, status, locale, JSONB preferences, verification timestamp.
- `sessions` — token hash, user agent, IP hash, last-seen timestamp, expiry, and
  revocation timestamp.
- `email_verification_tokens` — hashed token, expiry, and consumption timestamp.
- `password_reset_tokens` — hashed token, expiry, and consumption timestamp.
- `auth_events` — append-only-style event records with hashed email/IP, user
  agent, and JSONB metadata.
- `auth_rate_limits` — fixed-window counters keyed by hashed IP or email.

`apps/api/scripts/migrate.mjs` applies sorted SQL files transactionally and
tracks them in `schema_migrations`. The local and test databases have both been
migrated.

### 2.3 Web

New or rewritten routes:

| Route | Delivered state |
|---|---|
| `/login` | Working sign-in form with generic errors and CSRF bootstrap |
| `/register` | Working registration with client validation and verification path |
| `/verify-email` | Token verification panel with busy, success, and error states |
| `/forgot-password` | Generic recovery request form |
| `/reset-password` | Single-use reset form with password confirmation |
| `/account` | Profile, preferences, session list, revocation, and sign-out |

The header and mobile menu now show the signed-in display name and a sign-out
action, or a Sign in link for anonymous visitors. Auth state changes are broadcast
through a browser event so the header updates without a full reload.

Components:

- `apps/web/lib/auth-api.ts` — typed fetch client with credentials, CSRF header,
  error normalization, and no client-side session storage.
- `apps/web/components/account-nav.tsx` — desktop and mobile account entry.
- `apps/web/components/auth/login-form.tsx`
- `apps/web/components/auth/register-form.tsx`
- `apps/web/components/auth/forgot-password-form.tsx`
- `apps/web/components/auth/reset-password-form.tsx`
- `apps/web/components/auth/verify-email-panel.tsx`
- `apps/web/components/auth/account-panel.tsx`

### 2.4 Security controls

- Argon2id password hashing with a dummy hash for unknown-email timing
  equalization.
- Opaque session tokens; only SHA-256 hashes are stored.
- `HttpOnly`, `SameSite=Lax`, path-scoped session cookie; `Secure` when
  configured.
- Non-HttpOnly CSRF cookie plus `X-CSRF-Token` header, compared in constant time.
- Global Origin/Sec-Fetch-Site guard for unsafe methods.
- Database-backed rate limits for registration, login, verification, recovery,
  and reset.
- Generic registration, login, and recovery responses to reduce enumeration.
- Single-use verification and reset tokens, hashed at rest.
- Password reset revokes every existing session.
- `Cache-Control: private, no-store` for auth and user routes.
- Authentication events without raw emails, passwords, or tokens.
- Development-only token exposure behind `AUTH_DEV_EXPOSE_TOKENS`; production
  defaults to false.

The full analysis is in `docs/security/STAGE_03_THREAT_MODEL.md`.

### 2.5 Tests and CI

- `apps/api/test/auth.e2e-spec.ts` — 8 API integration tests covering the
  lifecycle, cookie flags, CSRF, Origin, enumeration, verification, recovery,
  revocation, and rate limiting.
- `apps/api/test/setup-env.ts` — test environment against `kuroha_test`.
- `apps/web/e2e/auth.spec.ts` — browser flows for registration, verification,
  login, profile update, sign-out, recovery, reset, and axe checks.
- `apps/web/e2e/portal.spec.ts` — existing portal checks, now also exercised
  against the auth-aware header.
- `apps/api/scripts/reset-test-db.mjs` — truncates test identity tables and
  refuses to run against a database whose name is not `kuroha_test`.
- `.github/workflows/ci.yml` — PostgreSQL 18 service, migration step, unit tests,
  API integration tests, build, and Playwright E2E.

## 3. Data and request flow

1. The browser calls `GET /auth/csrf`; the API sets `kuroha_csrf`.
2. Registration validates the DTO, hashes the password, creates the user and a
   verification token, and returns a generic 202 response.
3. Verification consumes the hashed token and marks the email verified.
4. Login verifies Argon2id, creates a session row, sets `kuroha_session` and a
   rotated `kuroha_csrf`, and returns the public user.
5. The web client sends the session cookie automatically and attaches the CSRF
   header to unsafe requests.
6. `/users/me` resolves the session hash, rejects revoked or expired sessions,
   and returns only the public profile.
7. Logout revokes the session and clears both cookies.

## 4. Files changed

### API

`apps/api/db/migrations/001_identity.sql`,
`apps/api/scripts/migrate.mjs`,
`apps/api/scripts/reset-test-db.mjs`,
`apps/api/src/auth/*`,
`apps/api/src/common/*`,
`apps/api/src/config/config.module.ts`,
`apps/api/src/database/*`,
`apps/api/src/types/express.d.ts`,
`apps/api/src/app.module.ts`,
`apps/api/src/app.setup.ts`,
`apps/api/src/main.ts`,
`apps/api/jest.config.cjs`,
`apps/api/test/*`,
`apps/api/package.json`.

### Web

`apps/web/lib/auth-api.ts`,
`apps/web/components/account-nav.tsx`,
`apps/web/components/auth/*`,
`apps/web/components/site-header.tsx`,
`apps/web/components/mobile-menu.tsx`,
`apps/web/app/login/page.tsx`,
`apps/web/app/register/page.tsx`,
`apps/web/app/verify-email/page.tsx`,
`apps/web/app/forgot-password/page.tsx`,
`apps/web/app/reset-password/page.tsx`,
`apps/web/app/account/page.tsx`,
`apps/web/next.config.ts`,
`apps/web/package.json`,
`apps/web/e2e/auth.spec.ts`.

### Shared, tooling, and documentation

`packages/contracts/src/index.ts`,
`packages/contracts/src/index.test.ts`,
`.env.example`,
`playwright.config.ts`,
`.github/workflows/ci.yml`,
`docs/adr/0003-identity-and-sessions.md`,
`docs/security/STAGE_03_THREAT_MODEL.md`,
`docs/reports/STAGE_03_REPORT.md`,
`README.md`.

## 5. Verification

All commands were run locally on Windows with Node.js 26.13.0 and pnpm 12.16.1.
The API tests use a local PostgreSQL 18 container; no production database was
touched.

| Command | Result |
|---|---|
| `pnpm format:check` | Passed |
| `pnpm lint` | Passed |
| `pnpm typecheck` | Passed for all 7 workspace projects |
| `pnpm test` | 5 files, 16 tests passed |
| `pnpm test:api` | 2 suites, 8 tests passed |
| `pnpm build` | Passed; Next.js production build and API/worker compilation |
| `pnpm test:e2e` | 21 passed, 1 intentionally skipped (desktop run of the mobile-menu test), 17.4s |

The GitHub Actions workflow has not run remotely because nothing has been
pushed. Local commands match the workflow steps.

## 6. Accessibility

- Auth forms use labelled inputs, associated hints and errors, and visible focus
  states.
- Error and success messages use live regions.
- Busy states use `aria-busy` and disabled controls.
- The auth forms are keyboard operable, and the mobile account menu retains
  Escape close and focus restoration.
- Axe checks for WCAG 2.0/2.1/2.2 A and AA run on `/login` and `/register` in
  desktop and mobile Chromium; no critical or serious violations are reported.
- Not done: manual screen-reader testing, full keyboard walkthrough of every auth
  state, and Firefox/WebKit coverage.

## 7. Security and tenancy

Stage 03 authenticates a platform user. It does **not** authorize a user inside a
Wiki or tenant. There is no `wiki_id`, membership, role, or tenant-scoped query
in this stage. A client-supplied tenant identifier is still never accepted as
proof of context, and Stage 04 must derive tenant context from the verified host
before adding tenant reads or writes.

The identity cookie is intentionally host-only by default. Do not set a broad
`COOKIE_DOMAIN` until the portal, Wiki subdomain, and custom-domain session
strategy is approved.

## 8. Limitations and deviations

1. **First-party identity, not an approved provider.** D-09 remains open. This is
   a reversible implementation, not a final vendor decision.
2. **No production email delivery.** Verification and recovery links are returned
   only when `AUTH_DEV_EXPOSE_TOKENS=true`; production would otherwise leave
   users unable to complete those flows.
3. **No MFA.** Administrator and owner MFA is still required before production.
4. **Fixed-window, database-backed rate limits.** Not an edge or distributed
   limiter.
5. **No tenant or role authorization.** Stage 04 work.
6. **No account deletion, export, or retention policy.**
7. **Host-only cookies locally.** Cross-subdomain and custom-domain behavior is
   undecided.
8. **CSP remains report-only.**
9. **Chromium only.** Firefox and WebKit are not enabled.
10. **No manual accessibility audit.**
11. **No production deployment or remote CI run.**
12. **No license.** Licensing remains an owner decision.

## 9. Stage 03 gate checklist

| Gate item from `docs/14_ROADMAP.md` | Status |
|---|---|
| Registration, login, session, and recovery according to the approved identity architecture | Met provisionally; the architecture is recorded in ADR 0003 and D-09 remains open |
| User profile and preferences | Met |
| Security and session tests | Met; API integration, browser, CSRF, Origin, revocation, and rate-limit tests pass |
| Auth threat model | Met in `docs/security/STAGE_03_THREAT_MODEL.md` |
| E2E flows pass | Met; 21 passed, 1 intentionally skipped |
| Lint / typecheck / test / build baseline | Met locally |
| CI green | Workflow defined; local equivalent passes; not executed remotely |
| No production mutation | Met; no push, deploy, DNS, or production migration |

## 10. Owner decisions and follow-ups

Before Stage 04:

- Approve or reject the Stage 03 gate.
- Confirm whether to keep the first-party identity implementation for now or
  replace it with Better Auth/Auth.js or an external OIDC provider (D-09).
- Choose an email provider and the production recovery/verification policy.
- Define MFA scope for platform administrators and Wiki owners.
- Confirm cookie scope for the portal, Wiki subdomains, and custom domains.
- Confirm retention for sessions, auth events, and reset tokens.
- Confirm that no push is wanted yet and that no license is added yet.
- Optionally replace the placeholder local Git identity
  `KUROHA <kuroha@localhost>` with the owner identity.

## 11. Exact next step

1. Owner reviews this report, the threat model, ADR 0003, and the account flows
   locally.
2. If approved, Stage 04 may begin with tenant resolution from the verified host,
   Wiki membership and roles, and cross-tenant denial tests.
3. Do not push, deploy, create DNS records, run production migrations, or connect
   production data without separate approval.

## 12. Attestation

No production system, DNS record, deployment, or cloud resource was changed.
Nothing was pushed to the remote. No license was added. The only database
changes were the local development and test databases. Stage 04 was not started.
