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

Residual: recovery-code regeneration UI and a standalone step-up challenge for
platform sessions shorter than the session lifetime are not implemented.

### Passkeys through Better Auth

The `@better-auth/passkey` plugin (version-matched to Better Auth 1.7.29) adds
WebAuthn registration, listing, removal, and passwordless sign-in. The schema is
migration `014_passkey.sql`. RP ID and origin default to the public app URL and
can be pinned with `PASSKEY_RP_ID` and `PASSKEY_ORIGIN`, which prevents a
credential from being accepted for a different registrable domain.

Passkeys complement TOTP; they do not replace the server-side MFA enforcement
for platform and Wiki administration. A passkey-only account still needs a
step-up design before it can be treated as equivalent to a fresh TOTP check.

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

### RLS is designed, not enabled

Full RLS needs a non-owner runtime role, request-scoped context, explicit
platform and background bypasses, and a staged migration. Doing it in one pass
would risk cross-tenant exposure. `docs/security/RLS_DESIGN.md` defines the
target model and stages; the blocker stays open.

### Infrastructure blockers are documented, not simulated

Managed backups, approved RPO/RTO, object storage and antivirus, a verified email
sender, TLS automation, a staging environment, paging, and an independent
security review cannot be truthfully implemented locally. They are recorded as
owner actions in `docs/operations/EXTERNAL_BLOCKERS.md`.

## Consequences

- Privileged actions fail closed in production without MFA.
- CSP enforcement is real in production builds and testable in development
  without breaking the dev overlay.
- Feedback no longer grows without bound once the prune job is scheduled.
- Tenant isolation still depends on application authorization until RLS ships.
- The release-readiness review remains "not approved" until external blockers
  close.

## Follow-ups

- Add a step-up challenge for sensitive platform actions.
- Add CSP report collection and a staging verification checklist.
- Schedule feedback pruning and confirm the retention period.
- Execute the RLS staged plan with restore drills between stages.
- Close the external blockers with owner-approved infrastructure.
