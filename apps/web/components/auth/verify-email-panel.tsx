'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Alert, Card, CardContent, CardHeader, CardTitle, Skeleton } from '@kuroha/ui';

import { AuthApiError, verifyEmail } from '@/lib/auth-api';
import type { Locale } from '@/lib/i18n';

type Status = 'verifying' | 'success' | 'error';

export function VerifyEmailPanel({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const started = useRef(false);
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState<string | null>(
    token
      ? null
      : ru
        ? 'В ссылке подтверждения нет токена.'
        : 'This verification link is missing a token.',
  );

  useEffect(() => {
    if (!token || started.current) {
      return;
    }
    started.current = true;

    verifyEmail(token)
      .then(() => setStatus('success'))
      .catch((caught: unknown) => {
        setStatus('error');
        setMessage(
          caught instanceof AuthApiError
            ? caught.message
            : ru
              ? 'Не удалось подтвердить адрес электронной почты.'
              : 'The email address could not be verified.',
        );
      });
  }, [token, ru]);

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>{ru ? 'Подтверждение email' : 'Verify email'}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {status === 'verifying' ? (
          <div className="space-y-3" aria-busy="true" aria-live="polite">
            <p className="text-sm text-text-muted">
              {ru ? 'Проверяем адрес электронной почты…' : 'Verifying your email address…'}
            </p>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : null}

        {status === 'success' ? (
          <>
            <Alert variant="success">
              {ru
                ? 'Адрес электронной почты подтверждён. Теперь можно войти.'
                : 'Your email address is verified. You can sign in now.'}
            </Alert>
            <Link
              href="/login"
              className="inline-block text-sm text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {ru ? 'Перейти ко входу' : 'Continue to sign in'}
            </Link>
          </>
        ) : null}

        {status === 'error' ? (
          <>
            <Alert variant="danger">{message}</Alert>
            <Link
              href="/register"
              className="inline-block text-sm text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {ru ? 'Создать новый аккаунт' : 'Create a new account'}
            </Link>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
