'use client';

import { KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import {
  addPasskey,
  AuthApiError,
  deletePasskey,
  listPasskeys,
  type PasskeySummary,
} from '@/lib/auth-api';
import type { Locale } from '@/lib/i18n';

function supportsPasskeys(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined';
}

function formatDate(value: string | Date, locale: Locale): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? (locale === 'ru' ? 'Неизвестная дата' : 'Unknown date') : date.toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-US');
}

export function PasskeySettings({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'load' | 'add' | 'remove' | null>('load');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setBusy('load');
    try {
      setPasskeys(await listPasskeys());
      setError(null);
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : (ru ? 'Не удалось загрузить passkey-ключи.' : 'Passkeys could not be loaded.'));
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy('add');
    try {
      await addPasskey(name.trim() || 'Passkey');
      setName('');
      setNotice(ru ? 'Passkey добавлен. Теперь вы можете входить с его помощью.' : 'Passkey added. You can now use it to sign in.');
      await load();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : (ru ? 'Не удалось добавить passkey. Браузер мог отменить запрос.' : 'The passkey could not be added. The browser may have cancelled the request.'),
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove(id: string) {
    setError(null);
    setNotice(null);
    setBusy('remove');
    try {
      await deletePasskey(id);
      setNotice(ru ? 'Passkey удалён.' : 'Passkey removed.');
      await load();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : (ru ? 'Не удалось удалить passkey.' : 'The passkey could not be removed.'),
      );
    } finally {
      setBusy(null);
    }
  }

  const supported = supportsPasskeys();

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <KeyRound aria-hidden className="size-5" />
          {ru ? 'Passkey-ключи' : 'Passkeys'}
        </CardTitle>
        <Badge variant={passkeys.length > 0 ? 'success' : 'neutral'}>
          {passkeys.length > 0 ? (ru ? `${passkeys.length} зарегистрировано` : `${passkeys.length} registered`) : (ru ? 'Не настроено' : 'Not set up')}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-text-muted">
          {ru
            ? 'Passkey позволяет входить с помощью разблокировки устройства, отпечатка или ключа безопасности вместо пароля. Он привязан к этому сайту.'
            : 'A passkey signs you in with your device unlock, fingerprint, or security key instead of typing a password. It is bound to this site and cannot be reused elsewhere.'}
        </p>

        {!supported ? (
          <Alert variant="info">
            {ru ? 'Этот браузер не поддерживает passkey. Попробуйте актуальную версию Chrome, Edge, Safari или Firefox.' : 'This browser does not support passkeys. Try a current version of Chrome, Edge, Safari, or Firefox.'}
          </Alert>
        ) : null}

        {error ? <Alert variant="danger">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}

        {busy === 'load' ? (
          <p className="text-sm text-text-muted">{ru ? 'Загрузка passkey…' : 'Loading passkeys…'}</p>
        ) : passkeys.length === 0 ? (
          <p className="text-sm text-text-muted">{ru ? 'Passkey ещё не зарегистрированы.' : 'No passkeys are registered yet.'}</p>
        ) : (
          <ul className="space-y-3">
            {passkeys.map((passkey) => (
              <li
                key={passkey.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface-1 p-4"
              >
                <div>
                  <p className="font-medium text-text">{passkey.name || 'Passkey'}</p>
                  <p className="text-sm text-text-muted">
                    {(ru ? 'Добавлен ' : 'Added ') + formatDate(passkey.createdAt, locale)}
                    {passkey.deviceType === 'multiDevice' ? (ru ? ' · синхронизируется между устройствами' : ' · synced across devices') : ''}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => void handleRemove(passkey.id)}
                >
                  {ru ? 'Удалить' : 'Remove'}
                </Button>
              </li>
            ))}
          </ul>
        )}

        {supported ? (
          <form className="space-y-3" onSubmit={(event) => void handleAdd(event)}>
            <Input
              label={ru ? 'Название passkey' : 'Passkey name'}
              hint={ru ? 'Необязательная метка, например «Рабочий ноутбук».' : 'Optional label, for example "Work laptop".'}
              value={name}
              maxLength={64}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" disabled={busy !== null}>
              {busy === 'add' ? (ru ? 'Ожидание устройства…' : 'Waiting for your device…') : (ru ? 'Добавить passkey' : 'Add a passkey')}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
