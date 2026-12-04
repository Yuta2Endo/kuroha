# Stage 11: Step-Up Grant Revocation on Credential and Factor Changes

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: step-up grants and authentication factor changes

## Why

A step-up grant confirms a privileged action for a session. Grant revocation was
manual and scoped to the current session. Changing a password, resetting it,
disabling two-factor authentication, removing a passkey, or regenerating backup
codes left grants on other sessions alive until they expired. A stolen device with
an active grant could keep using it after the account owner rotated a credential.

## Behavior

The web authentication layer now treats these actions as grant-invalidating:

- password change;
- password reset;
- two-factor disable;
- passkey removal;
- backup-code regeneration.

After the action is audited, the web process deletes every `step_up_grants` row
for that user in an actor-scoped transaction. Grants for all of the user's
sessions are removed, not only the session that performed the change.

Strengthening actions do not revoke grants: enabling two-factor authentication,
completing enrolment, and adding a passkey leave existing confirmations alone.

The cleanup is best-effort. A failed delete or audit write is logged without
credential material and does not turn the completed credential change into a
failed request. The existing grant TTL still bounds any grant that could not be
removed.

When at least one grant was removed, the account history records
`auth.step_up_revoked` with `{reason, count}`. The reason is the triggering action,
for example `auth.password_changed`, and count is the number of removed grants.
The UI renders `Sensitive actions locked (password change)` and similar labels.

## Tests

`apps/web/lib/step-up-grants.test.ts` covers the action allow-list, the no-op path,
the actor-scoped delete and its arguments, the removed count, rollback and release
on failure, and best-effort logging.

`apps/web/lib/auth-audit.test.ts` covers the revocation audit mapper and writer,
including a failed audit write, and the audit wrappers now return their resolved
entry.

`apps/web/e2e/auth.spec.ts` adds an identity flow that:

1. registers and signs in;
2. confirms a step-up with the account password;
3. changes the password through Better Auth;
4. verifies the step-up status is locked;
5. finds exactly one `auth.step_up_revoked` row with
   `{reason: 'auth.password_changed', count: 1}`;
6. reloads `/account` and sees `Sensitive actions locked (password change)`.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 9 files / 63 tests.
- API tests: 16 suites / 98 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 53 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 469 tracked files.

## Residual gaps

- Cleanup is best-effort. If the database is unavailable during a credential
  change, grants remain until their TTL expires.
- The grant TTL remains a local default, not an owner-approved production policy.
- Grants are still session-wide and not bound to a specific privileged action.
- Adding a passkey or enabling two-factor authentication does not revoke grants;
  these actions strengthen the account rather than invalidate a credential.
- A revocation audit row is written only when at least one grant existed.
- There is no independent security review of the cross-session cleanup.

## Reproduce

```powershell
pnpm exec vitest run apps/web/lib/auth-audit.test.ts apps/web/lib/step-up-grants.test.ts
pnpm exec playwright test apps/web/e2e/auth.spec.ts --project=desktop-chromium --grep "revokes step-up grants"
```

## Files

- `apps/web/lib/step-up-grants.ts`
- `apps/web/lib/step-up-grants.test.ts`
- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/lib/auth.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/reports/STAGE_11_STEP_UP_REVOCATION.md`
- `docs/reports/STAGE_11_STEP_UP_FACTOR_REVOCATION.md`
