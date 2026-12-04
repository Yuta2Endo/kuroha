# Stage 07 Report: Media and Search

- Date: 2026-12-04
- Branch: `stage-07-media-search`
- Scope: media upload lifecycle, validation, transformations, delivery access
  control, search indexing, tenant-aware search, and reindex tooling
- Gate: private content cannot leak through media or search

## 1. Scope and non-goals

Completed:

- Media upload intents with short-lived, scoped, hashed tokens.
- Actual-file validation, signature scanning, image normalization, WebP
  conversion, thumbnails, and deletion.
- Tenant-aware media delivery for public, unlisted, private, and suspended
  Wikis.
- PostgreSQL full-text search over published page revisions.
- Global public search and Wiki-scoped search.
- Search index synchronization on page lifecycle changes, an authenticated
  reindex endpoint, and a full reindex script.
- Public search UI, Wiki search UI, editor image upload, and a same-origin media
  proxy.

Not in scope:

- Object storage, CDN delivery, production malware scanning, or image editing.
- Community, moderation, notifications, or platform administration.
- OpenSearch, autocomplete, query analytics, or personalized ranking.
- Production deployment, DNS, or data migration.

## 2. Database

Migration `apps/api/db/migrations/007_media_search.sql` adds:

### `media_assets`

`id`, `wiki_id`, `uploaded_by`, `status` (`pending`, `ready`, `rejected`,
`deleted`), original filename, declared and detected content types, byte size,
dimensions, storage and thumbnail keys, checksum, upload token hash, upload
expiry, timestamps, and deletion timestamp. Indexes cover Wiki/status and
pending expiry; status changes reuse the shared `updated_at` trigger.

### `search_documents`

`id`, `wiki_id`, `resource_type`, `resource_id`, slug, title, summary, body,
visibility, status, locale, canonical path, updated timestamp, index version,
and a generated `tsvector` using the `simple` configuration. A GIN index covers
the vector; a Wiki/status/visibility index supports scoped queries. The unique
key is `(resource_type, resource_id)`.

Both tables were applied to the local development and test databases.

## 3. API

### Media

| Method | Route | Access |
|---|---|---|
| `POST` | `/api/v1/wikis/{wikiId}/media/intents` | Session + `media:upload` |
| `GET` | `/api/v1/wikis/{wikiId}/media` | Session + `media:read` |
| `DELETE` | `/api/v1/wikis/{wikiId}/media/{assetId}` | Session + `media:manage` |
| `PUT` | `/api/v1/media/uploads/{token}` | Scoped upload token, raw bytes |
| `GET` | `/api/v1/public/wikis/{slug}/media/{assetId}` | Public/unlisted active Wiki |

The upload intent accepts only `image/png`, `image/jpeg`, and `image/webp` up to
5 MB. Upload bytes are accepted only as `application/octet-stream`; JSON bodies
are rejected. The token expires after 15 minutes and is single-use.

