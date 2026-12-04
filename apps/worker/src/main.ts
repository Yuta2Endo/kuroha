import { workerEnvSchema } from '@kuroha/contracts';

import { buildHeartbeat } from './heartbeat';

const env = workerEnvSchema.parse(process.env);

console.log(
  JSON.stringify({ event: 'worker.started', environment: env.NODE_ENV, ...buildHeartbeat() }),
);

const interval = setInterval(() => {
  console.log(JSON.stringify({ event: 'worker.heartbeat', ...buildHeartbeat() }));
}, 30_000);

function shutdown(signal: string) {
  clearInterval(interval);
  console.log(JSON.stringify({ event: 'worker.stopped', signal }));
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
