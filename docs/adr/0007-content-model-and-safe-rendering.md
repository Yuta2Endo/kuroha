# ADR 0007: Content model and safe rendering

- **Status:** Accepted for the local Stage 06 implementation
- **Date:** 2026-12-04
- **Stage:** 06 — Content engine

## Context

KUROHA needs tenant-owned encyclopedia pages with a visible revision history and
a publishing workflow. The product specification leaves the content format open
(Markdown versus block documents) and requires that published revisions are
immutable, unsafe HTML is never rendered, and restoring history does not erase it.

The Stage 06 implementation must work inside the existing Next.js 16 web app and
NestJS 11 CommonJS API. It must not introduce a rich-text document format, media
pipeline, or search engine yet.

## Decision

### Controlled Markdown

Pages use a constrained Markdown source. The API renders it with:

- `markdown-it` 15.0.3 with raw HTML disabled, linkification enabled, typographic
  replacement disabled, line breaks disabled, and maximum nesting 20;
- `sanitize-html` 2.18.2 with a fixed tag and attribute allowlist;
- `http`, `https`, and `mailto` URL schemes only;
- escaped code blocks and inline code;
- a 200,000-character and 5,000-line input cap;
- unique heading identifiers that drive the public table of contents;
- `rel="nofollow noopener noreferrer"` on external links.

The renderer version is stored with every revision. The web reader receives only
the sanitized HTML string and does not attempt client-side Markdown rendering.

`sanitize-html` is pinned exactly at 2.18.2. The earlier 2.17.0 pin existed
because 2.18 depends on the ESM-only `htmlparser2` 12, which did not load in the
CommonJS Jest setup. The API test command now runs Jest with
`--experimental-vm-modules`, so Node's native `require(esm)` path loads the
dependency; the production build runs on Node 26, where `require(esm)` is
available without a flag. The upgrade clears all five moderate `sanitize-html`
advisories that affected 2.17.0.

### Two revision pointers

`pages` has two separate revision references:

- `current_revision_id` — the working revision shown to editors;
- `published_revision_id` — the revision visible to public readers.

Editing a published page creates a new working revision while the old published
revision remains public. Publishing moves the public pointer only after an
explicit action. This is what makes "edit without immediately changing the public
page" possible without copying pages.

A revision row is append-only. A PostgreSQL trigger rejects updates. Revision
numbers are unique per page, and the revision records the page, Wiki, parent
revision, source, rendered HTML, content hash, renderer version, edit summary,
author, and timestamp.

### Lifecycle

Pages use `draft`, `review_pending`, `changes_requested`, `published`, and
`archived`, plus a soft-delete timestamp reserved for future retention work.
Allowed transitions are enforced in the service:

- draft or changes requested → review pending;
- review pending → changes requested with a reason;
- draft or review pending → published;
- published or review pending → archived.

Restoring a historical revision creates a new revision with the historical
source and sets the page back to draft. It never rewrites or deletes history.

### Tenant scope and permissions

Every page, revision, category, tag, and join row carries `wiki_id`. Composite
foreign keys and unique constraints keep references inside one tenant. Page
permissions are additive to the Stage 04 Wiki role matrix:

| Role | Page permissions |
|---|---|
| Owner | read, create, update, submit, review, publish, archive |
| Admin | read, create, update, submit, review, publish, archive |
| Editor | read, create, update, submit, publish |
| Moderator | read, review, publish |
| Member | read |

Non-members receive 404 before role details can be inferred. The API never
accepts a caller-supplied tenant as proof of scope; the Wiki ID is resolved
through the existing tenant-aware access service.

### Taxonomy

Categories and tags are per-Wiki slugged rows. Page create and update accept
category and tag slugs; the API upserts them inside the same transaction and
replaces page links when arrays are supplied. Public article pages expose the
resolved labels.

### Diffs and history

The API computes a line-based LCS diff between two revisions of the same page,
capped at 2,000,000 comparison cells. The web history screen lists revisions,
shows source, and compares a historical revision with the current working
revision. Diffs are read-only.

## Consequences

Benefits:

- A small, testable rendering surface with no raw HTML or script execution.
- Immutable history and a clear separation between working and public content.
- Tenant isolation enforced by the same role and host model as the rest of the
  application.
- No new document format or editor framework is required for the first content
  release.

Costs and follow-ups:

- Markdown is less expressive than a block editor and has no media picker yet.
- The renderer sanitizer must be reviewed when dependencies change.
- There is no collaborative editing, autosave, scheduled publish, or draft
  sharing.
- Categories and tags are simple slugs; there is no hierarchy, rename flow, or
  redirect table yet.
- Search, media, discussions, moderation queues, and notifications remain for
  later stages.
- PostgreSQL row-level security is still not enabled; tenant isolation currently
  relies on application checks and database constraints.

## Alternatives considered

- **Block document JSON** — better for a future rich editor, but requires a
  schema, renderer, migration path, and substantially more UI work now.
- **Store rendered HTML as the source** — rejected: unsafe and not
  round-trippable; the specification explicitly says not to store only rendered
  HTML.
- **Unified/remark pipeline** — rejected for this stage because the ESM-only
  packages complicate the CommonJS API test setup. The Markdown source remains
  portable if the renderer is replaced later.
- **Publish by updating the existing revision** — rejected because it destroys
  published history and violates the immutability requirement.
