# ADR 0013: Production hardening for launch blockers

- Status: accepted for local implementation
- Date: 2026-12-04
- Scope: MFA enforcement, nonce-based CSP, feedback retention, RLS deferral

## Context

The Stage 11 review left eight production blockers. Some can be implemented and
tested locally; others require infrastructure, accounts, or an owner decision.
This ADR records the decisions taken locally and, importantly, which blockers
remain open.

No production environment exists. Nothing here is a production guarantee.

## Decisions

### TOTP two-factor authentication with server-side enforcement

Better Auth's `twoFactor` plugin adds TOTP enrolment, backup codes, and a second
sign-in step. The database gains `user."twoFactorEnabled"` and the `twoFactor`
table through migration `013_two_factor.sql`.

Enforcement is server-side, not UI-only:

- `REQUIRE_PLATFORM_MFA` makes `PlatformAccessService` reject privileged platform
  requests from accounts without MFA with 403 `PLATFORM_MFA_REQUIRED`.
- `REQUIRE_WIKI_OWNER_MFA` makes `WikiAccessService` reject step-up Wiki actions
  (settings, membership, domains, publishing, moderation, and similar) for owners
  and admins without MFA with 403 `WIKI_MFA_REQUIRED`.
- Both flags default to `false` for local development and API tests. Production
  configuration validation refuses to start unless both are `true`.

The check runs after authorization so it cannot be used to probe role existence.
Editor and member work is not blocked; the requirement targets the roles that can
change a Wiki's security posture.

Platform administration also rejects a session older than
`PLATFORM_SESSION_MAX_AGE_SECONDS` (default 43,200, i.e. 12 hours). The session
creation time comes from Better Auth and is carried in the API auth context; the
check runs after staff authorization but before step-up. A stale session gets 401
`PLATFORM_SESSION_EXPIRED` and must sign in again.

Residual: backup-code regeneration asks for the account password, so an account
without a password cannot replace its codes.

### Passkeys through Better Auth

The `@better-auth/passkey` plugin (version-matched to Better Auth 1.7.29) adds
WebAuthn registration, listing, removal, and passwordless sign-in. The schema is
migration `014_passkey.sql`. RP ID and origin default to the public app URL and
can be pinned with `PASSKEY_RP_ID` and `PASSKEY_ORIGIN`, which prevents a
credential from being accepted for a different registrable domain.

Passkeys complement TOTP; they do not replace the server-side MFA enforcement
for platform and Wiki administration. A passkey-only account can use its
passkey for step-up confirmation, but still cannot complete TOTP enrolment.

### Step-up for privileged mutations

A session can last 30 days, so a recent confirmation is required before
privileged writes when `REQUIRE_PLATFORM_STEP_UP` or `REQUIRE_WIKI_STEP_UP` is
enabled. `POST /api/v1/auth/step-up` accepts exactly one of the account password
or a fresh authenticator (TOTP) code. Passkey confirmation uses
`POST /api/v1/auth/step-up/passkey/options` followed by
`POST /api/v1/auth/step-up/passkey/verify`. Any successful method writes a grant
to `step_up_grants`, unique per session and scope and expiring after
`STEP_UP_TTL_SECONDS` (default 600). The guards reject unsafe requests with 403
`STEP_UP_REQUIRED` until a grant exists. Confirmations are rate limited and
audited as `auth.step_up`, including which method was used; neither the password,
the code, nor the assertion is logged. An active grant can be revoked for its
session from account settings; the revocation is audited as
`auth.step_up_revoked`.

A confirmation must name a `scope` from the platform/Wiki permission catalog;
a missing or unknown scope is rejected. The grant is stored against that exact
permission, and Platform and Wiki guards pass their required permission, so a
confirmation unlocks only the action the account was performing. There is no
wildcard grant, and a guarded mutation that does not declare a permission is
denied rather than satisfied by an unrelated grant. Passkey challenges carry the
requested scope.

A guard that rejects a request includes the required `scope` in the 403 body. The
web client intercepts that response, opens a confirmation dialog prefilled with
the account's available methods, confirms that exact scope, and retries the
original request once. Requests for the same scope share one dialog; different
scopes are shown one at a time. Account settings no longer offer a broad unlock
form: they show which actions are currently confirmed, when they expire, and a
control that clears every confirmation for the session. Security history names
the permission each confirmation unlocked, along with the method. The dialog
cancels with Escape and traps keyboard focus; Playwright covers both on desktop
and mobile. History also records completed email verifications and offers an
`email` category. Security-history and platform-audit cursors are HMAC-signed
with `CURSOR_HMAC_SECRET`, so editing a cursor payload is rejected instead of
returning a different page; `CURSOR_HMAC_SECRET_PREVIOUS` keeps earlier cursors
valid during rotation, and production refuses to start without the current
secret.

