export type Heartbeat = {
  service: 'kuroha-worker';
  status: 'ok';
  timestamp: string;
};

export function buildHeartbeat(now: Date = new Date()): Heartbeat {
  return {
    service: 'kuroha-worker',
    status: 'ok',
    timestamp: now.toISOString(),
  };
}
