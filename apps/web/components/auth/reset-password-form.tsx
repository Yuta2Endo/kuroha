'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, confirmRecovery } from '@/lib/auth-api';
import { useHydrated } from '@/lib/use-hydrated';

const PASSWORD_MIN_LENGTH = 12;

export function ResetPasswordForm() {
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
      setError(`Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setPending(true);
    try {
      await confirmRecovery({ token, newPassword: password });
      setSuccess(true);
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : 'The password could not be reset.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Reset password</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {!token ? (
          <Alert variant="danger">
            This reset link is missing a token. Request a new link from the{' '}
            <Link
              href="/forgot-password"
              className="text-accent-text underline underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              recovery page
            </Link>
            .
          </Alert>
        ) : success ? (
          <>
            <Alert variant="success">
              Your password has been reset and existing sessions were revoked.
            </Alert>
            <Link
              href="/login"
              className="inline-block text-sm text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Sign in with the new password
            </Link>
          </>
        ) : (
          <>
            {error ? <Alert variant="danger">{error}</Alert> : null}
            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <Input
                label="New password"
                type="password"
                name="password"
                autoComplete="new-password"
                required
                hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Input
                label="Confirm new password"
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
              <Button type="submit" isLoading={pending} disabled={!hydrated} className="w-full">
                Reset password
              </Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
