# Stage 11: Revoke Pending Step-Up Challenges

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: discard in-flight passkey challenges when step-up is locked or credentials change

## Why

A passkey step-up challenge is a one-time ticket: the server stores it for five
minutes and mints a grant when a valid assertion names it. Locking sensitive
actions or changing a credential deleted grants, but left those tickets in
place. A confirmation requested before the lock could therefore still produce a
fresh grant afterwards, contradicting the lock and the intent of credential
invalidation.

## Design

Both revocation paths now delete pending passkey challenges with the grants:

- `StepUpService.revoke` (`DELETE /api/v1/auth/step-up`) deletes
  `step_up_passkey_challenges` for the same user and session inside the existing
  transaction. Other sessions keep their challenges, matching the existing
  per-session revocation scope. The `auth.step_up_revoked` audit row is still
  written only when a grant was actually removed, so locking a session with only
  a pending challenge stays silent in history.
- `revokeStepUpGrantsForUser` in `apps/web/lib/step-up-grants.ts` deletes every
  challenge for the account next to every grant, in the same actor-scoped
  transaction. A password change, password reset, second-factor disable, passkey
  removal, or backup-code regeneration therefore invalidates pending
  confirmations in all sessions.

No schema change or migration is needed. Deleting by `user_id` and `session_id`
uses the existing session index; the account-wide delete uses the same small
table and the existing `user_id` foreign key.

The API contract is otherwise unchanged: an assertion that names a deleted
challenge receives the existing 400 `STEP_UP_PASSKEY_CHALLENGE_INVALID`, with no
grant and no `auth.step_up` audit row.

## Tests

- `apps/web/lib/step-up-grants.test.ts`: the revocation now asserts both delete
  statements in order within one transaction, and a failing challenge delete
  rolls back and rethrows.
- `apps/api/test/step-up.e2e-spec.ts`: two sessions request passkey options;
  locking one session removes only its challenge, keeps the other session's
  challenge, and the locked session's assertion is rejected with
  `STEP_UP_PASSKEY_CHALLENGE_INVALID` without an audit entry.

## Gates

- Formatting: clean.
- Lint: clean apart from the known Next `Pages directory cannot be found`
  warning.
- Typecheck: 7/7 packages.
- Unit tests: 14 files / 95 tests.
- API tests: 17 suites / 118 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped (desktop and mobile Chromium, plus the step-up dialog
  projects).
- Secret scan: clean, 505 tracked files.

## Residual gaps

- The account-wide cleanup remains best-effort: a database failure is logged and
  does not fail the completed credential change. The grant and challenge
  lifetimes still bound exposure, and the next change retries the cleanup.
- Challenges are still limited per session, not per account.
- There is no independent review of the step-up scope or revocation model.

## Reproduce

```powershell
pnpm --filter @kuroha/contracts build
pnpm exec vitest run apps/web/lib/step-up-grants.test.ts
pnpm test:api -- step-up
```

## Files

- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/lib/step-up-grants.ts`
- `apps/web/lib/step-up-grants.test.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_STEP_UP_REVOKE_CHALLENGES.md`
