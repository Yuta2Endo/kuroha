import Link from 'next/link';

import { buttonVariants, Container, EnsoMark } from '@kuroha/ui';

export default function NotFound() {
  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <div className="relative mb-8 flex size-40 items-center justify-center">
        <EnsoMark className="absolute inset-0 size-full text-accent/30" />
        <span className="font-display text-5xl font-semibold tracking-tight text-text">404</span>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-text">
        Lost page
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        This page isn&rsquo;t here.
      </h1>
      <p className="mt-3 max-w-md text-text-muted">
        The address may have changed, or the page moved to another wiki. Try the portal, or search
        for what you were reading.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants()}>
          Back to the portal
        </Link>
        <Link href="/search" className={buttonVariants({ variant: 'secondary' })}>
          Search
        </Link>
      </div>
    </Container>
  );
}