Account settings also ask for an inline confirmation before revoking a single
session, not only before signing out every other session.

Credential changes and factor removals also revoke every step-up grant for the
account, not only the current session: a password change or reset, disabling
two-factor authentication, removing a passkey, or regenerating backup codes. The
cleanup is best-effort, so a database failure cannot turn a completed credential
change into a failed request, and the grant TTL still bounds any stale grant.
When at least one grant was removed, the revocation is audited as
`auth.step_up_revoked` with the triggering action and the removed count.

The password path verifies the argon2id hash with the same parameters as
sign-in. The TOTP path forwards the raw session cookie and the web origin to
Better Auth's `/two-factor/verify-totp` endpoint, so the API does not decrypt or
duplicate storage of the TOTP secret; Better Auth rejects an unsafe request
without an `Origin`. The passkey path is verified by the API with
`@simplewebauthn/server`: a one-time challenge is stored per session, user
verification is required, the credential must belong to the authenticated user,
and the signature counter is updated after a successful assertion. All paths
share the existing per-user rate limit.

TOTP confirmation proves possession of a second factor, but it is not a
phishing-resistant assertion. Passkey confirmation is phishing-resistant because
it is bound to the RP ID and origin; the resulting grant is bound to the
confirmed permission, not to one individual request.

### Nonce-based Content Security Policy

CSP moves from static headers in `next.config.ts` to `middleware.ts`, which
generates a per-request nonce and sets it on the request and response. Next.js
applies the nonce to its own scripts.

- Production sends an enforcing policy with `script-src 'self' 'nonce-...'
  'strict-dynamic'` and no `unsafe-eval`.
- Development keeps `Content-Security-Policy-Report-Only` and allows
  `unsafe-eval` so the dev overlay and HMR work.
- The policy still allows inline **styles** because the design system uses
  runtime style attributes; this is a lower risk than inline scripts.

Residual: a staging run must confirm that no third-party script or inline
handler is broken by enforcement. Browser reports are not collected yet.

### Feedback retention is a scheduled deletion, not a database job

`beta_feedback` keeps open and triaged reports indefinitely and deletes resolved
or dismissed reports older than `FEEDBACK_RETENTION_DAYS` (default 180) through
`pnpm --filter @kuroha/api db:prune-feedback`. The script refuses a retention
below 30 days unless explicitly forced.

The owner must confirm the retention period and schedule the job. Until then,
retention is implemented but not operating.

### RLS is enforced locally

Full RLS needs a non-owner runtime role, request-scoped context, explicit
platform and background bypasses, and a staged migration. Doing it in one pass
would risk cross-tenant exposure. Stages B/C/D installed isolated, content,
community, media, search, and platform-bookkeeping policies; request, public,
and scoped platform contexts; and SECURITY DEFINER audit-chain functions. Stage
E sets `FORCE ROW LEVEL SECURITY`, switches the runtime to `kuroha_app`, keeps
owner credentials only for migrations and restores, and passes the full unit,
API, build, Playwright, RLS verification, and restore-drill gates. A production
policy review and managed restore drill remain. See
`docs/security/RLS_DESIGN.md`.

### Infrastructure blockers are documented, not simulated

Managed backups, approved RPO/RTO, object storage and antivirus, a verified email
sender, TLS automation, a staging environment, paging, and an independent
security review cannot be truthfully implemented locally. They are recorded as
owner actions in `docs/operations/EXTERNAL_BLOCKERS.md`.

## Consequences

- Privileged actions fail closed in production without MFA and a recent
  password, TOTP, or passkey step-up.
- CSP enforcement is real in production builds and testable in development
  without breaking the dev overlay.
- Feedback no longer grows without bound once the prune job is scheduled.
- Tenant isolation has two layers: application authorization and forced
  PostgreSQL RLS behind a non-owner runtime role.
- The release-readiness review remains "not approved" until external blockers
  close.

## Follow-ups

- Verify CSP enforcement in a staging browser and review collected reports.
- Schedule feedback pruning and confirm the retention period.
- Execute the RLS staged plan with restore drills between stages.
- Close the external blockers with owner-approved infrastructure.
