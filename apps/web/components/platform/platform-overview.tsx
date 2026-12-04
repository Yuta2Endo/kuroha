'use client';

import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { PlatformOverview as Overview, PlatformPermission } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent, Skeleton } from '@kuroha/ui';

import { getPlatformOverview, getPlatformSession } from '@/lib/platform-api';

import { formatDateTime, statusVariant } from './platform-shared';

export function PlatformOverview() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [permissions, setPermissions] = useState<PlatformPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [data, session] = await Promise.all([getPlatformOverview(), getPlatformSession()]);
      setOverview(data);
      setPermissions(session.access?.permissions ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The overview could not load.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  if (loading && !overview) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6" aria-busy="true" aria-live="polite">
          <p className="text-sm text-text-muted">Loading platform status.</p>
          <Skeleton className="h-24" />
        </CardContent>
      </Card>
    );
  }

  if (error && !overview) {
    return <Alert variant="danger">{error}</Alert>;
  }

  if (!overview) {
    return null;
  }

  return (
    <div className="space-y-6">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">Tenants</p>
            <p className="mt-2 font-display text-3xl font-semibold text-text">
              {overview.tenants.total}
            </p>
            <p className="mt-2 text-sm text-text-muted">
              {overview.tenants.active} active · {overview.tenants.suspended} suspended ·{' '}
              {overview.tenants.archived} archived
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">Platform staff</p>
            <p className="mt-2 font-display text-3xl font-semibold text-text">
              {overview.staffCount}
            </p>
            <p className="mt-2 text-sm text-text-muted">Active staff accounts</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">Support access</p>
            <p className="mt-2 font-display text-3xl font-semibold text-text">
              {overview.activeSupportGrants}
            </p>
            <p className="mt-2 text-sm text-text-muted">Active time-boxed grants</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">Audit chain</p>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant={overview.auditVerification.valid ? 'success' : 'danger'}>
                {overview.auditVerification.valid ? 'Valid' : 'Invalid'}
              </Badge>
              <span className="text-sm text-text-muted">
                {overview.auditVerification.events} events
              </span>
            </div>
            <p className="mt-2 break-all font-mono text-xs text-text-muted">
              {overview.auditVerification.lastHash.slice(0, 24)}…
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-accent-text" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-semibold text-text">Audit integrity</h2>
                <p className="text-sm text-text-muted">
                  Last checked {formatDateTime(overview.auditVerification.verifiedAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={statusVariant(overview.auditVerification.valid ? 'valid' : 'critical')}
              >
                {overview.auditVerification.valid ? 'Chain valid' : 'Chain broken'}
              </Badge>
              <Button variant="secondary" size="sm" onClick={() => void load()} isLoading={loading}>
                Refresh
              </Button>
            </div>
          </div>
          {!overview.auditVerification.valid ? (
            <Alert variant="danger">
              The audit chain is broken at sequence{' '}
              {overview.auditVerification.brokenAtSequence ?? 'unknown'}. Stop privileged changes
              and investigate before continuing.
            </Alert>
          ) : null}
          <p className="text-sm text-text-muted">
            Last access review:{' '}
            {overview.lastReviewAt ? formatDateTime(overview.lastReviewAt) : 'not recorded yet'}
          </p>
          <p className="flex flex-wrap gap-4 text-sm">
            {permissions.includes('platform:tenants_read') ? (
              <Link
                href="/platform/tenants"
                className="text-accent-text underline underline-offset-4"
              >
                Tenants
              </Link>
            ) : null}
            {permissions.includes('platform:audit_read') ? (
              <Link
                href="/platform/audit"
                className="text-accent-text underline underline-offset-4"
              >
                Audit explorer
              </Link>
            ) : null}
            {permissions.includes('platform:access_review') ? (
              <Link
                href="/platform/access-review"
                className="text-accent-text underline underline-offset-4"
              >
                Access review
              </Link>
            ) : null}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
