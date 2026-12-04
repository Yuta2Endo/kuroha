# ADR 0008: Media storage, image normalization, and tenant-aware search

- Status: accepted for local Stage 07
- Date: 2026-12-04
- Scope: Stage 07 media and search

## Context

Stage 07 must provide an upload lifecycle, scanning, image transformations, and
access control for media, plus search indexing, tenant-aware querying, and
reindex tooling. The gate is that private content cannot leak through media or
search. The project still has no object storage, malware-scanning service, CDN,
search cluster, or background job runner.

## Decisions

### Media storage boundary

Media bytes are stored on the local filesystem behind `MediaStorageService`.
The API accepts upload bytes through a short-lived, scoped upload target; the
web application proxies public media through `/api/media/[wikiSlug]/[assetId]`.
No storage key, object URL, or filesystem path is exposed to clients.

This is an implementation of the storage boundary, not a production storage
choice. Production must move the same interface to private object storage with
server-side authorization or short-lived signed delivery.

### Upload lifecycle

1. An authenticated Wiki member with `media:upload` requests an upload intent
   for a filename, declared content type, and byte size.
2. The API accepts only PNG, JPEG, and WebP up to 5 MB, creates a `pending`
   `media_assets` row, and returns a 32-byte random upload token and a 15-minute
   expiry. Only the SHA-256 token hash is stored.
3. The client PUTs raw bytes to `/api/v1/media/uploads/{token}`. The token is
   scoped to one asset and one Wiki; no session is required for this step.
4. The API verifies the actual size, runs the signature scanner, reads the image
   with sharp, rejects animated or oversized images, applies EXIF rotation,
   resizes to at most 2400 × 2400, strips metadata by re-encoding to WebP, and
   generates a 480-pixel WebP thumbnail.
5. Only after all checks does the asset become `ready`. Failed checks mark it
   `rejected`, and the token cannot be replayed. Deletion marks the asset
   `deleted`, removes the bytes, and records an audit event.

### Media authorization

Every delivery request joins `media_assets` to the authoritative `wikis` row.
Media is served only when the Wiki is `active` and its visibility is `public` or
`unlisted`; private, draft, suspended, archived, rejected, and deleted assets
return 404. Public and unlisted responses set `X-Content-Type-Options: nosniff`,
`X-Robots-Tag: noindex`, and bounded cache headers. The web proxy forwards the
API response and never reads the storage directory directly.

Permissions are `media:read` and `media:upload` for owners, admins, and editors;
`media:manage` (delete) for owners and admins.

### Search index

Search uses PostgreSQL full-text search as a derived projection in
`search_documents`. Each document stores `wiki_id`, resource ID, slug, title,
summary, searchable body, visibility, status, locale, canonical path, timestamp,
index version, and a generated `simple`-configuration `tsvector`.

The index is synchronized when a page is published, updated, restored, archived,
or created. Indexing uses the published revision, never the working draft. A
failure is logged and does not roll back the page action; `POST
/api/v1/wikis/{wikiId}/search/reindex` and `pnpm --filter @kuroha/api
search:reindex` rebuild the projection. Reindexing is idempotent.

Every search query re-joins authoritative `pages` and `wikis` rows and requires:

- `wikis.status = 'active'`;
- global search: `wikis.visibility = 'public'`;
- Wiki search: `wikis.visibility in ('public', 'unlisted')`;
- `pages.status = 'published'`, a published revision, and no deletion.

The search index is never the authorization source. Drafts, archived pages,
private Wikis, and suspended Wikis cannot become visible through a stale index
entry.

### Query limits and ranking

Queries are trimmed to 120 characters, parsed with `websearch_to_tsquery`, and
limited to at most 20 results. Ranking is text rank followed by publication
recency. No popularity-only or opaque ranking is used. Wiki-scoped search is
available only to callers who can already access the Wiki; private Wikis return
404.

## Consequences

- Media access is tenant-checked at delivery time, not by obscurity of the URL.
- Re-encoding removes EXIF and embedded payloads and produces predictable WebP
  output, but it also discards animation and original quality.
- The scanner is a signature check (including the EICAR test signature), not a
  production antivirus engine.
- Search is synchronous, so a page action can briefly precede index visibility.
  Reindex tooling exists for recovery and replay.
- PostgreSQL FTS is sufficient for the current scale and keeps tenancy filters
  in the authoritative database; OpenSearch remains deferred.
- Local storage does not survive a multi-instance deployment.

## Follow-ups

- Move media to private object storage and a controlled CDN.
- Add real malware scanning and quarantine.
- Add outbox/worker indexing for replayable, asynchronous projection updates.
- Add category and Wiki-level search result groups and ranking signals.
- Add query logging with retention and privacy controls.
- Add PostgreSQL RLS as defense in depth.
- Add media usage tracking so deleting an asset cannot break published articles.
