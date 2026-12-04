import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

import { apiRequest } from './api-request';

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
  return apiRequest<T>(path, options, { retryOnStepUp: false });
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
