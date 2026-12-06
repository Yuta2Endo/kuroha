'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import {
  AuthApiError,
  signIn,
  signInWithOidc,
  signInWithPasskey,
  verifyTwoFactorCode,
} from '@/lib/auth-api';
import { t, type Locale } from '@/lib/i18n';
import { useHydrated } from '@/lib/use-hydrated';

export function LoginForm({
  verified = false,
  locale = 'en',
}: {
  verified?: boolean;
  locale?: Locale;
}) {
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [oidcPending, setOidcPending] = useState(false);
  const [passkeyPending, setPasskeyPending] = useState(false);
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [code, setCode] = useState('');
  const oidcEnabled = process.env.NEXT_PUBLIC_OIDC_ENABLED === 'true';
  const oidcProvider = process.env.NEXT_PUBLIC_OIDC_PROVIDER_ID ?? 'oidc';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      if (twoFactorRequired) {
        await verifyTwoFactorCode(code.trim());
        window.location.assign('/account');
        return;
      }
      const data = await signIn({ email, password });
      if ((data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        setTwoFactorRequired(true);
        return;
      }
      window.location.assign('/account');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : locale === 'ru'
            ? 'Не удалось войти. Попробуйте ещё раз.'
            : 'Sign-in failed. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  async function handleOidc() {
    setError(null);
    setOidcPending(true);
    try {
      await signInWithOidc(oidcProvider);
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : locale === 'ru'
            ? 'Не удалось начать единый вход.'
            : 'Single sign-on could not be started.',
      );
      setOidcPending(false);
    }
  }

  async function handlePasskey() {
    setError(null);
    setPasskeyPending(true);
    try {
      await signInWithPasskey();
      window.location.assign('/account');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : locale === 'ru'
            ? 'Вход по passkey отменён или не удался. Можно войти с паролем.'
            : 'Passkey sign-in was cancelled or failed. You can still use your password.',
      );
    } finally {
      setPasskeyPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>{t(locale, 'auth.signIn')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          {verified ? <Alert variant="success">{t(locale, 'auth.verified')}</Alert> : null}
          {error ? <Alert variant="danger">{error}</Alert> : null}
          {twoFactorRequired ? (
            <Alert variant="info">{t(locale, 'auth.twoFactorPrompt')}</Alert>
          ) : null}

          {twoFactorRequired ? (
            <Input
              label={t(locale, 'auth.authCode')}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              hint={t(locale, 'auth.authCodeHint')}
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          ) : (
            <>
              <Input
                label={t(locale, 'auth.email')}
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Input
                label={t(locale, 'auth.password')}
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          )}

          <Button type="submit" isLoading={pending} disabled={!hydrated} className="w-full">
            {twoFactorRequired ? t(locale, 'auth.verifyAndSignIn') : t(locale, 'auth.signIn')}
          </Button>
          {twoFactorRequired ? (
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => {
                setTwoFactorRequired(false);
                setCode('');
                setError(null);
              }}
            >
              {t(locale, 'auth.useDifferentAccount')}
            </Button>
          ) : null}
        </form>

        {!twoFactorRequired ? (
          <div className="mt-4">
            <Button
              type="button"
              variant="secondary"
              isLoading={passkeyPending}
              disabled={!hydrated}
              onClick={() => void handlePasskey()}
              className="w-full"
            >
              {t(locale, 'auth.passkey')}
            </Button>
          </div>
        ) : null}

        {oidcEnabled && !twoFactorRequired ? (
          <div className="mt-4">
            <Button
              type="button"
              variant="secondary"
              isLoading={oidcPending}
              onClick={handleOidc}
              className="w-full"
            >
              {t(locale, 'auth.sso')}
            </Button>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
          <Link
            href="/forgot-password"
            className="text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {t(locale, 'auth.forgotPassword')}
          </Link>
          <Link
            href="/register"
            className="text-text-muted underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {t(locale, 'auth.createAccount')}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
