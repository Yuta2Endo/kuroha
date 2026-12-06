'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { Button, Container, EnsoMark } from '@kuroha/ui';

import { useClientLocale } from '@/lib/use-client-locale';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const ru = useClientLocale() === 'ru';

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <EnsoMark className="mb-8 size-24 text-danger/60" />
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-danger">
        {ru ? 'Что-то сломалось' : 'Something broke'}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {ru ? 'Страницу не удалось отрисовать.' : 'The page couldn’t be drawn.'}
      </h1>
      <p className="mt-3 max-w-md text-text-muted">
        {ru
          ? 'Неожиданная ошибка прервала этот просмотр. Ничего из написанного не потеряно — попробуйте снова или вернитесь на портал.'
          : 'An unexpected error interrupted this view. Nothing you wrote was lost — try again, or head back to the portal.'}
      </p>
      {error.digest ? (
        <p className="mt-4 font-mono text-xs text-text-subtle">
          {ru ? 'Код ошибки:' : 'Reference:'} {error.digest}
        </p>
      ) : null}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>{ru ? 'Попробовать снова' : 'Try again'}</Button>
        <Button variant="secondary" onClick={() => router.push('/')}>
          {ru ? 'Вернуться на портал' : 'Back to the portal'}
        </Button>
      </div>
    </Container>
  );
}
