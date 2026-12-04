'use client';

import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { ModerationActionType, ModerationQueue } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent, Textarea } from '@kuroha/ui';

import { applyModerationAction, getModerationQueue } from '@/lib/community-api';
import { listMyWikis } from '@/lib/wiki-api';

const ACTIONS = [
  { value: 'hide_thread', label: 'Hide thread', target: 'thread' },
  { value: 'restore_thread', label: 'Restore thread', target: 'thread' },
  { value: 'lock_thread', label: 'Lock thread', target: 'thread' },
  { value: 'unlock_thread', label: 'Unlock thread', target: 'thread' },
  { value: 'hide_post', label: 'Hide post', target: 'post' },
  { value: 'restore_post', label: 'Restore post', target: 'post' },
  { value: 'resolve_report', label: 'Resolve report', target: 'report' },
  { value: 'dismiss_report', label: 'Dismiss report', target: 'report' },
  { value: 'escalate_report', label: 'Escalate report', target: 'report' },
] as const;

const REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'abuse', label: 'Abuse' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'off_topic', label: 'Off topic' },
  { value: 'policy', label: 'Policy' },
  { value: 'other', label: 'Other' },
];

function formatDate(value: string): string {
  return new Date(value).toISOString().slice(0, 10);
}

export function ModerationQueue({ slug }: { slug: string }) {
  const [wikiId, setWikiId] = useState<string | null>(null);
  const [queue, setQueue] = useState<ModerationQueue | null>(null);
  const [status, setStatus] = useState<string>('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyReport, setBusyReport] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const wikis = await listMyWikis();
        const wiki = wikis.find((candidate) => candidate.slug === slug);
        if (!wiki) {
          throw new Error('You do not have access to this Wiki.');
        }
        if (cancelled) {
          return;
        }
        setWikiId(wiki.id);
        const nextQueue = await getModerationQueue(wiki.id, status === 'all' ? undefined : status);
        if (!cancelled) {
          setQueue(nextQueue);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error ? caught.message : 'The moderation queue could not load.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, status]);

  async function refresh() {
    if (!wikiId) {
      return;
    }
    setQueue(await getModerationQueue(wikiId, status === 'all' ? undefined : status));
  }

  async function act(reportId: string, action: string, reasonCode: string, reasonText: string) {
    if (!wikiId) {
      return;
    }
    setBusyReport(reportId);
    setError(null);
    setNotice(null);
    try {
      await applyModerationAction(wikiId, reportId, {
        action: action as ModerationActionType,
        reasonCode,
        reasonText,
      });
      setNotice('Moderation action recorded in the audit log.');
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The moderation action failed.');
    } finally {
      setBusyReport(null);
    }
  }

  if (loading && !queue) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6" aria-busy="true" aria-live="polite">
          <p className="text-sm text-text-muted">Loading the moderation queue.</p>
          <div className="h-24 animate-pulse rounded-[var(--radius-control)] bg-surface-2" />
        </CardContent>
      </Card>
    );
  }

  if (error && !queue) {
    return <Alert variant="danger">{error}</Alert>;
  }

  return (
    <div className="space-y-6">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter reports">
        {['open', 'escalated', 'resolved', 'dismissed', 'all'].map((value) => (
          <Button
            key={value}
            size="sm"
            variant={status === value ? 'primary' : 'secondary'}
            aria-pressed={status === value}
            onClick={() => setStatus(value)}
          >
            {value.charAt(0).toUpperCase() + value.slice(1)}
          </Button>
        ))}
        <span className="ml-auto text-sm text-text-muted">
          {queue ? `${queue.openCount} open · ${queue.escalatedCount} escalated` : null}
        </span>
      </div>

      {queue && queue.reports.length === 0 ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-sm text-text-muted">
            <ShieldCheck className="size-5" aria-hidden="true" />
            No reports in this view.
          </CardContent>
        </Card>
      ) : null}

      <ul className="space-y-4">
        {queue?.reports.map((report) => (
          <li key={report.id}>
            <Card>
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          report.status === 'open'
                            ? 'warning'
                            : report.status === 'escalated'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {report.status}
                      </Badge>
                      <Badge variant="neutral">{report.targetType}</Badge>
                    </div>
                    <p className="mt-2 font-medium text-text">{report.targetPreview}</p>
                    <p className="mt-1 text-sm text-text-muted">
                      Reported by {report.reporterName} for {report.reasonCode} on{' '}
                      {formatDate(report.createdAt)}
                    </p>
                    {report.reasonText ? (
                      <p className="mt-2 rounded-[var(--radius-control)] bg-surface-2 p-3 text-sm text-text">
                        {report.reasonText}
                      </p>
                    ) : null}
                  </div>
                </div>

                {report.status === 'open' || report.status === 'escalated' ? (
                  <ReportActionForm
                    reportId={report.id}
                    targetType={report.targetType}
                    busy={busyReport === report.id}
                    onAct={act}
                  />
                ) : null}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReportActionForm({
  reportId,
  targetType,
  busy,
  onAct,
}: {
  reportId: string;
  targetType: 'thread' | 'post' | 'page';
  busy: boolean;
  onAct: (
    reportId: string,
    action: string,
    reasonCode: string,
    reasonText: string,
  ) => Promise<void>;
}) {
  const available = ACTIONS.filter(
    (action) => action.target === 'report' || action.target === targetType,
  );
  const [action, setAction] = useState(available[0]?.value ?? 'resolve_report');
  const [reasonCode, setReasonCode] = useState('policy');
  const [reasonText, setReasonText] = useState('');
  const id = `report-${reportId}`;

  return (
    <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
      <div>
        <label htmlFor={`${id}-action`} className="text-sm font-medium text-text">
          Action
        </label>
        <select
          id={`${id}-action`}
          value={action}
          onChange={(event) => setAction(event.target.value as typeof action)}
          className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {available.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-reason`} className="text-sm font-medium text-text">
          Reason code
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
      <div className="sm:col-span-2">
        <Textarea
          label="Moderator note (optional)"
          value={reasonText}
          onChange={(event) => setReasonText(event.target.value)}
          maxLength={1000}
          className="min-h-16"
        />
      </div>
      <div className="self-end">
        <Button
          isLoading={busy}
          onClick={() => void onAct(reportId, action, reasonCode, reasonText)}
        >
          Apply action
        </Button>
      </div>
    </div>
  );
}
