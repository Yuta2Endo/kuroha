## Summary

Redesigns the KUROHA portal around an editorial, quietly Japanese-inspired visual language and closes the design, accessibility and reading-experience roadmap.

### Design system and portal
- Enso motif, motion tokens, interactive card variants and shimmer skeletons in `@kuroha/ui`.
- Refreshed hero, wiki cards, editorial home page, command palette (`⌘K`), tri-state theme (light/dark/system) resolved before paint, directional View Transitions and a shared-element morph for wiki titles.
- Search UX: match highlighting, recent queries, type filters (all / articles / wikis) and `offset` pagination in the public API.
- Reading: progress bar, reading tools, bookmarks, "My reading", related articles and Russian pluralization.
- OG images for wikis and articles, 404/error pages, `/design` showcase and `/statistics`.
- Toast primitive, bookmark feedback and citation copy.

### Accessibility
- axe audit script (9 routes x dark/light themes) wired into CI (`.github/workflows/accessibility.yml`).
- Keyboard audit: skip link now moves focus (`tabIndex={-1}`), command palette shortcut is inert where the trigger is hidden.
- Playwright keyboard e2e and visual regression specs (8 routes x 2 themes).

### Quality and performance
- Web Vitals measurement script (`pnpm perf:web`) and a CLS fix by reserving viewport height for main content.
- CSP nonce for the pre-paint theme script.
- Article editor: local draft autosave, recovery/discard, cleanup after save; helpers covered by unit tests.

## Verification
- `pnpm typecheck` - all packages clean.
- `pnpm test` - 116/116 tests.
- Playwright visual - 16/16; keyboard - 5 passed, 3 skipped.
- axe audit - all routes clean in both themes.

## Known limitations
- Full API e2e has not been run here because `DATABASE_URL` was unavailable.
- Visual baselines are win32-specific; the visual project is skipped in CI.
- Screen-reader auditing remains manual (checklist in `docs/ACCESSIBILITY_AUDIT.md`).
