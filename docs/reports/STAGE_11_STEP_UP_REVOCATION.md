# Stage 11 - Step-up grant revocation

Date: 2026-12-05

Status: implemented locally; not deployed or production-approved.

## Why

Step-up grants previously expired after `STEP_UP_TTL_SECONDS` and could not be
ended early. A user who finished a sensitive action, or who suspected that a
session was exposed, had to wait for the grant to expire or sign out. The
security review recorded this as a residual gap.

## Design

`DELETE /api/v1/auth/step-up` removes the grant for the authenticated user and
the current session only.

- The session id comes from `SessionGuard`, never from the request body.
- The delete is scoped by both `user_id` and `session_id`, so another user or
  another session of the same user is unaffected.
- The route is idempotent: deleting when no grant exists returns an inactive
  status and writes no audit event.
- When a grant existed, the revocation writes `auth.step_up_revoked` to the
  append-only audit trail with the user as actor and target. The session id and
  credentials are not recorded.
- The delete and audit insert share one database transaction, so a failed audit
  write does not silently leave an unaudited revocation.
- The response is the same `{active, expiresAt}` shape as the status endpoint.
- No schema migration is required.

## Web

The "Sensitive actions" card on `/account` shows a secondary `Lock now` button
while the step-up status is active. It calls `revokeStepUp()`, updates the
status, clears any password or authenticator code left in the form, and shows
`Sensitive actions are locked for this session.` API errors are shown through
the existing alert.

Revocation is per session. It does not sign out other devices and does not
revoke grants held by other sessions.

## Tests

`apps/api/test/step-up.e2e-spec.ts` gained three cases:

1. Confirming, revoking, auditing `auth.step_up_revoked`, and then being denied
   a privileged platform mutation with `STEP_UP_REQUIRED`.
2. Revoking with no active grant returns inactive and writes no audit event.
3. Two sessions of the same user confirm independently; revoking session A
   leaves session B active.

The API suite runs with both step-up requirement flags enabled.

## Gates

- `pnpm format`: clean.
- `pnpm lint`: clean except the known Next.js "Pages directory cannot be found"
  rule warning.
- `pnpm typecheck`: 7/7 packages.
- `pnpm test`: 7 files, 27 tests.
- `pnpm test:api`: 15 suites, 80 tests.
- `pnpm build`: production build succeeds; web routes plus API and worker compile.
- `pnpm test:e2e`: 41 passed, 1 skipped (desktop and mobile Chromium).
- `pnpm security:secrets`: clean.

## Residual gaps

- Only the current session's grant can be revoked. There is no "lock every
  session" control; use sign-out or session revocation for that.
- The web button is not covered by a dedicated Playwright test because the
  existing E2E suite does not enrol TOTP and the step-up flags are off in that
  environment.
- Changing a password, resetting it, disabling a second factor, removing a
  passkey, or regenerating backup codes now revokes every step-up grant for the
  account; see `STAGE_11_STEP_UP_FACTOR_REVOCATION.md`.
- Revocation is audited only when a grant existed, so repeated clicks are not
  recorded.
- The grant TTL remains a local default, not an owner-approved production
  policy.

## Reproduce

```bash
pnpm --filter @kuroha/api db:migrate
REQUIRE_PLATFORM_STEP_UP=true REQUIRE_WIKI_STEP_UP=true pnpm test:api
```

In the browser, sign in, open `/account`, confirm a step-up, then use `Lock now`
in the "Sensitive actions" card. The status returns to locked and the audit log
contains `auth.step_up_revoked`.

## Files

- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/src/step-up/step-up.controller.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/lib/step-up-api.ts`
- `apps/web/components/auth/step-up-settings.tsx`
- `docs/06_API_CONTRACT.md`
- `docs/adr/0013-production-hardening.md`
- `docs/RELEASE_READINESS.md`
- `docs/security/STAGE_11_SECURITY_REVIEW.md`
- `docs/reports/STAGE_11_STEP_UP.md`
- `docs/reports/STAGE_11_STEP_UP_TOTP.md`
- `docs/reports/STAGE_11_STEP_UP_REVOCATION.md`
