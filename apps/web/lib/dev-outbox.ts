import 'server-only';

export type DevEmail = {
  to: string;
  subject: string;
  url: string;
  kind: 'verification' | 'password-reset';
  createdAt: string;
};

const globalForOutbox = globalThis as typeof globalThis & {
  __kurohaDevOutbox?: DevEmail[];
};

export function devOutboxEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.AUTH_DEV_EXPOSE_TOKENS === 'true';
}

export function recordDevEmail(input: Omit<DevEmail, 'createdAt'>): void {
  if (!devOutboxEnabled()) {
    return;
  }

  const messages = globalForOutbox.__kurohaDevOutbox ?? [];
  messages.unshift({ ...input, createdAt: new Date().toISOString() });
  globalForOutbox.__kurohaDevOutbox = messages.slice(0, 10);
}

export function listDevEmails(): DevEmail[] {
  return globalForOutbox.__kurohaDevOutbox ?? [];
}
