import { Inject, Injectable, PayloadTooLargeException } from '@nestjs/common';

import type { WikiArchive, WikiArchivePage, WikiArchiveRevision } from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit.service';
import type { WikiSummary } from './tenancy.types';

const PAGE_LIMIT = 1000;
const MAX_ARCHIVE_BYTES = 10 * 1024 * 1024;

type TaxonomyRow = {
  slug: string;
  name: string;
};

type ExportRow = {
  slug: string;
  title: string;
  summary: string;
  status: WikiArchivePage['status'];
  language: string;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
  current_number: number;
  current_summary: string;
  current_content_source: string;
  current_content_html: string;
  current_content_hash: string;
  current_renderer_version: string;
  current_author_name: string;
  current_created_at: Date;
  published_number: number | null;
  published_summary: string | null;
  published_content_source: string | null;
  published_content_html: string | null;
  published_content_hash: string | null;
  published_renderer_version: string | null;
  published_author_name: string | null;
  published_created_at: Date | null;
  category_slugs: string[];
  tag_slugs: string[];
};

function toIso(value: Date): string {
  return value.toISOString();
}

function revision(
  number: number,
  summary: string,
  contentSource: string,
  contentHtml: string,
  contentHash: string,
  rendererVersion: string,
  authorName: string,
  createdAt: Date,
): WikiArchiveRevision {
  return {
    number,
    summary,
    contentSource,
    contentHtml,
    contentHash,
    rendererVersion,
    authorName,
    createdAt: toIso(createdAt),
  };
}

@Injectable()
export class WikiExportService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async build(wiki: WikiSummary, actorUserId: string): Promise<WikiArchive> {
    const [categories, tags, pages] = await Promise.all([
      this.database.query<TaxonomyRow>(
        `select slug, name from wiki_categories where wiki_id = $1 order by name, slug`,
        [wiki.id],
      ),
      this.database.query<TaxonomyRow>(
        `select slug, name from wiki_tags where wiki_id = $1 order by name, slug`,
        [wiki.id],
      ),
      this.database.query<ExportRow>(
        `select p.slug,
                p.title,
                p.summary,
                p.status,
                p.language,
                p.published_at,
                p.created_at,
                p.updated_at,
                cr.revision_number as current_number,
                cr.summary as current_summary,
                cr.content_source as current_content_source,
                cr.rendered_content as current_content_html,
                cr.content_hash as current_content_hash,
                cr.renderer_version as current_renderer_version,
                cu.name as current_author_name,
                cr.created_at as current_created_at,
                pr.revision_number as published_number,
                pr.summary as published_summary,
                pr.content_source as published_content_source,
                pr.rendered_content as published_content_html,
                pr.content_hash as published_content_hash,
                pr.renderer_version as published_renderer_version,
                pu.name as published_author_name,
                pr.created_at as published_created_at,
                coalesce(
                  (select json_agg(c.slug order by c.name)
                     from page_categories pc
                     join wiki_categories c on c.id = pc.category_id
                    where pc.page_id = p.id),
                  '[]'::json
                ) as category_slugs,
                coalesce(
                  (select json_agg(t.slug order by t.name)
                     from page_tags pt
                     join wiki_tags t on t.id = pt.tag_id
                    where pt.page_id = p.id),
                  '[]'::json
                ) as tag_slugs
           from pages p
           join page_revisions cr on cr.id = p.current_revision_id
           join "user" cu on cu.id = cr.author_id
           left join page_revisions pr on pr.id = p.published_revision_id
           left join "user" pu on pu.id = pr.author_id
          where p.wiki_id = $1 and p.deleted_at is null
          order by p.updated_at desc, p.id
          limit ${PAGE_LIMIT + 1}`,
        [wiki.id],
      ),
    ]);

    if (pages.rows.length > PAGE_LIMIT) {
      throw new PayloadTooLargeException({
        code: 'WIKI_EXPORT_TOO_LARGE',
        message: `This Wiki has more than ${PAGE_LIMIT} pages and cannot be exported in one archive.`,
      });
    }

    const archivePages: WikiArchivePage[] = pages.rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      status: row.status,
      language: row.language,
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
      publishedAt: row.published_at ? toIso(row.published_at) : null,
      categories: row.category_slugs,
      tags: row.tag_slugs,
      currentRevision: revision(
        row.current_number,
        row.current_summary,
        row.current_content_source,
        row.current_content_html,
        row.current_content_hash,
        row.current_renderer_version,
        row.current_author_name,
        row.current_created_at,
      ),
      publishedRevision:
        row.published_number === null ||
        row.published_summary === null ||
        row.published_content_source === null ||
        row.published_content_html === null ||
        row.published_content_hash === null ||
        row.published_renderer_version === null ||
        row.published_author_name === null ||
        row.published_created_at === null
          ? null
          : revision(
              row.published_number,
              row.published_summary,
              row.published_content_source,
              row.published_content_html,
              row.published_content_hash,
              row.published_renderer_version,
              row.published_author_name,
              row.published_created_at,
            ),
    }));

    const archive: WikiArchive = {
      format: 'kuroha.wiki-archive',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      pageCount: archivePages.length,
      wiki: {
        slug: wiki.slug,
        name: wiki.name,
        description: wiki.description,
        visibility: wiki.visibility,
        status: wiki.status,
        defaultLocale: wiki.defaultLocale,
        createdAt: wiki.createdAt,
        updatedAt: wiki.updatedAt,
      },
      categories: categories.rows,
      tags: tags.rows,
      pages: archivePages,
    };

    if (Buffer.byteLength(JSON.stringify(archive), 'utf8') > MAX_ARCHIVE_BYTES) {
      throw new PayloadTooLargeException({
        code: 'WIKI_EXPORT_TOO_LARGE',
        message: `This Wiki archive is larger than ${MAX_ARCHIVE_BYTES} bytes and cannot be exported in one file.`,
      });
    }

    await this.audit.record({
      actorUserId,
      wikiId: wiki.id,
      action: 'wiki.exported',
      targetType: 'wiki',
      targetId: wiki.id,
      metadataRedacted: {
        formatVersion: 1,
        pageCount: archivePages.length,
        includesDrafts: true,
      },
    });

    return archive;
  }
}
