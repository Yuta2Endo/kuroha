import type {
  CommunityNotification,
  CommunitySettings,
  DiscussionForum,
  ModerationActionType,
  ModerationQueue,
  NotificationList,
  NotificationPreferences,
} from '@kuroha/contracts';

import { API_BASE_URL, WikiApiError } from './wiki-api';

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

export async function getPublicDiscussions(
  wikiSlug: string,
  pageSlug?: string,
): Promise<DiscussionForum> {
  const query = pageSlug ? `?pageSlug=${encodeURIComponent(pageSlug)}` : '';
  const response = await fetch(
    `${API_BASE_URL}/public/wikis/${encodeURIComponent(wikiSlug)}/discussions${query}`,
    { cache: 'no-store' },
  );
  const payload = (await response.json().catch(() => null)) as
    DiscussionForum | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'Discussions could not be loaded.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as DiscussionForum;
}

export async function createDiscussionThread(
  wikiId: string,
  input: { pageId?: string; title: string; body: string },
): Promise<{ id: string }> {
  return request(`/wikis/${encodeURIComponent(wikiId)}/discussions`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function createDiscussionPost(
  wikiId: string,
  threadId: string,
  body: string,
): Promise<{ id: string }> {
  return request(
    `/wikis/${encodeURIComponent(wikiId)}/discussions/${encodeURIComponent(threadId)}/posts`,
    { method: 'POST', body: JSON.stringify({ body }) },
  );
}

export async function reportContent(input: {
  wikiId: string;
  targetType: 'thread' | 'post' | 'page';
  targetId: string;
  reasonCode: string;
  reasonText?: string;
}): Promise<{ id: string; status: string }> {
  return request('/reports', { method: 'POST', body: JSON.stringify(input) });
}

export async function getCommunitySettings(wikiId: string): Promise<CommunitySettings> {
  return request(`/wikis/${encodeURIComponent(wikiId)}/community/settings`);
}

export async function updateCommunitySettings(
  wikiId: string,
  input: Partial<CommunitySettings>,
): Promise<CommunitySettings> {
  return request(`/wikis/${encodeURIComponent(wikiId)}/community/settings`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function getModerationQueue(
  wikiId: string,
  status?: string,
): Promise<ModerationQueue> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/wikis/${encodeURIComponent(wikiId)}/moderation/reports${query}`);
}

export async function applyModerationAction(
  wikiId: string,
  reportId: string,
  input: { action: ModerationActionType; reasonCode: string; reasonText?: string },
): Promise<{ status: string }> {
  return request(
    `/wikis/${encodeURIComponent(wikiId)}/moderation/reports/${encodeURIComponent(reportId)}/actions`,
    { method: 'POST', body: JSON.stringify(input) },
  );
}

export async function listNotifications(): Promise<NotificationList> {
  return request('/notifications');
}

export async function markNotificationRead(id: string): Promise<void> {
  await request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
}

export async function markAllNotificationsRead(): Promise<void> {
  await request('/notifications/read-all', { method: 'POST' });
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  return request('/notifications/preferences');
}

export async function updateNotificationPreferences(
  inAppEnabled: boolean,
): Promise<NotificationPreferences> {
  return request('/notifications/preferences', {
    method: 'PATCH',
    body: JSON.stringify({ inAppEnabled }),
  });
}

export type { CommunityNotification };
