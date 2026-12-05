# Stage 11: sanitize-html Security Upgrade

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: replace the pinned vulnerable HTML sanitizer and make the API test loader handle its ESM dependency

## Why

`apps/api` pinned `sanitize-html` 2.17.0. The production dependency audit reported
five moderate advisories against that version:

- incomplete URI-scheme validation for `action`, `formaction`, `data`, `poster`,
  and `background` attributes;
- a stored-XSS scheme-policy bypass through SVG SMIL URI lists;
- a mutation-XSS / `allowedTags` bypass using a literal `</textarea/>` close;
- early termination of `nonTextTags` on an implied close, letting `<noscript>`
  content render;
- `meta http-equiv=refresh` content still allowing `javascript:` and `data:`
  URLs.

ADR 0007 had pinned 2.17.0 deliberately because `sanitize-html` 2.18 depends on
the ESM-only `htmlparser2` 12, which the CommonJS Jest setup could not load.
That pin is now superseded.

## Design

- `apps/api/package.json` moves `sanitize-html` from 2.17.0 to exactly 2.18.2,
  the current patched release. The lockfile now resolves `htmlparser2` 12.
- The API test command runs Jest through Node with
  `--experimental-vm-modules`, which enables the VM capabilities Jest uses for
  native `require(esm)`. The production API build is unchanged: it runs on Node
  26, where `require(esm)` is available without the flag.
- `RENDERER_VERSION` advances to
  `markdown-it-15/sanitize-html-2.18`, so revisions rendered after the upgrade
  record the sanitizer generation.
- ADR 0007 now records the new exact pin and why the old constraint no longer
  applies.

The rendering allowlist is unchanged: raw HTML remains disabled in `markdown-it`,
only the same tags and attributes survive sanitization, and only `http`, `https`,
and `mailto` URLs are allowed. The upgrade is a security patch, not a content
format change. No database migration is needed; existing revisions keep their
stored HTML and renderer version.

## Tests

- The existing content end-to-end test still covers executable HTML, event
  handlers, and `javascript:` links/images through the real renderer.
- The full API suite runs under the new Jest loader and exercises page create,
  publish, read, revision, export, search, and community paths that pass content
  through `sanitize-html`.

## Gates

- Formatting: clean.
- Lint: clean apart from the known Next `Pages directory cannot be found`
  warning.
- Typecheck: 7/7 packages.
- Unit tests: 14 files / 95 tests.
- API tests: 17 suites / 118 tests under the new Jest loader (the intentional 503
  log comes from the mocked TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped (desktop and mobile Chromium, plus the step-up dialog
  projects); content publish and read exercise the upgraded sanitizer.
- Dependency audit: no known vulnerabilities at any severity for production
  dependencies.
- Secret scan: clean, 506 tracked files.

## Residual gaps

- Jest runs with an experimental Node flag; a future Jest/Node release should
  make it unnecessary, and the flag should be removed once the native path is
  enabled by default.
- The allowlist and sanitizer behavior still need review whenever the renderer
  or `sanitize-html` major version changes.
- Existing revisions are not re-rendered in place; they keep the HTML and
  renderer version recorded at write time.
- There is no independent security review of the rendering surface.

## Reproduce

```powershell
pnpm install
pnpm audit --prod
pnpm test:api
pnpm build
```

## Files

- `apps/api/package.json`
- `pnpm-lock.yaml`
- `apps/api/src/content/markdown.service.ts`
- `docs/adr/0007-content-model-and-safe-rendering.md`
- `docs/reports/STAGE_11_SANITIZE_HTML_UPGRADE.md`
