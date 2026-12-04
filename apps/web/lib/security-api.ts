import type { SecurityEventCategory, SecurityEventList } from '@kuroha/contracts';

import { apiRequest } from './api-request';

async function request<T>(path: string): Promise<T> {
  return apiRequest<T>(path);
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
