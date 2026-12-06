import type { SecurityEvent } from '@kuroha/contracts';

import type { Locale } from './i18n';
import { stepUpScopeLabel } from './step-up-scope-labels';

const ACTION_LABELS: Record<string, [string, string]> = {
  'auth.signed_in': ['Signed in', 'Вход выполнен'],
  'auth.sign_in_failed': ['Sign-in failed', 'Неудачный вход'],
  'auth.session_ended': ['Session ended', 'Сессия завершена'],
  'auth.password_changed': ['Password changed', 'Пароль изменён'],
  'auth.password_reset': ['Password reset', 'Пароль сброшен'],
  'auth.email_verified': ['Email verified', 'Email подтверждён'],
  'auth.mfa_enrolment_started': ['Two-factor enrolment started', 'Начата настройка 2FA'],
  'auth.mfa_enabled': [
    'Two-factor authentication enabled',
    'Двухфакторная аутентификация включена',
  ],
  'auth.mfa_disabled': [
    'Two-factor authentication disabled',
    'Двухфакторная аутентификация отключена',
  ],
  'auth.backup_codes_regenerated': ['Backup codes regenerated', 'Резервные коды пересозданы'],
  'auth.passkey_added': ['Passkey added', 'Passkey добавлен'],
  'auth.passkey_removed': ['Passkey removed', 'Passkey удалён'],
  'auth.step_up': ['Sensitive action confirmed', 'Чувствительное действие подтверждено'],
  'auth.step_up_revoked': ['Sensitive actions locked', 'Чувствительные действия заблокированы'],
};

const METHOD_LABELS: Record<string, [string, string]> = {
  'backup-code': ['backup code', 'резервный код'],
  totp: ['authenticator app', 'приложение-аутентификатор'],
};

const REASON_LABELS: Record<string, [string, string]> = {
  'auth.password_changed': ['password change', 'смена пароля'],
  'auth.password_reset': ['password reset', 'сброс пароля'],
  'auth.mfa_disabled': ['two-factor disabled', '2FA отключена'],
  'auth.passkey_removed': ['passkey removed', 'passkey удалён'],
  'auth.backup_codes_regenerated': ['backup codes regenerated', 'резервные коды пересозданы'],
};

const FAILURE_REASON_LABELS: Record<string, [string, string]> = {
  invalid_credentials: ['invalid credentials', 'неверные данные'],
  invalid_code: ['invalid code', 'неверный код'],
  rate_limited: ['rate limited', 'превышен лимит'],
  unknown: ['unknown reason', 'неизвестная причина'],
};

function pick(labels: [string, string], ru: boolean): string {
  return ru ? labels[1] : labels[0];
}

function methodLabel(method: string, ru: boolean): string {
  const labels = METHOD_LABELS[method];
  return labels ? pick(labels, ru) : method;
}

export function describeSecurityEvent(event: SecurityEvent, locale: Locale = 'en'): string {
  const ru = locale === 'ru';
  const knownAction = ACTION_LABELS[event.action];
  const label = knownAction ? pick(knownAction, ru) : event.action.replaceAll('_', ' ');
  const reason = event.metadataRedacted.reason;
  const method = event.metadataRedacted.method;
  const provider = event.metadataRedacted.provider;
  const scope = event.metadataRedacted.scope;

  if (event.action === 'auth.step_up' && typeof scope === 'string' && scope.length > 0) {
    const action = stepUpScopeLabel(scope, locale);
    return typeof method === 'string' && method.length > 0
      ? `${label}: ${action} (${methodLabel(method, ru)})`
      : `${label}: ${action}`;
  }

  if (event.action === 'auth.step_up_revoked' && typeof reason === 'string' && reason.length > 0) {
    const reasonLabels = REASON_LABELS[reason];
    return `${label} (${reasonLabels ? pick(reasonLabels, ru) : reason})`;
  }

  if (event.action === 'auth.sign_in_failed') {
    const reasonLabels =
      typeof reason === 'string' && reason.length > 0 ? FAILURE_REASON_LABELS[reason] : undefined;
    const reasonLabel = reasonLabels ? pick(reasonLabels, ru) : null;
    const methodSuffix =
      typeof method === 'string' && method.length > 0 ? methodLabel(method, ru) : null;
    if (methodSuffix && reasonLabel) {
      return `${label} (${methodSuffix}, ${reasonLabel})`;
    }
    if (methodSuffix) {
      return `${label} (${methodSuffix})`;
    }
    if (reasonLabel) {
      return `${label} (${reasonLabel})`;
    }
  }

  if (typeof method === 'string' && method.length > 0) {
    if (method === 'oidc' && typeof provider === 'string' && provider.length > 0) {
      return `${label} (${provider})`;
    }

    return `${label} (${methodLabel(method, ru)})`;
  }

  return label;
}
