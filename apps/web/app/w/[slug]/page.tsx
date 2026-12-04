import { BookOpen, Compass, Settings2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  Alert,
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Container,
  EmptyState,
} from '@kuroha/ui';

import { WikiThemeShell } from '@/components/wiki/wiki-theme-shell';
import { getPublicWiki } from '@/lib/wiki-api';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const wiki = await getPublicWiki(slug).catch(() => null);

  return {
    title: wiki ? `${wiki.name} · KUROHA` : 'Wiki not found · KUROHA',
    description: wiki?.description || 'A KUROHA independent Wiki.',
    robots: { index: false, follow: false },
  };
}

export default async function WikiHomePage({ params }: PageProps) {
  const { slug } = await params;
  const wiki = await getPublicWiki(slug);

  if (!wiki) {
    notFound();
  }

  return (
    <WikiThemeShell theme={wiki.theme}>
      <div className="border-b border-border bg-surface-1">
        <Container className="py-10 sm:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className="flex size-14 shrink-0 items-center justify-center rounded-[var(--radius-card)] text-xl font-semibold text-[var(--wiki-accent-contrast)]"
                style={{ backgroundColor: 'var(--wiki-accent)' }}
                aria-hidden="true"
              >
                {wiki.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--wiki-accent)]">
                  Independent Wiki
                </p>
                <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-text sm:text-4xl">
                  {wiki.name}
                </h1>
                <p className="mt-2 max-w-2xl text-base leading-relaxed text-text-muted">
                  {wiki.description || 'This Wiki is preparing its public introduction.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Active</Badge>
              <Badge variant={wiki.visibility === 'public' ? 'neutral' : 'warning'}>
                {wiki.visibility}
              </Badge>
            </div>
          </div>

          <nav aria-label="Wiki" className="mt-8 flex flex-wrap gap-2 border-t border-border pt-4">
            <Link
              href={`/w/${wiki.slug}`}
              aria-current="page"
              className="rounded-[var(--radius-control)] bg-[var(--wiki-accent-soft)] px-3 py-2 text-sm font-medium text-[var(--wiki-accent)]"
            >
              Overview
            </Link>
            <Link
              href={`/w/${wiki.slug}/settings`}
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <Settings2 className="size-4" aria-hidden="true" />
              Settings
            </Link>
          </nav>
        </Container>
      </div>

      <Container className="grid gap-8 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-8">
          <Alert variant="info">
            The Wiki workspace is connected. Article content, discussions, and media arrive in later
            approved stages; this page shows identity, navigation, visibility, and theme.
          </Alert>

          <section aria-labelledby="wiki-about">
            <h2 id="wiki-about" className="font-display text-xl font-semibold text-text">
              About this Wiki
            </h2>
            <Card className="mt-4">
              <CardContent className="space-y-3 p-6 text-sm leading-relaxed text-text-muted">
                <p>
                  {wiki.name} is an independent KUROHA Wiki. Its community will define the editorial
                  scope, roles, and public content.
                </p>
                <p>
                  Default locale: <span className="text-text">{wiki.defaultLocale}</span>.
                  Visibility: <span className="text-text">{wiki.visibility}</span>.
                </p>
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="wiki-recent">
            <h2 id="wiki-recent" className="font-display text-xl font-semibold text-text">
              Recent changes
            </h2>
            <div className="mt-4">
              <EmptyState
                icon={<BookOpen className="size-8" aria-hidden="true" />}
                title="No public activity yet"
                description="Recent changes will appear here after the content engine is enabled."
              />
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Wiki details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Slug</span>
                <span className="text-text">{wiki.slug}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Theme</span>
                <span className="capitalize text-text">{wiki.theme.accent}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Mode</span>
                <span className="capitalize text-text">{wiki.theme.colorMode}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contribute</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-text-muted">
              <p>Membership and editing are managed by this Wiki. Sign in to review your access.</p>
              <Link href="/login" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
                <Compass className="size-4" aria-hidden="true" />
                Sign in
              </Link>
            </CardContent>
          </Card>
        </aside>
      </Container>
    </WikiThemeShell>
  );
}
