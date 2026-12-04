import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Alert, buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

export const metadata: Metadata = {
  title: 'Search',
};

type SearchPageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.trim().slice(0, 200) ?? '';

  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Search"
        title={query ? `Results for “${query}”` : 'Search KUROHA'}
        description="Search will cover public wikis and articles while respecting each tenant's visibility rules."
      />

      <div className="mt-8 max-w-3xl space-y-6">
        <Alert variant="info">
          Search is not enabled in Stage 01. This route confirms the form flow and the empty state;
          it does not query an index or expose tenant data.
        </Alert>

        <EmptyState
          icon={<SearchX className="size-8" aria-hidden="true" />}
          title={query ? 'No results yet' : 'Start with a query'}
          description={
            query
              ? 'The search index and authorization-aware filtering arrive in a later approved stage.'
              : 'Use the search field in the header or on the portal to try the form flow.'
          }
          action={
            <Link href="/discover" className={buttonVariants({ variant: 'secondary' })}>
              Browse sample wikis
            </Link>
          }
        />
      </div>
    </Container>
  );
}
