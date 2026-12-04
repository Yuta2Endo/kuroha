# Stage 06 Report — Content Engine

- **Branch:** `stage-06-content-engine`
- **Date:** 2026-12-04
- **Status:** Complete locally; awaiting owner review
- **Deployment:** None. No push, production migration, DNS change, or spend.

## Scope

Stage 06 implements the content slice defined by `docs/14_ROADMAP.md`:

- tenant-owned pages with stable slugs;
- immutable revisions and revision history;
- draft, review, changes-requested, published, and archived states;
- controlled Markdown with server-side sanitization;
- categories and tags;
- publish, restore, and diff;
- a public article reader;
- an authenticated page editor and revision history screen;
- cross-tenant and lifecycle tests.

Media, live search, discussions, moderation queues, notifications, and production
operations remain out of scope.

## Database

Migration `apps/api/db/migrations/006_content.sql` adds:

| Table | Purpose |
|---|---|
| `pages` | Page identity, status, slug, working revision, published revision, timestamps |
| `page_revisions` | Append-only source and rendered content, author, summary, hash, renderer version |
| `wiki_categories` | Tenant-scoped category slugs and labels |
| `wiki_tags` | Tenant-scoped tag slugs and labels |
| `page_categories` | Page/category links with composite tenant keys |
| `page_tags` | Page/tag links with composite tenant keys |

Key constraints:

- unique `(wiki_id, slug)` pages and unique `(page_id, revision_number)` revisions;
- unique `(id, wiki_id)` and `(id, page_id, wiki_id)` helper keys;
- composite foreign keys from revisions and taxonomy links to the owning page;
- `current_revision_id` and `published_revision_id` reference revisions of the
  same page;
- an update trigger rejects revision mutation;
- reserved page slugs prevent collisions with application routes.

The migration was applied to the local development database and to `kuroha_test`.

## API

Implemented under `/api/v1`:

| Method and path | Permission | Behavior |
|---|---|---|
| `GET /wikis/{wikiId}/pages` | `page:read` | List pages with status and revision metadata |
| `POST /wikis/{wikiId}/pages` | `page:create` | Create a draft and revision 1 |
| `POST /wikis/{wikiId}/pages/preview` | `page:create` | Render preview without storing |
| `GET /wikis/{wikiId}/pages/{pageId}` | `page:read` | Working revision detail |
| `PATCH /wikis/{wikiId}/pages/{pageId}` | `page:update` | Create a new working revision |
| `POST /wikis/{wikiId}/pages/{pageId}/submit` | `page:submit` | Move draft/changes to review |
| `POST /wikis/{wikiId}/pages/{pageId}/changes` | `page:review` | Request changes with a reason |
| `POST /wikis/{wikiId}/pages/{pageId}/publish` | `page:publish` | Point public content at the working revision |
| `POST /wikis/{wikiId}/pages/{pageId}/archive` | `page:archive` | Archive a page |
| `GET /wikis/{wikiId}/pages/{pageId}/revisions` | `page:read` | List revision history |
| `GET /wikis/{wikiId}/pages/{pageId}/revisions/{revisionId}` | `page:read` | Read a historical revision |
| `GET /wikis/{wikiId}/pages/{pageId}/revisions/{revisionId}/diff` | `page:read` | Line diff against the working revision |
| `POST /wikis/{wikiId}/pages/{pageId}/restore/{revisionId}` | `page:update` | Restore as a new draft revision |
| `GET/POST /wikis/{wikiId}/categories` | `page:read` / `page:update` | List or create categories |
| `GET/POST /wikis/{wikiId}/tags` | `page:read` / `page:update` | List or create tags |
| `GET /public/wikis/{slug}/pages` | public | Published article summaries |
| `GET /public/wikis/{slug}/pages/{pageSlug}` | public | Published article content and headings |

All mutating routes require a session and the tenant-scoped page permission.
Non-members receive 404; authenticated members without the required permission
receive 403. Public reads return only published content from active, non-private
Wikis.

Audit actions recorded: `page.created`, `page.updated`, `page.submitted`,
`page.changes_requested`, `page.published`, `page.archived`,
`page.revision_restored`, `wiki.category_created`, and `wiki.tag_created`.

## Rendering and security

`MarkdownService`:

- disables raw HTML, linkifies text, caps source at 200,000 characters and 5,000
  lines, and caps nesting at 20;
