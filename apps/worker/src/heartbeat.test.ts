import { describe, expect, it } from 'vitest';

import { buildHeartbeat } from './heartbeat';

describe('buildHeartbeat', () => {
  it('returns a deterministic heartbeat for a given time', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');

    expect(buildHeartbeat(now)).toEqual({
      service: 'kuroha-worker',
      status: 'ok',
      timestamp: '2026-01-01T00:00:00.000Z',
    });
  });
});
