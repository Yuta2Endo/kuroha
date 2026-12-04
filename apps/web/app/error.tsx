'use client';

import { useEffect } from 'react';

import { Button, Container, EmptyState } from '@kuroha/ui';

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error('Unhandled application error', error.digest ?? 'no-digest');
  }, [error.digest]);

  return (
    <Container className="py-24">
      <EmptyState
        title="Something went wrong"
        description="The page could not be rendered. Try again, or return to the portal."
        action={<Button onClick={reset}>Try again</Button>}
      />
    </Container>
  );
}
