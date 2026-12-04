/**
 * Bridges an API 403 `STEP_UP_REQUIRED` response to the confirmation dialog.
 *
 * The API names the permission scope that must be confirmed. Requests wait here
 * until the mounted dialog completes a confirmation for that scope, then retry.
 * Requests for the same scope share one dialog; requests for different scopes
 * are shown one at a time.
 */

export type StepUpChallenge = {
  scope: string;
  complete: () => void;
  cancel: () => void;
};

type Listener = (challenge: StepUpChallenge) => void;

type Waiter = {
  scope: string;
  resolve: () => void;
  reject: (reason: unknown) => void;
};

export class StepUpChallengeCancelled extends Error {
  constructor() {
    super('Sensitive-action confirmation was cancelled.');
    this.name = 'StepUpChallengeCancelled';
  }
}

export class StepUpChallengeUnavailable extends Error {
  constructor() {
    super('Sensitive-action confirmation is not available in this context.');
    this.name = 'StepUpChallengeUnavailable';
  }
}

let listener: Listener | null = null;
let activeScope: string | null = null;
const waiters: Waiter[] = [];

export function subscribeToStepUpChallenges(next: Listener): () => void {
  listener = next;
  dispatchNext();

  return () => {
    if (listener === next) {
      listener = null;
      activeScope = null;
      const reason = new StepUpChallengeCancelled();
      while (waiters.length > 0) {
        waiters.pop()!.reject(reason);
      }
    }
  };
}

export function requestStepUpConfirmation(scope: string): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new StepUpChallengeUnavailable());
  }

  return new Promise<void>((resolve, reject) => {
    waiters.push({ scope, resolve, reject });
    dispatchNext();
  });
}

function dispatchNext(): void {
  if (activeScope !== null || !listener || waiters.length === 0) {
    return;
  }

  const scope = waiters[0]!.scope;
  activeScope = scope;

  listener({
    scope,
    complete: () => settle(scope, null),
    cancel: () => settle(scope, new StepUpChallengeCancelled()),
  });
}

function settle(scope: string, reason: unknown): void {
  activeScope = null;

  for (let index = waiters.length - 1; index >= 0; index -= 1) {
    const waiter = waiters[index]!;
    if (waiter.scope !== scope) {
      continue;
    }

    waiters.splice(index, 1);
    if (reason === null) {
      waiter.resolve();
    } else {
      waiter.reject(reason);
    }
  }

  dispatchNext();
}
