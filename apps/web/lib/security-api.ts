import type { SecurityEventCategory, SecurityEventList } from '@kuroha/contracts';

import { API_BASE_URL, WikiApiError } from './wiki-api';

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    cache: 'no-store',
  });

  const payload = (await response.json().catch(() => null)) as
    T | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'The request could not be completed.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as T;
}

export type SecurityEventPageOptions = {
  limit?: number;
  cursor?: string | null;
  category?: SecurityEventCategory;
  from?: string;
  to?: string;
};

export function listSecurityEvents(
  options: SecurityEventPageOptions = {},
): Promise<SecurityEventList> {
  const params = new URLSearchParams();
  if (options.limit !== undefined) {
    params.set('limit', String(options.limit));
  }
  if (options.cursor) {
    params.set('cursor', options.cursor);
  }
  if (options.category) {
    params.set('category', options.category);
  }
  if (options.from) {
    params.set('from', options.from);
  }
  if (options.to) {
    params.set('to', options.to);
  }
  const query = params.toString();
  return request(`/auth/security-events${query ? `?${query}` : ''}`);
}
