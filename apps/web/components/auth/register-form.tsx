'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AuthApiError, findDevEmail, signUp } from '@/lib/auth-api';
import { useHydrated } from '@/lib/use-hydrated';

const PASSWORD_MIN_LENGTH = 12;

type RegistrationResult = {
  message: string;
  devUrl?: string;
};

export function RegisterForm() {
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
      await signUp({ email, password, name: displayName.trim() });
      const devEmail = await findDevEmail('verification', email).catch(() => undefined);
      setResult({
        message: 'If the address can be registered, check your email for the verification link.',
        devUrl: devEmail?.url,
      });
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
          {result.devUrl ? (
            <Alert variant="warning">
              <p className="font-medium">Development mode</p>
              <p className="mt-1">
                Email delivery is not connected. Use the verification link below.
              </p>
              <a
                href={result.devUrl}
                className="mt-2 inline-block text-accent-text underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Verify this account
              </a>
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

          <Button type="submit" isLoading={pending} disabled={!hydrated} className="w-full">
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
