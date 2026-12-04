import path from 'node:path';

import { Client } from 'pg';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Environment variables may be supplied by the shell or CI.
}

const databaseUrl = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('MIGRATION_DATABASE_URL or DATABASE_URL is required to reindex search.');
  process.exit(1);
}

const client = new Client({ connectionString: databaseUrl });
await client.connect();

try {
  const pages = await client.query(`
    select p.id, p.wiki_id, p.slug, p.title, p.summary, p.language,
           p.updated_at, p.published_at, w.slug as wiki_slug,
           w.visibility, r.content_source
      from pages p
      join wikis w on w.id = p.wiki_id
      join page_revisions r
        on r.id = p.published_revision_id
       and r.page_id = p.id
       and r.wiki_id = p.wiki_id
     where w.status = 'active'
       and w.visibility in ('public', 'unlisted')
       and p.status = 'published'
       and p.published_revision_id is not null
       and p.deleted_at is null
  `);

  for (const page of pages.rows) {
    await client.query(
      `insert into search_documents
         (wiki_id, resource_type, resource_id, slug, title, summary, body,
          visibility, status, locale, canonical_path, updated_at, index_version)
       values ($1, 'page', $2, $3, $4, $5, $6, $7, 'published', $8, $9, $10, 1)
       on conflict (resource_type, resource_id) do update
         set wiki_id = excluded.wiki_id,
             slug = excluded.slug,
             title = excluded.title,
             summary = excluded.summary,
             body = excluded.body,
             visibility = excluded.visibility,
             status = excluded.status,
             locale = excluded.locale,
             canonical_path = excluded.canonical_path,
             updated_at = excluded.updated_at,
             index_version = excluded.index_version`,
      [
        page.wiki_id,
        page.id,
        page.slug,
        page.title,
        page.summary,
        page.content_source.replace(/\s+/g, ' ').slice(0, 200_000),
        page.visibility,
        page.language,
        `/w/${page.wiki_slug}/wiki/${page.slug}`,
        page.published_at,
      ],
    );
  }

  await client.query(`
    delete from search_documents d
     where not exists (
       select 1
         from pages p
         join wikis w on w.id = p.wiki_id
        where p.id = d.resource_id
          and p.wiki_id = d.wiki_id
          and p.status = 'published'
          and p.published_revision_id is not null
          and p.deleted_at is null
          and w.status = 'active'
          and w.visibility in ('public', 'unlisted')
     )
  `);

  console.log(`Reindexed ${pages.rowCount ?? pages.rows.length} published pages.`);
} finally {
  await client.end();
}
