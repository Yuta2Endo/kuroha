import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Alert, Badge, Container, SectionHeading } from '@kuroha/ui';

import { devOutboxEnabled, listDevEmails } from '@/lib/dev-outbox';
import { createPageMetadata } from '@/lib/metadata';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = createPageMetadata({
  title: 'Development email outbox',
  description: 'Local development email outbox for KUROHA authentication.',
  path: '/dev/outbox',
});

export default function DevOutboxPage() {
  if (!devOutboxEnabled()) {
    notFound();
  }

  const emails = listDevEmails();

  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Development only"
        title="Email outbox"
        description="Resend is not configured, so authentication emails are captured here. This page is unavailable in production."
      />

      <div className="mt-8 max-w-3xl space-y-6">
        <Alert variant="warning">
          These links contain single-use tokens. Do not share them outside local development.
        </Alert>

        {emails.length === 0 ? (
          <p className="text-sm text-text-muted">No development emails have been captured yet.</p>
        ) : (
          <ul className="space-y-4">
            {emails.map((email) => (
              <li
                key={`${email.createdAt}-${email.url}`}
                className="rounded-[var(--radius-card)] border border-border bg-surface-1 p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="accent">{email.kind}</Badge>
                  <span className="text-sm text-text-muted">{email.createdAt}</span>
                </div>
                <p className="mt-2 font-medium text-text">{email.subject}</p>
                <p className="text-sm text-text-muted">To: {email.to}</p>
                <Link
                  href={email.url}
                  className="mt-3 inline-block text-sm text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  Open email link
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}
