'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, findDevEmail, signUp } from '@/lib/auth-api';
import { t, type Locale } from '@/lib/i18n';
import { useHydrated } from '@/lib/use-hydrated';

const PASSWORD_MIN_LENGTH = 12;

type RegistrationResult = {
  message: string;
  devUrl?: string;
};

export function RegisterForm({ locale = 'en' }: { locale?: Locale } = {}) {
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (displayName.trim().length === 0) {
      setError(locale === 'ru' ? 'Введите отображаемое имя.' : 'Enter a display name.');
      return;
    }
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
      await signUp({ email, password, name: displayName.trim() });
      const devEmail = await findDevEmail('verification', email).catch(() => undefined);
      setResult({
        message: locale === 'ru'
          ? 'Если адрес можно зарегистрировать, проверьте почту для подтверждения.'
          : 'If the address can be registered, check your email for the verification link.',
        devUrl: devEmail?.url,
      });
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : (locale === 'ru' ? 'Регистрация не удалась. Попробуйте снова.' : 'Registration failed. Please try again.'),
      );
    } finally {
      setPending(false);
    }
  }

  if (result) {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle>{t(locale, 'auth.createAccount')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="success">{result.message}</Alert>
          {result.devUrl ? (
            <Alert variant="warning">
              <p className="font-medium">Development mode</p>
              <p className="mt-1">{locale === 'ru' ? 'Почта не подключена. Используйте ссылку ниже.' : 'Email delivery is not connected. Use the verification link below.'}</p>
              <a href={result.devUrl} className="mt-2 inline-block text-accent-text underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                {locale === 'ru' ? 'Подтвердить аккаунт' : 'Verify this account'}
              </a>
            </Alert>
          ) : null}
          <Link href="/login" className="inline-block text-sm text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {t(locale, 'auth.backToSignIn')}
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>{t(locale, 'auth.createAccount')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {error ? <Alert variant="danger">{error}</Alert> : null}
        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <Input label={t(locale, 'auth.name')} name="displayName" autoComplete="name" required value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
          <Input label={t(locale, 'auth.email')} type="email" name="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <Input label={t(locale, 'auth.password')} type="password" name="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required value={password} onChange={(event) => setPassword(event.target.value)} />
          <Input label={t(locale, 'auth.confirmPassword')} type="password" name="confirmPassword" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
          <p className="text-xs leading-relaxed text-text-muted">
            {locale === 'ru' ? 'Создавая аккаунт, вы соглашаетесь с Условиями и Политикой конфиденциальности.' : 'By creating an account, you agree to the Terms and Privacy Policy.'}
          </p>
          <Button type="submit" isLoading={pending} disabled={!hydrated} className="w-full">
            {t(locale, 'auth.createAccount')}
          </Button>
        </form>
        <p className="text-sm text-text-muted">
          {locale === 'ru' ? 'Уже есть аккаунт? ' : 'Already have an account? '}
          <Link href="/login" className="text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{t(locale, 'auth.signIn')}</Link>
        </p>
      </CardContent>
    </Card>
  );
}
