# Stage 11: Step-Up Scope in Security History

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: account security history rendering

## Why

An `auth.step_up` audit row has recorded `{method, scope}` since scopes were
introduced, but the account history only rendered the method. Two confirmations
with the same method looked identical, so an account could not tell which
privileged action it had unlocked. The scope model was also invisible to the
person reviewing their own activity.

## Design

The description logic moved from `security-history.tsx` into
`apps/web/lib/security-event-description.ts`, so it can be unit tested without a
DOM. `describeSecurityEvent` keeps the existing behavior for sign-ins and
revocations and adds a branch for `auth.step_up`:

- with a method: `Sensitive action confirmed: <action> (<method>)`;
- without a method: `Sensitive action confirmed: <action>`;
- an unknown scope falls back to the raw value instead of being hidden.

The action text uses the same catalog as the confirmation dialog
(`STEP_UP_SCOPE_LABELS`), so the dialog and the history agree. The history
component now calls `describeSecurityEvent(event)` and no longer owns the label
maps.

Because the API already returns `metadataRedacted`, no API or database change was
needed.

## Tests

`apps/web/lib/security-event-description.test.ts` adds seven unit tests:
password and authenticator confirmations, an unknown scope, a missing method, the
revocation reason, an OIDC provider, and the unknown-action fallback.

The step-up revocation E2E now asserts that the account page shows both the
locking event and the earlier confirmation with its permission, so the metadata
reaches the rendered history end to end.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 12 files / 79 tests.
- API tests: 16 suites / 102 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 55 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 486 tracked files.

## Residual gaps

- The history still has no scope filter; the category filter only separates step-up
  events from other authentication events.
- Scope labels live in the web application, not in a shared contract export.
- The confirmation dialog itself is still not exercised under step-up-enabled
  flags in E2E.
- There is no independent review of the scope model or the dialog.

## Reproduce

```powershell
pnpm --filter @kuroha/web exec vitest run lib/security-event-description.test.ts
```

## Files

- `apps/web/lib/security-event-description.ts`
- `apps/web/lib/security-event-description.test.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_STEP_UP_HISTORY.md`
