import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Container } from '@kuroha/ui';

import { TalkForum } from '@/components/wiki/talk-forum';
import { WikiThemeShell } from '@/components/wiki/wiki-theme-shell';
import { getPublicDiscussions } from '@/lib/community-api';
import { createPageMetadata } from '@/lib/metadata';
import { getPublicPage, getPublicWiki } from '@/lib/wiki-api';

type TalkPageProps = {
  params: Promise<{ slug: string; pageSlug: string }>;
};

export async function generateMetadata({ params }: TalkPageProps): Promise<Metadata> {
  const { slug, pageSlug } = await params;
  return createPageMetadata({
    title: `Talk: ${pageSlug}`,
    description: `Community discussion for ${pageSlug} in the ${slug} Wiki.`,
    path: `/w/${slug}/talk/${pageSlug}`,
  });
}

export default async function TalkPage({ params }: TalkPageProps) {
  const { slug, pageSlug } = await params;
  const [wiki, page] = await Promise.all([getPublicWiki(slug), getPublicPage(slug, pageSlug)]);
  if (!wiki || !page) {
    notFound();
  }
  const forum = await getPublicDiscussions(slug, pageSlug);

  return (
    <WikiThemeShell theme={wiki.theme}>
      <Container className="py-12 sm:py-16">
        <p className="text-sm text-text-muted">
          <Link
            href={`/w/${slug}`}
            className="rounded-sm underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {wiki.name}
          </Link>{' '}
          /{' '}
          <Link
            href={`/w/${slug}/wiki/${pageSlug}`}
            className="rounded-sm underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {page.title}
          </Link>{' '}
          / Talk
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-text">
          Talk: {page.title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-muted">
          Discuss improvements, sources, and open questions about this article. Reports go to this
          Wiki&apos;s moderators.
        </p>
        <div className="mt-8">
          <TalkForum
            wikiId={wiki.id}
            wikiSlug={slug}
            pageId={page.id}
            pageSlug={pageSlug}
            initialForum={forum}
          />
        </div>
      </Container>
    </WikiThemeShell>
  );
}
