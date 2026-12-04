# Stage 11: Session-End Audit

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: sign-out and session revocation history

## Why

Sign-ins, password changes, and factor changes were audited, but ending a session
still left no account-security event. The residual was documented in
`docs/reports/STAGE_11_SIGN_IN_AUDIT.md`. A user who signed out or revoked another
device could not see that action in `Security activity`.

## What changed

Better Auth now has a database hook on session deletion:

```ts
databaseHooks: {
  session: {
    delete: {
      after: async (session) => {
        await auditSessionEnded(session.userId, (entry) => recordAuthAudit(entry, pool));
      },
    },
  },
}
```

Each deleted session writes one `auth.session_ended` event with empty metadata.
The session token, IP address, user agent, and deletion reason are never stored in
the audit row.

The account card maps the action to `Session ended`. The existing
`GET /api/v1/auth/security-events` endpoint returns it without any API change.

## Why the event is generic

Better Auth deletes session rows from several places:

- `POST /sign-out`;
- `POST /revoke-session`;
- `POST /revoke-sessions`;
- `POST /revoke-other-sessions`;
- password-reset cleanup;
- expired-session cleanup in `get-session`;
- user deletion.

The internal adapter calls `deleteSession`, `deleteSessions`, or
`deleteUserSessions`, and those calls pass no endpoint context (`void 0`). The
database hook therefore receives the deleted session row but cannot tell which
action caused it.

The event deliberately records only that a session ended. It does not claim
`Signed out` or `Session revoked`, because that would be a guess. The trade-off is
coarse but accurate history. A future increment can add precise events if the
product needs to distinguish sign-out from revocation.

The account bulk action `Sign out other sessions` calls Better Auth
`POST /revoke-other-sessions`. Every deleted session writes its own generic
`auth.session_ended` row; the current session is kept and gets no row.

## Safety properties

- The hook runs only after an actual session row was deleted.
- A missing `userId` produces no event.
- Audit writes are best-effort. A database failure is logged with the action and a
  synthetic path, and does not fail the completed sign-out or revocation.
- The writer still uses the actor-scoped transaction:
  `set_config('app.user_id', ...)` followed by the append-only insert.
- No schema migration, API route, or permission change was needed.

## Tests

`apps/web/lib/auth-audit.test.ts` adds 3 tests:

1. A session deletion maps to `auth.session_ended` with empty metadata.
2. A session without a user produces no entry.
3. A writer failure is swallowed and logged without failing the operation.

`apps/web/e2e/auth.spec.ts` adds browser coverage:

- The existing identity flow signs out and then reads `audit_events` under the
  actor's RLS context, asserting exactly one `auth.session_ended` row with `{}`
  metadata.
- A new test creates a second session, revokes it from account settings, and
  asserts the same audit event and no token in metadata.

Both tests run on desktop and mobile Chromium.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 42 tests.
- API tests: 16 suites / 89 tests.
- Build: web, API, and worker compile; 47 web routes.
- E2E: 47 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- The event does not distinguish sign-out, single-session revocation, all-session
  revocation, password-reset cleanup, expiry, or user deletion.
- Revoking several sessions writes several `Session ended` rows.
- Natural expiry also produces an event when Better Auth removes the expired row.
- Audit writes remain best-effort, not fail-closed.
- No IP address, user agent, or revocation reason is recorded.
- No independent security review has validated this control.

## Reproduce

```powershell
pnpm test -- auth-audit
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "signs out"
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "audits revocation"
```

## Files

- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/lib/auth.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_SIGN_IN_AUDIT.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY.md`
- `docs/reports/STAGE_11_SESSION_AUDIT.md`
