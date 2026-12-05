# Stage 11: Platform Audit Paging Keeps Applied Filters

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: platform audit explorer filter state

## Why

The platform audit explorer kept filter inputs in the same state the request used.
Editing a field without pressing `Search audit` and then pressing `Load older
events` sent the new field value together with a cursor that the API had bound to
the previous filters. Depending on the edit, that could return an empty page, a
validation error, or events that did not match what the operator thought they were
paging through.

## Design

The component now keeps two filter sets:

- `applied` is what the last search sent and what the current cursor belongs to;
- the form fields remain the draft.

`Search audit` copies the draft into `applied` and loads the first page. `Load
older events` reads only `applied`, so a cursor can never be paired with an
edited field. The draft stays visible while paging, which lets the operator finish
an edit and then search.

The audit API contract is unchanged: cursors remain bound to the filters and the
UI now respects that binding.

## Test infrastructure

The component test runs in the existing jsdom Vitest setup. Two adjustments were
needed:

- a `@` alias for the web app, because component imports use `@/lib/...`;
- a pre-transform that compiles TSX with Oxc, because the web app keeps
  `jsx: preserve` for Next.js and the default test transform does not compile it.

## Tests

`apps/web/components/platform/audit-explorer.test.tsx` mocks the platform API and
checks:

- the initial load uses empty filters, page size 50, and no cursor;
- editing the draft and pressing `Load older events` still sends the applied
  empty filter with the page cursor;
- searching with an action sends it with no cursor, and a later page still uses
  that action after the draft is changed to a different one.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 14 files / 90 tests.
- API tests: 16 suites / 104 tests (the intentional 503 log comes from the mocked
  outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68; the skip is the pre-existing desktop
  mobile-menu test.
- Secret scan: clean, 497 tracked files.

## Residual gaps

- Cursors are filter-bound but still not signed; a client can edit its own cursor
  and receive a validation error or a different page, though not another tenant's
  data.
- There is no E2E for the audit explorer; the existing platform E2E only checks
  access denial, so this behavior is covered by the component test against a
  mocked API.
- The component test does not cover every field, only the action filter; the
  request builder is shared by all fields.
- There is no independent review of the audit explorer.

## Reproduce

```powershell
pnpm exec vitest run apps/web/components/platform/audit-explorer.test.tsx
```

## Files

- `apps/web/components/platform/audit-explorer.tsx`
- `apps/web/components/platform/audit-explorer.test.tsx`
- `vitest.config.ts`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_PLATFORM_AUDIT_FILTERS.md`
