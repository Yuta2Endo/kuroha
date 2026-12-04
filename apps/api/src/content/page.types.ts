import type {
  PageDetail,
  PageRevisionDetail,
  PageRevisionSummary,
  PageStatus,
  PageSummary,
  PublicPage,
  PublicPageSummary,
  WikiCategory,
  WikiTag,
} from '@kuroha/contracts';

export type PageRow = {
  id: string;
  wiki_id: string;
  slug: string;
  title: string;
  summary: string;
  status: PageStatus;
  language: string;
  revision_seq: number;
  current_revision_id: string;
  published_revision_id: string | null;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type RevisionRow = {
  id: string;
  wiki_id: string;
  page_id: string;
  revision_number: number;
  parent_revision_id: string | null;
  content_source: string;
  rendered_content: string;
  content_hash: string;
  renderer_version: string;
  summary: string;
  author_id: string;
  author_name: string;
  created_at: Date;
};

export type PublicPageRow = {
  id: string;
  wiki_slug: string;
  slug: string;
  title: string;
  summary: string;
  language: string;
  published_at: Date;
  updated_at: Date;
  revision_number: number;
  content_source: string;
  rendered_content: string;
  author_name: string;
};

export type TaxonomyMaps = {
  categories: Map<string, WikiCategory[]>;
  tags: Map<string, WikiTag[]>;
};

export function mapPageSummary(
  row: PageRow,
  categories: WikiCategory[] = [],
  tags: WikiTag[] = [],
): PageSummary {
  return {
    id: row.id,
    wikiId: row.wiki_id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    status: row.status,
    language: row.language,
    revisionNumber: row.revision_seq,
    currentRevisionId: row.current_revision_id,
    publishedRevisionId: row.published_revision_id,
    publishedAt: row.published_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    categories,
    tags,
  };
}

export function mapRevisionSummary(row: RevisionRow): PageRevisionSummary {
  return {
    id: row.id,
    pageId: row.page_id,
    revisionNumber: row.revision_number,
    summary: row.summary,
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at.toISOString(),
    contentHash: row.content_hash,
  };
}

export function mapRevisionDetail(
  row: RevisionRow,
  headings: PageRevisionDetail['headings'],
): PageRevisionDetail {
  return {
    ...mapRevisionSummary(row),
    parentRevisionId: row.parent_revision_id,
    contentSource: row.content_source,
    contentHtml: row.rendered_content,
    headings,
    rendererVersion: row.renderer_version,
  };
}

export function mapPageDetail(
  row: PageRow,
  current: PageRevisionDetail,
  published: PageRevisionDetail | null,
  categories: WikiCategory[] = [],
  tags: WikiTag[] = [],
): PageDetail {
  return {
    ...mapPageSummary(row, categories, tags),
    currentRevision: current,
    publishedRevision: published,
  };
}

export function mapPublicPageSummary(row: PublicPageRow): PublicPageSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    publishedAt: row.published_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export function mapPublicPage(
  row: PublicPageRow,
  headings: PublicPage['headings'],
  categories: WikiCategory[] = [],
  tags: WikiTag[] = [],
): PublicPage {
  return {
    id: row.id,
    wikiSlug: row.wiki_slug,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    language: row.language,
    revisionNumber: row.revision_number,
    publishedAt: row.published_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    contentHtml: row.rendered_content,
    headings,
    categories,
    tags,
    authorName: row.author_name,
  };
}
