# Search index rebuild

Use for stale search results, a failed reindex, or a suspected projection leak.

## Safety

Search is a derived projection. Every public query re-joins authoritative pages
and Wikis, so a stale index must not bypass visibility. If leakage is suspected,
treat it as a security incident and verify the joins before rebuilding.

## Rebuild one tenant

```bash
curl -X POST \
  -H "Cookie: <authenticated session>" \
  http://localhost:3001/api/v1/wikis/<wikiId>/search/reindex
```

The caller needs `search:reindex` on the tenant.

## Rebuild all tenants

```bash
pnpm --filter @kuroha/api search:reindex
```

## Verify

- Search for a published page, a draft title, a private Wiki, and a suspended
  Wiki.
- Confirm drafts and private content do not appear.
- Check the reindex audit event and API logs for errors.
- Re-run the search API tests.

## Follow-up

- If the worker owns indexing in a future stage, add queue backlog metrics and
  dead-letter handling. The current search rebuild is synchronous tooling.
