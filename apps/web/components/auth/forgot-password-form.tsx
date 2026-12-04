'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, findDevEmail, requestRecovery } from '@/lib/auth-api';
import { useHydrated } from '@/lib/use-hydrated';

type RecoveryResult = {
  message: string;
  devUrl?: string;
};

export function ForgotPasswordForm() {
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecoveryResult | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      await requestRecovery(email);
      const devEmail = await findDevEmail('password-reset', email).catch(() => undefined);
      setResult({
        message:
          'If the address belongs to a verified account, a password reset link has been sent.',
        devUrl: devEmail?.url,
      });
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : 'The recovery request could not be completed.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Forgot password</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {result ? (
          <>
            <Alert variant="success">{result.message}</Alert>
            {result.devUrl ? (
              <Alert variant="warning">
                <p className="font-medium">Development mode</p>
                <p className="mt-1">Email delivery is not connected. Use the reset link below.</p>
                <a
                  href={result.devUrl}
                  className="mt-2 inline-block text-accent-text underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  Reset this password
                </a>
              </Alert>
            ) : null}
            <Link
              href="/login"
              className="inline-block text-sm text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            {error ? <Alert variant="danger">{error}</Alert> : null}
            <p className="text-sm leading-relaxed text-text-muted">
              Enter the email address for your account. If it belongs to a verified account, a
              recovery link will be sent.
            </p>
            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <Input
                label="Email"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Button type="submit" isLoading={pending} disabled={!hydrated} className="w-full">
                Send recovery link
              </Button>
            </form>
            <Link
              href="/login"
              className="inline-block text-sm text-text-muted underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Back to sign in
            </Link>
          </>
        )}
      </CardContent>
    </Card>
  );
}
