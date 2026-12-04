import type {
  MediaAsset,
  PageDetail,
  PageDiff,
  PageRevisionDetail,
  PageRevisionSummary,
  PageSummary,
  PublicPage,
  PublicPageSummary,
  PublicWiki,
  SearchResponse,
  WikiCategory,
  WikiTag,
  WikiTheme,
  WikiThemeResponse,
  WikiThemeUpdate,
} from '@kuroha/contracts';

const publicApiBaseUrl = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1'
).replace(/\/$/, '');

// Server-side rendering and route handlers use the internal address when one is
// configured, so containers do not need to leave and re-enter the network.
// The public URL is still used in the browser bundle.
const serverApiBaseUrl = (process.env.API_INTERNAL_URL ?? publicApiBaseUrl).replace(/\/$/, '');

export const API_BASE_URL = typeof window === 'undefined' ? serverApiBaseUrl : publicApiBaseUrl;

export type WikiSummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  visibility: 'public' | 'unlisted' | 'private';
  status: 'draft' | 'active' | 'suspended' | 'archived' | 'deletion_pending' | 'deleted';
  ownerUserId: string;
  defaultLocale: string;
  createdAt: string;
  updatedAt: string;
};

export type WikiUpdateInput = {
  name?: string;
  description?: string;
  visibility?: 'public' | 'unlisted' | 'private';
  defaultLocale?: string;
};

export class WikiApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = 'REQUEST_FAILED') {
    super(message);
    this.name = 'WikiApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;

  if (!response.ok) {
    throw new WikiApiError(
      payload?.error?.message ?? 'The request could not be completed.',
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
    );
  }

  return payload as T;
}

