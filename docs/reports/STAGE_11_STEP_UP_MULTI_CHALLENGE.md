# Stage 11: Multiple Passkey Step-Up Challenges

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: several in-flight passkey step-up challenges per session

## Why

Passkey step-up allowed exactly one challenge per session. The table had a unique
index on `session_id`, and `POST /auth/step-up/passkey/options` used
`on conflict (session_id) do update`, so a second guarded action silently
replaced the first challenge and its scope. Two tabs, or two pending privileged
requests, could not both be confirmed: completing the first assertion failed
with `STEP_UP_PASSKEY_CHALLENGE_INVALID`, and the second scope was lost.

## Design

A session may now hold up to five in-flight challenges. Each row is still
one-time and bound to its own scope.

- Migration `025_step_up_multiple_passkey_challenges.sql` drops the unique
  `session_id` index, replaces it with a plain lookup index, and adds a unique
  `(session_id, challenge)` index.
- `passkeyOptions` purges that session's expired challenges and anything older
  than the four newest, then inserts the new challenge. Delete and insert run in
  one transaction, so concurrent options requests cannot exceed the cap by much
  and never overwrite an existing challenge. The global expired-row purge stays.
- `confirmPasskey` reads the challenge from
  `response.response.clientDataJSON`, deletes exactly that unexpired row for the
  authenticated user and session, and verifies against it. A missing or
  unparseable `clientDataJSON` is `STEP_UP_PASSKEY_CHALLENGE_INVALID` and consumes
  nothing. A well-formed but invalid assertion still consumes its challenge, as
  before, and returns 401 `STEP_UP_PASSKEY_INVALID`.
- The public API shape is unchanged. The browser already returns
  `clientDataJSON`, so no web change is needed.

Concurrent assertions for the same challenge remain safe: `delete ... returning`
is atomic, so only one request can claim a challenge.

## Tests

`apps/api/test/step-up.e2e-spec.ts` now has 29 tests, including:

- two options requests in one session keep two rows with their own scopes and
  distinct challenges;
- an assertion naming one challenge consumes only that row and leaves the other
  challenge and scope intact;
- seven options requests leave exactly five in-flight challenges;
- the malformed-assertion and wrong-account tests now include a real
  `clientDataJSON`, proving the challenge is still consumed and the response is
  still 401 for a bad assertion.

## Gates

- Formatting: clean (`pnpm format`).
- Lint: clean except the known Next `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 14 files / 94 tests.
- API tests: 17 suites / 117 tests (the intentional 503 log comes from the
  mocked authenticator outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68 (desktop and mobile Chromium, including the
  step-up dialog projects).
- Secret scan: clean, 504 tracked files.

## Residual gaps

- The web dialog still presents one confirmation at a time; the server can now
  hold several challenges, but a second 403 while the dialog is open is not
  queued by intent.
- The cap is per session, not per account: many sessions can still create many
  rows, bounded only by the five-minute TTL and cleanup on use.
- Successful passkey step-up still has no automated end-to-end test with a real
  authenticator; API coverage stops at options storage, challenge selection, and
  failure paths.
- The challenge is selected from client-supplied `clientDataJSON` before
  verification. Signature and challenge equality are still enforced by
  `@simplewebauthn/server`; an unauthenticated attacker cannot guess a
  32-byte challenge, but this ordering deserves independent review.

## Reproduce

```powershell
$env:MIGRATION_DATABASE_URL='postgresql://kuroha:kuroha_local_dev@localhost:5432/kuroha_test'
pnpm --filter @kuroha/api db:migrate
pnpm --filter @kuroha/api exec jest --runInBand test/step-up.e2e-spec.ts
```

## Files

- `apps/api/db/migrations/025_step_up_multiple_passkey_challenges.sql`
- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/reports/STAGE_11_STEP_UP_MULTI_CHALLENGE.md`
