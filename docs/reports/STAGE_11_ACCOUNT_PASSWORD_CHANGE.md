# Stage 11: Account Password Change

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: signed-in account settings

## Why

The account could recover a forgotten password by email but could not change a
known password while signed in. The API and audit path already existed; the account
settings page had no form.

## Behavior

The account settings page now has a `Password` card:

- current password;
- new password and confirmation, minimum 12 characters;
- a `Sign out other sessions` checkbox, checked by default.

The browser validates the length and confirmation match before submitting. The
web layer calls Better Auth `changePassword` with the optional
`revokeOtherSessions` flag:

- `INVALID_PASSWORD` becomes `The current password is incorrect.`;
- `PASSWORD_TOO_SHORT` becomes `The new password is too short.`;
- other failures show the authentication error message or a generic failure.

On success the form clears, the account refreshes its session and session list, and
shows `Password changed.` or `Password changed. Other sessions were signed out.`
The existing authentication audit writes `auth.password_changed`, which appears in
the account history. Existing step-up grants are revoked for every session.

## Tests

`apps/web/e2e/auth.spec.ts` adds a flow that:

1. registers, verifies, and signs in;
2. submits a wrong current password and sees the error;
3. submits the correct current password with a new password;
4. sees the success message and `Password changed` in the security history;
5. signs out and signs in with the new password.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 9 files / 63 tests.
- API tests: 16 suites / 98 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 55 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 470 tracked files.

## Residual gaps

- Accounts without a credential password (OIDC-only) receive
  `CREDENTIAL_ACCOUNT_NOT_FOUND`; the form does not hide itself or link an
  alternative flow.
- There is no password-strength meter beyond the 12-character minimum.
- The current password is not reused as a step-up confirmation for other actions.
- Other sessions are revoked only when the checkbox is left on; a user can keep
  them signed in.
- The form does not verify that the new password differs from the current one.
- There is no independent security or accessibility review of the new card.

## Reproduce

```powershell
pnpm exec playwright test apps/web/e2e/auth.spec.ts --project=desktop-chromium --grep "changes the account password"
```

## Files

- `apps/web/lib/auth-api.ts`
- `apps/web/components/auth/account-panel.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_ACCOUNT_PASSWORD_CHANGE.md`
