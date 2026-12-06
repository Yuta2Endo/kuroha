import type { SecurityEvent } from '@kuroha/contracts';
import { describe, expect, it } from 'vitest';

import { describeSecurityEvent } from './security-event-description';

function event(action: string, metadataRedacted: Record<string, unknown> = {}): SecurityEvent {
  return {
    id: '00000000-0000-4000-8000-000000000000',
    action,
    metadataRedacted,
    createdAt: '2026-12-05T00:00:00.000Z',
  };
}

describe('describeSecurityEvent', () => {
  it('names the confirmed action and the method', () => {
    expect(
      describeSecurityEvent(
        event('auth.step_up', { method: 'password', scope: 'platform:flags_manage' }),
      ),
    ).toBe('Sensitive action confirmed: manage feature flags (password)');
  });

  it('uses the friendly method label for an authenticator confirmation', () => {
    expect(
      describeSecurityEvent(event('auth.step_up', { method: 'totp', scope: 'wiki:update' })),
    ).toBe('Sensitive action confirmed: change Wiki settings (authenticator app)');
  });

  it('falls back to a generic label when the scope is not in the catalog', () => {
    expect(
      describeSecurityEvent(event('auth.step_up', { method: 'password', scope: 'archived:scope' })),
    ).toBe('Sensitive action confirmed: perform this sensitive action (password)');
  });

  it('omits the method when the event has none', () => {
    expect(describeSecurityEvent(event('auth.step_up', { scope: 'platform:flags_manage' }))).toBe(
      'Sensitive action confirmed: manage feature flags',
    );
  });

  it('explains why the confirmations were cleared', () => {
    expect(
      describeSecurityEvent(
        event('auth.step_up_revoked', { reason: 'auth.password_changed', count: 2 }),
      ),
    ).toBe('Sensitive actions locked (password change)');
  });

  it('shows the identity provider for an OIDC sign-in', () => {
    expect(
      describeSecurityEvent(event('auth.signed_in', { method: 'oidc', provider: 'Example' })),
    ).toBe('Signed in (Example)');
  });

  it('labels a failed sign-in with method and reason', () => {
    expect(
      describeSecurityEvent(
        event('auth.sign_in_failed', { method: 'password', reason: 'invalid_credentials' }),
      ),
    ).toBe('Sign-in failed (password, invalid credentials)');
    expect(
      describeSecurityEvent(
        event('auth.sign_in_failed', { method: 'totp', reason: 'invalid_code' }),
      ),
    ).toBe('Sign-in failed (authenticator app, invalid code)');
  });

  it('labels a completed email verification', () => {
    expect(describeSecurityEvent(event('auth.email_verified'))).toBe('Email verified');
  });

  it('falls back to a readable action name', () => {
    expect(describeSecurityEvent(event('auth.unknown_event'))).toBe('auth.unknown event');
  });
});