### Search

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/public/search?q=...&limit=...` | Anonymous, public Wikis only |
| `GET` | `/api/v1/public/wikis/{slug}/search?q=...&limit=...` | Public or unlisted active Wiki |
| `POST` | `/api/v1/wikis/{wikiId}/search/reindex` | Session + `search:reindex` |

Queries are capped at 120 characters and 20 results. Global search returns
published articles and public Wiki identities. Wiki search returns only
published articles in that Wiki.

### Permissions

| Permission | owner | admin | editor | moderator | member |
|---|---:|---:|---:|---:|---:|
| `media:read` | yes | yes | yes | no | no |
| `media:upload` | yes | yes | yes | no | no |
| `media:manage` | yes | yes | no | no | no |
| `search:reindex` | yes | yes | no | no | no |

Existing non-member behavior is unchanged: 404 rather than tenant disclosure.

## 4. Media pipeline

1. The editor requests an intent with filename, declared type, and size.
2. The API stores a pending row and returns a random 32-byte token; only its
   SHA-256 hash is stored.
3. The client uploads raw bytes to the scoped target.
4. The API checks size and signatures, rejects non-images, animated images,
   oversized dimensions, and the EICAR test signature.
5. sharp applies EXIF rotation, resizes to at most 2400 × 2400, strips metadata
   by re-encoding to WebP, and creates a 480-pixel thumbnail.
6. The asset becomes `ready` only after both files are written and the row is
   updated. Failed writes remove partial files.
7. Delivery joins the asset to the authoritative Wiki row. Only active public or
   unlisted Wikis can serve media; private, suspended, rejected, deleted, and
   unknown assets return 404.
8. Media responses are `no-store`, `nosniff`, and `noindex`; the web proxy
   forwards them at `/api/media/{wikiSlug}/{assetId}` with the same constraints.

The scanner is a signature check, not a production antivirus engine. Local
filesystem storage is behind `MediaStorageService`; no storage path is exposed.

## 5. Search pipeline

- Indexing uses the page's published revision, never the working draft.
- Page create, update, restore, publish, and archive invoke index synchronization.
  Draft-only pages produce no document; archive removes the document.
- Every query re-joins `search_documents` to authoritative `pages` and `wikis`
  rows. The index never grants access by itself.
- Global search requires an active public Wiki and a published, non-deleted page.
- Wiki search requires an active public or unlisted Wiki; private Wikis return
  404. Unlisted pages are excluded from global search but remain searchable by
  direct Wiki search.
- Suspended and archived Wikis cannot appear even if a stale index row exists.
- `POST /search/reindex` rebuilds one Wiki; `search:reindex` rebuilds all active
  public and unlisted pages and removes stale documents.

## 6. Web UI

- `/search` calls the public API and groups public Wiki and article results. It
  no longer shows sample search results.
- `/w/[slug]/search` provides Wiki-scoped search with the Wiki theme applied.
- The public Wiki navigation links to Wiki search.
- The editor exposes an image upload control, inserts sanitized Markdown, and
  shows upload failures inline.
- `/api/media/[wikiSlug]/[assetId]` proxies controlled media without exposing
  the API origin or storage keys.

## 7. Tests

New API suite `apps/api/test/media-search.e2e-spec.ts` covers:

- published page indexing, global and Wiki-scoped search, canonical path;
- private Wiki pages absent from global search and private Wiki search 404;
- suspended Wiki search exclusion and explicit reindex;
- draft pages absent from search;
- image upload, WebP normalization, dimensions, thumbnail, and public delivery;
- private media 404 and cross-tenant media listing 404;
- deletion removing delivery;
- non-image rejection, single-use token replay, and EICAR signature rejection.

Existing content, auth, tenancy, and health suites continue to pass.

New Playwright coverage:

- `/search` from the portal header;
- global and Wiki search results after publishing;
- editor image upload, article image rendering, same-origin proxy, and axe.

## 8. Verification

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean (Next Pages-directory warning only) |
| `pnpm typecheck` | all 7 workspace projects pass |
| `pnpm test` | 5 files / 16 tests pass |
| `pnpm test:api` | 4 suites / 19 tests pass |
| `pnpm build` | Next.js 33 routes; API and worker compile |
| `pnpm test:e2e` | 29 passed, 1 intentionally skipped |
| `pnpm --filter @kuroha/api search:reindex` | executes; idempotent |

## 9. Limitations and follow-ups

- Media uses local filesystem storage, not private object storage or a CDN.
- Malware scanning is signature-based only; no production antivirus/quarantine.
- No media quotas, deduplication, usage tracking, or safe-replace workflow.
- No image alt-text metadata UI; alt text comes from Markdown.
- Search is indexed synchronously; there is no outbox or worker replay.
- No category, user, or autocomplete result groups yet.
- No query logging, privacy retention controls, or abuse analytics.
- No advanced ranking, spell correction, or fuzzy matching.
- No PostgreSQL RLS; tenant isolation remains application-enforced.
- No production deployment, DNS, TLS automation, or production migration.

## 10. Gate checklist

- [x] Media upload is scoped to an authenticated Wiki member and a short-lived
      token.
- [x] Actual bytes are validated and re-encoded; non-images are rejected.
- [x] Private, draft, suspended, archived, and deleted media are not deliverable.
- [x] Search results always re-check authoritative page and Wiki state.
- [x] Draft, private, and suspended content cannot appear in public search.
- [x] Cross-tenant media and search negative tests pass.
- [x] Reindex tooling exists and is idempotent.
- [x] Web search and editor upload work on desktop and mobile.
- [x] No deployment, DNS change, production migration, or push was performed.

## 11. Next step

Stage 08 community and moderation has not started. Await owner review of the
Stage 07 gate and approval before proceeding.
