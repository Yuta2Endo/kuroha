import type { Metadata } from 'next';

import { Alert, Container, SectionHeading } from '@kuroha/ui';

import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Terms',
  description:
    'Terms placeholder for the KUROHA preview. This page is not a published terms of use.',
  path: '/legal/terms',
});

export default function TermsPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Legal"
        title="Terms of use"
        description="Reviewed terms will define acceptable use, content licensing, moderation, and account responsibilities before launch."
      />

      <div className="mt-8 max-w-3xl space-y-8">
        <Alert variant="warning">
          This page is a structural placeholder, not a legal agreement. Legal review is required
          before launch.
        </Alert>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">Preview use</h2>
          <p className="text-base leading-relaxed text-text-muted">
            The preview is provided for evaluation of the portal shell and design system. It is not
            a production service and may change or disappear without notice.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">
            No accounts or user content
          </h2>
          <p className="text-base leading-relaxed text-text-muted">
            Account creation, wiki creation, editing, comments, uploads, and moderation are not
            available. Sample content is illustrative and must not be treated as a real community
            record.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">
            Future terms and licensing
          </h2>
          <p className="text-base leading-relaxed text-text-muted">
            Content licensing defaults, contributor terms, acceptable-use rules, and moderation
            appeals will be decided with the owner and reviewed before any public contribution
            surface opens.
          </p>
        </section>
      </div>
    </Container>
  );
}
