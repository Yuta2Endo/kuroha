import { ArrowRight, Compass, Plus, Sparkles, Users } from 'lucide-react';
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
  SectionHeading,
} from '@kuroha/ui';

import { ArticleRow } from '@/components/article-row';
import { CategoryPill } from '@/components/category-pill';
import { DemoBanner } from '@/components/demo-banner';
import { Hero } from '@/components/hero';
import { WikiCard } from '@/components/wiki-card';
import {
  demoCategories,
  demoCommunityHighlights,
  demoFeaturedWikis,
  demoRecentArticles,
  demoTrendingArticles,
} from '@/lib/demo-data';

export default function HomePage() {
  return (
    <>
      <DemoBanner />
      <Hero />

      <Container className="space-y-20 py-16 sm:py-20">
        <section aria-labelledby="featured-wikis">
          <SectionHeading
            id="featured-wikis"
            eyebrow="Featured"
            title="Independent wikis worth exploring"
            description="A sample of the kinds of communities KUROHA is designed to host."
            action={
              <Link href="/wikis" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                View all wikis
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {demoFeaturedWikis.map((wiki) => (
              <WikiCard key={wiki.slug} wiki={wiki} />
            ))}
          </div>
        </section>

        <section aria-labelledby="explore-categories">
          <SectionHeading
            id="explore-categories"
            eyebrow="Explore"
            title="Find a subject that pulls you in"
            description="Browse sample categories, then follow the links into a wiki when they are connected."
            action={
              <Link href="/categories" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                <Compass className="size-4" aria-hidden="true" />
                All categories
              </Link>
            }
          />
          <div className="mt-8 flex flex-wrap gap-3">
            {demoCategories.map((category) => (
              <CategoryPill key={category.slug} category={category} />
            ))}
          </div>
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
              {demoTrendingArticles.map((article) => (
                <ArticleRow key={article.id} article={article} />
              ))}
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
              {demoRecentArticles.map((article) => (
                <ArticleRow key={article.id} article={article} />
              ))}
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
              <Link href="/community" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                <Users className="size-4" aria-hidden="true" />
                Visit community
              </Link>
            }
          />
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {demoCommunityHighlights.map((highlight) => (
              <Card key={highlight.title}>
                <CardHeader>
                  <Badge variant="neutral">{highlight.meta}</Badge>
                  <CardTitle className="text-base">{highlight.title}</CardTitle>
                  <CardDescription>{highlight.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-4">
                  <Link
                    href="/community"
                    className="rounded-sm text-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    Read more
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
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