export async function exportWiki(wikiId: string): Promise<{ blob: Blob; filename: string }> {
  const response = await fetch(`${API_BASE_URL}/wikis/${wikiId}/export`, {
    credentials: 'include',
    cache: 'no-store',
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    throw new WikiApiError(
      payload?.error?.message ?? 'The Wiki archive could not be exported.',
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
    );
  }

  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return {
    blob: await response.blob(),
    filename: match?.[1] ?? 'wiki-export.json',
  };
}

export async function getPublicWiki(slug: string): Promise<PublicWiki | null> {
  const response = await fetch(`${API_BASE_URL}/public/wikis/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  });

  if (response.status === 404) {
    return null;
  }

  const payload = (await response.json().catch(() => null)) as
    PublicWiki | { error?: { code?: string; message?: string } } | null;

  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'The Wiki could not be loaded.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }

  return payload as PublicWiki;
}

export function listMyWikis(): Promise<WikiSummary[]> {
  return request<WikiSummary[]>('/wikis');
}

export type WikiCreateInput = {
  name: string;
  slug: string;
  description?: string;
};

export function createWiki(input: WikiCreateInput): Promise<WikiSummary> {
  return request<WikiSummary>('/wikis', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function getWiki(wikiId: string): Promise<WikiSummary> {
  return request<WikiSummary>(`/wikis/${encodeURIComponent(wikiId)}`);
}

export function updateWiki(wikiId: string, input: WikiUpdateInput): Promise<WikiSummary> {
  return request<WikiSummary>(`/wikis/${encodeURIComponent(wikiId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function getWikiTheme(wikiId: string): Promise<WikiThemeResponse> {
  return request<WikiThemeResponse>(`/wikis/${encodeURIComponent(wikiId)}/theme`);
}

export function updateWikiTheme(
  wikiId: string,
  input: WikiThemeUpdate,
): Promise<WikiThemeResponse> {
  return request<WikiThemeResponse>(`/wikis/${encodeURIComponent(wikiId)}/theme`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export type PageInput = {
  title: string;
  slug: string;
  summary?: string;
  language?: string;
  content: string;
  editSummary?: string;
  categorySlugs?: string[];
  tags?: string[];
};

export type PageUpdateInput = Partial<PageInput> & { content: string };

export function listPages(wikiId: string, status?: string): Promise<PageSummary[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request<PageSummary[]>(`/wikis/${encodeURIComponent(wikiId)}/pages${query}`);
}

export function getPage(wikiId: string, pageId: string): Promise<PageDetail> {
  return request<PageDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}`,
  );
}

export function createPage(wikiId: string, input: PageInput): Promise<PageDetail> {
  return request<PageDetail>(`/wikis/${encodeURIComponent(wikiId)}/pages`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updatePage(
  wikiId: string,
  pageId: string,
  input: PageUpdateInput,
): Promise<PageDetail> {
  return request<PageDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export function submitPage(wikiId: string, pageId: string): Promise<PageDetail> {
  return request<PageDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/submit`,
    { method: 'POST' },
  );
}

export function requestPageChanges(
  wikiId: string,
  pageId: string,
  reason: string,
): Promise<PageDetail> {
  return request<PageDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/changes`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}

export function publishPage(wikiId: string, pageId: string): Promise<PageDetail> {
  return request<PageDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/publish`,
    { method: 'POST' },
  );
}

export function archivePage(wikiId: string, pageId: string, reason?: string): Promise<PageDetail> {
  return request<PageDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/archive`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}

export function listPageRevisions(wikiId: string, pageId: string): Promise<PageRevisionSummary[]> {
  return request<PageRevisionSummary[]>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/revisions`,
  );
}

export function getPageRevision(
  wikiId: string,
  pageId: string,
  revisionId: string,
): Promise<PageRevisionDetail> {
  return request<PageRevisionDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/revisions/${encodeURIComponent(revisionId)}`,
  );
}

export function diffPageRevisions(
  wikiId: string,
  pageId: string,
  fromRevisionId: string,
  toRevisionId?: string,
): Promise<PageDiff> {
  const query = toRevisionId ? `?to=${encodeURIComponent(toRevisionId)}` : '';
  return request<PageDiff>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/revisions/${encodeURIComponent(fromRevisionId)}/diff${query}`,
  );
}

export function restorePageRevision(
  wikiId: string,
  pageId: string,
  revisionId: string,
): Promise<PageDetail> {
  return request<PageDetail>(
    `/wikis/${encodeURIComponent(wikiId)}/pages/${encodeURIComponent(pageId)}/restore/${encodeURIComponent(revisionId)}`,
    { method: 'POST' },
  );
}

export function previewPage(
  wikiId: string,
  content: string,
): Promise<{ html: string; headings: PageRevisionDetail['headings'] }> {
  return request(`/wikis/${encodeURIComponent(wikiId)}/pages/preview`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export function listCategories(wikiId: string): Promise<WikiCategory[]> {
  return request<WikiCategory[]>(`/wikis/${encodeURIComponent(wikiId)}/categories`);
}

export function listTags(wikiId: string): Promise<WikiTag[]> {
  return request<WikiTag[]>(`/wikis/${encodeURIComponent(wikiId)}/tags`);
}

export async function listPublicPages(slug: string): Promise<PublicPageSummary[]> {
  const response = await fetch(`${API_BASE_URL}/public/wikis/${encodeURIComponent(slug)}/pages`, {
    cache: 'no-store',
  });
  if (response.status === 404) {
    return [];
  }
  const payload = (await response.json().catch(() => null)) as
    PublicPageSummary[] | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'Articles could not be loaded.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as PublicPageSummary[];
}

export async function getPublicPage(
  wikiSlug: string,
  pageSlug: string,
): Promise<PublicPage | null> {
  const response = await fetch(
    `${API_BASE_URL}/public/wikis/${encodeURIComponent(wikiSlug)}/pages/${encodeURIComponent(pageSlug)}`,
    { cache: 'no-store' },
  );
  if (response.status === 404) {
    return null;
  }
  const payload = (await response.json().catch(() => null)) as
    PublicPage | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'The article could not be loaded.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as PublicPage;
}

export async function searchPublicContent(query: string, limit = 10): Promise<SearchResponse> {
  const response = await fetch(
    `${API_BASE_URL}/public/search?q=${encodeURIComponent(query)}&limit=${limit}`,
    { cache: 'no-store' },
  );
  const payload = (await response.json().catch(() => null)) as
    SearchResponse | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'Search is unavailable.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as SearchResponse;
}

export async function searchPublicWiki(
  wikiSlug: string,
  query: string,
  limit = 10,
): Promise<SearchResponse> {
  const response = await fetch(
    `${API_BASE_URL}/public/wikis/${encodeURIComponent(wikiSlug)}/search?q=${encodeURIComponent(query)}&limit=${limit}`,
    { cache: 'no-store' },
  );
  const payload = (await response.json().catch(() => null)) as
    SearchResponse | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'Search is unavailable.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as SearchResponse;
}

export async function listMedia(wikiId: string): Promise<MediaAsset[]> {
  return request<MediaAsset[]>(`/wikis/${encodeURIComponent(wikiId)}/media`);
}

export async function deleteMedia(wikiId: string, assetId: string): Promise<void> {
  await request<void>(`/wikis/${encodeURIComponent(wikiId)}/media/${encodeURIComponent(assetId)}`, {
    method: 'DELETE',
  });
}

export async function uploadMedia(wikiId: string, file: File): Promise<MediaAsset> {
  const intent = await request<{ id: string; uploadPath: string; expiresAt: string }>(
    `/wikis/${encodeURIComponent(wikiId)}/media/intents`,
    {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type,
        byteSize: file.size,
      }),
    },
  );

  const response = await fetch(`${API_BASE_URL}${intent.uploadPath}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
    credentials: 'include',
    cache: 'no-store',
  });
  const payload = (await response.json().catch(() => null)) as
    MediaAsset | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'The image could not be uploaded.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as MediaAsset;
}

export type { WikiTheme };
