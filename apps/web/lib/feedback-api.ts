import type {
  BetaFeedback,
  BetaFeedbackList,
  FeedbackCategory,
  FeedbackStatus,
} from '@kuroha/contracts';

import { API_BASE_URL, WikiApiError } from './wiki-api';

export type FeedbackInput = {
  category: FeedbackCategory;
  message: string;
  pagePath?: string;
};

export type FeedbackTriageInput = {
  status: FeedbackStatus;
  triageNotes?: string;
};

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

export function submitFeedback(input: FeedbackInput): Promise<BetaFeedback> {
  return request('/feedback', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function listPlatformFeedback(status?: FeedbackStatus | ''): Promise<BetaFeedbackList> {
  const suffix = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/platform/feedback${suffix}`);
}

export function triageFeedback(
  feedbackId: string,
  input: FeedbackTriageInput,
): Promise<BetaFeedback> {
  return request(`/platform/feedback/${feedbackId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
