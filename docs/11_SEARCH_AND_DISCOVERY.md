# 11 — Search and Discovery

## 1. Search surfaces

- Global portal search: public Wiki spaces, published public articles, categories.
- Wiki-scoped search: pages visible to the current user within that Wiki.
- Admin search: authorized operational records only.
- User search: public profiles only, subject to privacy settings.

## 2. Search index

Search index is a derived projection. PostgreSQL remains authoritative. Each indexed document includes:
- tenant/Wiki ID;
- resource type and ID;
- visibility;
- publication state;
- locale/language;
- title, summary, searchable body;
- canonical URL;
- updated timestamp;
- index version.

Never trust a search index result as authorization. Re-check access against authoritative data before returning protected content.

## 3. Indexing

Use outbox events for:
- page published;
- page updated;
- page unpublished;
- Wiki visibility changed;
- Wiki suspended/deleted;
- domain/slug changed.

Workers must be idempotent and support replay/reindex. Tenant suspension or visibility changes must trigger prompt de-indexing and cache invalidation.

## 4. Ranking

Initial ranking can combine text relevance, recency, quality signals, and user-selected filters. Avoid opaque popularity-only ranking. Prevent manipulation through rate limits, anomaly detection, and minimum-quality signals.

## 5. Privacy and abuse

- Private and unlisted content must not leak via autocomplete, snippets, facets, suggestions, logs, or analytics.
- Search query logs should have retention and privacy controls.
- Rate limit expensive queries.
- Cap wildcard/fuzzy expansion and query complexity.
- Apply tenant and visibility filters before returning snippets.

## 6. Stage 07 implementation note

PostgreSQL FTS is implemented in `search_documents` with a generated `simple` `tsvector`. Page publish/update/restore/archive synchronize the projection; `POST /api/v1/wikis/{wikiId}/search/reindex` and `pnpm --filter @kuroha/api search:reindex` rebuild it. Every query re-joins authoritative `pages` and `wikis` rows, so drafts, private Wikis, and suspended Wikis cannot leak through stale index rows. Outbox/worker indexing, query logging, ranking signals, and autocomplete remain follow-ups. See `docs/adr/0008-media-and-search.md`.
