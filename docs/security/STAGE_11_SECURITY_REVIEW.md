# Stage 11 Security Review

- Date: 2026-12-04
- Scope: local Stage 11 beta and stabilization changes
- Method: manual code review, authorization matrix review, targeted negative
  tests, dependency audit, and repository secret scan
- Result: no new critical or high finding left unfixed in the reviewed scope;
  production blockers remain and are listed below

This is an internal review, not an independent penetration test. It does not
certify the platform for production.

## 1. Reviewed surfaces

- authentication and session handling in `apps/web/lib/auth.ts` and
  `apps/api/src/auth/session.guard.ts`;
- request middleware order and CORS in `apps/api/src/app.setup.ts`;
- tenant context, Wiki permissions, and member management in `apps/api/src/tenancy`;
- platform roles, support access, audit, and feature flags in
  `apps/api/src/platform`;
- media upload and delivery in `apps/api/src/media` and
  `apps/web/app/api/media`;
- feedback intake and triage in `apps/api/src/feedback`;
- security headers and CSP in `apps/web/middleware.ts` and
  `apps/web/next.config.ts`;
- dependency and secret exposure.

## 2. Findings and disposition

### F1. No Origin validation on unsafe API requests - fixed

The API accepted state-changing requests from any origin as long as the session
cookie was present. `SameSite=Lax` reduced but did not eliminate the risk.

Fix: `apps/api/src/common/origin-guard.middleware.ts` rejects `POST`, `PUT`,
`PATCH`, and `DELETE` requests whose `Origin` is present and not in
`WEB_ORIGIN` or the comma-separated `TRUSTED_ORIGINS`. Requests without an
`Origin` header still pass because non-browser clients and tests do not send
one, and the session cookie remains required. Local subdomain origins are
allowed only outside production.

Verification: `apps/api/test/security.e2e-spec.ts` covers untrusted origins,
malformed origins, the portal origin, local Wiki subdomains, absent origins, and
safe methods.

Residual: this is defense in depth, not a token-based CSRF scheme. The session
cookie remains `SameSite=Lax` and `HttpOnly`.

### F2. CSP was report-only and permissive - fixed for production

The Content Security Policy was report-only, always allowed `unsafe-eval`, and
hardcoded `https://api.kuroha.org` in `connect-src`.

Fix in `apps/web/middleware.ts` and `apps/web/next.config.ts`:

- middleware generates a per-request nonce and returns a policy with
  `script-src 'self' 'nonce-...' 'strict-dynamic'`;
- production sends an enforcing `Content-Security-Policy`; development keeps
  `Content-Security-Policy-Report-Only` so the dev overlay and HMR are not
  broken;
- `unsafe-eval` is removed in production;
- `connect-src` derives from `NEXT_PUBLIC_API_BASE_URL` instead of a hardcoded
  host;
- adds `object-src 'none'`, `frame-src 'none'`, `manifest-src 'self'`,
  `worker-src 'self' blob:`, `media-src 'self' blob:`, and
  `upgrade-insecure-requests` in production.

Residual: inline **styles** remain allowed, and enforced CSP has not been
validated in a staging browser. `/api/csp-report` accepts legacy and Reporting
API payloads, enforces an 8 KiB byte limit, redacts URL query strings, strips
control characters, rate-limits clients in memory, and writes structured JSON
logs. Durable storage, aggregation, and alerting remain deployment work.

### F3. Feedback could be submitted without a limit - fixed

Feedback is a write endpoint tied to an account. It now allows five submissions
per user per rolling hour and returns `429 FEEDBACK_RATE_LIMITED` beyond that.
The limit uses the same `auth_rate_limits` table as community writes.

Verification: `apps/api/test/feedback.e2e-spec.ts` submits five reports and
asserts the sixth is rejected.

### F4. Feedback queue permissions - verified

`platform:feedback_manage` is granted to `platform_admin` and `support`, not to
`auditor`. Tests assert that an auditor receives 403 on list and triage, an
ordinary user receives 403, and an unknown item returns 404. Triage writes an
audit event.

### F5. Stale product copy claimed accounts were unavailable - fixed

The footer and `/create` page still described a preview with no accounts or
publishing. `/create` is now a working, authenticated Wiki creation form, and
the footer describes the beta truthfully. `/feedback` is linked from the footer.

### F6. Unauthenticated feedback page exposes a form - accepted

`/feedback` renders without a session so the submit action can return a clear
sign-in prompt. No data is accepted without a session; the API guard rejects
anonymous posts with 401. This is intentional and tested.

### F7. Feedback contains user-authored text - accepted with controls

Feedback is stored as plain text, rendered as text, never interpreted as
Markdown or HTML, and visible only to platform staff with the dedicated
permission. It is excluded from request logs. Input is length-limited and
trimmed. Resolved and dismissed feedback is pruned after
`FEEDBACK_RETENTION_DAYS` (default 180) by `db:prune-feedback`; the schedule and
the final period still require an owner decision.

### F8. Privileged roles could act without a second factor - fixed locally

TOTP two-factor authentication is implemented through Better Auth and enforced
server-side:

- platform requests from accounts without MFA return 403 `PLATFORM_MFA_REQUIRED`
  when `REQUIRE_PLATFORM_MFA=true`;
- Wiki owner/admin step-up actions return 403 `WIKI_MFA_REQUIRED` when
  `REQUIRE_WIKI_OWNER_MFA=true`;
- production configuration refuses to start unless both flags are `true`.

Covered by `apps/api/test/mfa.e2e-spec.ts`. Passkeys are implemented as a second
authentication method, and a step-up challenge using the password, a fresh TOTP
code, or a passkey assertion now gates privileged mutations (see F12). Starting MFA enrolment,
enabling MFA after TOTP verification, disabling MFA, regenerating backup codes,
and adding or removing a passkey now write hash-chained `auth.*` audit events.
The audit write is best-effort and does not expose passwords, codes, secrets, or
credential material. See `docs/reports/STAGE_11_AUTH_AUDIT.md`.

