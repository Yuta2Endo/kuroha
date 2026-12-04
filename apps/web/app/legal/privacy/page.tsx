import type { Metadata } from 'next';

import { Alert, Container, SectionHeading } from '@kuroha/ui';

import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Privacy',
  description:
    'Privacy placeholder for the KUROHA preview. This page is not a published privacy policy.',
  path: '/legal/privacy',
});

export default function PrivacyPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Legal"
        title="Privacy"
        description="A reviewed privacy policy will be published before accounts, analytics, or user content collection are enabled."
      />

      <div className="mt-8 max-w-3xl space-y-8">
        <Alert variant="warning">
          This page is a structural placeholder, not a legal document or a binding privacy policy.
          Legal review is required before launch.
        </Alert>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">
            What this preview stores
          </h2>
          <p className="text-base leading-relaxed text-text-muted">
            The preview stores a theme preference in a first-party cookie named{' '}
            <code className="rounded bg-surface-3 px-1.5 py-0.5 text-sm">kuroha-theme</code>. It
            does not provide accounts, accept user content, run analytics, or send marketing email.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">
            What future stages may collect
          </h2>
          <p className="text-base leading-relaxed text-text-muted">
            Accounts, sessions, wiki memberships, contributions, moderation records, media uploads,
            and operational logs will require a documented lawful basis, retention schedule, access
            controls, and a reviewed policy. Those features are not live.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">Contact</h2>
          <p className="text-base leading-relaxed text-text-muted">
            A privacy contact and request process will be published before any account or content
            collection is enabled. No contact channel is promised by this preview.
          </p>
        </section>
      </div>
    </Container>
  );
}
