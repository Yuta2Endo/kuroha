import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';

import type { SearchArticle, SearchResponse, SearchWiki } from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';

type IndexRow = {
  id: string;
  wiki_id: string;
  slug: string;
  title: string;
  summary: string;
  language: string;
  updated_at: Date;
  published_at: Date;
  wiki_slug: string;
  wiki_visibility: 'public' | 'unlisted' | 'private';
  wiki_status: string;
  content_source: string;
};

type SearchArticleRow = {
  wiki_slug: string;
  wiki_name: string;
  slug: string;
  title: string;
  summary: string;
  snippet: string;
  published_at: Date;
  updated_at: Date;
  canonical_path: string;
};

type SearchWikiRow = {
  slug: string;
  name: string;
  description: string;
  updated_at: Date;
};

const INDEX_VERSION = 1;
const MAX_QUERY_LENGTH = 120;
const MAX_RESULTS = 20;

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async reindexPage(wikiId: string, pageId: string): Promise<void> {
    const result = await this.database.query<IndexRow>(
      `select p.id, p.wiki_id, p.slug, p.title, p.summary, p.language,
              p.updated_at, p.published_at, w.slug as wiki_slug,
              w.visibility as wiki_visibility, w.status as wiki_status,
              r.content_source
         from pages p
         join wikis w on w.id = p.wiki_id
         join page_revisions r
           on r.id = p.published_revision_id
          and r.page_id = p.id
          and r.wiki_id = p.wiki_id
        where p.id = $1 and p.wiki_id = $2
          and p.status = 'published'
          and p.published_revision_id is not null
          and p.deleted_at is null`,
      [pageId, wikiId],
    );
    const page = result.rows[0];
    if (!page || page.wiki_status !== 'active' || page.wiki_visibility === 'private') {
      await this.removePage(wikiId, pageId);
      return;
    }

    const body = page.content_source.replace(/\s+/g, ' ').slice(0, 200_000);
    await this.database.query(
      `insert into search_documents
         (wiki_id, resource_type, resource_id, slug, title, summary, body,
          visibility, status, locale, canonical_path, updated_at, index_version)
       values ($1, 'page', $2, $3, $4, $5, $6, $7, 'published', $8, $9, $10, $11)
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
        wikiId,
        pageId,
        page.slug,
        page.title,
        page.summary,
        body,
        page.wiki_visibility,
        page.language,
        `/w/${page.wiki_slug}/wiki/${page.slug}`,
        page.published_at,
        INDEX_VERSION,
      ],
    );
  }

  async removePage(wikiId: string, pageId: string): Promise<void> {
    await this.database.query(
      `delete from search_documents
        where wiki_id = $1 and resource_type = 'page' and resource_id = $2`,
      [wikiId, pageId],
    );
  }

  async reindexWiki(wikiId: string): Promise<number> {
    const wiki = await this.database.query<{
      status: string;
      visibility: 'public' | 'unlisted' | 'private';
    }>(`select status, visibility from wikis where id = $1`, [wikiId]);
    const row = wiki.rows[0];
    if (!row || row.status !== 'active' || row.visibility === 'private') {
      await this.database.query(`delete from search_documents where wiki_id = $1`, [wikiId]);
      return 0;
    }

    const pages = await this.database.query<{ id: string }>(
      `select id from pages
        where wiki_id = $1 and status = 'published'
          and published_revision_id is not null and deleted_at is null`,
      [wikiId],
    );
    for (const page of pages.rows) {
      await this.reindexPage(wikiId, page.id);
    }
    await this.database.query(
      `delete from search_documents d
        where d.wiki_id = $1 and d.resource_type = 'page'
          and not exists (
            select 1 from pages p
             where p.id = d.resource_id and p.wiki_id = d.wiki_id
               and p.status = 'published' and p.deleted_at is null
          )`,
      [wikiId],
    );
    return pages.rowCount ?? pages.rows.length;
  }

  async reindexAll(): Promise<number> {
    const wikis = await this.database.query<{ id: string; status: string; visibility: string }>(
      `select id, status, visibility from wikis`,
    );
    let indexed = 0;
    for (const wiki of wikis.rows) {
      indexed += await this.reindexWiki(wiki.id);
    }
    return indexed;
  }

  async publicSearch(
    rawQuery: string,
    rawLimit?: string,
    rawOffset?: string,
  ): Promise<SearchResponse> {
    const query = rawQuery.trim().slice(0, MAX_QUERY_LENGTH);
    if (query.length === 0) {
      return { query, articles: [], wikis: [], total: 0 };
    }
    const limit = this.parseLimit(rawLimit);
    const offset = this.parseOffset(rawOffset);

    const articles = await this.database.query<SearchArticleRow>(
      `with q as (select websearch_to_tsquery('simple', $1) as query)
       select w.slug as wiki_slug, w.name as wiki_name, p.slug, p.title, p.summary,
              case
                when d.summary <> '' then d.summary
                else left(regexp_replace(d.body, '\\s+', ' ', 'g'), 220)
              end as snippet,
              p.published_at, p.updated_at,
              d.canonical_path
         from search_documents d
         join q on d.search_vector @@ q.query
         join pages p
           on p.id = d.resource_id
          and p.wiki_id = d.wiki_id
          and p.status = 'published'
          and p.published_revision_id is not null
          and p.deleted_at is null
         join wikis w
           on w.id = p.wiki_id
          and w.status = 'active'
          and w.visibility = 'public'
        where d.resource_type = 'page'
        order by ts_rank(d.search_vector, q.query) desc, p.published_at desc
        limit $2 offset $3`,
      [query, limit + 1, offset],
    );

    const wikis = await this.database.query<SearchWikiRow>(
      `select w.slug, w.name, w.description, w.updated_at
         from wikis w
        where w.status = 'active' and w.visibility = 'public'
          and (strpos(lower(w.name), lower($1)) > 0
               or strpos(lower(w.description), lower($1)) > 0)
        order by w.updated_at desc
        limit 5`,
      [query],
    );

    const hasMore = articles.rows.length > limit;
    const articleResults = articles.rows.slice(0, limit).map((row) => this.mapArticle(row));
    const wikiResults = wikis.rows.map((row) => this.mapWiki(row));
    return {
      query,
      articles: articleResults,
      wikis: wikiResults,
      total: articleResults.length + wikiResults.length,
      page: Math.floor(offset / limit) + 1,
      pageSize: limit,
      hasMore,
    };
  }

  async publicWikiSearch(
    wikiSlug: string,
    rawQuery: string,
    rawLimit?: string,
  ): Promise<SearchResponse> {
    const wiki = await this.database.query<{
      id: string;
      status: string;
      visibility: 'public' | 'unlisted' | 'private';
    }>(`select id, status, visibility from wikis where slug = $1`, [wikiSlug]);
    const wikiRow = wiki.rows[0];
    if (!wikiRow || wikiRow.status !== 'active' || wikiRow.visibility === 'private') {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }

    const query = rawQuery.trim().slice(0, MAX_QUERY_LENGTH);
    if (query.length === 0) {
      return { query, articles: [], wikis: [], total: 0 };
    }
    const limit = this.parseLimit(rawLimit);
    const articles = await this.database.query<SearchArticleRow>(
      `with q as (select websearch_to_tsquery('simple', $1) as query)
       select w.slug as wiki_slug, w.name as wiki_name, p.slug, p.title, p.summary,
              case
                when d.summary <> '' then d.summary
                else left(regexp_replace(d.body, '\\s+', ' ', 'g'), 220)
              end as snippet,
              p.published_at, p.updated_at,
              d.canonical_path
         from search_documents d
         join q on d.search_vector @@ q.query
         join pages p
           on p.id = d.resource_id
          and p.wiki_id = d.wiki_id
          and p.status = 'published'
          and p.published_revision_id is not null
          and p.deleted_at is null
         join wikis w
           on w.id = p.wiki_id
          and w.status = 'active'
          and w.visibility in ('public', 'unlisted')
        where d.resource_type = 'page' and w.slug = $3
        order by ts_rank(d.search_vector, q.query) desc, p.published_at desc
        limit $2`,
      [query, limit, wikiSlug],
    );

    const articleResults = articles.rows.map((row) => this.mapArticle(row));
    return {
      query,
      articles: articleResults,
      wikis: [],
      total: articleResults.length,
    };
  }

  async safeReindexPage(wikiId: string, pageId: string): Promise<void> {
    try {
      await this.reindexPage(wikiId, pageId);
    } catch (error) {
      this.logger.warn(
        `Search indexing failed for page ${pageId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }

  async safeRemovePage(wikiId: string, pageId: string): Promise<void> {
    try {
      await this.removePage(wikiId, pageId);
    } catch (error) {
      this.logger.warn(
        `Search de-indexing failed for page ${pageId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }

  private parseLimit(raw: string | undefined): number {
    const parsed = Number.parseInt(raw ?? '', 10);
    if (!Number.isFinite(parsed)) {
      return 10;
    }
    return Math.max(1, Math.min(parsed, MAX_RESULTS));
  }

  private parseOffset(raw: string | undefined): number {
    const parsed = Number.parseInt(raw ?? '', 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return 0;
    }
    return Math.min(parsed, 10_000);
  }

  private mapArticle(row: SearchArticleRow): SearchArticle {
    return {
      wikiSlug: row.wiki_slug,
      wikiName: row.wiki_name,
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      snippet: row.snippet,
      publishedAt: row.published_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
      canonicalPath: row.canonical_path,
    };
  }

  private mapWiki(row: SearchWikiRow): SearchWiki {
    return {
      slug: row.slug,
      name: row.name,
      description: row.description,
      updatedAt: row.updated_at.toISOString(),
    };
  }
}
