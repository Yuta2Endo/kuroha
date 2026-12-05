import {
  ArrowRight,
  Clock3,
  Compass,
  Library,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Alert,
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

import { ArticleRow } from '@/components/article-row';
import { CategoryPill } from '@/components/category-pill';
import { DemoBanner } from '@/components/demo-banner';
import { Hero } from '@/components/hero';
import { WikiCard } from '@/components/wiki-card';
import { createPageMetadata } from '@/lib/metadata';
import { getLocale } from '@/lib/locale';
import {
  getFeaturedWikis,
  getPortalData,
  getRecentArticles,
  getTrendingArticles,
} from '@/lib/portal-data';

export const metadata: Metadata = createPageMetadata({
  title: 'Knowledge Without Boundaries.',
  description:
    'KUROHA is a network of independent, community-maintained wikis for knowledge that deserves a home.',
  path: '/',
});

export default async function HomePage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const data = getPortalData();
  const featuredWikis = getFeaturedWikis(data);
  const trendingArticles = getTrendingArticles(data);
  const recentArticles = getRecentArticles(data);

  return (
    <>
      <DemoBanner />
      <Hero locale={locale} />

      <Container className="space-y-20 py-16 sm:py-20">
        {!data.demo ? (
          <Alert variant="info">
            Portal content is not connected in this build. The layout and empty states are ready for
            the public data layer.
          </Alert>
        ) : null}

        <section aria-labelledby="featured-wikis">
          <SectionHeading
            id="featured-wikis"
            eyebrow="Featured"
            title="Independent wikis worth exploring"
            description="A sample of the kinds of communities KUROHA is designed to host."
            action={
              featuredWikis.length > 0 ? (
                <Link href="/wikis" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                  View all wikis
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ) : undefined
            }
          />
          {featuredWikis.length > 0 ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featuredWikis.map((wiki) => (
                <WikiCard key={wiki.slug} wiki={wiki} />
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState
                icon={<Library className="size-8" aria-hidden="true" />}
                title="No public wikis yet"
                description="Featured wikis will appear here once public discovery is connected."
                action={
                  <Link href="/about" className={buttonVariants({ variant: 'secondary' })}>
                    Learn about KUROHA
                  </Link>
                }
              />
            </div>
          )}
        </section>

        <section aria-labelledby="explore-categories">
          <SectionHeading
            id="explore-categories"
            eyebrow="Explore"
            title="Find a subject that pulls you in"
            description="Browse sample categories, then follow the links into a wiki when they are connected."
            action={
              data.categories.length > 0 ? (
                <Link
                  href="/categories"
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  <Compass className="size-4" aria-hidden="true" />
                  All categories
                </Link>
              ) : undefined
            }
          />
          {data.categories.length > 0 ? (
            <div className="mt-8 flex flex-wrap gap-3">
              {data.categories.map((category) => (
                <CategoryPill key={category.slug} category={category} />
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState
                icon={<Compass className="size-8" aria-hidden="true" />}
                title="Categories are not available yet"
                description="Subject browsing will return when public content is connected."
              />
            </div>
          )}
        </section>

        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <section aria-labelledby="trending-articles">
            <SectionHeading
              id="trending-articles"
              eyebrow="Trending"
              title="What readers are exploring"
              description="Sample articles with transparent, non-personalized ordering."
            />
            <div className="mt-6">
              {trendingArticles.length > 0 ? (
                trendingArticles.map((article) => (
                  <ArticleRow key={article.slug} article={article} />
                ))
              ) : (
                <EmptyState
                  icon={<TrendingUp className="size-8" aria-hidden="true" />}
                  title="No trending articles yet"
                  description="Trending placements require transparent ranking signals and public content."
                />
              )}
            </div>
          </section>

          <section aria-labelledby="recent-articles">
            <SectionHeading
              id="recent-articles"
              eyebrow="Recently updated"
              title="Fresh from the community"
              description="Sample updates from public wikis."
            />
            <div className="mt-6">
              {recentArticles.length > 0 ? (
                recentArticles.map((article) => <ArticleRow key={article.slug} article={article} />)
              ) : (
                <EmptyState
                  icon={<Clock3 className="size-8" aria-hidden="true" />}
                  title="No recent updates yet"
                  description="Recent public changes will appear here when the content layer is connected."
                />
              )}
            </div>
          </section>
        </div>

        <section aria-labelledby="community-highlights">
          <SectionHeading
            id="community-highlights"
            eyebrow="Community"
            title="People making knowledge last"
            description="Sample activities that show how contributors can collaborate."
            action={
              data.highlights.length > 0 ? (
                <Link
                  href="/community"
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  <Users className="size-4" aria-hidden="true" />
                  Visit community
                </Link>
              ) : undefined
            }
          />
          {data.highlights.length > 0 ? (
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {data.highlights.map((highlight) => (
                <Card key={highlight.title}>
                  <CardHeader>
                    <Badge variant="neutral">{highlight.meta}</Badge>
                    <CardTitle className="text-base">{highlight.title}</CardTitle>
                    <CardDescription>{highlight.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <Link
                      href={highlight.href}
                      className="rounded-sm text-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      Read more
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState
                icon={<Users className="size-8" aria-hidden="true" />}
                title="Community activity is not available yet"
                description="Public community highlights will appear after identity and moderation are connected."
              />
            </div>
          )}
        </section>

        <section
          aria-labelledby="create-wiki-cta"
          className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface-1"
        >
          <div className="grid gap-6 p-8 sm:p-10 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div className="space-y-3">
              <Badge variant="accent">
                <Sparkles className="mr-1 size-3.5" aria-hidden="true" />
                Start a wiki
              </Badge>
              <h2
                id="create-wiki-cta"
                className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl"
              >
                Bring a knowledge community home.
              </h2>
              <p className="max-w-xl text-base text-text-muted">
                Independent spaces, clear roles, and an editorial workflow designed for people who
                care about the record they leave behind.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link href="/create" className={buttonVariants({ size: 'lg' })}>
                Create a Wiki
                <Plus className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/about" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                Learn more
              </Link>
            </div>
          </div>
        </section>
      </Container>
    </>
  );
}
