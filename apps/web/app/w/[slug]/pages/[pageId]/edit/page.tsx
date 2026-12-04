import type { Metadata } from 'next';
import Link from 'next/link';

import { Container, SectionHeading } from '@kuroha/ui';

import { PageEditor } from '@/components/wiki/page-editor';
import { createPageMetadata } from '@/lib/metadata';

type PageProps = { params: Promise<{ slug: string; pageId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, pageId } = await params;
  return createPageMetadata({
    title: `Edit page · ${slug}`,
    description: 'Edit a Wiki article and create a new immutable revision.',
    path: `/w/${slug}/pages/${pageId}/edit`,
  });
}

export default async function EditWikiPage({ params }: PageProps) {
  const { slug, pageId } = await params;

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        as="h1"
        eyebrow="Content editor"
        title="Edit this page"
        description="Saving creates a new revision. The public article keeps its last published revision until you publish again."
      />
      <p className="mt-4 text-sm">
        <Link
          href={`/w/${slug}`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Back to the Wiki
        </Link>
      </p>
      <div className="mt-8">
        <PageEditor slug={slug} pageId={pageId} />
      </div>
    </Container>
  );
}
