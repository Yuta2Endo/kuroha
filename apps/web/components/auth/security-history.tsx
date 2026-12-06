'use client';

import { History, RefreshCw } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';

import type { SecurityEvent, SecurityEventCategory } from '@kuroha/contracts';
import { Alert, Button, Card, CardContent, CardHeader, CardTitle } from '@kuroha/ui';

import { listSecurityEvents } from '@/lib/security-api';
import { describeSecurityEvent } from '@/lib/security-event-description';
import { WikiApiError } from '@/lib/wiki-api';
import type { Locale } from '@/lib/i18n';

function eventWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'событие';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'события';
  return 'событий';
}

function categoryOptions(ru: boolean): { value: SecurityEventCategory; label: string }[] {
  return [
    { value: 'all', label: ru ? 'Все действия' : 'All activity' },
    { value: 'sign-in', label: ru ? 'Входы' : 'Sign-ins' },
    { value: 'session', label: ru ? 'Сессии' : 'Sessions' },
    { value: 'password', label: ru ? 'Пароли' : 'Password changes' },
    { value: 'email', label: ru ? 'Подтверждение email' : 'Email verification' },
    { value: 'mfa', label: ru ? '2FA' : 'Two-factor' },
    { value: 'passkey', label: 'Passkeys' },
    { value: 'step-up', label: ru ? 'Чувствительные действия' : 'Sensitive actions' },
  ];
}

type DateRange = {
  from: string | null;
  to: string | null;
};

const EMPTY_RANGE: DateRange = { from: null, to: null };

function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1] ?? '');
  const month = Number(match[2] ?? '');
  const day = Number(match[3] ?? '');
  const date = new Date(year, month - 1, day);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function SecurityHistory({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const CATEGORY_OPTIONS = categoryOptions(ru);
  const [events, setEvents] = useState<SecurityEvent[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState<SecurityEventCategory>('all');
  const [fromInput, setFromInput] = useState('');
  const [toInput, setToInput] = useState('');
  const [range, setRange] = useState<DateRange>(EMPTY_RANGE);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(selectedCategory: SecurityEventCategory, selectedRange: DateRange) {
    setBusy(true);
    try {
      const page = await listSecurityEvents({
        category: selectedCategory,
        from: selectedRange.from ?? undefined,
        to: selectedRange.to ?? undefined,
      });
      setEvents(page.events);
      setNextCursor(page.nextCursor);
      setTotal(page.total);
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось загрузить историю безопасности.'
            : 'The security activity could not be loaded.',
      );
    } finally {
      setBusy(false);
    }
  }

  function handleCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value as SecurityEventCategory;
    setCategory(next);
    setEvents(null);
    setNextCursor(null);
    setError(null);
    void load(next, range);
  }

  function handleRangeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const from = fromInput ? parseDateInput(fromInput) : null;
    const to = toInput ? parseDateInput(toInput) : null;

    if ((fromInput && !from) || (toInput && !to)) {
      setError(
        ru ? 'Выберите корректные даты начала и конца.' : 'Choose valid start and end dates.',
      );
      return;
    }

    if (from && to && from.getTime() > to.getTime()) {
      setError(
        ru
          ? 'Дата начала должна быть не позже даты окончания.'
          : 'The start date must be on or before the end date.',
      );
      return;
    }

    const nextRange: DateRange = {
      from: from ? from.toISOString() : null,
      to: to ? new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1).toISOString() : null,
    };

    setRange(nextRange);
    setEvents(null);
    setNextCursor(null);
    void load(category, nextRange);
  }

  function handleClearRange() {
    setFromInput('');
    setToInput('');
    setRange(EMPTY_RANGE);
    setEvents(null);
    setNextCursor(null);
    setError(null);
    void load(category, EMPTY_RANGE);
  }

  async function loadMore() {
    if (!nextCursor) {
      return;
    }

    setLoadingMore(true);
    try {
      const page = await listSecurityEvents({
        cursor: nextCursor,
        category,
        from: range.from ?? undefined,
        to: range.to ?? undefined,
      });
      setEvents((current) => [...(current ?? []), ...page.events]);
      setNextCursor(page.nextCursor);
      setTotal(page.total);
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось загрузить больше событий.'
            : 'More security activity could not be loaded.',
      );
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load('all', EMPTY_RANGE);
  }, []);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-accent-text" aria-hidden="true" />
          {ru ? 'История безопасности' : 'Security activity'}
        </CardTitle>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          isLoading={busy}
          disabled={loadingMore}
          onClick={() => void load(category, range)}
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          {ru ? 'Обновить' : 'Refresh'}
        </Button>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-text-muted">
          {ru
            ? 'Недавние изменения аутентификации для этого аккаунта, сначала новые.'
            : 'Recent authentication changes for this account, newest first.'}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="security-activity-filter" className="text-sm text-text-muted">
            {ru ? 'Показать' : 'Show'}
          </label>
          <select
            id="security-activity-filter"
            value={category}
            onChange={handleCategoryChange}
            className="h-10 rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleRangeSubmit} className="mt-3 flex flex-wrap items-end gap-3">
          <label
            htmlFor="security-activity-from"
            className="flex flex-col gap-1 text-xs font-medium text-text-muted"
          >
            {ru ? 'С' : 'From'}
            <input
              id="security-activity-from"
              type="date"
              value={fromInput}
              onChange={(event) => setFromInput(event.target.value)}
              className="h-10 rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            />
          </label>
          <label
            htmlFor="security-activity-to"
            className="flex flex-col gap-1 text-xs font-medium text-text-muted"
          >
            {ru ? 'По' : 'To'}
            <input
              id="security-activity-to"
              type="date"
              value={toInput}
              onChange={(event) => setToInput(event.target.value)}
              className="h-10 rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            />
          </label>
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            isLoading={busy}
            disabled={loadingMore}
          >
            {ru ? 'Применить даты' : 'Apply dates'}
          </Button>
          {range.from || range.to ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy || loadingMore}
              onClick={handleClearRange}
            >
              {ru ? 'Сбросить даты' : 'Clear dates'}
            </Button>
          ) : null}
        </form>

        {events !== null && events.length > 0 ? (
          <p className="mt-4 text-xs text-text-muted" aria-live="polite">
            {ru
              ? `Показано ${events.length} из ${total} ${eventWord(total)}`
              : `Showing ${events.length} of ${total} ${total === 1 ? 'event' : 'events'}`}
          </p>
        ) : null}

        {error ? (
          <Alert variant="danger" className="mt-4">
            {error}
          </Alert>
        ) : null}

        {events === null ? (
          <p className="mt-4 text-sm text-text-muted" aria-live="polite">
            {ru ? 'Загрузка истории безопасности…' : 'Loading security activity…'}
          </p>
        ) : events.length === 0 ? (
          <p className="mt-4 text-sm text-text-muted">
            {category === 'all' && !range.from && !range.to
              ? ru
                ? 'Изменений аутентификации пока нет.'
                : 'No authentication changes have been recorded yet.'
              : ru
                ? 'Нет событий по выбранным фильтрам.'
                : 'No activity matches these filters.'}
          </p>
        ) : (
          <div>
            <ul className="mt-2 divide-y divide-border">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-3"
                >
                  <span className="text-sm font-medium text-text">
                    {describeSecurityEvent(event, locale)}
                  </span>
                  <time className="text-xs text-text-muted" dateTime={event.createdAt}>
                    {formatTimestamp(event.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
            {nextCursor ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-3"
                isLoading={loadingMore}
                disabled={busy}
                onClick={() => void loadMore()}
              >
                {ru ? 'Показать ещё' : 'Load more'}
              </Button>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
