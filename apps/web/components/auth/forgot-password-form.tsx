'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import type { RecoveryResponse } from '@kuroha/contracts';
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, ensureCsrf, requestRecovery } from '@/lib/auth-api';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecoveryResponse | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void ensureCsrf().catch(() => undefined);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      setResult(await requestRecovery(email));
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
            {result.devResetToken ? (
              <Alert variant="warning">
                <p className="font-medium">Development mode</p>
                <p className="mt-1">Email delivery is not connected. Use the reset link below.</p>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(result.devResetToken)}`}
                  className="mt-2 inline-block text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  Reset this password
                </Link>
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
              <Button type="submit" isLoading={pending} className="w-full">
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
