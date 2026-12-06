import { STEP_UP_SCOPE_LABELS as STEP_UP_SCOPE_LABELS_BY_SCOPE } from '@kuroha/contracts';

import type { Locale } from './i18n';

export const STEP_UP_SCOPE_LABELS: Record<string, string> = {
  ...STEP_UP_SCOPE_LABELS_BY_SCOPE,
};

const STEP_UP_SCOPE_LABELS_RU: Record<string, string> = {
  'platform:tenants_read': 'просматривать данные тенантов',
  'platform:tenants_manage': 'управлять жизненным циклом тенантов',
  'platform:support_access': 'управлять доступом поддержки',
  'platform:audit_read': 'просматривать аудит платформы',
  'platform:flags_manage': 'управлять фича-флагами',
  'platform:staff_manage': 'управлять сотрудниками платформы',
  'platform:access_review': 'проверять доступ к платформе',
  'platform:feedback_manage': 'разбирать бета-отзывы',
  'wiki:read': 'просматривать эту вики',
  'wiki:update': 'изменять настройки вики',
  'wiki:manage_members': 'управлять участниками вики',
  'wiki:manage_domains': 'управлять доменами вики',
  'wiki:manage_lifecycle': 'изменять жизненный цикл вики',
  'wiki:audit_read': 'просматривать аудит вики',
  'wiki:export': 'экспортировать архив вики',
  'page:read': 'просматривать страницы',
  'page:create': 'создавать страницы',
  'page:update': 'редактировать страницы',
  'page:submit': 'отправлять страницы на проверку',
  'page:review': 'проверять страницу',
  'page:publish': 'публиковать страницу',
  'page:archive': 'архивировать страницу',
  'media:read': 'просматривать медиа вики',
  'media:upload': 'загружать медиа вики',
  'media:manage': 'управлять медиа вики',
  'search:reindex': 'пересобирать поисковый индекс вики',
  'community:read': 'просматривать контент сообщества',
  'community:post': 'публиковать контент сообщества',
  'community:moderate': 'модерировать контент сообщества',
  'community:settings': 'изменять настройки сообщества',
};

export function stepUpScopeLabel(scope: string, locale: Locale = 'en'): string {
  if (locale === 'ru') {
    return STEP_UP_SCOPE_LABELS_RU[scope] ?? 'выполнить это чувствительное действие';
  }

  return STEP_UP_SCOPE_LABELS[scope] ?? 'perform this sensitive action';
}

export type { StepUpScope } from '@kuroha/contracts';
