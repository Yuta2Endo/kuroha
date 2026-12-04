# Stage 11 Backup-Code Regeneration

- Date: 2026-12-05
- Scope: regenerate two-factor backup codes from the account security settings
- Status: implemented locally; not deployed

Two-factor authentication already issued backup codes during enrolment, but there
was no way to replace them. An account whose codes were lost or exposed had to
disable and re-enable two-factor authentication. This increment adds a dedicated
regeneration action to the existing two-factor settings card.

## Why

The previous flow exposed backup codes only once, at enrolment. There was no UI
for the recovery case the codes exist for. Without regeneration, a user who lost
the codes had to change the authenticator enrolment entirely, and an exposed set
could not be invalidated without the same disruption.

## Design

- The web client calls the authenticated Better Auth endpoint
  `POST /api/auth/two-factor/generate-backup-codes` with `{password}` through the
  existing `authClient`.
- `regenerateBackupCodes(password)` in `apps/web/lib/auth-api.ts` wraps the call,
  raises `AuthApiError` on failure, and returns `string[]`.
- Better Auth requires the account password for this endpoint. KUROHA does not
  enable `allowPasswordless`, so the password is required even when the account
  signs in with a passkey.
- Better Auth generates ten codes, formatted as `XXXXX-XXXXX`, and replaces the
  stored encrypted set. Previous codes stop working immediately.
- The new codes are displayed once after generation and are not stored in
  KUROHA's database or returned by any later API call.
- The action does not change the TOTP secret, does not disable two-factor
  authentication, and does not create or revoke sessions.

## Web behaviour

`/account` shows a "Backup codes" panel inside the enabled two-factor card.

- The panel explains that regeneration invalidates the previous set.
- "Generate new backup codes" opens a separate password form. It is not nested
  inside the disable form.
- On success, the page shows the ten new codes in a monospace grid with a warning
  that they are shown only once. "Done" hides them.
- On failure, the Better Auth message is shown. An empty success response is
  treated as an error so the user is not told codes were displayed when none
  were returned.
- Closing the form, disabling two-factor authentication, or completing a new
  enrolment clears the password and any displayed codes.

## Security properties and residual gaps

- Regeneration is authenticated and password-gated by Better Auth.
- A stolen session alone cannot replace backup codes without the password.
- The action is written to KUROHA's `audit_events` table as
  `auth.backup_codes_regenerated` with the code count and method, never the
  codes themselves. MFA enable/disable and passkey changes are audited by the
  same Better Auth after-hook. See `docs/reports/STAGE_11_AUTH_AUDIT.md`.
- Codes cannot be viewed again after leaving the page; there is no download or
  clipboard action.
- An account without a password cannot regenerate codes. Passkey-only step-up and
  passwordless MFA management remain future work.
- The UI path is covered by a unit test for the client wrapper, not by an
  end-to-end browser test. The existing E2E suite does not enrol TOTP.

## Tests and gates

`apps/web/lib/auth-api.test.ts` covers:

1. Forwarding the password and returning the generated codes.
2. Mapping a Better Auth error to `AuthApiError` with its code.
3. Returning an empty array when the response omits `backupCodes`.

Local gates:

- `pnpm format`: clean.
- `pnpm lint`: clean except the known Next.js "Pages directory cannot be found"
  rule warning.
- `pnpm typecheck`: 7/7 packages.
- `pnpm test`: 7 files, 27 tests.
- `pnpm test:api`: 14 suites, 74 tests.
- `pnpm build`: production build succeeds; web routes plus API and worker
  compile.
- `pnpm test:e2e`: 41 passed, 1 skipped (desktop and mobile Chromium).
- `pnpm security:secrets`: clean.

## Reproduce

```bash
pnpm test
pnpm --filter @kuroha/web dev
```

Sign in, open `/account`, enable two-factor authentication if needed, then use
"Generate new backup codes". Confirm that the previous set is rejected at sign-in
and that the new set works.

## Files

- `apps/web/lib/auth-api.ts`
- `apps/web/lib/auth-api.test.ts`
- `apps/web/components/auth/two-factor-settings.tsx`
- `docs/adr/0013-production-hardening.md`
