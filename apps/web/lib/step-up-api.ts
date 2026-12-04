import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

import { API_BASE_URL, WikiApiError } from './wiki-api';

export type StepUpStatus = {
  active: boolean;
  expiresAt: string | null;
  scopes: string[];
};

export type StepUpMethod = 'password' | 'totp' | 'passkey';

export type StepUpMethods = {
  methods: StepUpMethod[];
};

export type StepUpConfirmation = {
  password?: string;
  code?: string;
  scope?: string;
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const payload = (await response.json().catch(() => null)) as
    T | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'The request could not be completed.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as T;
}

export function getStepUpStatus(): Promise<StepUpStatus> {
  return request('/auth/step-up');
}

export function getStepUpMethods(): Promise<StepUpMethods> {
  return request('/auth/step-up/methods');
}

export function revokeStepUp(): Promise<StepUpStatus> {
  return request('/auth/step-up', { method: 'DELETE' });
}

export function confirmStepUp(input: StepUpConfirmation): Promise<StepUpStatus> {
  return request('/auth/step-up', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function getPasskeyStepUpOptions(
  scope?: string,
): Promise<PublicKeyCredentialRequestOptionsJSON> {
  return request('/auth/step-up/passkey/options', {
    method: 'POST',
    ...(scope ? { body: JSON.stringify({ scope }) } : {}),
  });
}

export function confirmPasskeyStepUp(response: AuthenticationResponseJSON): Promise<StepUpStatus> {
  return request('/auth/step-up/passkey/verify', {
    method: 'POST',
    body: JSON.stringify({ response }),
  });
}
