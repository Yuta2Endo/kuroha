'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import {
  AuthApiError,
  signIn,
  signInWithOidc,
  signInWithPasskey,
  verifyTwoFactorCode,
} from '@/lib/auth-api';
import { useHydrated } from '@/lib/use-hydrated';

export function LoginForm({ verified = false }: { verified?: boolean }) {
  const router = useRouter();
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
        router.push('/account');
        router.refresh();
        return;
      }
      const data = await signIn({ email, password });
      if ((data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        setTwoFactorRequired(true);
        return;
      }
      router.push('/account');
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : 'Sign-in failed. Please try again.',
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
        caught instanceof AuthApiError ? caught.message : 'Single sign-on could not be started.',
      );
      setOidcPending(false);
    }
  }

  async function handlePasskey() {
    setError(null);
    setPasskeyPending(true);
    try {
      await signInWithPasskey();
      router.push('/account');
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : 'Passkey sign-in was cancelled or failed. You can still use your password.',
      );
    } finally {
      setPasskeyPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          {verified ? (
            <Alert variant="success">Your email address is verified. You can sign in now.</Alert>
          ) : null}
          {error ? <Alert variant="danger">{error}</Alert> : null}
          {twoFactorRequired ? (
            <Alert variant="info">
              Enter the six-digit code from your authenticator app, or a backup code.
            </Alert>
          ) : null}

          {twoFactorRequired ? (
            <Input
              label="Authentication code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              hint="Six-digit TOTP code or a backup code."
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          ) : (
            <>
              <Input
                label="Email"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Input
                label="Password"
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
            {twoFactorRequired ? 'Verify and sign in' : 'Sign in'}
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
              Use a different account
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
              Sign in with a passkey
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
              Continue with single sign-on
            </Button>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
          <Link
            href="/forgot-password"
            className="text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Forgot password?
          </Link>
          <Link
            href="/register"
            className="text-text-muted underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Create an account
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
