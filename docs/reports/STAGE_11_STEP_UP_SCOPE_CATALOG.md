# Stage 11: Shared Step-Up Scope Catalog

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: one contract-owned catalog for step-up permissions and labels

## Why

The step-up catalog existed twice. The API built `STEP_UP_SCOPES` from the
contracts `PLATFORM_PERMISSIONS` plus a `WIKI_PERMISSIONS` list that lived in
`apps/api/src/tenancy/tenancy.types.ts`. The web kept a hand-written label map
covering only 19 of the 30 scopes, so a valid scope could reach the confirmation
dialog or the security history without a human-readable name. Nothing prevented
the two lists from drifting after a permission was added, renamed, or removed.

## Design

`@kuroha/contracts` now owns the whole catalog:

- `WIKI_PERMISSIONS` and `WikiPermission` moved from the API tenancy types.
- `STEP_UP_SCOPES` is the union of `PLATFORM_PERMISSIONS` and `WIKI_PERMISSIONS`
  and `StepUpScope` is derived from it.
- `STEP_UP_SCOPE_LABELS` is typed `Record<StepUpScope, string>`, so a scope
  without a label is a compile error.
- `isStepUpScope` checks the runtime set and `stepUpScopeLabel` returns the label
  or the generic “perform this sensitive action” fallback.

The old modules remain as thin re-exports, so API services, the confirmation
dialog, the settings card, and the security history keep their imports:

- `apps/api/src/tenancy/tenancy.types.ts` re-exports `WIKI_PERMISSIONS` and
  `WikiPermission`, and imports the type for `WikiAccess.permissions`.
- `apps/api/src/step-up/step-up.scope.ts` re-exports `STEP_UP_SCOPES`,
  `StepUpScope`, and `isStepUpScope`.
- `apps/web/lib/step-up-scope-labels.ts` re-exports `stepUpScopeLabel` and the
  scope type, and exposes the contract labels widened to `Record<string, string>`
  because the audit history may render a scope it does not recognise.

The API contract is unchanged: the same 30 permission strings are accepted, an
unknown or empty scope is still `STEP_UP_SCOPE_INVALID`, and the wildcard remains
absent from the catalog and rejected by the schema, service, and database check.
No migration is needed.

## Tests

`packages/contracts/src/index.test.ts` adds four tests:

- the catalog equals the platform plus Wiki permissions, has no duplicates, and
  contains no wildcard;
- every scope has a non-empty label and the label map has exactly the catalog
  keys;
- `isStepUpScope` accepts every catalog scope and rejects empty, wildcard,
  whitespace-padded, and unknown values;
- `stepUpScopeLabel` resolves a known scope and falls back for an unknown one.

## Gates

- Formatting: clean (`pnpm format`).
- Lint: clean except the known Next `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 14 files / 94 tests (contracts 9).
- API tests: 17 suites / 114 tests (the intentional 503 log comes from the
  mocked authenticator outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68 (desktop and mobile Chromium).
- Secret scan: clean, 502 tracked files.

## Residual gaps

- The labels are English-only; there is no localization layer for them yet.
- The catalog is still a static tuple: adding a permission requires a code change
  and a rebuild, not a configuration update.
- The web re-export widens the label map for audit rendering, so a future consumer
  that needs compile-time exhaustiveness must import the contract type directly.
- No automated check compares the catalog with the permissions used by every
  guarded route; route coverage still relies on the existing guard tests.
- There is no independent review of the scope model or its labels.

## Reproduce

```powershell
pnpm --filter @kuroha/contracts build
pnpm exec vitest run packages/contracts/src/index.test.ts
```

## Files

- `packages/contracts/src/index.ts`
- `packages/contracts/src/index.test.ts`
- `apps/api/src/tenancy/tenancy.types.ts`
- `apps/api/src/step-up/step-up.scope.ts`
- `apps/web/lib/step-up-scope-labels.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_STEP_UP_SCOPE_CATALOG.md`
