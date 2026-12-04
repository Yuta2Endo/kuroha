'use client';

import { History, RefreshCw } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';

import type { SecurityEvent, SecurityEventCategory } from '@kuroha/contracts';
import { Alert, Button, Card, CardContent, CardHeader, CardTitle } from '@kuroha/ui';

import { listSecurityEvents } from '@/lib/security-api';
import { WikiApiError } from '@/lib/wiki-api';

const ACTION_LABELS: Record<string, string> = {
  'auth.signed_in': 'Signed in',
  'auth.session_ended': 'Session ended',
  'auth.password_changed': 'Password changed',
  'auth.password_reset': 'Password reset',
  'auth.mfa_enrolment_started': 'Two-factor enrolment started',
  'auth.mfa_enabled': 'Two-factor authentication enabled',
  'auth.mfa_disabled': 'Two-factor authentication disabled',
  'auth.backup_codes_regenerated': 'Backup codes regenerated',
  'auth.passkey_added': 'Passkey added',
  'auth.passkey_removed': 'Passkey removed',
  'auth.step_up': 'Sensitive action confirmed',
  'auth.step_up_revoked': 'Sensitive actions locked',
};

const CATEGORY_OPTIONS: { value: SecurityEventCategory; label: string }[] = [
  { value: 'all', label: 'All activity' },
  { value: 'sign-in', label: 'Sign-ins' },
  { value: 'session', label: 'Sessions' },
  { value: 'password', label: 'Password changes' },
  { value: 'mfa', label: 'Two-factor' },
  { value: 'passkey', label: 'Passkeys' },
  { value: 'step-up', label: 'Sensitive actions' },
];

const METHOD_LABELS: Record<string, string> = {
  'backup-code': 'backup code',
  totp: 'authenticator app',
};

function describe(event: SecurityEvent): string {
  const label = ACTION_LABELS[event.action] ?? event.action.replaceAll('_', ' ');
  const method = event.metadataRedacted.method;
  const provider = event.metadataRedacted.provider;

  if (typeof method === 'string' && method.length > 0) {
    if (method === 'oidc' && typeof provider === 'string' && provider.length > 0) {
      return `${label} (${provider})`;
    }

    return `${label} (${METHOD_LABELS[method] ?? method})`;
  }

  return label;
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function SecurityHistory() {
  const [events, setEvents] = useState<SecurityEvent[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [category, setCategory] = useState<SecurityEventCategory>('all');
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(selectedCategory: SecurityEventCategory) {
    setBusy(true);
    try {
      const page = await listSecurityEvents({ category: selectedCategory });
      setEvents(page.events);
      setNextCursor(page.nextCursor);
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : 'The security activity could not be loaded.',
      );
    } finally {
      setBusy(false);
    }
  }

  function handleCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value as SecurityEventCategory;
    setCategory(next);
    setEvents(null);
    setNextCursor(null);
    setError(null);
    void load(next);
  }

  async function loadMore() {
    if (!nextCursor) {
      return;
    }

    setLoadingMore(true);
    try {
      const page = await listSecurityEvents({ cursor: nextCursor, category });
      setEvents((current) => [...(current ?? []), ...page.events]);
      setNextCursor(page.nextCursor);
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : 'More security activity could not be loaded.',
      );
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load('all');
  }, []);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-accent-text" aria-hidden="true" />
          Security activity
        </CardTitle>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          isLoading={busy}
          disabled={loadingMore}
          onClick={() => void load(category)}
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Refresh
        </Button>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-text-muted">
          Recent authentication changes for this account, newest first.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="security-activity-filter" className="text-sm text-text-muted">
            Show
          </label>
          <select
            id="security-activity-filter"
            value={category}
            onChange={handleCategoryChange}
            className="h-10 rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <Alert variant="danger" className="mt-4">
            {error}
          </Alert>
        ) : null}

        {events === null ? (
          <p className="mt-4 text-sm text-text-muted" aria-live="polite">
            Loading security activity…
          </p>
        ) : events.length === 0 ? (
          <p className="mt-4 text-sm text-text-muted">
            {category === 'all'
              ? 'No authentication changes have been recorded yet.'
              : 'No activity matches this filter.'}
          </p>
        ) : (
          <div>
            <ul className="mt-4 divide-y divide-border">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-3"
                >
                  <span className="text-sm font-medium text-text">{describe(event)}</span>
                  <time className="text-xs text-text-muted" dateTime={event.createdAt}>
                    {formatTimestamp(event.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
            {nextCursor ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-3"
                isLoading={loadingMore}
                disabled={busy}
                onClick={() => void loadMore()}
              >
                Load more
              </Button>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
