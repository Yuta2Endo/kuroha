# Stage 11: Audit Authentication Factor Changes

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: Better Auth MFA, backup-code, and passkey changes

> Update 2026-12-05: the same hook now also records successful password/passkey
> sign-ins and password changes. See `docs/reports/STAGE_11_SIGN_IN_AUDIT.md`.

## Why

MFA enable/disable, backup-code regeneration, and passkey add/remove were handled
entirely by Better Auth. They did not write KUROHA `audit_events`, so a factor
change left no local hash-chained evidence. Backup-code regeneration was
documented with this gap in `docs/reports/STAGE_11_BACKUP_CODES.md`.

## What changed

Better Auth now has a global `after` hook in `apps/web/lib/auth.ts`. The hook
maps successful, authenticated requests to audit actions:

| Better Auth path | Audit action |
|---|---|
| `/sign-in/email` | `auth.signed_in` |
| `/passkey/verify-authentication` | `auth.signed_in` |
| `/change-password` | `auth.password_changed` |
| `/two-factor/enable` | `auth.mfa_enrolment_started` |
| `/two-factor/verify-totp` | `auth.mfa_enabled` |
| `/two-factor/disable` | `auth.mfa_disabled` |
| `/two-factor/generate-backup-codes` | `auth.backup_codes_regenerated` |
| `/passkey/verify-registration` | `auth.passkey_added` |
| `/passkey/delete-passkey` | `auth.passkey_removed` |

Password sign-in and passkey sign-in are recorded only when Better Auth returns a
signed-in user. A password sign-in that still requires a second factor has no
session yet and is not recorded as a completed sign-in.

`auth.mfa_enabled` is written only when TOTP verification succeeds and the
session previously reported two-factor as disabled. Enrolment start and
completion are separate events because Better Auth returns the TOTP secret before
the user confirms a code.

Metadata is deliberately limited:

- Sign-ins: `{"method":"password"}` or `{"method":"passkey"}`
- Password change: `{"method":"password"}`
- MFA: `{"method":"totp"}`
- Backup codes: `{"method":"totp","count":10}`; codes themselves are never stored
- Passkeys: `{"method":"passkey"}`

Passwords, session tokens, TOTP secrets, backup codes, and credential material are
never included in the audit row or logs.

## How the write works

The web process connects as the non-owner runtime role and has no request-scoped
RLS context. `apps/web/lib/auth-audit.ts` therefore inserts each event inside a
transaction:

1. `begin`
2. `select set_config('app.user_id', $1, true)`
3. insert `(actor_user_id, null, action, 'user', userId, null, metadata)`
4. `commit`

The transaction-local setting satisfies the `audit_events` insert policy. The
existing hash-chain trigger is `SECURITY DEFINER`, so the runtime role does not
need access to `audit_chain_state`. No schema migration is required.

`apps/web/lib/database.ts` now owns the shared `pg` pool used by Better Auth and
the audit writer, avoiding a second pool in the web process.

## Failure and success handling

- The after-hook runs after endpoint dispatch, including failed requests. The
  hook returns unless a non-error result exists, and also skips Better Auth
  `APIError` responses.
- The mapper additionally requires an authenticated user and a known path.
- Audit writes are best-effort: a database failure is logged with the action and
  path only, and does not turn a successful factor change into a failed request.
- The hook does not run for unauthenticated or failed requests, so it cannot
  manufacture evidence for an action that did not complete.

## Tests

`apps/web/lib/auth-audit.test.ts` adds 9 unit tests:

1. MFA enrolment start maps without secrets.
2. `verify-totp` records `auth.mfa_enabled` only when the previous state was
   disabled.
3. Backup-code metadata carries the count, not the codes.
4. Passkey add and remove paths map correctly.
5. Failed, anonymous, and unmapped requests produce no entry.
6. `recordAuthAudit` sets the actor, inserts the expected columns, and commits.
7. A failed insert rolls back and releases the client.
8. `auditAuthRequest` swallows a writer failure without failing the request.
9. The mapper ignores an unauthenticated user.

`apps/web/e2e/auth.spec.ts` adds a desktop and mobile browser test. It signs in,
starts MFA enrolment through the authenticated Better Auth endpoint, then reads
`audit_events` under the actor's transaction-local RLS context and asserts one
`auth.mfa_enrolment_started` row. It then opens the account page and asserts the
same event appears in the `Security activity` card. Reading without that RLS
context returns zero rows because of RLS, so the test sets it explicitly.

The other mapped actions are covered by unit tests, not by browser end-to-end
tests. No live TOTP enrolment, backup-code replacement, or passkey ceremony is
exercised by the new E2E test.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 36 tests.
- API tests: 15 suites / 81 tests.
- Build: web, API, and worker compile; 47 web routes.
- E2E: 45 passed, 1 skipped.
- Secret scan: clean.

## Residual gaps

- Audit writes are best-effort, not fail-closed. A factor change can complete
  while its audit row is missing if the database write fails.
- Only the listed Better Auth paths are mapped. New factor or credential endpoints
  need an explicit mapping.
- The browser test covers enrolment start only. TOTP completion, disable,
  backup-code regeneration, and passkey ceremonies rely on unit coverage.
- `auth.mfa_enabled` depends on Better Auth returning a session whose previous
  `twoFactorEnabled` value is still `false`; the unit test fixes this contract but
  a future Better Auth upgrade must preserve it.
- Audit rows are read-only and exposed only to the current account through
  `GET /api/v1/auth/security-events` and the account `Security activity` card;
  see `docs/reports/STAGE_11_SECURITY_HISTORY.md`.
- No independent review has validated this control.

## Files

- `apps/web/lib/database.ts`
- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/lib/auth.ts`
- `apps/web/e2e/auth.spec.ts`
- `docs/handover/SECURITY.md`
- `docs/security/STAGE_11_SECURITY_REVIEW.md`
- `docs/reports/STAGE_11_BACKUP_CODES.md`
