'use client';

import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@kuroha/ui';

import { AUTH_CHANGED_EVENT } from '@/lib/auth-api';
import { getStepUpStatus, revokeStepUp, type StepUpStatus } from '@/lib/step-up-api';
import { stepUpScopeLabel } from '@/lib/step-up-scope-labels';
import { WikiApiError } from '@/lib/wiki-api';
import type { Locale } from '@/lib/i18n';

function formatTime(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString();
}

export function StepUpSettings({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const [status, setStatus] = useState<StepUpStatus | null>(null);
  const [busy, setBusy] = useState<'load' | 'lock' | null>('load');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setBusy('load');
    try {
      setStatus(await getStepUpStatus());
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось загрузить настройки подтверждения.'
            : 'The confirmation settings could not be loaded.',
      );
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    void load();
    function handleAuthChanged() {
      void load();
    }
    window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
  }, []);

  async function handleLock() {
    setBusy('lock');
    setError(null);
    setNotice(null);
    try {
      setStatus(await revokeStepUp());
      setNotice(
        ru
          ? 'Все подтверждения для этой сессии сброшены.'
          : 'Every confirmation for this session has been cleared.',
      );
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось сбросить подтверждения.'
            : 'The confirmations could not be cleared.',
      );
    } finally {
      setBusy(null);
    }
  }

  const scopes = status?.scopes ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-4" />
          {ru ? 'Чувствительные действия' : 'Sensitive actions'}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-text-muted">
          {ru
            ? 'Администрирование платформы и опасные действия в Wiki требуют свежего подтверждения. Каждое подтверждение действует только для конкретного действия (по умолчанию 10 минут).'
            : 'Platform administration and destructive Wiki changes ask for a fresh confirmation when you perform them. Each confirmation unlocks only the action you were performing, for ten minutes by default. Available methods depend on the account: password, authenticator code, or a registered passkey.'}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">
            {ru ? 'Статус: ' : 'Status: '}
            {status?.active ? (
              <Badge variant="success">
                {ru
                  ? `Разблокировано до ${formatTime(status.expiresAt)}`
                  : `Unlocked until ${formatTime(status.expiresAt)}`}
              </Badge>
            ) : (
              <Badge variant="neutral">{ru ? 'Заблокировано' : 'Locked'}</Badge>
            )}
          </p>
          {status?.active ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={busy === 'lock'}
              disabled={busy !== null}
              onClick={handleLock}
            >
              {ru ? 'Заблокировать сейчас' : 'Lock now'}
            </Button>
          ) : null}
        </div>

        {scopes.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-text">
              {ru ? 'Подтверждённые действия' : 'Confirmed actions'}
            </p>
            <ul className="flex flex-wrap gap-2">
              {scopes.map((scope) => (
                <li key={scope}>
                  <Badge variant="neutral">{stepUpScopeLabel(scope, locale)}</Badge>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="danger">{error}</Alert> : null}
      </CardContent>
    </Card>
  );
}
