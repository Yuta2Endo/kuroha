'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { Button, Container, EnsoMark } from '@kuroha/ui';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <EnsoMark className="mb-8 size-24 text-danger/60" />
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-danger">
        Something broke
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        The page couldn&rsquo;t be drawn.
      </h1>
      <p className="mt-3 max-w-md text-text-muted">
        An unexpected error interrupted this view. Nothing you wrote was lost &mdash; try again, or
        head back to the portal.
      </p>
      {error.digest ? (
        <p className="mt-4 font-mono text-xs text-text-subtle">Reference: {error.digest}</p>
      ) : null}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button variant="secondary" onClick={() => router.push('/')}>
          Back to the portal
        </Button>
      </div>
    </Container>
  );
}
