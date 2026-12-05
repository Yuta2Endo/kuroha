'use client';

/* eslint-disable jsx-a11y/label-has-associated-control */

import { useEffect, useState } from 'react';

import type {
  PlatformAuditAction,
  PlatformAuditEvent,
  PlatformAuditVerification,
} from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent } from '@kuroha/ui';

import {
  getPlatformAuditActions,
  listPlatformAudit,
  verifyPlatformAudit,
} from '@/lib/platform-api';

import {
  formatDateTime,
  Input,
  selectClassName,
  tableClassName,
  thClassName,
} from './platform-shared';

type AuditFilters = {
  action: string;
  actorUserId: string;
  wikiId: string;
  targetType: string;
  from: string;
  to: string;
  limit: string;
};

const EMPTY_FILTERS: AuditFilters = {
  action: '',
  actorUserId: '',
  wikiId: '',
  targetType: '',
  from: '',
  to: '',
  limit: '50',
};

export function AuditExplorer() {
  const [events, setEvents] = useState<PlatformAuditEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [actions, setActions] = useState<PlatformAuditAction[]>([]);
  const [verification, setVerification] = useState<PlatformAuditVerification | null>(null);
  const [action, setAction] = useState('');
  const [actorUserId, setActorUserId] = useState('');
  const [wikiId, setWikiId] = useState('');
  const [targetType, setTargetType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState('50');
  const [applied, setApplied] = useState<AuditFilters>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load(reset: boolean, filters: AuditFilters = applied) {
    setLoading(true);
    setError(null);
    try {
      const page = await listPlatformAudit({
        action: filters.action,
        actorUserId: filters.actorUserId,
        wikiId: filters.wikiId,
        targetType: filters.targetType,
        from: filters.from ? new Date(filters.from).toISOString() : undefined,
        to: filters.to ? new Date(filters.to).toISOString() : undefined,
        cursor: reset ? undefined : (cursor ?? undefined),
        limit: Number(filters.limit) || 50,
      });
      setEvents((current) => (reset ? page.events : [...current, ...page.events]));
      setCursor(page.nextCursor);
      setTotal(page.total);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Audit events could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  async function verify() {
    setError(null);
    try {
      const result = await verifyPlatformAudit();
      setVerification(result);
      setNotice(
        result.valid
          ? `Chain verified across ${result.events} events.`
          : `Chain broken at sequence ${result.brokenAtSequence ?? 'unknown'}.`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Verification failed.');
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(true);
    void getPlatformAuditActions()
      .then((result) => setActions(result.actions))
      .catch(() => undefined);
    void verifyPlatformAudit()
      .then(setVerification)
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    const next = { action, actorUserId, wikiId, targetType, from, to, limit };
    setApplied(next);
    void load(true, next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-text">Audit explorer</h2>
          <p className="mt-1 text-sm text-text-muted">
            The audit trail is append-only and hash-chained. Filters and pagination are read-only.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {verification ? (
            <Badge variant={verification.valid ? 'success' : 'danger'}>
              {verification.valid ? 'Chain valid' : `Broken at ${verification.brokenAtSequence}`}
            </Badge>
          ) : null}
          <Button variant="secondary" onClick={() => void verify()}>
            Verify chain
          </Button>
        </div>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant={verification?.valid ? 'success' : 'danger'}>{notice}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Action</span>
              <Input
                value={action}
                onChange={(event) => setAction(event.target.value)}
                list="audit-actions"
                placeholder="e.g. platform.tenant_suspended"
              />
              <datalist id="audit-actions">
                {actions.map((entry) => (
                  <option key={entry.action} value={entry.action} />
                ))}
              </datalist>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Actor user ID</span>
              <Input
                value={actorUserId}
                onChange={(event) => setActorUserId(event.target.value)}
                placeholder="UUID"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Tenant ID</span>
              <Input
                value={wikiId}
                onChange={(event) => setWikiId(event.target.value)}
                placeholder="UUID"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Target type</span>
              <Input
                value={targetType}
                onChange={(event) => setTargetType(event.target.value)}
                placeholder="wiki, page, support_grant…"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">From (local)</span>
              <Input
                type="datetime-local"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">To (local)</span>
              <Input
                type="datetime-local"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Page size</span>
              <select
                className={selectClassName}
                value={limit}
                onChange={(event) => setLimit(event.target.value)}
              >
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
                <option value="200">200</option>
              </select>
            </label>
            <div className="flex items-end">
              <Button type="submit" isLoading={loading}>
                Search audit
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className={tableClassName}>
              <thead>
                <tr>
                  <th className={thClassName}>Seq</th>
                  <th className={thClassName}>Time</th>
                  <th className={thClassName}>Action</th>
                  <th className={thClassName}>Actor</th>
                  <th className={thClassName}>Tenant</th>
                  <th className={thClassName}>Target</th>
                  <th className={thClassName}>Reason</th>
                  <th className={thClassName}>Hash</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id} className="border-b border-border align-top last:border-0">
                    <td className="px-3 py-2 font-mono text-xs">{event.sequence ?? '—'}</td>
                    <td className="px-3 py-2 text-text-muted">{formatDateTime(event.createdAt)}</td>
                    <td className="px-3 py-2">
                      <p className="font-mono text-xs">{event.action}</p>
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs text-text-muted">
                          Metadata
                        </summary>
                        <pre className="mt-1 max-w-xs overflow-x-auto rounded bg-surface-2 p-2 text-xs">
                          {JSON.stringify(event.metadataRedacted, null, 2)}
                        </pre>
                      </details>
                    </td>
                    <td className="px-3 py-2">
                      <p>{event.actorEmail ?? 'system'}</p>
                      {event.actorUserId ? (
                        <p className="font-mono text-[10px] text-text-muted">{event.actorUserId}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-text-muted">{event.wikiSlug ?? '—'}</td>
                    <td className="px-3 py-2 text-xs text-text-muted">
                      {event.targetType}:{event.targetId ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-text-muted">{event.reason ?? '—'}</td>
                    <td className="px-3 py-2 font-mono text-[10px] text-text-muted">
                      {event.eventHash ? `${event.eventHash.slice(0, 12)}…` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {events.length === 0 && !loading ? (
            <p className="p-6 text-sm text-text-muted">
              No audit events match the current filters.
            </p>
          ) : null}
          {loading ? <p className="p-6 text-sm text-text-muted">Loading audit events.</p> : null}
          {events.length > 0 || cursor ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4">
              {events.length > 0 ? (
                <p className="text-xs text-text-muted" aria-live="polite">
                  Showing {events.length} of {total} {total === 1 ? 'event' : 'events'}
                </p>
              ) : (
                <span />
              )}
              {cursor ? (
                <Button variant="secondary" onClick={() => void load(false)} isLoading={loading}>
                  Load older events
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {verification ? (
        <p className="break-all text-xs text-text-muted">
          Last verified {formatDateTime(verification.verifiedAt)} · {verification.events} events ·
          head {verification.lastHash}
        </p>
      ) : null}
    </div>
  );
}
