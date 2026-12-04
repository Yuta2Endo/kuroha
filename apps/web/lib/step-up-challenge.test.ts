import { describe, expect, it } from 'vitest';

import {
  requestStepUpConfirmation,
  StepUpChallengeCancelled,
  subscribeToStepUpChallenges,
  type StepUpChallenge,
} from './step-up-challenge';

describe('step-up challenge bridge', () => {
  it('shares one dialog across concurrent requests for the same scope', async () => {
    const seen: StepUpChallenge[] = [];
    const unsubscribe = subscribeToStepUpChallenges((challenge) => seen.push(challenge));

    const first = requestStepUpConfirmation('platform:flags_manage');
    const second = requestStepUpConfirmation('platform:flags_manage');

    expect(seen).toHaveLength(1);
    expect(seen[0]?.scope).toBe('platform:flags_manage');

    seen[0]?.complete();

    await expect(Promise.all([first, second])).resolves.toEqual([undefined, undefined]);
    expect(seen).toHaveLength(1);
    unsubscribe();
  });

  it('shows different scopes one at a time', async () => {
    const seen: StepUpChallenge[] = [];
    const unsubscribe = subscribeToStepUpChallenges((challenge) => seen.push(challenge));

    const first = requestStepUpConfirmation('wiki:update');
    const second = requestStepUpConfirmation('page:publish');

    expect(seen.map((challenge) => challenge.scope)).toEqual(['wiki:update']);

    seen[0]?.complete();
    await first;

    expect(seen.map((challenge) => challenge.scope)).toEqual(['wiki:update', 'page:publish']);

    seen[1]?.complete();
    await second;
    unsubscribe();
  });

  it('rejects waiters when the dialog is cancelled', async () => {
    const seen: StepUpChallenge[] = [];
    const unsubscribe = subscribeToStepUpChallenges((challenge) => seen.push(challenge));

    const pending = requestStepUpConfirmation('wiki:update');
    const assertion = expect(pending).rejects.toBeInstanceOf(StepUpChallengeCancelled);
    seen[0]?.cancel();

    await assertion;
    unsubscribe();
  });

  it('rejects pending requests when the dialog unmounts', async () => {
    const unsubscribe = subscribeToStepUpChallenges(() => undefined);

    const pending = requestStepUpConfirmation('wiki:update');
    const assertion = expect(pending).rejects.toBeInstanceOf(StepUpChallengeCancelled);

    unsubscribe();
    await assertion;
  });
});