### F11. Passkeys were unavailable - implemented

WebAuthn passkeys are provided by `@better-auth/passkey` 1.7.29 (first-party
Better Auth plugin, added as a direct web dependency). Users can register,
list, and remove passkeys from the account page and sign in without a password.
Credentials are stored in the `passkey` table with a cascade delete from the
user. The RP ID and origin default to `NEXT_PUBLIC_APP_URL` and can be pinned
with `PASSKEY_RP_ID` and `PASSKEY_ORIGIN` so a credential is never accepted for a
different registrable domain.

Verified in `apps/web/e2e/passkey.spec.ts` with a Chromium CDP virtual
authenticator: registration, listing, sign-out, and passwordless sign-in.
Residual: no attestation policy, no passkey-only account recovery policy, and no
hardware-authenticator test.

### F12. Privileged mutations trusted a long-lived session - fixed locally

Platform and Wiki mutations now require a recent confirmation when
`REQUIRE_PLATFORM_STEP_UP` or `REQUIRE_WIKI_STEP_UP` is enabled. The grant is
stored in `step_up_grants`, scoped to one session, expires after
`STEP_UP_TTL_SECONDS` (default 600 seconds), and is recorded as `auth.step_up` in
the audit trail, including which method was used.

Confirmation accepts exactly one of the account password, a fresh TOTP code, or a
passkey assertion. The password path verifies the argon2id hash with the same
parameters as sign-in. The TOTP path forwards the raw session cookie to Better
Auth's `/two-factor/verify-totp` endpoint, so the API does not decrypt or store a
second copy of the TOTP secret. The passkey path generates a one-time challenge
per session, verifies the assertion in the API with `@simplewebauthn/server`
against the credential owned by the authenticated user, requires user
verification, and updates the signature counter. All paths rate limit attempts
to 10 per 15 minutes and never log the password, code, or assertion. An active
grant can be revoked for the current session; the revocation is audited as
`auth.step_up_revoked`. Covered by `apps/api/test/step-up.e2e-spec.ts` and the
passkey step-up flow in `apps/web/e2e/passkey.spec.ts`.

Residual: TOTP is a fresh second factor but not a phishing-resistant assertion.
Passkey confirmation is phishing-resistant and origin-bound, but the resulting
grant is session-wide and not bound to the specific mutation; revocation is per
session and does not lock other sessions; the TTL is a local default, not an
approved policy.

### F9. Feedback had no retention path - implemented, schedule pending

`db:prune-feedback` deletes resolved or dismissed reports older than
`FEEDBACK_RETENTION_DAYS` (default 180, below 30 refused without a force flag).
The job is not scheduled and the period is not owner-approved.

### F10. RLS is enforced locally; production review remains

`docs/security/RLS_DESIGN.md` defines the rollout. Stages B/C/D policies and
request, public, and scoped platform contexts are exercised by app-role suites,
forced RLS, and a restore drill locally. A production policy review against the
managed database and real data remains an owner action.

## 3. Authorization matrix (feedback)

| Actor | Submit | List | Triage |
|---|---|---|---|
| Anonymous | 401 | 401 | 401 |
| Signed-in user | 201, rate limited | 403 | 403 |
| Platform auditor | 201, rate limited | 403 | 403 |
| Platform support | 201, rate limited | 200 | 200 |
| Platform admin | 201, rate limited | 200 | 200 |

## 4. Controls verified

- Tenant boundaries are enforced by server-side guards and explicit `wiki_id`
  predicates; cross-tenant negative tests remain in the API suite.
- Platform routes require an active platform role plus a named permission.
- The audit trail is append-only and hash-chained; triage records status
  transitions without copying the feedback message.
- Uploads remain type- and size-limited with a controlled delivery route.
- Request logs contain no query strings, cookies, bodies, or content.
- Secrets are not committed; `pnpm security:secrets` and
  `pnpm audit --prod --audit-level moderate` pass. The earlier five moderate
  `sanitize-html` advisories were cleared by the 2026-12-05 upgrade to 2.18.2
  (see `docs/reports/STAGE_11_SANITIZE_HTML_UPGRADE.md`).

## 5. Residual and production blockers

| Risk | Status | Required before production |
|---|---|---|
| No MFA for platform staff and Wiki owners | fixed locally | TOTP, passkeys, and a password-or-TOTP-or-passkey step-up challenge implemented; production must enable both step-up flags |
| No enforced PostgreSQL row-level security | fixed locally | Forced RLS, non-owner runtime, and app-role suites pass; review policies against the managed database before launch |
| No media antivirus or object storage | open | Scan uploads; move media to versioned object storage |
| CSP inline styles; enforcement unverified in staging | accepted for beta | Verify nonce CSP in a staging browser and collect reports |
| Origin check is not a CSRF token | accepted for beta | Evaluate double-submit or signed token if cookie scope widens |
| No independent penetration test | open | Commission a review before public launch |
| No feedback retention policy | open | Define retention and deletion before public launch |
| Session validation calls the web auth service per request | mitigated locally | A bounded per-process cache (30s TTL, 300s outage grace) avoids the hop and checks the shared `"session"` table before reuse; test multi-instance cache coherence and revocation timing in a deployed environment |

## 6. Reproduce the checks

```bash
pnpm test:api
pnpm security:secrets
pnpm audit --prod --audit-level moderate
```

`apps/api/test/security.e2e-spec.ts` and
`apps/api/test/feedback.e2e-spec.ts` are the review's executable evidence.
