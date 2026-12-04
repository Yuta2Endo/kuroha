# Stage 11: Audit Completed MFA Sign-ins

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: TOTP and backup-code completion of a two-factor sign-in

## Why

A password sign-in that needs a second factor returns `twoFactorRedirect` and
does not create a session, so the existing mapper correctly skipped it. The
session is created only when `/two-factor/verify-totp` or
`/two-factor/verify-backup-code` succeeds, and neither path produced an audit
row. Accounts with MFA enabled therefore had no `auth.signed_in` event for their
normal sign-ins.

The sign-in form also advertised backup codes but always called
`verifyTotp`, so a backup code could not actually complete a sign-in.

## Design

`apps/web/lib/auth-audit.ts` now maps both second-factor endpoints:

| Better Auth path | Condition | Audit action | Metadata |
|---|---|---|---|
| `/two-factor/verify-totp` | signed-in enrolment, `previousTwoFactorEnabled=false` | `auth.mfa_enabled` | `{"method":"totp"}` |
| `/two-factor/verify-totp` | no request session, new session created | `auth.signed_in` | `{"method":"totp"}` |
| `/two-factor/verify-backup-code` | no request session, new session created | `auth.signed_in` | `{"method":"backup-code"}` |

Better Auth sets `context.newSession` and the session cookie when the second
factor creates the request's first session. It does not set `context.session`,
so the mapper requires a new session and the absence of an existing session.
This keeps a signed-in TOTP verification (finishing enrolment, or re-verifying a
factor) from being recorded as a new sign-in. The TOTP enrolment branch runs
first, so completing enrolment remains `auth.mfa_enabled`, not a duplicate
sign-in.

The mapper never records the TOTP code, backup code, or session token.

`apps/web/lib/auth-api.ts` routes a six-digit value to `verifyTotp` and any
other value to `verifyBackupCode`. Backup codes are ten characters with a
hyphen, so the format check is unambiguous.

The account security history renders these methods as
`Signed in (authenticator app)` and `Signed in (backup code)`. OIDC events now
show the configured provider id instead of the literal `oidc`.

The existing `sign-in` category already selects every `auth.signed_in` row, so
no API query change was needed.

## Tests

`apps/web/lib/auth-audit.test.ts` adds:

- a TOTP sign-in mapped from the new session despite no request session;
- a backup-code sign-in;
- signed-in TOTP and backup-code verification that creates no new session;
- a failed backup-code verification.

`apps/web/e2e/auth.spec.ts` adds a real desktop and mobile flow:

1. register, verify, and sign in;
2. enable TOTP;
3. complete enrolment with a generated TOTP code;
4. sign out and sign in with a fresh TOTP code through the real login form;
5. assert `Signed in (authenticator app)` in account history;
6. sign out and sign in with a backup code;
7. assert `Signed in (backup code)`.

The test computes the TOTP locally with HMAC-SHA1; no test-only bypass exists in
the application.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 52 tests.
- API tests: 16 suites / 95 tests.
- Build: web, API, and worker compile; 47 web routes.
- E2E: 51 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 461 tracked files.

## Residual gaps

- Failed TOTP and backup-code attempts are not audited. Recording them would
  need a separate, privacy-reviewed intake and retention decision, like failed
  password sign-ins.
- Email-OTP two-factor is not enabled, so `/two-factor/verify-otp` is not mapped.
- A backup code used while already signed in does not create a sign-in event.
- Consuming a backup code does not record how many codes remain.
- Events do not record IP address, user-agent, or geolocation.
- Audit writes are best-effort, not fail-closed.
- No live OIDC provider was exercised by the E2E suite.
- No independent security or privacy review has validated this expansion.

## Reproduce

```powershell
pnpm test -- auth-audit
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "audits completed TOTP"
```

## Files

- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/lib/auth-api.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_SIGN_IN_AUDIT.md`
- `docs/reports/STAGE_11_MFA_SIGN_IN_AUDIT.md`
