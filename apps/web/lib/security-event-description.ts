import type { SecurityEvent } from '@kuroha/contracts';

import { STEP_UP_SCOPE_LABELS } from './step-up-scope-labels';

const ACTION_LABELS: Record<string, string> = {
  'auth.signed_in': 'Signed in',
  'auth.session_ended': 'Session ended',
  'auth.password_changed': 'Password changed',
  'auth.password_reset': 'Password reset',
  'auth.email_verified': 'Email verified',
  'auth.mfa_enrolment_started': 'Two-factor enrolment started',
  'auth.mfa_enabled': 'Two-factor authentication enabled',
  'auth.mfa_disabled': 'Two-factor authentication disabled',
  'auth.backup_codes_regenerated': 'Backup codes regenerated',
  'auth.passkey_added': 'Passkey added',
  'auth.passkey_removed': 'Passkey removed',
  'auth.step_up': 'Sensitive action confirmed',
  'auth.step_up_revoked': 'Sensitive actions locked',
};

const METHOD_LABELS: Record<string, string> = {
  'backup-code': 'backup code',
  totp: 'authenticator app',
};

const REASON_LABELS: Record<string, string> = {
  'auth.password_changed': 'password change',
  'auth.password_reset': 'password reset',
  'auth.mfa_disabled': 'two-factor disabled',
  'auth.passkey_removed': 'passkey removed',
  'auth.backup_codes_regenerated': 'backup codes regenerated',
};

function methodLabel(method: string): string {
  return METHOD_LABELS[method] ?? method;
}

export function describeSecurityEvent(event: SecurityEvent): string {
  const label = ACTION_LABELS[event.action] ?? event.action.replaceAll('_', ' ');
  const reason = event.metadataRedacted.reason;
  const method = event.metadataRedacted.method;
  const provider = event.metadataRedacted.provider;
  const scope = event.metadataRedacted.scope;

  if (event.action === 'auth.step_up' && typeof scope === 'string' && scope.length > 0) {
    const action = STEP_UP_SCOPE_LABELS[scope] ?? scope;
    return typeof method === 'string' && method.length > 0
      ? `${label}: ${action} (${methodLabel(method)})`
      : `${label}: ${action}`;
  }

  if (event.action === 'auth.step_up_revoked' && typeof reason === 'string' && reason.length > 0) {
    return `${label} (${REASON_LABELS[reason] ?? reason})`;
  }

  if (typeof method === 'string' && method.length > 0) {
    if (method === 'oidc' && typeof provider === 'string' && provider.length > 0) {
      return `${label} (${provider})`;
    }

    return `${label} (${methodLabel(method)})`;
  }

  return label;
}
