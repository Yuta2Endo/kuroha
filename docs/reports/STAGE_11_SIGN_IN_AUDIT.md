# Stage 11: Audit Sign-ins and Password Changes

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: successful password/passkey sign-ins and password changes

## Why

The account security history only showed factor changes and step-up events. A
successful sign-in or password change left no local audit row, so the history
could not answer the two most basic account-security questions: when was this
account accessed, and when did its password change?

## What changed

The existing Better Auth `after` hook in `apps/web/lib/auth.ts` now maps three
more successful paths:

| Better Auth path | Audit action | Metadata |
|---|---|---|
| `/sign-in/email` | `auth.signed_in` | `{"method":"password"}` |
| `/passkey/verify-authentication` | `auth.signed_in` | `{"method":"passkey"}` |
| `/change-password` | `auth.password_changed` | `{"method":"password"}` |

Password sign-in and passkey sign-in responses contain the signed-in user even
though the after-hook may not yet have a request-scoped session. The mapper uses
that response user only for these two paths and only to identify the actor. It
never stores the session token.

A password sign-in that still requires a second factor returns
`twoFactorRedirect` without a user or session, so it is not recorded as a
completed sign-in. The `auth.mfa_enabled` event is still written when TOTP
verification completes.

The `Security activity` card now labels the new events as `Signed in` and
`Password changed`, appending `(password)` or `(passkey)` from the metadata.

## Security properties

- The audit row is written only after a successful Better Auth response. Failed,
  anonymous, unknown, and second-factor-pending requests are skipped.
- The actor is the authenticated session user or, for a completed sign-in, the
  user returned by Better Auth. There is no client-supplied user id.
- Password and session-token values are never read into audit metadata.
- The insert still runs through the shared `pg` pool with a transaction-local
  `app.user_id`, so the existing `audit_events` RLS insert policy applies.
- Writes remain best-effort: an audit failure is logged without failing an
  otherwise successful sign-in or password change.
- No schema migration was required.

## Tests

`apps/web/lib/auth-audit.test.ts` now has 12 tests, including:

1. A password sign-in records `auth.signed_in` with `{"method":"password"}` even
   though the after-hook has no session user.
2. A passkey sign-in records `auth.signed_in` with `{"method":"passkey"}`.
3. A second-factor-pending sign-in produces no completed sign-in event.
4. A password change records `auth.password_changed`.
5. Failed, anonymous, and unmapped paths still produce no entry.

`apps/web/e2e/auth.spec.ts` asserts that the account page shows
`Signed in (password)` after the normal register/verify/sign-in flow. The
existing MFA test still asserts the `Two-factor enrolment started` event.
`apps/web/e2e/passkey.spec.ts` asserts `Signed in (passkey)` after a virtual
authenticator signs in. These tests run on desktop and mobile Chromium.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 39 tests.
- API tests: 16 suites / 89 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 45 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- Sign-out and session revocation are covered by a generic
  `auth.session_ended` event, which does not distinguish the cause. See
  `docs/reports/STAGE_11_SESSION_AUDIT.md`.
- Failed sign-in attempts are not audited. Recording them would require a
  separate, privacy-reviewed intake path and their own retention decision.
- OIDC sign-in and password recovery are now audited; see
  `docs/reports/STAGE_11_RECOVERY_AUDIT.md` for their remaining limits.
- Completed TOTP and backup-code sign-ins are now audited. The sign-in form also
  routes backup codes to the backup-code endpoint; see
  `docs/reports/STAGE_11_MFA_SIGN_IN_AUDIT.md`.
- Events do not record IP address, user-agent, or geolocation.
- Audit writes remain best-effort, not fail-closed.
- High-volume accounts can push older events out of the newest-25 view.
- No independent security or privacy review has validated this expansion.

## Reproduce

```powershell
pnpm test -- auth-audit
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "registers, verifies, signs in"
pnpm exec playwright test apps/web/e2e/passkey.spec.ts
```

## Files

- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `apps/web/e2e/passkey.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_AUTH_AUDIT.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY.md`
- `docs/reports/STAGE_11_SIGN_IN_AUDIT.md`
