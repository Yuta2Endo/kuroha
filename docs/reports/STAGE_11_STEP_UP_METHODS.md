# Stage 11: Advertise Available Step-Up Methods

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: current-account step-up method discovery and conditional UI

## Why

The step-up card always offered password, authenticator code, and passkey. An
account without a password could select Password and only learn from a failed
request that no password was configured. An account without TOTP discovered the
same on its first code attempt, and an account without a registered passkey still
saw a Passkey button. The TOTP report recorded this lazy discovery as a residual.

## API

`GET /api/v1/auth/step-up/methods` is guarded by `SessionGuard` and returns only
the authenticated account's usable methods:

```json
{ "methods": ["password", "passkey"] }
```

The service runs one read-only query with three existence checks:

- a credential `account` row with a non-null password;
- `"user"."twoFactorEnabled"`;
- at least one row in `"passkey"` for the user.

Methods are returned in a stable order: `password`, `totp`, `passkey`. The response
contains no credential identifiers, hashes, TOTP secrets, or passkey data. The
endpoint does not write an audit event and does not create a step-up grant.

`GET /api/v1/auth/step-up` remains `{active, expiresAt}` so existing clients keep
working.

## Web

The account card loads the status and method list in parallel. It maps API `totp`
to the UI label `Authenticator code` and renders only the available method
buttons. If the previously selected method disappears, the first available method
is selected. If no method exists, the form is hidden and the card reports that no
confirmation method is available.

The card copy now says to use an available method rather than promising all three.
Password, authenticator-code, and passkey confirmation behavior is otherwise
unchanged.

## Tests

`apps/api/test/step-up.e2e-spec.ts` adds 2 tests:

1. A password-only account gets `['password']`; a password plus TOTP account gets
   `['password','totp']`; a password plus passkey account gets
   `['password','passkey']`; a passkey-only account gets `['passkey']`; an account
   with no credential gets `[]`.
2. An unauthenticated request gets 401.

The existing 18 step-up tests still pass, including grant creation, TOTP, passkey
assertion, revocation, and tenant/platform mutation checks.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 42 tests.
- API tests: 16 suites / 93 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 47 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- The method list is a point-in-time snapshot. A factor changed in this tab
  triggers a client refresh through the auth-changed event; a change in another
  tab or on another device still requires a reload.
- The list reports configured credentials, not guaranteed usability. A passkey can
  still fail a browser or authenticator check, and a password can be rejected.
- There is no dedicated browser test asserting password or TOTP button visibility.
  The passkey E2E does cover the conditional Passkey button appearing after
  registration; API tests cover the method lists.
- The endpoint does not distinguish a disabled TOTP secret from a missing one;
  `"twoFactorEnabled"` is the same signal used by Better Auth.
- No independent review has validated the method discovery or copy.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand step-up
```

## Files

- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/src/step-up/step-up.controller.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/lib/step-up-api.ts`
- `apps/web/components/auth/step-up-settings.tsx`
- `docs/06_API_CONTRACT.md`
- `docs/reports/STAGE_11_STEP_UP_TOTP.md`
- `docs/reports/STAGE_11_STEP_UP_METHODS.md`
