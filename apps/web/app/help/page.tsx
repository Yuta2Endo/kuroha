import { CircleHelp, Compass, Keyboard, Search, ShieldCheck } from 'lucide-react';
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
  title: 'Help',
  description:
    'What works in the KUROHA preview, what is intentionally unavailable, and how to navigate the portal.',
  path: '/help',
});

const available = [
  {
    icon: Compass,
    title: 'Browse the portal',
    description:
      'Discover, wikis, categories, community, about, and legal pages are available as a responsive shell.',
  },
  {
    icon: Search,
    title: 'Try sample search',
    description:
      'Search runs over clearly marked sample content. It does not query a production index or tenant data.',
  },
  {
    icon: Keyboard,
    title: 'Use the keyboard',
    description:
      'Navigation, search, theme controls, and the mobile menu support keyboard use and visible focus.',
  },
  {
    icon: ShieldCheck,
    title: 'Inspect the boundaries',
    description:
      'The preview avoids accounts, write operations, tenant data, and fabricated production metrics.',
  },
];

const faqs = [
  {
    question: 'Can I create an account or a wiki?',
    answer:
      'Not yet. Identity, sessions, tenancy, and write paths are later stages. The create and sign-in pages explain what is missing rather than showing forms that cannot work.',
  },
  {
    question: 'Is the content real?',
    answer:
      'No. Wikis, articles, categories, and community activity are sample fixtures shown only in development or explicitly enabled demo mode. The preview banner marks them.',
  },
  {
    question: 'Does search respect private wikis?',
    answer:
      'Search is not connected. When it is, authorization and visibility filtering must happen before results are returned; the search index must never be the source of authorization.',
  },
  {
    question: 'Why is the site marked noindex?',
    answer:
      'The preview is not a production product and contains sample content. Search engine indexing will be enabled only after public data, legal review, and launch checks are complete.',
  },
];

export default async function HelpPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Помощь' : 'Help'}
          title={ru ? 'Подсказки по этому превью' : 'Guidance for this preview'}
          description={ru ? 'Короткая карта того, что работает сейчас, что намеренно недоступно и куда движется продукт.' : 'A short map of what works now, what is intentionally unavailable, and where the product is going.'}
      />

      <section aria-labelledby="help-available" className="mt-10">
        <h2 id="help-available" className="font-display text-2xl font-semibold text-text">
          Available now
        </h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {available.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardHeader>
                  <Icon className="size-5 text-accent-text" aria-hidden="true" />
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="help-faq" className="mt-12 max-w-3xl">
        <h2 id="help-faq" className="font-display text-2xl font-semibold text-text">
          Common questions
        </h2>
        <div className="mt-5 space-y-3">
          {faqs.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-[var(--radius-card)] border border-border bg-surface-1 p-5 open:border-border-strong"
            >
              <summary className="cursor-pointer list-none rounded-sm font-medium text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <span className="flex items-center justify-between gap-4">
                  {faq.question}
                  <CircleHelp
                    className="size-4 shrink-0 text-text-subtle transition-transform group-open:rotate-45"
                    aria-hidden="true"
                  />
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-10 max-w-3xl space-y-6">
        <Alert variant="info">
          Support contact, documentation search, and contributor guides will be added with the
          features they describe. This page does not promise a live support channel.
        </Alert>
        <div className="flex flex-wrap gap-3">
          <Link href="/discover" className={buttonVariants()}>
            Explore the preview
          </Link>
          <Link href="/about" className={buttonVariants({ variant: 'secondary' })}>
            About KUROHA
          </Link>
        </div>
      </div>
    </Container>
  );
}
