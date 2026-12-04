import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiRequest, WikiApiError } from './api-request';
import { StepUpChallengeCancelled, subscribeToStepUpChallenges } from './step-up-challenge';

function jsonResponse(status: number, body: unknown) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  };
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiRequest step-up challenge', () => {
  it('confirms the named scope and retries the original request', async () => {
    const scopes: string[] = [];
    const unsubscribe = subscribeToStepUpChallenges((challenge) => {
      scopes.push(challenge.scope);
      challenge.complete();
    });

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(403, {
          error: {
            code: 'STEP_UP_REQUIRED',
            message: 'Confirm before continuing.',
            scope: 'platform:flags_manage',
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { updated: true }));

    const result = await apiRequest('/platform/feature-flags/example', {
      method: 'PATCH',
      body: JSON.stringify({ enabled: false }),
    });

    expect(result).toEqual({ updated: true });
    expect(scopes).toEqual(['platform:flags_manage']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'PATCH',
      body: '{"enabled":false}',
    });
    unsubscribe();
  });

  it('does not retry the step-up confirmation endpoints', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, {
        error: { code: 'STEP_UP_REQUIRED', message: 'Confirm.', scope: 'wiki:update' },
      }),
    );

    await expect(apiRequest('/auth/step-up', {}, { retryOnStepUp: false })).rejects.toMatchObject({
      status: 403,
      code: 'STEP_UP_REQUIRED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('surfaces a cancelled confirmation without retrying', async () => {
    const unsubscribe = subscribeToStepUpChallenges((challenge) => challenge.cancel());

    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, {
        error: { code: 'STEP_UP_REQUIRED', message: 'Confirm.', scope: 'wiki:update' },
      }),
    );

    await expect(
      apiRequest('/wikis/example', { method: 'PATCH', body: '{}' }),
    ).rejects.toBeInstanceOf(StepUpChallengeCancelled);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('throws the API error when no scope is supplied', async () => {
    const unsubscribe = subscribeToStepUpChallenges(() => undefined);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, { error: { code: 'STEP_UP_REQUIRED', message: 'Confirm.' } }),
    );

    await expect(
      apiRequest('/wikis/example', { method: 'PATCH', body: '{}' }),
    ).rejects.toMatchObject({
      message: 'Confirm.',
      status: 403,
      code: 'STEP_UP_REQUIRED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('preserves a non-step-up error message', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, { error: { code: 'FORBIDDEN', message: 'Not allowed.' } }),
    );

    const error = await apiRequest('/platform/staff').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(WikiApiError);
    expect(error).toMatchObject({ message: 'Not allowed.', status: 403, code: 'FORBIDDEN' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('preserves the retry window of a rate-limited response', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(429, {
        error: {
          code: 'STEP_UP_RATE_LIMITED',
          message: 'Too many confirmation attempts. Try again later.',
          retryAfterSeconds: 42,
        },
      }),
    );

    const error = await apiRequest('/auth/step-up', {}, { retryOnStepUp: false }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(WikiApiError);
    expect(error).toMatchObject({
      status: 429,
      code: 'STEP_UP_RATE_LIMITED',
      retryAfterSeconds: 42,
    });
  });
});
