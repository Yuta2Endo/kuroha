import type { Locale } from './i18n';
import { WikiApiError } from './api-request';

/**
 * Turns a failed step-up confirmation into the message shown in the dialog.
 *
 * The API reports its own attempt limit and an upstream Better Auth limit as
 * 429 `STEP_UP_RATE_LIMITED`. When it names a retry window, say so explicitly;
 * otherwise the API message already explains the situation.
 */
export function stepUpErrorMessage(caught: unknown, locale: Locale = 'en'): string {
  const ru = locale === 'ru';

  if (!(caught instanceof WikiApiError)) {
    return ru ? 'Не удалось выполнить подтверждение.' : 'The confirmation could not be completed.';
  }

  if (caught.code === 'STEP_UP_RATE_LIMITED' && caught.retryAfterSeconds) {
    return ru
      ? `Слишком много попыток подтверждения. Повторите через ${caught.retryAfterSeconds} с.`
      : `Too many confirmation attempts. Try again in ${caught.retryAfterSeconds} seconds.`;
  }

  return caught.message;
}
