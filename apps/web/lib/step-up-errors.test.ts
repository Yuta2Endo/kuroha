import { describe, expect, it } from 'vitest';

import { WikiApiError } from './api-request';
import { stepUpErrorMessage } from './step-up-errors';

describe('stepUpErrorMessage', () => {
  it('names the retry window for a rate-limited confirmation', () => {
    const error = new WikiApiError(
      'Too many confirmation attempts. Try again later.',
      429,
      'STEP_UP_RATE_LIMITED',
      42,
    );

    expect(stepUpErrorMessage(error)).toBe(
      'Too many confirmation attempts. Try again in 42 seconds.',
    );
  });

  it('falls back to the API message when no retry window is known', () => {
    const error = new WikiApiError(
      'Too many authenticator attempts. Try again later.',
      429,
      'STEP_UP_RATE_LIMITED',
    );

    expect(stepUpErrorMessage(error)).toBe('Too many authenticator attempts. Try again later.');
  });

  it('keeps the message of an ordinary API error', () => {
    const error = new WikiApiError(
      'The authenticator code is not correct.',
      401,
      'STEP_UP_INVALID_CODE',
    );

    expect(stepUpErrorMessage(error)).toBe('The authenticator code is not correct.');
  });

  it('uses a generic message for an unknown failure', () => {
    expect(stepUpErrorMessage(new Error('boom'))).toBe('The confirmation could not be completed.');
  });
});
