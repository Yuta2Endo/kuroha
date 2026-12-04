'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import type { RegisterResponse } from '@kuroha/contracts';
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, ensureCsrf, register } from '@/lib/auth-api';

const PASSWORD_MIN_LENGTH = 12;

export function RegisterForm() {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResponse | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void ensureCsrf().catch(() => undefined);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (displayName.trim().length === 0) {
      setError('Enter a display name.');
      return;
    }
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
      setResult(await register({ email, password, displayName }));
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : 'Registration failed. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  if (result) {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle>Check your email</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="success">{result.message}</Alert>
          {result.devVerificationToken ? (
            <Alert variant="warning">
              <p className="font-medium">Development mode</p>
              <p className="mt-1">
                Email delivery is not connected. Use the verification link below.
              </p>
              <Link
                href={`/verify-email?token=${encodeURIComponent(result.devVerificationToken)}`}
                className="mt-2 inline-block text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Verify this account
              </Link>
            </Alert>
          ) : null}
          <p className="text-sm text-text-muted">
            Already verified?{' '}
            <Link
              href="/login"
              className="text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          {error ? <Alert variant="danger">{error}</Alert> : null}

          <Input
            label="Display name"
            name="displayName"
            autoComplete="nickname"
            required
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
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
            autoComplete="new-password"
            required
            hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Input
            label="Confirm password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />

          <Button type="submit" isLoading={pending} className="w-full">
            Create account
          </Button>
        </form>

        <p className="mt-6 text-sm text-text-muted">
          Already have an account?{' '}
          <Link
            href="/login"
            className="text-accent-text underline underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
