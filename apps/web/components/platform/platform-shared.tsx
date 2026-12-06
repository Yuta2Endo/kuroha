import type { ComponentPropsWithRef } from 'react';

import type { AccessReviewFinding } from '@kuroha/contracts';
import { cn } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';

const inputClassName =
  'h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-base text-text placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

const textareaClassName =
  'min-h-24 w-full resize-y rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 py-2 text-base text-text placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export function Input({ className, ...props }: ComponentPropsWithRef<'input'>) {
  return <input {...props} className={cn(inputClassName, className)} />;
}

export function Textarea({ className, ...props }: ComponentPropsWithRef<'textarea'>) {
  return <textarea {...props} className={cn(textareaClassName, className)} />;
}

export function formatDateTime(value: string): string {
  return new Date(value).toISOString().replace('T', ' ').slice(0, 16);
}

export function statusVariant(
  status: string,
): 'neutral' | 'accent' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'active':
    case 'valid':
      return 'success';
    case 'suspended':
    case 'warning':
      return 'warning';
    case 'revoked':
    case 'critical':
      return 'danger';
    case 'archived':
      return 'neutral';
    default:
      return 'accent';
  }
}

export function findingVariant(
  severity: AccessReviewFinding['severity'],
): 'success' | 'warning' | 'danger' {
  if (severity === 'critical') return 'danger';
  if (severity === 'warning') return 'warning';
  return 'success';
}

export function tenantReasonOptions(locale: Locale = 'en') {
  const ru = locale === 'ru';
  return [
    ['abuse', ru ? 'Злоупотребление' : 'Abuse'],
    ['security', ru ? 'Безопасность' : 'Security'],
    ['billing', ru ? 'Оплата' : 'Billing'],
    ['request', ru ? 'Запрос владельца' : 'Owner request'],
    ['policy', ru ? 'Политика' : 'Policy'],
    ['other', ru ? 'Другое' : 'Other'],
  ] as const;
}

export function supportReasonOptions(locale: Locale = 'en') {
  const ru = locale === 'ru';
  return [
    ['incident', ru ? 'Инцидент' : 'Incident'],
    ['security', ru ? 'Безопасность' : 'Security'],
    ['data_request', ru ? 'Запрос данных' : 'Data request'],
    ['migration', ru ? 'Миграция' : 'Migration'],
    ['billing', ru ? 'Оплата' : 'Billing'],
    ['other', ru ? 'Другое' : 'Other'],
  ] as const;
}

export const selectClassName =
  'h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export const tableClassName = 'w-full border-collapse text-left text-sm';

export const thClassName =
  'border-b border-border px-3 py-2 text-xs font-medium uppercase tracking-wide text-text-muted';