- allows a fixed tag/attribute set and only http, https, and mailto schemes;
- escapes code, adds rel attributes to links, and generates unique heading IDs;
- records renderer version `markdown-it-15/sanitize-html-2.17` with each revision.

The web article reader injects only the API-rendered HTML. The source is never
rendered on the client, and scripts, event handlers, unsafe schemes, and raw
inline HTML cannot reach the output.

Additional controls:

- immutable revision trigger;
- composite tenant foreign keys;
- published/working revision separation;
- reserved page slugs;
- size and nesting limits;
- tenant and permission checks before every service call;
- no raw content in audit metadata.

## Web

| Route | Purpose |
|---|---|
| `/w/[slug]` | Wiki home with published article list and content actions |
| `/w/[slug]/wiki/[pageSlug]` | Public article reader, table of contents, metadata, attribution |
| `/w/[slug]/pages/new` | Authenticated page editor |
| `/w/[slug]/pages/[pageId]/edit` | Edit an existing page |
| `/w/[slug]/pages/[pageId]/history` | Revision list, source view, diff, restore |

The editor provides title, slug, summary, edit summary, categories, tags, and
Markdown content; save draft, preview, submit, and publish actions; unsaved-change
warnings; permission-aware errors; and a link to history. The reader has a table
of contents, metadata, tags, category badges, and safe article typography.

## Tests

`apps/api/test/content.e2e-spec.ts` covers:

1. Full lifecycle: create, submit, request changes, revise, submit, publish,
   public read, list revisions, diff, restore revision 1 as revision 3 while
   public content stays on revision 2, then republish revision 3.
2. XSS and sanitization: script tags, event handlers, and `javascript:` links do
   not survive; inline code remains escaped.
3. Drafts and private Wikis are hidden from public reads.
4. Cross-tenant page read, write, revision, and restore attempts return 404.
5. Editor create/publish succeeds; member create is 403; member read succeeds.
6. Duplicate slug returns 409, empty publish returns 400, direct revision update
   is rejected by the immutability trigger.

`apps/web/e2e/content.spec.ts` covers the browser flow on desktop and mobile:
register, verify, sign in, create and activate a Wiki, create a page, publish,
read the public article, verify rendering and axe, edit and republish, verify the
updated public page, and compare revision 1 with the current revision.

## Verification

Final local results:

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean (one harmless Next Pages-directory warning) |
| `pnpm typecheck` | all 7 workspace projects pass |
| `pnpm test` | 5 files / 16 tests pass |
| `pnpm test:api` | 3 suites / 15 tests pass |
| `pnpm build` | Next.js production build plus API and worker compile |
| `pnpm test:e2e` | 27 passed, 1 intentionally skipped |

The skipped test is the desktop run of the mobile-menu test, which is skipped by
design on desktop.

## Limitations

- No media uploads, attachments, or image picker.
- No live search indexing; the article reader and history use direct API reads.
- No collaborative editing, autosave, scheduled publish, or draft sharing.
- No category hierarchy, tag management screen, rename flow, or redirects.
- No moderation queue, discussion pages, notifications, or watchlists.
- No PostgreSQL RLS; isolation relies on application authorization and
  constraints.
- No rate limits specific to page mutations or previews.
- Diff is intentionally simple and capped; very large pages may exceed the cap.
- The editor loads and saves whole pages; conflict detection is limited to the
  current revision model.
- No production deployment, backups, observability, or secret management.
- The staging of the sanitizer version must be reviewed when dependencies change.
- `dangerouslySetInnerHTML` is used only for the API-sanitized article output; it
  is not a general rendering escape hatch.

## Gate checklist

- [x] Page model, slug rules, and taxonomy.
- [x] Immutable revisions with unique numbers.
- [x] Working revision separate from published revision.
- [x] Draft, review, changes-requested, publish, and archive transitions.
- [x] Restore creates a new revision without rewriting history.
- [x] Diff available for revisions of the same page.
- [x] Server-side Markdown sanitization and size limits.
- [x] Tenant-scoped permissions and cross-tenant 404 tests.
- [x] Public reads expose only published content.
- [x] Browser flow passes on desktop and mobile with axe checks.
- [x] Lint, typecheck, unit tests, API tests, build, and E2E pass.
- [ ] Owner review and approval to proceed to Stage 07.

## Next step

Owner reviews Stage 06 and decides whether Stage 07 (media and search) may start.
No push, deployment, production migration, DNS change, or spend has been made.
