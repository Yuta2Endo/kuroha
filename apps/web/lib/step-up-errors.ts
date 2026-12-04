import { WikiApiError } from './api-request';

/**
 * Turns a failed step-up confirmation into the message shown in the dialog.
 *
 * The API reports its own attempt limit and an upstream Better Auth limit as
 * 429 `STEP_UP_RATE_LIMITED`. When it names a retry window, say so explicitly;
 * otherwise the API message already explains the situation.
 */
export function stepUpErrorMessage(caught: unknown): string {
  if (!(caught instanceof WikiApiError)) {
    return 'The confirmation could not be completed.';
  }

  if (caught.code === 'STEP_UP_RATE_LIMITED' && caught.retryAfterSeconds) {
    return `Too many confirmation attempts. Try again in ${caught.retryAfterSeconds} seconds.`;
  }

  return caught.message;
}
