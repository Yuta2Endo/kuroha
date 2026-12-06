'use client';

import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import {
  FEEDBACK_STATUSES,
  type BetaFeedback,
  type BetaFeedbackList,
  type FeedbackStatus,
} from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent, EmptyState, Skeleton } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import { listPlatformFeedback, triageFeedback } from '@/lib/feedback-api';

import { formatDateTime, selectClassName, Textarea } from './platform-shared';

function categoryLabel(category: BetaFeedback['category'], ru: boolean): string {
  switch (category) {
    case 'bug':
      return ru ? 'Ошибка' : 'Bug';
    case 'usability':
      return ru ? 'Удобство' : 'Usability';
    case 'accessibility':
      return ru ? 'Доступность' : 'Accessibility';
    case 'performance':
      return ru ? 'Производительность' : 'Performance';
    case 'content':
      return ru ? 'Контент' : 'Content';
    case 'other':
      return ru ? 'Другое' : 'Other';
  }
}

function statusLabel(status: FeedbackStatus, ru: boolean): string {
  switch (status) {
    case 'open':
      return ru ? 'открыта' : 'open';
    case 'triaged':
      return ru ? 'разобрана' : 'triaged';
    case 'resolved':
      return ru ? 'решена' : 'resolved';
    case 'dismissed':
      return ru ? 'отклонена' : 'dismissed';
  }
}

const STATUS_VARIANTS: Record<FeedbackStatus, 'accent' | 'warning' | 'success' | 'neutral'> = {
  open: 'accent',
  triaged: 'warning',
  resolved: 'success',
  dismissed: 'neutral',
};

function FeedbackCard({
  item,
  locale,
  onUpdated,
  onError,
}: {
  item: BetaFeedback;
  locale: Locale;
  onUpdated: (item: BetaFeedback) => void;
  onError: (message: string) => void;
}) {
  const ru = locale === 'ru';
  const [status, setStatus] = useState<FeedbackStatus>(item.status);
  const [notes, setNotes] = useState(item.triageNotes ?? '');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      onUpdated(await triageFeedback(item.id, { status, triageNotes: notes.trim() || undefined }));
    } catch (caught) {
      onError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось обновить отзыв.'
            : 'The feedback could not be updated.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{categoryLabel(item.category, ru)}</Badge>
              <Badge variant={STATUS_VARIANTS[item.status]}>{statusLabel(item.status, ru)}</Badge>
            </div>
            <p className="mt-2 text-xs text-text-muted">
              {item.reporterName} · {item.reporterEmail}
              {item.pagePath ? ` · ${item.pagePath}` : ''}
            </p>
          </div>
          <p className="text-xs text-text-muted">
            {ru ? 'Создано' : 'Created'} {formatDateTime(item.createdAt)}
          </p>
        </div>

        <p className="whitespace-pre-wrap text-sm text-text">{item.message}</p>

        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-end">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-text">{ru ? 'Статус' : 'Status'}</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as FeedbackStatus)}
              className={selectClassName}
            >
              {FEEDBACK_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value, ru)}
                </option>
              ))}
            </select>
          </label>
          <div className="text-sm">
            <label
              htmlFor={`feedback-notes-${item.id}`}
              className="mb-1 block font-medium text-text"
            >
              {ru ? 'Заметки разбора' : 'Triage notes'}
            </label>
            <Textarea
              id={`feedback-notes-${item.id}`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={2000}
              rows={2}
              placeholder={ru ? 'Что решили и почему.' : 'What was decided and why.'}
            />
          </div>
          <Button onClick={save} isLoading={busy} variant="secondary">
            {ru ? 'Сохранить' : 'Save'}
          </Button>
        </div>

        {item.triagedAt ? (
          <p className="text-xs text-text-muted">
            {ru ? 'Разобрано' : 'Triaged'} {formatDateTime(item.triagedAt)}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function FeedbackAdmin({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const [data, setData] = useState<BetaFeedbackList | null>(null);
  const [filter, setFilter] = useState<FeedbackStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await listPlatformFeedback(filter));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось загрузить очередь отзывов.'
            : 'The feedback queue could not be loaded.',
      );
    } finally {
      setLoading(false);
    }
  }, [filter, ru]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function handleUpdated(updated: BetaFeedback) {
    setNotice(ru ? 'Отзыв обновлён.' : 'Feedback updated.');
    setData((current) => {
      if (!current) return current;
      const items = current.items.map((item) => (item.id === updated.id ? updated : item));
      if (filter && updated.status !== filter) {
        return { counts: current.counts, items: items.filter((item) => item.id !== updated.id) };
      }
      return { ...current, items };
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-text">
            {ru ? 'Очередь бета-отзывов' : 'Beta feedback queue'}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            {ru
              ? 'Отчёты авторизованных участников беты. Отчёты о безопасности и потере данных имеют приоритет.'
              : 'Reports from signed-in beta participants. Security and data-loss reports take priority.'}
          </p>
        </div>
        <div className="flex items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-text">{ru ? 'Фильтр' : 'Filter'}</span>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as FeedbackStatus | '')}
              className={selectClassName}
            >
              <option value="">{ru ? 'Все статусы' : 'All statuses'}</option>
              {FEEDBACK_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value, ru)}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="secondary"
            onClick={() => void load()}
            leftIcon={<RefreshCw className="size-4" />}
          >
            {ru ? 'Обновить' : 'Refresh'}
          </Button>
        </div>
      </div>

      {data ? (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FEEDBACK_STATUSES.map((status) => (
            <div key={status} className="rounded-[var(--radius-control)] border border-border p-4">
              <dt className="text-xs uppercase tracking-wide text-text-muted">
                {statusLabel(status, ru)}
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-text">
                {data.counts[status]}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {notice ? <Alert variant="success">{notice}</Alert> : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : data && data.items.length > 0 ? (
        <div className="space-y-4">
          {data.items.map((item) => (
            <FeedbackCard
              key={item.id}
              item={item}
              locale={locale}
              onUpdated={handleUpdated}
              onError={(message) => {
                setNotice(null);
                setError(message);
              }}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title={ru ? 'Отзывов пока нет' : 'No feedback yet'}
          description={
            ru
              ? 'Когда участники беты отправят отчёт, он появится здесь для разбора.'
              : 'When beta participants send a report, it appears here for triage.'
          }
        />
      )}
    </div>
  );
}
