import { ClipboardList, MessageSquare, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  SectionHeading,
} from '@kuroha/ui';

import { FeedbackForm } from '@/components/feedback-form';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Beta feedback',
  description:
    'Report a defect, usability problem, accessibility barrier, or performance issue during the KUROHA beta.',
  path: '/feedback',
});

const expectations = [
  {
    icon: MessageSquare,
    title: 'Written by people',
    description:
      'Every report is read by a maintainer. Automated checks help, but they do not replace a person triaging the queue.',
  },
  {
    icon: ClipboardList,
    title: 'Tracked to a decision',
    description:
      'Reports move through open, triaged, resolved, and dismissed states. Security and data-loss reports are handled before cosmetic issues.',
  },
  {
    icon: ShieldCheck,
    title: 'Safe to send',
    description:
      'Feedback is stored with your account so maintainers can ask a follow-up question. Do not include passwords, tokens, or private data about other people.',
  },
];

export default function FeedbackPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Beta"
        title="Tell us what needs fixing"
        description="The beta exists to find defects before a wider launch. Report anything that broke, confused you, excluded you, or felt slow."
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <FeedbackForm defaultPagePath="/feedback" />

        <section aria-labelledby="feedback-expectations">
          <h2 id="feedback-expectations" className="font-display text-xl font-semibold text-text">
            What happens next
          </h2>
          <div className="mt-4 space-y-4">
            {expectations.map((item) => (
              <Card key={item.title}>
                <CardHeader>
                  <item.icon className="size-5 text-accent-text" aria-hidden="true" />
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-sm text-text-muted">
            For account recovery, use the{' '}
            <Link
              href="/forgot-password"
              className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              password recovery flow
            </Link>
            . Do not send credentials through this form.
          </p>
        </section>
      </div>
    </Container>
  );
}
