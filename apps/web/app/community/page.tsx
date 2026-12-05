import { ArrowRight, HeartHandshake, MessageSquare, ShieldCheck, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  EmptyState,
  SectionHeading,
} from '@kuroha/ui';

import { DemoBanner } from '@/components/demo-banner';
import { createPageMetadata } from '@/lib/metadata';
import { getPortalData } from '@/lib/portal-data';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'Community',
  description:
    'How contributors, editors, and moderators build durable independent knowledge spaces on KUROHA.',
  path: '/community',
});

const communityPrinciples = [
  {
    icon: ShieldCheck,
    title: 'Clear governance',
    description:
      'Every wiki defines who can review, publish, moderate, and change its policies. Platform rules set the floor, not the whole culture.',
  },
  {
    icon: MessageSquare,
    title: 'Deliberate discussion',
    description:
      'Talk pages and moderation queues are designed for context, not engagement metrics. Decisions should be explainable to newcomers.',
  },
  {
    icon: HeartHandshake,
    title: 'Healthy contribution',
    description:
      'Roles, invitations, and review workflows help communities welcome contributors without hiding responsibility.',
  },
];

export default async function CommunityPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const data = getPortalData();

  return (
    <>
      <DemoBanner />
      <Container className="py-16 sm:py-20">
        <SectionHeading
          as="h1"
          eyebrow={ru ? 'Сообщество' : 'Community'}
          title={ru ? 'Знание — коллективная работа' : 'Knowledge is a collective effort'}
          description={ru ? 'KUROHA создан для сообществ, которым важны долговечные записи, продуманное управление и спокойный темп сотрудничества.' : 'KUROHA is designed for communities that want durable public records, thoughtful governance, and a calmer pace of collaboration.'}
        />

        <section aria-labelledby="community-principles" className="mt-12">
          <h2 id="community-principles" className="font-display text-2xl font-semibold text-text">
            How community works
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {communityPrinciples.map((principle) => {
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
        </section>

        <section aria-labelledby="community-highlights" className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="community-highlights"
                className="font-display text-2xl font-semibold text-text"
              >
                Sample community activity
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Illustrative only. No events, projects, or discussions are live in this preview.
              </p>
            </div>
            <Badge variant="warning">Preview data</Badge>
          </div>

          {data.highlights.length > 0 ? (
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {data.highlights.map((highlight) => (
                <Card key={highlight.id} id={highlight.id} className="scroll-mt-24">
                  <CardHeader>
                    <Badge variant="neutral">{highlight.meta}</Badge>
                    <CardTitle className="text-base">{highlight.title}</CardTitle>
                    <CardDescription>{highlight.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <Link
                      href="/help"
                      className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      How participation works
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                icon={<Users className="size-8" aria-hidden="true" />}
                title={ru ? 'Активность сообщества ещё не подключена' : 'Community activity is not connected yet'}
                description={ru ? 'События, проекты и обсуждения появятся после подключения identity и модерации.' : 'Events, projects, and discussions will appear after identity and moderation are implemented.'}
              />
            </div>
          )}
        </section>

        <section
          aria-labelledby="community-cta"
          className="mt-14 rounded-[var(--radius-card)] border border-border bg-surface-1 p-8 sm:p-10"
        >
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div>
              <h2
                id="community-cta"
                className="font-display text-2xl font-semibold text-text sm:text-3xl"
              >
                Start with a purpose, not a platform.
              </h2>
              <p className="mt-2 max-w-xl text-base text-text-muted">
                Wiki creation is not open in this preview. The next stages add accounts, tenancy,
                and governance before any write path is exposed.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link href="/create" className={buttonVariants({ size: 'lg' })}>
                Creation details
              </Link>
              <Link href="/help" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                Help center
              </Link>
            </div>
          </div>
        </section>
      </Container>
    </>
  );
}
