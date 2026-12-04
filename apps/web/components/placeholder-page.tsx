import { Construction } from 'lucide-react';
import Link from 'next/link';

import { Alert, buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

export type PlaceholderPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  note?: string;
};

export function PlaceholderPage({ eyebrow, title, description, note }: PlaceholderPageProps) {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading as="h1" eyebrow={eyebrow} title={title} description={description} />

      <div className="mt-8 max-w-3xl space-y-6">
        <Alert variant="info">
          {note ??
            'This area is intentionally a skeleton in Stage 01. Accounts, data, search, and publishing arrive in later approved stages.'}
        </Alert>

        <EmptyState
          icon={<Construction className="size-8" aria-hidden="true" />}
          title="Not available in this preview"
          description="The foundation is in place: design tokens, accessible primitives, responsive navigation, and a tested build. The product surface will grow here."
          action={
            <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
              Back to the portal
            </Link>
          }
        />
      </div>
    </Container>
  );
}
