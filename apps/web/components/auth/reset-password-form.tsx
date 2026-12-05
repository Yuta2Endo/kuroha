'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, confirmRecovery } from '@/lib/auth-api';
import { t, type Locale } from '@/lib/i18n';
import { useHydrated } from '@/lib/use-hydrated';

const PASSWORD_MIN_LENGTH = 12;

export function ResetPasswordForm({ locale = 'en' }: { locale?: Locale } = {}) {
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(locale === 'ru' ? `Используйте минимум ${PASSWORD_MIN_LENGTH} символов.` : `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`);
      return;
    }
    if (password !== confirmPassword) {
      setError(locale === 'ru' ? 'Пароли не совпадают.' : 'The passwords do not match.');
      return;
    }
    setPending(true);
    try {
      await confirmRecovery({ token, newPassword: password });
      setSuccess(true);
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : (locale === 'ru' ? 'Не удалось сбросить пароль.' : 'The password could not be reset.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>{t(locale, 'auth.resetTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {!token ? (
          <Alert variant="danger">
            {locale === 'ru' ? 'В ссылке нет токена. Запросите новую ссылку на странице восстановления.' : 'This reset link is missing a token. Request a new link from the recovery page.'}{' '}
            <Link href="/forgot-password" className="text-accent-text underline underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{locale === 'ru' ? 'Страница восстановления' : 'recovery page'}</Link>.
          </Alert>
        ) : success ? (
          <>
            <Alert variant="success">{locale === 'ru' ? 'Пароль сброшен, существующие сессии отозваны.' : 'Your password has been reset and existing sessions were revoked.'}</Alert>
            <Link href="/login" className="inline-block text-sm text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{t(locale, 'auth.signIn')}</Link>
          </>
        ) : (
          <>
            {error ? <Alert variant="danger">{error}</Alert> : null}
            <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
              <Input label={t(locale, 'auth.newPassword')} type="password" name="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required value={password} onChange={(event) => setPassword(event.target.value)} />
              <Input label={t(locale, 'auth.confirmPassword')} type="password" name="confirmPassword" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
              <Button type="submit" isLoading={pending} disabled={!hydrated} className="w-full">{t(locale, 'auth.resetPassword')}</Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
