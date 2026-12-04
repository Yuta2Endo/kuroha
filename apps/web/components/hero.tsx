import { ArrowRight, Plus } from 'lucide-react';
import Link from 'next/link';

import { Badge, buttonVariants, Container } from '@kuroha/ui';

import { SearchForm } from './search-form';

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border bg-surface-1">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-accent/10 blur-3xl"
      />
      <Container className="relative py-20 sm:py-28">
        <div className="max-w-3xl space-y-6">
          <Badge variant="accent">Independent wiki network</Badge>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text sm:text-6xl">
            Knowledge Without <span className="text-accent-text">Boundaries.</span>
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-text-muted sm:text-xl">
            KUROHA gives communities a calm, durable home for the knowledge they care about — with
            independent spaces, clear governance, and an editorial experience built for reading.
          </p>

          <div className="max-w-2xl pt-2">
            <SearchForm id="hero-search" />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href="/discover" className={buttonVariants({ size: 'lg' })}>
              Explore wikis
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/create" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <Plus className="size-4" aria-hidden="true" />
              Create a Wiki
            </Link>
          </div>

          <p className="text-sm text-text-subtle">
            Sample content is shown in this preview. No account is required to explore the shell.
          </p>
        </div>
      </Container>
    </section>
  );
}
