# Queue poison message

KUROHA currently runs a worker heartbeat but no production job queue. Use this
runbook when a queue is introduced, or when a future worker job repeatedly fails.

## Identify

- Capture the job ID, queue, payload hash, attempt count, and error.
- Do not log secrets, tokens, private article bodies, or full personal data.
- Determine whether the failure is deterministic (poison) or transient.

## Contain

- Pause the consumer or move the message to a dead-letter queue.
- Stop retries if they amplify load or duplicate side effects.
- Keep the message payload for investigation.

## Recover

- Fix the handler or data, then replay one message in a non-production
  environment.
- Replay in production with idempotency keys and a bounded rate.
- Verify the side effect and remove the dead-letter record only after evidence is
  retained.

## Current limitation

There is no queue dashboard, dead-letter store, or replay CLI in this stage.
Adding them requires a separate approved change.
