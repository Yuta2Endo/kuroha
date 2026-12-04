# Stage 11 Step-Up with TOTP

- Date: 2026-12-05
- Scope: allow a fresh authenticator (TOTP) code as an alternative to the
  account password when confirming privileged actions
- Status: implemented locally; not deployed
- Baseline: `docs/reports/STAGE_11_STEP_UP.md`

This increment extends the existing step-up challenge. A session can now be
unlocked with either the account password or a six- to eight-digit code from an
authenticator app. Password confirmation keeps working unchanged. The purpose is
to let passwordless and passkey-first accounts step up without inventing a second
password, and to make step-up prove possession of a second factor rather than
only knowledge of a password.

The result is stronger than password-only confirmation, but it is **not** a
phishing-resistant assertion and it is not bound to the specific mutation. That
residual gap is recorded below.

## Why

The original challenge only accepted the password. That left two problems:

- An account with a passkey and no password could not step up at all.
- Re-typing a long-lived password is knowledge re-authentication. A stolen
  session plus a known or reused password was enough to re-elevate.

TOTP already exists for sign-in through Better Auth. Reusing it for step-up adds
a second factor without storing another credential or building a parallel TOTP
implementation.

## Design

- `POST /api/v1/auth/step-up` accepts exactly one of:
  - `password`: string, 1-128 characters;
  - `code`: string, 6-8 digits after trimming.
- Supplying both returns 400 `STEP_UP_METHOD_REQUIRED`; supplying neither fails
  DTO validation with 400 `VALIDATION_ERROR`.
- The password path is unchanged: the argon2id hash in the credential `account`
  row is verified with the same parameters as sign-in.
- The TOTP path calls Better Auth's authenticated
  `POST ${AUTH_INTERNAL_URL}/two-factor/verify-totp` with the raw session cookie
  and `{code}`. The request has a 10-second timeout and `cache: no-store`.
- The API deliberately delegates TOTP validation. It does not decrypt the TOTP
  secret or need `BETTER_AUTH_SECRET`, so there is a single implementation of
  secret storage and code validation.
- `AuthContext.cookie` is populated by `SessionGuard` on cache hits,
  revalidations, and outage-grace paths. It exists only in request memory; it is
  never written to the database, audit trail, or logs.
- A successful confirmation writes the same `step_up_grants` row as before,
  unique per session and expiring after `STEP_UP_TTL_SECONDS` (default 600).
- The audit event `auth.step_up` now records `{"method":"password"}` or
  `{"method":"totp"}` in `metadata_redacted`. Neither the password nor the code
  is recorded.
- The existing per-user limit of 10 attempts per 900 seconds is shared by both
  methods. Better Auth's own TOTP lockout is mapped separately.

## Error mapping

| Status | Code | Meaning |
|---|---|---|
| 400 | `STEP_UP_METHOD_REQUIRED` | both password and code were supplied |
| 400 | `VALIDATION_ERROR` | neither credential, or a malformed code |
| 400 | `STEP_UP_UNAVAILABLE` | no password credential, or the session cookie is missing |
| 400 | `STEP_UP_TOTP_UNAVAILABLE` | TOTP is not enabled for the account |
| 401 | `STEP_UP_INVALID_CREDENTIALS` | wrong password |
| 401 | `STEP_UP_INVALID_CODE` | wrong authenticator code |
| 403 | `STEP_UP_REQUIRED` | the mutation needs an active grant |
| 429 | `STEP_UP_RATE_LIMITED` | more than 10 local attempts in 15 minutes |
| 429 | `STEP_UP_TOTP_LOCKED` | Better Auth locked TOTP verification after failures |
| 503 | `STEP_UP_UNAVAILABLE` | the auth service could not be reached or returned an unexpected error |

## Web

`/account` now shows a "Sensitive actions" card with a password/authenticator
code toggle.

- Password mode keeps the current-password field and autocomplete.
- Code mode uses `inputMode="numeric"`, `autoComplete="one-time-code"`, strips
  non-digits, and accepts 6-8 digits.
- Submit stays disabled until the selected method has a usable value.
- `confirmStepUp()` in `apps/web/lib/step-up-api.ts` now takes
  `{password?}` or `{code?}`; existing callers that pass a password object
  continue to work.

## Tests

`apps/api/test/step-up.e2e-spec.ts` now covers:

1. Platform mutation blocked, wrong password rejected, correct password grants
   access, audit method is `password`, status becomes active.
2. Wiki owner privileged mutation blocked until step-up, then succeeds.
3. Passwordless account without TOTP: `STEP_UP_UNAVAILABLE`.
4. TOTP success: request shape, cookie forwarding, grant created, audit method
   is `totp`.
5. Wrong code: `STEP_UP_INVALID_CODE`.
6. TOTP not enabled: `STEP_UP_TOTP_UNAVAILABLE`.
7. Better Auth lockout: `STEP_UP_TOTP_LOCKED`.
8. Upstream network failure: 503 `STEP_UP_UNAVAILABLE`, no grant created.
9. Missing session cookie: 400 `STEP_UP_UNAVAILABLE`, no upstream call.
10. Both credentials: `STEP_UP_METHOD_REQUIRED`; neither or malformed:
    `VALIDATION_ERROR`.

`fetch` is mocked for the TOTP cases, so the suite runs without a live Better
Auth server.

`apps/api/test/session-cache.e2e-spec.ts` also checks that the raw session cookie
is attached to the request for step-up but is not retained in the session cache.

## Gates

- `pnpm format`: clean.
- `pnpm lint`: clean except the known Next.js "Pages directory cannot be found"
  rule warning.
- `pnpm typecheck`: 7/7 packages.
- `pnpm test`: 6 files, 24 tests.
- `pnpm test:api`: 14 suites, 74 tests.
- `pnpm build`: production build succeeds; web routes plus API and worker compile.
- `pnpm test:e2e`: 41 passed, 1 skipped (desktop and mobile Chromium).
- `pnpm security:secrets`: clean.

## Residual gaps

- TOTP is phishable and not origin-bound. A user who is tricked into entering a
  code on an attacker-controlled page can still re-elevate a stolen session.
- The confirmation is not bound to the action being confirmed; a grant unlocks
  every privileged mutation for its TTL.
- Passkey step-up was added on 2026-12-05; a passkey-only account can now
  confirm with its passkey. The grant is still session-wide, not action-bound.
- TOTP availability is advertised by `GET /api/v1/auth/step-up/methods`, and the
  account UI renders only the methods the account can use. The list is a
  point-in-time snapshot and does not prove that a credential is still usable.
- Grant revocation was added on 2026-12-05 for the current session; other
  sessions keep their own grants.
- The TTL remains a local default, not an owner-approved production policy.
- Multi-instance behaviour is inherited from the existing session and grant
  design and has not been tested under real load.

## Reproduce

```bash
pnpm --filter @kuroha/api db:migrate
REQUIRE_PLATFORM_STEP_UP=true REQUIRE_WIKI_STEP_UP=true pnpm test:api
```

In the browser, sign in, enrol TOTP from `/account`, open the "Sensitive
actions" card, choose "Authenticator code", and enter a current code. The status
changes to unlocked until the shown time. The audit log records
`auth.step_up` with `metadata_redacted.method = "totp"`.

## Files

- `apps/api/src/auth/auth.types.ts`
- `apps/api/src/auth/session.guard.ts`
- `apps/api/src/step-up/step-up.dto.ts`
- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/src/step-up/step-up.controller.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/api/test/session-cache.e2e-spec.ts`
- `apps/web/lib/step-up-api.ts`
- `apps/web/components/auth/step-up-settings.tsx`
