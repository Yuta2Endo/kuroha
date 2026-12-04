'use client';

import { MessageSquare, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';

import type { DiscussionForum, DiscussionPost, DiscussionThread } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent, Input, Textarea } from '@kuroha/ui';

import { authClient } from '@/lib/auth-client';
import {
  createDiscussionPost,
  createDiscussionThread,
  getPublicDiscussions,
  reportContent,
} from '@/lib/community-api';

const REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'abuse', label: 'Abuse' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'off_topic', label: 'Off topic' },
  { value: 'other', label: 'Other' },
];

function formatDate(value: string): string {
  return new Date(value).toISOString().slice(0, 10);
}

function ReportForm({
  wikiId,
  targetType,
  targetId,
  onReported,
}: {
  wikiId: string;
  targetType: 'thread' | 'post';
  targetId: string;
  onReported: (message: string) => void;
}) {
  const id = useId();
  const [reasonCode, setReasonCode] = useState('spam');
  const [reasonText, setReasonText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await reportContent({ wikiId, targetType, targetId, reasonCode, reasonText });
      setReasonText('');
      onReported('Report submitted. Moderators will review it.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The report could not be submitted.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer rounded-sm text-text-muted underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        Report
      </summary>
      <div className="mt-3 space-y-3 rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
        <div>
          <label htmlFor={`${id}-reason`} className="text-sm font-medium text-text">
            Reason
          </label>
          <select
            id={`${id}-reason`}
            value={reasonCode}
            onChange={(event) => setReasonCode(event.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </select>
        </div>
        <Textarea
          label="Details (optional)"
          value={reasonText}
          onChange={(event) => setReasonText(event.target.value)}
          maxLength={1000}
          className="min-h-16"
        />
        {error ? <Alert variant="danger">{error}</Alert> : null}
        <Button size="sm" variant="secondary" onClick={() => void submit()} isLoading={busy}>
          Submit report
        </Button>
      </div>
    </details>
  );
}

function ReplyForm({
  wikiId,
  threadId,
  onReplied,
}: {
  wikiId: string;
  threadId: string;
  onReplied: (message: string) => void;
}) {
  const id = useId();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await createDiscussionPost(wikiId, threadId, body);
      setBody('');
      onReplied('Reply posted.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The reply could not be posted.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <Textarea
        id={`${id}-reply`}
        label="Reply"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        maxLength={20000}
        className="min-h-24"
        required
      />
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <Button
        className="mt-3"
        size="sm"
        onClick={() => void submit()}
        isLoading={busy}
        disabled={body.trim().length === 0}
      >
        Post reply
      </Button>
    </div>
  );
}

function PostItem({
  post,
  wikiId,
  signedIn,
  onChanged,
}: {
  post: DiscussionPost;
  wikiId: string;
  signedIn: boolean;
  onChanged: (message: string) => void;
}) {
  return (
    <li className="rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-text">{post.authorName}</p>
        <time className="text-xs text-text-subtle" dateTime={post.createdAt}>
          {formatDate(post.createdAt)}
        </time>
      </div>
      <div
        className="wiki-prose mt-2 text-sm"
        // API renders and sanitizes every discussion body before it reaches the client.
        dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
      />
      {signedIn ? (
        <ReportForm wikiId={wikiId} targetType="post" targetId={post.id} onReported={onChanged} />
      ) : null}
    </li>
  );
}

export function TalkForum({
  wikiId,
  wikiSlug,
  pageId,
  pageSlug,
  initialForum,
}: {
  wikiId: string;
  wikiSlug: string;
  pageId: string;
  pageSlug: string;
  initialForum: DiscussionForum;
}) {
  const { data: session } = authClient.useSession();
  const [forum, setForum] = useState(initialForum);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const signedIn = Boolean(session?.user);
  const formId = useId();

  async function refresh() {
    setForum(await getPublicDiscussions(wikiSlug, pageSlug));
  }

  async function submitThread() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createDiscussionThread(wikiId, { pageId, title, body });
      setTitle('');
      setBody('');
      setNotice('Thread created.');
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The thread could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function handleChanged(message: string) {
    setNotice(message);
    setError(null);
    try {
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Discussions could not be refreshed.');
    }
  }

  if (!forum.settings.discussionsEnabled) {
    return (
      <Alert variant="info">
        Discussions are disabled for this Wiki. Public articles remain readable.
      </Alert>
    );
  }

  return (
    <div className="space-y-8">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-text">
            <MessageSquare className="size-5" aria-hidden="true" />
            Start a discussion
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Wiki members can start threads and reply. Public visitors can read visible discussions.
          </p>
          {!signedIn ? (
            <p className="mt-4 text-sm">
              <Link
                href={`/login?next=${encodeURIComponent(`/w/${wikiSlug}/talk/${pageSlug}`)}`}
                className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Sign in
              </Link>{' '}
              to participate.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <Input
                id={`${formId}-title`}
                label="Thread title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                required
              />
              <Textarea
                id={`${formId}-body`}
                label="Opening message"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={20000}
                className="min-h-28"
                required
              />
              <Button
                onClick={() => void submitThread()}
                isLoading={busy}
                disabled={title.trim().length === 0 || body.trim().length === 0}
              >
                Create thread
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="talk-threads">
        <h2 id="talk-threads" className="font-display text-2xl font-semibold text-text">
          Discussions <span className="text-text-subtle">({forum.threads.length})</span>
        </h2>
        {forum.threads.length === 0 ? (
          <p className="mt-3 text-sm text-text-muted">
            No discussions yet. Start the first thread above.
          </p>
        ) : (
          <ul className="mt-4 space-y-5">
            {forum.threads.map((thread) => (
              <li key={thread.id}>
                <Card>
                  <CardContent className="p-5 sm:p-6">
                    <ThreadHeader
                      thread={thread}
                      wikiId={wikiId}
                      signedIn={signedIn}
                      onChanged={handleChanged}
                    />
                    <div
                      className="wiki-prose mt-4"
                      // API renders and sanitizes every discussion body before it reaches the client.
                      dangerouslySetInnerHTML={{ __html: thread.bodyHtml }}
                    />
                    {thread.posts.length > 0 ? (
                      <ul className="mt-5 space-y-3" aria-label={`Replies to ${thread.title}`}>
                        {thread.posts.map((post) => (
                          <PostItem
                            key={post.id}
                            post={post}
                            wikiId={wikiId}
                            signedIn={signedIn}
                            onChanged={handleChanged}
                          />
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4 text-sm text-text-muted">No replies yet.</p>
                    )}
                    {signedIn && thread.status === 'visible' ? (
                      <ReplyForm wikiId={wikiId} threadId={thread.id} onReplied={handleChanged} />
                    ) : null}
                    {thread.status === 'locked' ? (
                      <p className="mt-4 flex items-center gap-2 text-sm text-text-muted">
                        <ShieldAlert className="size-4" aria-hidden="true" />
                        This thread is locked. New replies are disabled.
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ThreadHeader({
  thread,
  wikiId,
  signedIn,
  onChanged,
}: {
  thread: DiscussionThread;
  wikiId: string;
  signedIn: boolean;
  onChanged: (message: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-xl font-semibold text-text">{thread.title}</h3>
          {thread.pinned ? <Badge variant="accent">Pinned</Badge> : null}
          {thread.status === 'locked' ? <Badge variant="warning">Locked</Badge> : null}
        </div>
        <p className="mt-1 text-xs text-text-subtle">
          {thread.authorName} · {formatDate(thread.createdAt)} · {thread.postCount}{' '}
          {thread.postCount === 1 ? 'reply' : 'replies'}
        </p>
      </div>
      {signedIn ? (
        <ReportForm
          wikiId={wikiId}
          targetType="thread"
          targetId={thread.id}
          onReported={onChanged}
        />
      ) : null}
    </div>
  );
}
