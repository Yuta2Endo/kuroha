import type {
  AuthSession,
  PublicUser,
  RecoveryResponse,
  RegisterResponse,
} from '@kuroha/contracts';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1'
).replace(/\/$/, '');

export const AUTH_CHANGED_EVENT = 'kuroha:auth-changed';

export class AuthApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = 'REQUEST_FAILED') {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
};

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }

  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const value = part.trim();
    if (value.startsWith(prefix)) {
      return decodeURIComponent(value.slice(prefix.length));
    }
  }

  return undefined;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers = new Headers();

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = readCookie('kuroha_csrf');
    if (csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    cache: 'no-store',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;

  if (!response.ok) {
    throw new AuthApiError(
      payload?.error?.message ?? 'The request could not be completed.',
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
    );
  }

  return payload as T;
}

export function notifyAuthChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  }
}

export async function ensureCsrf(): Promise<string> {
  const response = await request<{ csrfToken: string }>('/auth/csrf');
  return response.csrfToken;
}

export function register(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<RegisterResponse> {
  return request<RegisterResponse>('/auth/register', { method: 'POST', body: input });
}

export function verifyEmail(token: string): Promise<{ status: 'verified' }> {
  return request<{ status: 'verified' }>('/auth/verify-email', {
    method: 'POST',
    body: { token },
  });
}

export function login(input: {
  email: string;
  password: string;
}): Promise<{ user: PublicUser; csrfToken: string }> {
  return request<{ user: PublicUser; csrfToken: string }>('/auth/login', {
    method: 'POST',
    body: input,
  });
}

export function logout(): Promise<void> {
  return request<void>('/auth/logout', { method: 'POST' });
}

export function requestRecovery(email: string): Promise<RecoveryResponse> {
  return request<RecoveryResponse>('/auth/recovery', {
    method: 'POST',
    body: { email },
  });
}

export function confirmRecovery(input: {
  token: string;
  password: string;
}): Promise<{ status: 'reset' }> {
  return request<{ status: 'reset' }>('/auth/recovery/confirm', {
    method: 'POST',
    body: input,
  });
}

export function getMe(): Promise<PublicUser> {
  return request<PublicUser>('/users/me');
}

export function updateProfile(input: {
  displayName?: string;
  locale?: string;
  preferences?: Record<string, string | number | boolean | null>;
}): Promise<PublicUser> {
  return request<PublicUser>('/users/me', { method: 'PATCH', body: input });
}

export function listSessions(): Promise<{ sessions: AuthSession[] }> {
  return request<{ sessions: AuthSession[] }>('/users/me/sessions');
}

export function revokeSession(sessionId: string): Promise<void> {
  return request<void>(`/users/me/sessions/${sessionId}`, { method: 'DELETE' });
}
