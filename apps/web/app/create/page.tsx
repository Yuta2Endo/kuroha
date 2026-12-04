import { CheckCircle2, CircleDashed, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Alert,
  Badge,
  buttonVariants,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  SectionHeading,
} from '@kuroha/ui';

import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Create a Wiki',
  description:
    'What it will take to create an independent wiki on KUROHA, and why creation is not open in this preview.',
  path: '/create',
});

const steps = [
  {
    title: 'Define the scope',
    description:
      'Choose a clear subject, audience, and editorial boundary. A wiki needs a purpose that a community can explain in one sentence.',
  },
  {
    title: 'Claim a verified address',
    description:
      'A unique slug and, optionally, a custom domain. Domain ownership is verified before a host is trusted as tenant context.',
  },
  {
    title: 'Set governance',
    description:
      'Owner, editors, reviewers, moderators, and the initial visibility policy. Roles are explicit and auditable from the start.',
  },
  {
    title: 'Publish the first pages',
    description:
      'Draft, review, and publish with immutable revisions. Content is rendered through a safe pipeline, never arbitrary HTML.',
  },
];

const requirements = [
  'A verified account and session',
  'A unique, non-reserved wiki slug',
  'An ownership and role assignment',
  'A visibility policy and moderation contact',
  'An audit record for the creation event',
];

export default function CreateWikiPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Create"
        title="Start with a clear purpose"
        description="Wiki creation is a write operation with ownership, tenancy, and audit consequences. It is not open in this preview."
      />

      <div className="mt-8 max-w-3xl">
        <Alert variant="warning">
          Creation is intentionally unavailable. Accounts, tenancy, domain verification, and audit
          controls arrive in later approved stages. This page describes the intended flow; it is not
          a working form.
        </Alert>
      </div>

      <section aria-labelledby="creation-steps" className="mt-12">
        <h2 id="creation-steps" className="font-display text-2xl font-semibold text-text">
          The intended flow
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {steps.map((step, index) => (
            <Card key={step.title}>
              <CardHeader>
                <Badge variant="neutral">Step {index + 1}</Badge>
                <CardTitle className="text-base">{step.title}</CardTitle>
                <CardDescription>{step.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="creation-requirements" className="mt-12 max-w-3xl">
        <h2 id="creation-requirements" className="font-display text-2xl font-semibold text-text">
          What creation will require
        </h2>
        <ul className="mt-5 space-y-3">
          {requirements.map((requirement) => (
            <li key={requirement} className="flex items-start gap-3 text-sm text-text-muted">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              {requirement}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Link href="/login" className={buttonVariants({ variant: 'secondary' })}>
          <CircleDashed className="size-4" aria-hidden="true" />
          Sign-in preview
        </Link>
        <Link href="/about" className={buttonVariants({ variant: 'ghost' })}>
          <Plus className="size-4" aria-hidden="true" />
          Learn about the roadmap
        </Link>
      </div>
    </Container>
  );
}
