import type {
  BetaFeedback,
  BetaFeedbackList,
  FeedbackCategory,
  FeedbackStatus,
} from '@kuroha/contracts';

import { apiRequest } from './api-request';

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
  return apiRequest<T>(path, options);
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
