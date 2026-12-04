import type { PublicWiki, WikiTheme, WikiThemeResponse, WikiThemeUpdate } from '@kuroha/contracts';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1'
).replace(/\/$/, '');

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

export type { WikiTheme };
