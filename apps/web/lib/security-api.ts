import type { SecurityEventList } from '@kuroha/contracts';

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

export function listSecurityEvents(): Promise<SecurityEventList> {
  return request('/auth/security-events');
}
