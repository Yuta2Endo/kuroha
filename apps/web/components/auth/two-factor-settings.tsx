'use client';

import { ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import {
  AuthApiError,
  disableTwoFactor,
  enableTwoFactor,
  regenerateBackupCodes,
  verifyTwoFactorCode,
} from '@/lib/auth-api';
import type { Locale } from '@/lib/i18n';

type Enrolment = { totpUri: string; secret: string | null; backupCodes: string[] };

function extractSecret(uri: string): string | null {
  try { return new URL(uri).searchParams.get('secret'); } catch { return null; }
}

export function TwoFactorSettings({ enabled, locale = 'en' }: { enabled: boolean; locale?: Locale }) {
  const ru = locale === 'ru';
  const [isEnabled, setIsEnabled] = useState(enabled);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [regeneratePassword, setRegeneratePassword] = useState('');
  const [newBackupCodes, setNewBackupCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<'start' | 'confirm' | 'disable' | 'regenerate' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function reset() { setPassword(''); setCode(''); setError(null); }

  async function handleStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); setNotice(null); setBusy('start');
    try {
      const data = (await enableTwoFactor(password)) as { totpURI?: string; backupCodes?: string[] };
      const totpUri = data.totpURI ?? '';
      setEnrolment({ totpUri, secret: extractSecret(totpUri), backupCodes: data.backupCodes ?? [] });
      setPassword('');
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : (ru ? 'Не удалось начать настройку 2FA.' : 'Two-factor enrolment could not be started.'));
    } finally { setBusy(null); }
  }

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); setBusy('confirm');
    try {
      await verifyTwoFactorCode(code.trim());
      setIsEnabled(true); setEnrolment(null); setCode(''); setNewBackupCodes(null); setRegenerateOpen(false); setRegeneratePassword('');
      setNotice(ru ? 'Двухфакторная аутентификация включена.' : 'Two-factor authentication is enabled.');
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : (ru ? 'Код не удалось подтвердить.' : 'The authentication code could not be verified.'));
    } finally { setBusy(null); }
  }

  async function handleDisable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); setNotice(null); setBusy('disable');
    try {
      await disableTwoFactor(password);
      setIsEnabled(false); setNewBackupCodes(null); setRegenerateOpen(false); setRegeneratePassword(''); reset();
      setNotice(ru ? 'Двухфакторная аутентификация отключена.' : 'Two-factor authentication is disabled.');
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : (ru ? 'Не удалось отключить 2FA.' : 'Two-factor authentication could not be disabled.'));
    } finally { setBusy(null); }
  }

  async function handleRegenerateBackupCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); setNotice(null); setBusy('regenerate');
    try {
      const codes = await regenerateBackupCodes(regeneratePassword);
      if (codes.length === 0) { setError(ru ? 'Резервные коды не получены. Попробуйте снова.' : 'No backup codes were returned. Try again.'); return; }
      setNewBackupCodes(codes); setRegeneratePassword(''); setRegenerateOpen(false);
      setNotice(ru ? 'Новые резервные коды созданы. Старые больше не работают.' : 'New backup codes were generated. Previous codes no longer work.');
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : (ru ? 'Не удалось создать резервные коды.' : 'New backup codes could not be generated.'));
    } finally { setBusy(null); }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-accent-text" aria-hidden="true" />
            {ru ? 'Двухфакторная аутентификация' : 'Two-factor authentication'}
            <Badge variant={isEnabled ? 'accent' : 'neutral'}>{isEnabled ? (ru ? 'Вкл' : 'On') : (ru ? 'Выкл' : 'Off')}</Badge>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <Alert variant="danger">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}

        {isEnabled ? (
          <>
            <p className="text-sm text-text-muted">
              {ru ? 'Для входа нужен шестизначный код из приложения-аутентификатора или резервный код. Для отключения потребуется пароль.' : 'Sign-in requires a six-digit code from your authenticator app or a backup code. Disabling two-factor authentication asks for your password.'}
            </p>
            <div className="space-y-3 rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
              <div>
                <p className="text-sm font-medium text-text">{ru ? 'Резервные коды' : 'Backup codes'}</p>
                <p className="text-sm text-text-muted">{ru ? 'Создайте новый набор, если потеряли коды или они могли утечь. Старые коды сразу перестанут работать.' : 'Generate a new set if you lost them or think they were exposed. Previous codes stop working immediately.'}</p>
              </div>

              {newBackupCodes ? (
                <div className="space-y-3">
                  <Alert variant="warning">{ru ? 'Сохраните эти коды сейчас. Они показываются один раз, старые коды больше не работают.' : 'Store these codes now. They are shown only once, and previous codes no longer work.'}</Alert>
                  <ul className="grid gap-1 font-mono text-sm text-text sm:grid-cols-2">{newBackupCodes.map((backupCode) => (<li key={backupCode}>{backupCode}</li>))}</ul>
                  <Button type="button" variant="secondary" onClick={() => setNewBackupCodes(null)}>{ru ? 'Готово' : 'Done'}</Button>
                </div>
              ) : regenerateOpen ? (
                <form className="space-y-4" onSubmit={handleRegenerateBackupCodes} noValidate>
                  <Input label={ru ? 'Пароль' : 'Password'} type="password" name="regenerate-password" autoComplete="current-password" hint={ru ? 'Нужен для замены текущих кодов.' : 'Required to replace the current codes.'} required value={regeneratePassword} onChange={(event) => setRegeneratePassword(event.target.value)} />
                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" isLoading={busy === 'regenerate'}>{ru ? 'Сгенерировать резервные коды' : 'Generate backup codes'}</Button>
                    <Button type="button" variant="secondary" disabled={busy === 'regenerate'} onClick={() => { setRegenerateOpen(false); setRegeneratePassword(''); setError(null); }}>{ru ? 'Отмена' : 'Cancel'}</Button>
                  </div>
                </form>
              ) : (
                <Button type="button" variant="secondary" onClick={() => { setError(null); setNotice(null); setRegenerateOpen(true); }}>{ru ? 'Сгенерировать новые резервные коды' : 'Generate new backup codes'}</Button>
              )}
            </div>
            <form className="space-y-4" onSubmit={handleDisable} noValidate>
              <Input label={ru ? 'Пароль' : 'Password'} type="password" name="disable-password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
              <Button type="submit" variant="secondary" isLoading={busy === 'disable'}>{ru ? 'Отключить двухфакторную аутентификацию' : 'Disable two-factor authentication'}</Button>
            </form>
          </>
        ) : enrolment ? (
          <>
            <p className="text-sm text-text-muted">{ru ? 'Добавьте этот аккаунт в приложение-аутентификатор, затем введите текущий код. Секрет и резервные коды показываются один раз.' : 'Add this account to your authenticator app, then enter the current code to finish. The secret and backup codes are shown once.'}</p>
            {enrolment.secret ? (
              <div className="rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
                <p className="text-xs uppercase tracking-wide text-text-muted">{ru ? 'Ключ вручную' : 'Manual key'}</p>
                <code className="mt-1 block break-all font-mono text-sm text-text">{enrolment.secret}</code>
                <p className="mt-3 text-xs uppercase tracking-wide text-text-muted">{ru ? 'URI настройки' : 'Setup URI'}</p>
                <code className="mt-1 block break-all font-mono text-xs text-text-muted">{enrolment.totpUri}</code>
              </div>
            ) : (
              <Alert variant="warning">{ru ? 'URI настройки не удалось прочитать. Начните настройку заново.' : 'The authenticator setup URI could not be read. Start enrolment again.'}</Alert>
            )}
            {enrolment.backupCodes.length > 0 ? (
              <div className="rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
                <p className="text-xs uppercase tracking-wide text-text-muted">{ru ? 'Резервные коды' : 'Backup codes'}</p>
                <ul className="mt-2 grid gap-1 font-mono text-sm text-text sm:grid-cols-2">{enrolment.backupCodes.map((backupCode) => (<li key={backupCode}>{backupCode}</li>))}</ul>
              </div>
            ) : null}
            <form className="space-y-4" onSubmit={handleConfirm} noValidate>
              <Input label={ru ? 'Код подтверждения' : 'Authentication code'} name="confirm-code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(event) => setCode(event.target.value)} />
              <div className="flex flex-wrap gap-3">
                <Button type="submit" isLoading={busy === 'confirm'}>{ru ? 'Подтвердить и включить' : 'Confirm and enable'}</Button>
                <Button type="button" variant="secondary" onClick={() => { setEnrolment(null); setCode(''); setError(null); }}>{ru ? 'Отмена' : 'Cancel'}</Button>
              </div>
            </form>
          </>
        ) : (
          <>
            <p className="text-sm text-text-muted">{ru ? 'Добавьте второй фактор через приложение-аутентификатор. Сотрудникам платформы и владельцам Wiki его нужно включить до production-запуска.' : 'Add a second factor with an authenticator app. Platform staff and Wiki owners must enable it before a production launch.'}</p>
            <form className="space-y-4" onSubmit={handleStart} noValidate>
              <Input label={ru ? 'Пароль' : 'Password'} type="password" name="enable-password" autoComplete="current-password" hint={ru ? 'Нужен для начала настройки.' : 'Required to start enrolment.'} required value={password} onChange={(event) => setPassword(event.target.value)} />
              <Button type="submit" isLoading={busy === 'start'}>{ru ? 'Настроить двухфакторную аутентификацию' : 'Set up two-factor authentication'}</Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
