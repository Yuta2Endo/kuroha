import { requestStepUpConfirmation } from './step-up-challenge';

const publicApiBaseUrl = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1'
).replace(/\/$/, '');

// Server-side rendering and route handlers use the internal address when one is
// configured, so containers do not need to leave and re-enter the network.
// The public URL is still used in the browser bundle.
const serverApiBaseUrl = (process.env.API_INTERNAL_URL ?? publicApiBaseUrl).replace(/\/$/, '');

export const API_BASE_URL = typeof window === 'undefined' ? serverApiBaseUrl : publicApiBaseUrl;

export type ApiErrorBody = {
  code?: string;
  message?: string;
  scope?: string;
  retryAfterSeconds?: number;
};

export class WikiApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    code = 'REQUEST_FAILED',
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'WikiApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export type ApiRequestBehavior = {
  fallbackMessage?: string;
  /** Set to false for the step-up endpoints themselves. Defaults to true. */
  retryOnStepUp?: boolean;
};

/**
 * Performs an authenticated API request.
 *
 * When the API answers 403 `STEP_UP_REQUIRED` and names the required scope, the
 * browser asks for a fresh confirmation through the mounted dialog and retries
 * the original request once. Server-side rendering has no dialog, so it surfaces
 * the error unchanged.
 */
export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  behavior: ApiRequestBehavior = {},
): Promise<T> {
  return performRequest<T>(path, init, behavior, behavior.retryOnStepUp !== false);
}

async function performRequest<T>(
  path: string,
  init: RequestInit,
  behavior: ApiRequestBehavior,
  allowStepUpRetry: boolean,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as T | { error?: ApiErrorBody } | null;

  if (!response.ok) {
    const error = (payload as { error?: ApiErrorBody } | null)?.error;
    const fallbackMessage = behavior.fallbackMessage ?? 'The request could not be completed.';

    if (
      allowStepUpRetry &&
      response.status === 403 &&
      error?.code === 'STEP_UP_REQUIRED' &&
      typeof error.scope === 'string' &&
      typeof window !== 'undefined'
    ) {
      await requestStepUpConfirmation(error.scope);
      return performRequest<T>(path, init, behavior, false);
    }

    throw new WikiApiError(
      error?.message ?? fallbackMessage,
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.retryAfterSeconds,
    );
  }

  return payload as T;
}
