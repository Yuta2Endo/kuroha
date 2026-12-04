# Stage 11: Audit OIDC Sign-ins and Password Resets

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: completed OIDC sign-ins and completed password resets

## Why

The sign-in audit covered password and passkey sign-ins but left two residuals:

- OIDC sign-in uses the generic OAuth callback (`/callback/:id`) and redirects
  instead of returning a response, so the existing success mapping never saw it.
- Password recovery is unauthenticated and `POST /reset-password` returns only
  `{status: true}`, so the audit actor could not be taken from the request.

Both paths changed the account's authentication state without leaving an
account-visible audit row.

## Design

### OIDC callback

`resolveAuthAudit` now recognizes `/callback/:provider`. Better Auth sets the new
session on the request context before the callback redirects, so the mapper uses
`context.newSession.user.id` as the actor and does not depend on the redirected
response value. The entry is:

```json
{
  "action": "auth.signed_in",
  "metadata": { "method": "oidc", "provider": "oidc" }
}
```

The provider is the configured Better Auth provider id taken from the callback
path. A callback that did not establish a new session (denied consent, failed
token exchange, or a request with no provider) produces no entry. No
authorization code, token, state, or nonce is read into metadata.

The after hook no longer discards every `APIError` result. It passes the new
session id through, and the mapper only uses it for a callback path. Failed
non-callback requests are still skipped.

### Password reset

`emailAndPassword.onPasswordReset` receives the resolved `user` after the new
password is saved and, because `revokeSessionsOnPasswordReset` is enabled, after
existing sessions are revoked. It writes:

```json
{ "action": "auth.password_reset", "metadata": {} }
```

The reset token is never read. Revoking the old sessions also produces the
existing generic `auth.session_ended` events, so a reset appears as one
`Password reset` event plus one or more `Session ended` events.

### Account history

`auth.password_reset` is part of the `password` category, and the account
`Security activity` card labels it `Password reset`. It appears under
`All activity` and `Password changes`.

## Security properties

- The actor comes from Better Auth's resolved user or new session, never from a
  client-supplied id or email.
- Tokens, authorization codes, reset links, passwords, and nonces are not stored.
- Audit writes stay best-effort: a failed insert is logged and does not fail a
  completed OIDC sign-in or password reset.
- Inserts use the existing transaction-local `app.user_id` and `audit_events`
  RLS policy. No schema change was needed.
- A password reset remains visible only to that account because the history
  endpoint filters on `actor_user_id` and RLS scopes the rows independently.

## Tests

- `apps/web/lib/auth-audit.test.ts` (20 tests) adds:
  - an OIDC callback mapped from the new session even though the callback
    returned a redirect error;
  - provider extraction for a custom provider id;
  - no entry when a callback has no new session;
  - password-reset mapping and best-effort failure handling.
- `apps/api/test/security-events.e2e-spec.ts` seeds `auth.password_reset` and
  asserts that the `password` category returns both the reset and the change,
  newest first.
- `apps/web/e2e/auth.spec.ts` password-recovery test now polls the audit table
  for exactly one `auth.password_reset` row, signs in with the new password, and
  checks that `Password reset` appears in the account security history. Runs on
  desktop and mobile Chromium.

OIDC is covered by unit tests only. No live identity provider is configured in
the local environment, so the full discovery, authorization, token exchange, and
callback redirect were not exercised end to end.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 49 tests.
- API tests: 16 suites / 95 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 49 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- No live OIDC provider or automated end-to-end callback test exists locally;
  the callback mapping is verified against the mocked context and the Better
  Auth 1.7.29 source.
- Only the configured provider id is recorded. Issuer, subject, and email are not
  captured, so the audit cannot distinguish two accounts at the same provider.
- A failed OIDC callback and a rejected password-reset token are not audited.
  Failed sign-ins remain out of scope until a privacy-reviewed intake and
  retention decision exists.
- Requesting a recovery email is not audited; only a completed reset is.
- Events still do not record IP address, user-agent, or geolocation.
- Audit writes remain best-effort, not fail-closed.
- No independent security or privacy review has validated this coverage.

## Reproduce

```powershell
pnpm test -- auth-audit
pnpm --filter @kuroha/api exec jest --runInBand security-events
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "requests and completes password recovery"
```

## Files

- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/lib/auth.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_SIGN_IN_AUDIT.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_FILTERS.md`
- `docs/reports/STAGE_11_RECOVERY_AUDIT.md`
