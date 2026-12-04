'use client';

import { Send } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { FEEDBACK_CATEGORIES, type FeedbackCategory } from '@kuroha/contracts';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '@kuroha/ui';

import { submitFeedback } from '@/lib/feedback-api';
import { WikiApiError } from '@/lib/wiki-api';

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  bug: 'Something is broken',
  usability: 'Hard to use',
  accessibility: 'Accessibility barrier',
  performance: 'Slow or unresponsive',
  content: 'Content or editorial issue',
  other: 'Something else',
};

const MAX_MESSAGE = 4000;

export function FeedbackForm({ defaultPagePath = '' }: { defaultPagePath?: string }) {
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [message, setMessage] = useState('');
  const [pagePath, setPagePath] = useState(defaultPagePath);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitted(false);
    setSignedOut(false);

    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setError('Please describe the issue in at least 10 characters.');
      return;
    }

    setBusy(true);
    try {
      await submitFeedback({
        category,
        message: trimmed,
        pagePath: pagePath.trim() || undefined,
      });
      setSubmitted(true);
      setMessage('');
    } catch (caught) {
      if (caught instanceof WikiApiError && caught.status === 401) {
        setSignedOut(true);
        return;
      }
      if (caught instanceof WikiApiError && caught.status === 429) {
        setError('You have sent several reports recently. Please try again later.');
        return;
      }
      setError(caught instanceof Error ? caught.message : 'The report could not be sent.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Send beta feedback</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="feedback-category" className="mb-1 block text-sm font-medium text-text">
              What kind of feedback is this?
            </label>
            <select
              id="feedback-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as FeedbackCategory)}
              className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {FEEDBACK_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Textarea
              id="feedback-message"
              label="Describe the issue"
              hint={`${message.length} / ${MAX_MESSAGE} characters. Do not include passwords or personal data about other people.`}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={6}
              maxLength={MAX_MESSAGE}
              required
              placeholder="What happened, what you expected, and what you were trying to do."
            />
          </div>

          <div>
            <Input
              id="feedback-page"
              label="Page (optional)"
              hint="The path of the page you were on. It is filled in automatically but you can change it."
              value={pagePath}
              onChange={(event) => setPagePath(event.target.value)}
              maxLength={500}
              placeholder="/w/example/pages/new"
            />
          </div>

          {signedOut ? (
            <Alert variant="warning">
              Sign in to send feedback.{' '}
              <Link
                href="/login?next=/feedback"
                className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Go to sign in
              </Link>
            </Alert>
          ) : null}

          {error ? <Alert variant="danger">{error}</Alert> : null}

          {submitted ? (
            <Alert variant="success">
              Thank you. Your report is in the beta triage queue and will be reviewed by the
              maintainers.
            </Alert>
          ) : null}

          <Button
            type="submit"
            isLoading={busy}
            leftIcon={<Send className="size-4" aria-hidden="true" />}
          >
            Send feedback
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
