'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { NotificationList } from '@kuroha/contracts';
import { Alert, Button, Card, CardContent, EmptyState } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import {
  getNotificationPreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '@/lib/community-api';

function formatTimestamp(value: string): string {
  return new Date(value).toISOString().replace('T', ' ').slice(0, 16);
}

export function NotificationCenter({ locale }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const [data, setData] = useState<NotificationList | null>(null);
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [list, preferences] = await Promise.all([
          listNotifications(),
          getNotificationPreferences(),
        ]);
        if (active) {
          setData(list);
          setInAppEnabled(preferences.inAppEnabled);
        }
      } catch (caught) {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : ru
                ? 'Не удалось загрузить уведомления.'
                : 'Notifications could not be loaded.',
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refresh() {
    setData(await listNotifications());
  }

  async function markAll() {
    setBusy(true);
    setError(null);
    try {
      await markAllNotificationsRead();
      await refresh();
      setNotice(ru ? 'Все уведомления отмечены как прочитанные.' : 'All notifications marked as read.');
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось обновить уведомления.'
            : 'Notifications could not be updated.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function markOne(id: string) {
    setBusy(true);
    setError(null);
    try {
      await markNotificationRead(id);
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось обновить уведомление.'
            : 'The notification could not be updated.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function togglePreferences() {
    const next = !inAppEnabled;
    setBusy(true);
    setError(null);
    try {
      const preferences = await updateNotificationPreferences(next);
      setInAppEnabled(preferences.inAppEnabled);
      setNotice(ru ? 'Настройка уведомлений сохранена.' : 'Notification preference saved.');
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось сохранить настройку.'
            : 'The preference could not be saved.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6" aria-busy="true" aria-live="polite">
          <p className="text-sm text-text-muted">
            {ru ? 'Загрузка уведомлений.' : 'Loading notifications.'}
          </p>
          <div className="h-20 animate-pulse rounded-[var(--radius-control)] bg-surface-2" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <label
              htmlFor="notification-in-app"
              className="flex items-start gap-3 text-sm text-text"
            >
              <input
                id="notification-in-app"
                type="checkbox"
                checked={inAppEnabled}
                onChange={() => void togglePreferences()}
                disabled={busy}
                className="mt-1 size-4 rounded border-border accent-[var(--accent)]"
              />
              <span className="font-medium">
                {ru ? 'Уведомления в приложении' : 'In-app notifications'}
              </span>
            </label>
            <p className="ml-7 mt-1 text-sm text-text-muted">
              {ru
                ? 'Здесь появляются ответы и действия модерации. Email-уведомления не включены.'
                : 'Replies and moderation actions appear here. Email notifications are not enabled.'}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void markAll()} isLoading={busy}>
            {ru ? 'Отметить все прочитанными' : 'Mark all read'}
          </Button>
        </CardContent>
      </Card>

      {!data || data.notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-8" aria-hidden="true" />}
          title={ru ? 'Нет уведомлений' : 'No notifications'}
          description={
            ru
              ? 'Здесь появятся ответы в ваших темах и действия модерации.'
              : 'Replies to your threads and moderation actions will appear here.'
          }
        />
      ) : (
        <ul className="space-y-3">
          {data.notifications.map((notification) => (
            <li
              key={notification.id}
              className={`rounded-[var(--radius-card)] border p-5 ${
                notification.readAt ? 'border-border bg-surface-1' : 'border-accent/40 bg-surface-2'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-text">{notification.title}</p>
                  <p className="mt-1 text-sm text-text-muted">{notification.message}</p>
                  <p className="mt-2 text-xs text-text-subtle">
                    {formatTimestamp(notification.createdAt)}
                    {notification.wikiSlug ? ` · ${notification.wikiSlug}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {notification.href ? (
                    <Link
                      href={notification.href}
                      className="rounded-[var(--radius-control)] border border-border px-3 py-2 text-sm font-medium text-text hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {ru ? 'Открыть' : 'Open'}
                    </Link>
                  ) : null}
                  {!notification.readAt ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void markOne(notification.id)}
                      disabled={busy}
                    >
                      {ru ? 'Отметить прочитанным' : 'Mark read'}
                    </Button>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
