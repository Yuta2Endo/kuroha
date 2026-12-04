'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, signIn, signInWithOidc } from '@/lib/auth-api';
import { useHydrated } from '@/lib/use-hydrated';

export function LoginForm({ verified = false }: { verified?: boolean }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [oidcPending, setOidcPending] = useState(false);
  const oidcEnabled = process.env.NEXT_PUBLIC_OIDC_ENABLED === 'true';
  const oidcProvider = process.env.NEXT_PUBLIC_OIDC_PROVIDER_ID ?? 'oidc';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      await signIn({ email, password });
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

          <Button type="submit" isLoading={pending} disabled={!hydrated} className="w-full">
            Sign in
          </Button>
        </form>

        {oidcEnabled ? (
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
