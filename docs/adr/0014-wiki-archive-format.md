# ADR 0014: Versioned Wiki archive export

- **Status:** Accepted for the local Stage 12 implementation
- **Date:** 2026-12-05
- **Stage:** 12 — Scale and advanced capabilities

## Context

D-18 in the Stage 00 audit identified import/export formats as a Stage 12
capability. The product had no way to take a portable copy of a Wiki. Starting
with import would require parsing, validation, ownership mapping, and conflict
handling before the archive format itself was agreed.

The first slice therefore needs to be read-only: a tenant-scoped export that
owners and admins can inspect and archive, using data the content engine already
stores.

## Decision

### JSON archive, versioned from the start

The export is a single UTF-8 JSON document:

```json
{
  "format": "kuroha.wiki-archive",
  "formatVersion": 1,
  "exportedAt": "2026-12-05T12:00:00.000Z",
  "pageCount": 2,
  "wiki": {},
  "categories": [],
  "tags": [],
  "pages": []
}
```

`format` and `formatVersion` are mandatory. A future importer must reject
unknown formats and versions rather than guessing. The schema lives in
`packages/contracts` as `wikiArchiveSchema`, so the web app and any future
worker share one definition.

### Portable content, no internal identifiers

The archive contains:

- Wiki metadata: slug, name, description, visibility, status, default locale,
  created and updated timestamps.
- Categories and tags by slug and name.
- Every non-deleted page, including drafts and archived pages, ordered by most
  recently updated.
- For each page: slug, title, summary, status, language, timestamps, category
  and tag slugs.
- The current revision and, when the page has one, the published revision. Each
  revision carries its number, edit summary, Markdown source, sanitized HTML,
  content hash, renderer version, author display name, and creation time.

Internal UUIDs for the Wiki, pages, revisions, and authors are omitted. The slug
is the portable page identity. Author display names are included for
attribution; user IDs are not.

Binary media, full revision history, memberships, domains, themes, and community
content are excluded. They need separate archive decisions.

### Authorization and audit

`GET /api/v1/wikis/:wikiId/export` requires the new `wiki:export` permission.
Only owner and admin roles receive it. When `REQUIRE_WIKI_OWNER_MFA=true`, the
existing owner/admin MFA check applies because `wiki:export` is in the
step-up/MFA permission set. The route is a GET, so it does not consume a
step-up grant.

Every successful export writes `wiki.exported` to the audit log through the
existing hash-chained `audit_events` table. Metadata records the format version,
page count, and that drafts were included. It does not record page titles or
content.

### Bounded response

A Wiki may have at most 1,000 non-deleted pages in one archive. The query reads
1,001 rows; if the extra row exists the API returns 413
`WIKI_EXPORT_TOO_LARGE` instead of building an unbounded response. A Wiki with
exactly 1,000 pages succeeds.

The serialized archive is also capped at 10 MiB of UTF-8 JSON. Above that size
the API returns the same 413 code and writes no successful-export audit row. This
is a local safety bound, not a production-sized or owner-approved limit.

The response sets `Content-Disposition: attachment` with the Wiki slug and export
date, and `Cache-Control: private, no-store`. `Content-Disposition` is exposed
through CORS so the web client can apply the server-provided filename.

### Import is deferred

This ADR does not approve an import path. Import must be a separate decision
covering source trust, Markdown re-rendering, slug conflicts, ownership, media,
and partial-failure behaviour. The archived sanitized HTML must not be trusted as
input without re-rendering or re-sanitizing.

## Consequences

- Owners and admins can take a portable copy without new infrastructure.
- The format is intentionally lossy: full history and media require a later
  format version.
- The export is not a transactional point-in-time snapshot. It reads categories,
  tags, and pages in separate queries, so a concurrent edit can appear in one
  part and not another. The archive remains valid and self-consistent as a
  document, but not as a database backup.
- The 1,000-page and 10 MiB limits are local safety bounds, not owner-approved
  product limits.
- Archive files are plaintext and unsigned. Operators must store and transfer
  them accordingly.

## Follow-ups

- Decide whether import is in scope and which conflicts it must resolve.
- Add media and full revision history in a later format version if needed.
- Consider a signed or encrypted archive if exports leave trusted storage.
- Revisit the page and byte caps with measured content sizes, and decide whether
  the byte cap should be configurable.
