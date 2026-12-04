'use client';

import { authClient } from './auth-client';

export const AUTH_CHANGED_EVENT = 'kuroha:auth-changed';

export class AuthApiError extends Error {
  readonly code: string;

  constructor(message: string, code = 'REQUEST_FAILED') {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
  }
}

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  locale?: string | null;
  theme?: string | null;
  reduceMotion?: boolean | null;
  twoFactorEnabled?: boolean | null;
  createdAt: string | Date;
  updatedAt: string | Date;
};

export type AuthSession = {
  id: string;
  token: string;
  userId: string;
  expiresAt: string | Date;
  createdAt: string | Date;
  updatedAt: string | Date;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export type DevEmail = {
  to: string;
  subject: string;
  url: string;
  kind: 'verification' | 'password-reset';
  createdAt: string;
};

function raise(error: { message?: string; code?: string } | null): never {
  throw new AuthApiError(error?.message ?? 'The request could not be completed.', error?.code);
}

export function notifyAuthChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  }
}

export async function getCurrentSession(): Promise<{
  user: AuthUser;
  session: AuthSession;
} | null> {
  const result = await authClient.getSession();
  if (result.error) {
    raise(result.error);
  }
  if (!result.data?.user) {
    return null;
  }
  return {
    user: result.data.user as AuthUser,
    session: result.data.session as AuthSession,
  };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  return (await getCurrentSession())?.user ?? null;
}

export async function signIn(input: { email: string; password: string }) {
  const result = await authClient.signIn.email(input);
  if (result.error) {
    raise(result.error);
  }
  if (!(result.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
    notifyAuthChanged();
  }
  return result.data;
}

export async function enableTwoFactor(password: string) {
  const result = await authClient.twoFactor.enable({ password });
  if (result.error) {
    raise(result.error);
  }
  return result.data;
}

export async function verifyTwoFactorCode(code: string) {
  const normalized = code.trim();
  // TOTP is exactly six digits; a backup code is ten characters with a hyphen.
  const result = /^\d{6}$/.test(normalized)
    ? await authClient.twoFactor.verifyTotp({ code: normalized })
    : await authClient.twoFactor.verifyBackupCode({ code: normalized });
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
  return result.data;
}

export async function disableTwoFactor(password: string) {
  const result = await authClient.twoFactor.disable({ password });
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
  return result.data;
}

export async function regenerateBackupCodes(password: string): Promise<string[]> {
  const result = await authClient.twoFactor.generateBackupCodes({ password });
  if (result.error) {
    raise(result.error);
  }
  return result.data?.backupCodes ?? [];
}

export type PasskeySummary = {
  id: string;
  name?: string | null;
  createdAt: string | Date;
  deviceType?: string | null;
  backedUp?: boolean | null;
  aaguid?: string | null;
};

export async function listPasskeys(): Promise<PasskeySummary[]> {
  const result = await authClient.passkey.listUserPasskeys();
  if (result.error) {
    raise(result.error);
  }
  return (result.data as PasskeySummary[] | null) ?? [];
}

export async function addPasskey(name: string) {
  const result = await authClient.passkey.addPasskey({ name });
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
  return result.data;
}

export async function deletePasskey(id: string): Promise<void> {
  const result = await authClient.passkey.deletePasskey({ id });
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
}

export async function signInWithPasskey() {
  const result = await authClient.signIn.passkey();
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
  return result.data;
}

export async function signInWithOidc(provider: string) {
  const result = await authClient.signIn.social({ provider, callbackURL: '/account' });
  if (result.error) {
    raise(result.error);
  }
  return result.data;
}

export async function signUp(input: { email: string; password: string; name: string }) {
  const result = await authClient.signUp.email({
    ...input,
    callbackURL: '/login?verified=1',
  });
  if (result.error) {
    raise(result.error);
  }
  return result.data;
}

export async function signOut(): Promise<void> {
  const result = await authClient.signOut();
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
}

export async function requestRecovery(email: string) {
  const result = await authClient.requestPasswordReset({
    email,
    redirectTo: '/reset-password',
  });
  if (result.error) {
    raise(result.error);
  }
  return result.data;
}

export async function confirmRecovery(input: { token: string; newPassword: string }) {
  const result = await authClient.resetPassword(input);
  if (result.error) {
    raise(result.error);
  }
  return result.data;
}

export async function verifyEmail(token: string) {
  const result = await authClient.verifyEmail({ query: { token } });
  if (result.error) {
    raise(result.error);
  }
  return result.data;
}

export async function updateProfile(input: {
  name?: string;
  locale?: string;
  theme?: string;
  reduceMotion?: boolean;
}) {
  const result = await authClient.updateUser(input);
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
  return result.data;
}

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
  revokeOtherSessions?: boolean;
}) {
  const result = await authClient.changePassword(input);
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
  return result.data;
}

export async function listSessions(): Promise<AuthSession[]> {
  const result = await authClient.listSessions();
  if (result.error) {
    raise(result.error);
  }
  return (result.data as AuthSession[] | null) ?? [];
}

export async function revokeSession(token: string): Promise<void> {
  const result = await authClient.revokeSession({ token });
  if (result.error) {
    raise(result.error);
  }
}

export async function revokeOtherSessions(): Promise<void> {
  const result = await authClient.revokeOtherSessions();
  if (result.error) {
    raise(result.error);
  }
  notifyAuthChanged();
}

export async function fetchDevEmails(): Promise<DevEmail[]> {
  const response = await fetch('/api/dev/outbox', { cache: 'no-store' });
  if (!response.ok) {
    return [];
  }
  const payload = (await response.json()) as { emails?: DevEmail[] };
  return payload.emails ?? [];
}

export async function findDevEmail(
  kind: DevEmail['kind'],
  to: string,
): Promise<DevEmail | undefined> {
  const emails = await fetchDevEmails();
  return emails.find((email) => email.kind === kind && email.to === to);
}
