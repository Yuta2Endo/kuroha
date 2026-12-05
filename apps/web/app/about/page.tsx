import { Globe2, Library, ShieldCheck, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Alert,
  buttonVariants,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  SectionHeading,
} from '@kuroha/ui';

import { createPageMetadata } from '@/lib/metadata';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'About',
  description:
    'KUROHA is a network of independent, community-maintained wikis with shared infrastructure and durable public records.',
  path: '/about',
});

const principles = [
  {
    icon: Library,
    title: 'Independent by design',
    description:
      'Each wiki keeps its own identity, editorial voice, roles, and moderation policy. Shared infrastructure should not flatten local culture.',
  },
  {
    icon: ShieldCheck,
    title: 'Boundaries before features',
    description:
      'Tenant context comes from a verified host, never from a client-supplied ID. Visibility and authorization are enforced at the data boundary.',
  },
  {
    icon: Users,
    title: 'Built for contributors',
    description:
      'Review workflows, revisions, attribution, and moderation are treated as core product surfaces, not afterthoughts.',
  },
  {
    icon: Globe2,
    title: 'Public knowledge, durable record',
    description:
      'Public pages should be readable, linkable, and archivable. Private work stays private until a community chooses to publish it.',
  },
];

export default async function AboutPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'О проекте' : 'About'}
          title={ru ? 'Спокойная модель общего знания' : 'A calmer model for shared knowledge'}
          description={ru ? 'KUROHA — сеть независимых вики: разные сообщества, общая инфраструктура и долговечная публичная запись.' : 'KUROHA is designed as a network of independent wikis: distinct communities, shared infrastructure, and durable public records.'}
      />

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {principles.map((principle) => {
          const Icon = principle.icon;
          return (
            <Card key={principle.title}>
              <CardHeader>
                <Icon className="size-6 text-accent-text" aria-hidden="true" />
                <CardTitle className="text-base">{principle.title}</CardTitle>
                <CardDescription>{principle.description}</CardDescription>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <div className="mt-12 max-w-3xl space-y-6">
        <Alert variant="info">
          This is a preview of the portal experience. Accounts, wiki creation, content publishing,
          search, and tenant routing are not connected yet. Nothing on this site is a live
          production community.
        </Alert>

        <div className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">What comes next</h2>
          <p className="text-base leading-relaxed text-text-muted">
            The next approved stages add identity and sessions, tenant and domain resolution, wiki
            workspaces, a content engine with revisions, media and search, and community moderation.
            Each stage has its own gate and security review.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href="/discover" className={buttonVariants()}>
            Explore the preview
          </Link>
          <Link href="/help" className={buttonVariants({ variant: 'secondary' })}>
            Read the help center
          </Link>
        </div>
      </div>
    </Container>
  );
}
