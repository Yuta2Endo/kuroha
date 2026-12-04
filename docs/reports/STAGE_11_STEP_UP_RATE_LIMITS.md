# Stage 11: Accurate Step-Up Rate-Limit Responses

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: step-up 429 semantics and the confirmation dialog message

## Why

The previous increment found that Better Auth limits `/two-factor/verify-totp` to
three requests per ten seconds per address and path. When that limit fired, the
step-up service treated the 429 as an unknown failure and answered 503
"temporarily unavailable", with no retry hint. The local limit of ten attempts per
account in fifteen minutes also returned 429 without saying when to retry, and it
had no test.

Both cases are ordinary backpressure, not outages. A client should be able to tell
them apart, wait the right amount of time, and show a message that does not suggest
the service is broken.

## Design

The authenticator branch now distinguishes three outcomes:

- `ACCOUNT_TEMPORARILY_LOCKED` from Better Auth remains 429
  `STEP_UP_TOTP_LOCKED`, because repeated wrong codes are a different condition;
- any other 429 becomes 429 `STEP_UP_RATE_LIMITED`, with the retry window parsed
  from the upstream `Retry-After` header when it is a positive integer;
- every other failure remains 503 `STEP_UP_UNAVAILABLE`.

The local limiter reads the row's `window_start` together with the count and
computes the remaining seconds, so its 429 carries a real window instead of a
generic message. The limit itself is unchanged: ten attempts per account in
fifteen minutes.

`AllExceptionsFilter` now copies an optional positive integer
`retryAfterSeconds` from the exception body into the error payload and sets the
matching `Retry-After` response header. Other error bodies are unchanged.

On the web, `WikiApiError` carries `retryAfterSeconds`, and a small
`stepUpErrorMessage` helper turns a limited confirmation into
"Too many confirmation attempts. Try again in N seconds." It keeps the API
message when no window is known and leaves ordinary errors untouched.

## Behavior

- A local limit hit shows the wait in seconds in the dialog.
- An upstream Better Auth 429 no longer looks like an outage and, when the header
  exists, also shows the wait.
- Repeated wrong codes still show the lockout message, which has no countdown
  because Better Auth does not publish one.
- Clients other than the dialog can read `Retry-After` directly.

## Tests

`apps/api/test/step-up.e2e-spec.ts` adds:

- an upstream 429 with `retry-after: 45` returns 429 `STEP_UP_RATE_LIMITED`,
  `retryAfterSeconds: 45`, the matching header, and writes no grant or audit row;
- a seeded local counter at ten returns 429 with a window between 1 and 900
  seconds, the matching header, and no audit row.

`apps/web/lib/step-up-errors.test.ts` covers the countdown message, the fallback
when no window is known, an ordinary API error, and an unknown failure.
`apps/web/lib/api-request.test.ts` verifies the retry window survives the error
mapping.

## Test environment

Running the whole suite in parallel surfaced a single shared address hitting
Better Auth's default limit of three `/change-password` requests per ten seconds.
The desktop and mobile password-change tests, the step-up revocation tests, and
the deliberate wrong-password attempt all share that bucket. Playwright now raises
it with `AUTH_CHANGE_PASSWORD_RATE_LIMIT_MAX=1000`; the production default stays
three.

The password-change test was also racing the sign-out response: it navigated to
the login page before the cookie deletion was applied. The shared `signIn` helper
now waits for the authenticated account panel, and the test waits for the
signed-out root route before signing in again.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 13 files / 84 tests.
- API tests: 16 suites / 104 tests (the intentional 503 log comes from the mocked
  outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 63 passed, 1 skipped of 64; the skip is the pre-existing desktop
  mobile-menu test.
- Secret scan: clean, 493 tracked files.

## Residual gaps

- Better Auth's account lockout does not expose a retry window, so
  `STEP_UP_TOTP_LOCKED` has no countdown.
- `Retry-After` is parsed only as an integer number of seconds, not as an HTTP
  date.
- The E2E suite raises the Better Auth limit instead of driving the dialog through
  a real upstream 429; the mapping is covered by API tests.
- The local limit counts attempts per account, not per address, so one account
  cannot be used to exhaust another account's budget.
- There is no independent review of the rate-limit model.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand step-up
pnpm exec vitest run apps/web/lib/step-up-errors.test.ts apps/web/lib/api-request.test.ts
```

## Files

- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/src/common/all-exceptions.filter.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/lib/api-request.ts`
- `apps/web/lib/api-request.test.ts`
- `apps/web/lib/step-up-errors.ts`
- `apps/web/lib/step-up-errors.test.ts`
- `apps/web/lib/auth.ts`
- `apps/web/components/auth/step-up-gate.tsx`
- `apps/web/e2e/helpers.ts`
- `apps/web/e2e/auth.spec.ts`
- `playwright.config.ts`
- `.env.example`
- `docs/06_API_CONTRACT.md`
- `docs/handover/CONFIGURATION.md`
- `docs/reports/STAGE_11_STEP_UP_DIALOG_METHODS.md`
- `docs/reports/STAGE_11_STEP_UP_RATE_LIMITS.md`
