'use client';

import { Bell, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import type { PlatformAccess } from '@kuroha/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from '@kuroha/ui';

import {
  AuthApiError,
  changePassword,
  getCurrentSession,
  getCurrentUser,
  listSessions,
  revokeOtherSessions,
  revokeSession,
  signOut,
  updateProfile,
  type AuthSession,
  type AuthUser,
} from '@/lib/auth-api';
import { getPlatformSession } from '@/lib/platform-api';
import { t, type Locale } from '@/lib/i18n';
import { TwoFactorSettings } from './two-factor-settings';
import { PasskeySettings } from './passkey-settings';
import { SecurityHistory } from './security-history';
import { StepUpSettings } from './step-up-settings';

function formatTimestamp(value: string | Date): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function AccountPanel({ locale: uiLocale = 'en' }: { locale?: Locale }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [currentSession, setCurrentSession] = useState<AuthSession | null>(null);
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [platformAccess, setPlatformAccess] = useState<PlatformAccess | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [locale, setLocale] = useState('en');
  const [theme, setTheme] = useState('dark');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revokeOthersOnChange, setRevokeOthersOnChange] = useState(true);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  const [revokingToken, setRevokingToken] = useState<string | null>(null);
  const [confirmingToken, setConfirmingToken] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [confirmingOthers, setConfirmingOthers] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const cancelOthersRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      getCurrentSession(),
      listSessions(),
      getPlatformSession().catch(() => ({ access: null })),
    ])
      .then(([current, sessionList, platform]) => {
        if (!active) {
          return;
        }
        if (!current) {
          router.replace('/login');
          return;
        }
        setUser(current.user);
        setCurrentSession(current.session);
        setSessions(sessionList);
        setPlatformAccess(platform.access);
        setDisplayName(current.user.name);
        setLocale(current.user.locale ?? 'en');
        setTheme(current.user.theme ?? 'dark');
        setReduceMotion(current.user.reduceMotion === true);
      })
      .catch((caught: unknown) => {
        if (!active) {
          return;
        }
        if (caught instanceof AuthApiError && caught.code === 'UNAUTHORIZED') {
          router.replace('/login');
          return;
        }
        setError(
          uiLocale === 'ru'
            ? 'Не удалось загрузить аккаунт. Попробуйте ещё раз.'
            : 'Your account could not be loaded. Please try again.',
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (confirmingOthers) {
      cancelOthersRef.current?.focus();
    }
  }, [confirmingOthers]);

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);

    try {
      await updateProfile({
        name: displayName,
        locale,
        theme,
        reduceMotion,
      });
      const refreshed = await getCurrentUser();
      if (refreshed) {
        setUser(refreshed);
      }
      setNotice(
        uiLocale === 'ru' ? 'Профиль и настройки сохранены.' : 'Profile and preferences saved.',
      );
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : uiLocale === 'ru'
            ? 'Не удалось сохранить профиль.'
            : 'The profile could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordNotice(null);

    if (newPassword.length < 12) {
      setPasswordError(
        uiLocale === 'ru'
          ? 'Новый пароль должен быть не короче 12 символов.'
          : 'The new password must be at least 12 characters.',
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(
        uiLocale === 'ru' ? 'Новые пароли не совпадают.' : 'The new passwords do not match.',
      );
      return;
    }

    setChangingPassword(true);

    try {
      await changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOthersOnChange,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice(
        revokeOthersOnChange
          ? uiLocale === 'ru'
            ? 'Пароль изменён. Другие сессии завершены.'
            : 'Password changed. Other sessions were signed out.'
          : uiLocale === 'ru'
            ? 'Пароль изменён.'
            : 'Password changed.',
      );

      try {
        const [current, sessionList] = await Promise.all([getCurrentSession(), listSessions()]);
        if (current) {
          setUser(current.user);
          setCurrentSession(current.session);
          setSessions(sessionList);
        }
      } catch {
        // The credential change already succeeded; a session refresh must not
        // turn it into a visible failure.
      }
    } catch (caught) {
      if (caught instanceof AuthApiError && caught.code === 'INVALID_PASSWORD') {
        setPasswordError(
          uiLocale === 'ru'
            ? 'Текущий пароль указан неверно.'
            : 'The current password is incorrect.',
        );
      } else if (caught instanceof AuthApiError && caught.code === 'PASSWORD_TOO_SHORT') {
        setPasswordError(
          uiLocale === 'ru' ? 'Новый пароль слишком короткий.' : 'The new password is too short.',
        );
      } else {
        setPasswordError(
          caught instanceof AuthApiError
            ? caught.message
            : uiLocale === 'ru'
              ? 'Не удалось сменить пароль.'
              : 'The password could not be changed.',
        );
      }
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleRevoke(token: string) {
    setError(null);
    setNotice(null);
    setRevokingToken(token);

    try {
      await revokeSession(token);
      setSessions((current) => current.filter((session) => session.token !== token));
      setConfirmingToken(null);
      setNotice(uiLocale === 'ru' ? 'Сессия завершена.' : 'Session revoked.');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : uiLocale === 'ru'
            ? 'Не удалось завершить сессию.'
            : 'The session could not be revoked.',
      );
    } finally {
      setRevokingToken(null);
    }
  }

  async function handleRevokeOtherSessions() {
    setError(null);
    setNotice(null);
    setRevokingOthers(true);

    try {
      await revokeOtherSessions();
      setSessions((current) =>
        current.filter((session) => session.token === currentSession?.token),
      );
      setNotice(uiLocale === 'ru' ? 'Другие сессии завершены.' : 'Other sessions were signed out.');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : uiLocale === 'ru'
            ? 'Не удалось завершить другие сессии.'
            : 'Other sessions could not be signed out.',
      );
    } finally {
      setRevokingOthers(false);
      setConfirmingOthers(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.push('/');
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : uiLocale === 'ru'
            ? 'Не удалось выйти.'
            : 'Sign-out could not be completed.',
      );
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!user) {
    return error ? <Alert variant="danger">{error}</Alert> : null;
  }

  const otherSessionCount = sessions.filter(
    (session) => session.token !== currentSession?.token,
  ).length;

  return (
    <div className="space-y-6">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>{uiLocale === 'ru' ? 'Профиль' : 'Profile'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={handleProfileSubmit} noValidate>
            <div className="rounded-[var(--radius-control)] border border-border bg-surface-2 p-4 text-sm">
              <p className="text-text-muted">{uiLocale === 'ru' ? 'Эл. почта' : 'Email'}</p>
              <p className="mt-1 font-medium text-text">{user.email}</p>
              <p className="mt-2 text-xs text-text-muted">
                {user.emailVerified
                  ? uiLocale === 'ru'
                    ? 'Почта подтверждена'
                    : 'Email verified'
                  : uiLocale === 'ru'
                    ? 'Почта не подтверждена'
                    : 'Email not verified'}
              </p>
            </div>

            <Input
              label={uiLocale === 'ru' ? 'Имя' : 'Display name'}
              name="displayName"
              autoComplete="nickname"
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
            <Input
              label={uiLocale === 'ru' ? 'Язык' : 'Locale'}
              name="locale"
              autoComplete="language"
              hint={
                uiLocale === 'ru'
                  ? 'Тег языка BCP 47, например en или ru.'
                  : 'BCP 47 language tag, for example en or ja.'
              }
              value={locale}
              onChange={(event) => setLocale(event.target.value)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="account-theme" className="block text-sm font-medium text-text">
                  {uiLocale === 'ru' ? 'Тема' : 'Theme preference'}
                </label>
                <select
                  id="account-theme"
                  value={theme}
                  onChange={(event) => setTheme(event.target.value)}
                  className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <option value="dark">{uiLocale === 'ru' ? 'Тёмная' : 'Dark'}</option>
                  <option value="light">{uiLocale === 'ru' ? 'Светлая' : 'Light'}</option>
                  <option value="system">{uiLocale === 'ru' ? 'Системная' : 'System'}</option>
                </select>
              </div>
              <div className="flex items-start gap-3 rounded-[var(--radius-control)] border border-border bg-surface-2 p-4 text-sm">
                <input
                  id="account-reduce-motion"
                  type="checkbox"
                  checked={reduceMotion}
                  onChange={(event) => setReduceMotion(event.target.checked)}
                  aria-describedby="account-reduce-motion-description"
                  className="mt-0.5 size-4 rounded border-border text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                />
                <div>
                  <label htmlFor="account-reduce-motion" className="block font-medium text-text">
                    {uiLocale === 'ru' ? 'Меньше анимации' : 'Reduce motion'}
                  </label>
                  <p id="account-reduce-motion-description" className="mt-1 text-text-muted">
                    {uiLocale === 'ru'
                      ? 'Минимум анимации в интерфейсе.'
                      : 'Prefer minimal animation in the interface.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="submit" isLoading={saving}>
                {uiLocale === 'ru' ? 'Сохранить профиль' : 'Save profile'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                isLoading={signingOut}
                onClick={handleSignOut}
              >
                {uiLocale === 'ru' ? 'Выйти' : 'Sign out'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{uiLocale === 'ru' ? 'Пароль' : 'Password'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={handlePasswordSubmit} noValidate>
            <Input
              label={uiLocale === 'ru' ? 'Текущий пароль' : 'Current password'}
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={uiLocale === 'ru' ? 'Новый пароль' : 'New password'}
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={12}
                required
                hint={uiLocale === 'ru' ? 'Не менее 12 символов.' : 'At least 12 characters.'}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
              <Input
                label={uiLocale === 'ru' ? 'Подтвердите новый пароль' : 'Confirm new password'}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={12}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>

            <div className="flex items-start gap-3 rounded-[var(--radius-control)] border border-border bg-surface-2 p-4 text-sm">
              <input
                id="account-revoke-other-sessions"
                type="checkbox"
                checked={revokeOthersOnChange}
                onChange={(event) => setRevokeOthersOnChange(event.target.checked)}
                aria-describedby="account-revoke-other-sessions-description"
                className="mt-0.5 size-4 rounded border-border text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              />
              <div>
                <label
                  htmlFor="account-revoke-other-sessions"
                  className="block font-medium text-text"
                >
                  {uiLocale === 'ru' ? 'Завершить другие сессии' : 'Sign out other sessions'}
                </label>
                <p id="account-revoke-other-sessions-description" className="mt-1 text-text-muted">
                  {uiLocale === 'ru'
                    ? 'Другим устройствам потребуется войти заново после изменения.'
                    : 'Other devices will need to sign in again after the change.'}
                </p>
              </div>
            </div>

            {passwordError ? <Alert variant="danger">{passwordError}</Alert> : null}
            {passwordNotice ? <Alert variant="success">{passwordNotice}</Alert> : null}

            <Button type="submit" isLoading={changingPassword}>
              {uiLocale === 'ru' ? 'Сменить пароль' : 'Change password'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <TwoFactorSettings enabled={user.twoFactorEnabled === true} locale={uiLocale} />

      <PasskeySettings locale={uiLocale} />

      <StepUpSettings locale={uiLocale} />

      <SecurityHistory locale={uiLocale} />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="font-medium text-text">
              {uiLocale === 'ru' ? 'Уведомления' : 'Notifications'}
            </p>
            <p className="mt-1 text-sm text-text-muted">
              {uiLocale === 'ru'
                ? 'Ответы и новости модерации по вашему контенту.'
                : 'Replies and moderation updates for your content.'}
            </p>
          </div>
          <a
            href="/account/notifications"
            className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-border px-3 py-2 text-sm font-medium text-text hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <Bell className="size-4" aria-hidden="true" />
            {uiLocale === 'ru' ? 'Открыть уведомления' : 'Open notifications'}
          </a>
        </CardContent>
      </Card>

      {platformAccess ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="flex items-center gap-2 font-medium text-text">
                <ShieldCheck className="size-4 text-accent-text" aria-hidden="true" />
                {uiLocale === 'ru' ? 'Администрирование платформы' : 'Platform administration'}
              </p>
              <p className="mt-1 text-sm text-text-muted">
                {uiLocale === 'ru' ? 'Вы вошли как' : 'Signed in as'}{' '}
                {platformAccess.role.replaceAll('_', ' ')}.
              </p>
            </div>
            <a
              href="/platform"
              className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-border px-3 py-2 text-sm font-medium text-text hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {uiLocale === 'ru' ? 'Открыть платформу' : 'Open platform'}
            </a>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{uiLocale === 'ru' ? 'Сессии' : 'Sessions'}</CardTitle>
        </CardHeader>
        <CardContent>
          {otherSessionCount > 0 ? (
            <div className="mb-4 rounded-md border border-border bg-surface-2 p-3">
              {confirmingOthers ? (
                <div className="flex flex-col gap-3" aria-live="polite">
                  <p className="text-sm text-text">
                    {uiLocale === 'ru'
                      ? `Завершить все другие сессии (${otherSessionCount})? Им потребуется войти снова.`
                      : `Sign out ${otherSessionCount} other ${
                          otherSessionCount === 1 ? 'session' : 'sessions'
                        }? They will need to sign in again.`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      isLoading={revokingOthers}
                      onClick={handleRevokeOtherSessions}
                    >
                      {uiLocale === 'ru' ? 'Подтвердить выход' : 'Confirm sign-out'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      ref={cancelOthersRef}
                      disabled={revokingOthers}
                      onClick={() => setConfirmingOthers(false)}
                    >
                      {uiLocale === 'ru' ? 'Отмена' : 'Cancel'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-text-muted">
                    {uiLocale === 'ru'
                      ? 'Завершить все сессии, кроме текущей.'
                      : 'Sign out every session except this one.'}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={revokingToken !== null}
                    onClick={() => setConfirmingOthers(true)}
                  >
                    {uiLocale === 'ru'
                      ? `Завершить другие сессии (${otherSessionCount})`
                      : `Sign out other sessions (${otherSessionCount})`}
                  </Button>
                </div>
              )}
            </div>
          ) : null}
          {sessions.length === 0 ? (
            <p className="text-sm text-text-muted">
              {uiLocale === 'ru' ? 'Активные сессии не найдены.' : 'No active sessions were found.'}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {sessions.map((session) => {
                const isCurrent = session.token === currentSession?.token;
                return (
                  <li
                    key={session.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-text">
                          {session.userAgent ??
                            (uiLocale === 'ru' ? 'Неизвестное устройство' : 'Unknown device')}
                        </p>
                        {isCurrent ? (
                          <Badge variant="accent">
                            {uiLocale === 'ru' ? 'Текущая' : 'Current'}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-text-muted">
                        {uiLocale === 'ru' ? 'Создана' : 'Created'}{' '}
                        {formatTimestamp(session.createdAt)} ·{' '}
                        {uiLocale === 'ru' ? 'истекает' : 'Expires'}{' '}
                        {formatTimestamp(session.expiresAt)}
                      </p>
                    </div>
                    {confirmingToken === session.token ? (
                      <div className="flex flex-col gap-2 sm:items-end" aria-live="polite">
                        <p className="max-w-xs text-sm text-text">
                          {uiLocale === 'ru'
                            ? 'Завершить эту сессию? На этом устройстве потребуется войти снова.'
                            : 'Sign out this session? That device will need to sign in again.'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            isLoading={revokingToken === session.token}
                            onClick={() => void handleRevoke(session.token)}
                          >
                            {uiLocale === 'ru' ? 'Подтвердить завершение' : 'Confirm revoke'}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={revokingToken === session.token}
                            onClick={() => setConfirmingToken(null)}
                          >
                            {uiLocale === 'ru' ? 'Отмена' : 'Cancel'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isCurrent || revokingOthers || confirmingOthers}
                        onClick={() => setConfirmingToken(session.token)}
                      >
                        {isCurrent
                          ? uiLocale === 'ru'
                            ? 'Текущая сессия'
                            : 'Current session'
                          : uiLocale === 'ru'
                            ? 'Завершить'
                            : 'Revoke'}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
