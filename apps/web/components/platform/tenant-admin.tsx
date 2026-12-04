'use client';

/* eslint-disable jsx-a11y/label-has-associated-control */

import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { PlatformTenant } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent } from '@kuroha/ui';

import { applyTenantLifecycle, listPlatformTenants } from '@/lib/platform-api';

import {
  formatDateTime,
  Input,
  selectClassName,
  statusVariant,
  tableClassName,
  TENANT_REASONS,
  thClassName,
} from './platform-shared';

export function TenantAdmin() {
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [visibility, setVisibility] = useState('');
  const [selected, setSelected] = useState<PlatformTenant | null>(null);
  const [action, setAction] = useState<'activate' | 'suspend' | 'archive'>('suspend');
  const [reasonCode, setReasonCode] = useState<string>('policy');
  const [reasonText, setReasonText] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setTenants(await listPlatformTenants({ q, status, visibility }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Tenants could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    await load();
  }

  async function applyLifecycle(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await applyTenantLifecycle(selected.id, { action, reasonCode, reasonText });
      setNotice(`${updated.name} is now ${updated.status}.`);
      setSelected(updated);
      setReasonText('');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The lifecycle action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-text">Tenants</h2>
        <p className="mt-1 text-sm text-text-muted">
          Suspending or archiving a tenant changes its lifecycle status. Tenant content is not
          modified.
        </p>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Search</span>
              <Input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="Slug, name, or owner email"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Status</span>
              <select
                className={selectClassName}
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">Any</option>
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Visibility</span>
              <select
                className={selectClassName}
                value={visibility}
                onChange={(event) => setVisibility(event.target.value)}
              >
                <option value="">Any</option>
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
                <option value="private">Private</option>
              </select>
            </label>
            <div className="flex items-end">
              <Button type="submit" isLoading={loading}>
                Apply filters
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
                  <th className={thClassName}>Tenant</th>
                  <th className={thClassName}>Status</th>
                  <th className={thClassName}>Owner</th>
                  <th className={thClassName}>Members</th>
                  <th className={thClassName}>Pages</th>
                  <th className={thClassName}>Open reports</th>
                  <th className={thClassName}>Last audit</th>
                  <th className={thClassName}>Manage</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((tenant) => (
                  <tr key={tenant.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-3">
                      <Link
                        href={`/platform/tenants/${tenant.id}`}
                        className="font-medium text-accent-text underline-offset-4 hover:underline"
                      >
                        {tenant.name}
                      </Link>
                      <p className="text-xs text-text-muted">{tenant.slug}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={statusVariant(tenant.status)}>{tenant.status}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <p>{tenant.ownerName}</p>
                      <p className="text-xs text-text-muted">{tenant.ownerEmail}</p>
                    </td>
                    <td className="px-3 py-3">{tenant.memberCount}</td>
                    <td className="px-3 py-3">{tenant.pageCount}</td>
                    <td className="px-3 py-3">{tenant.openReportCount}</td>
                    <td className="px-3 py-3 text-text-muted">
                      {tenant.lastAuditAt ? formatDateTime(tenant.lastAuditAt) : 'None'}
                    </td>
                    <td className="px-3 py-3">
                      <Button size="sm" variant="secondary" onClick={() => setSelected(tenant)}>
                        Lifecycle
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!loading && tenants.length === 0 ? (
            <p className="p-6 text-sm text-text-muted">No tenants match the current filters.</p>
          ) : null}
          {loading ? <p className="p-6 text-sm text-text-muted">Loading tenants.</p> : null}
        </CardContent>
      </Card>

      {selected ? (
        <Card>
          <CardContent className="p-6">
            <h3 className="font-display text-lg font-semibold text-text">
              Lifecycle: {selected.name}
            </h3>
            <p className="mt-1 text-sm text-text-muted">
              Current status: <strong>{selected.status}</strong>. Every change requires a reason and
              is written to the audit trail.
            </p>
            <form onSubmit={applyLifecycle} className="mt-4 grid gap-3 lg:grid-cols-4">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-text">Action</span>
                <select
                  className={selectClassName}
                  value={action}
                  onChange={(event) =>
                    setAction(event.target.value as 'activate' | 'suspend' | 'archive')
                  }
                >
                  <option value="activate">Activate</option>
                  <option value="suspend">Suspend</option>
                  <option value="archive">Archive</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-text">Reason</span>
                <select
                  className={selectClassName}
                  value={reasonCode}
                  onChange={(event) => setReasonCode(event.target.value)}
                >
                  {TENANT_REASONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm lg:col-span-2">
                <span className="mb-1 block font-medium text-text">Reason details</span>
                <Input
                  value={reasonText}
                  onChange={(event) => setReasonText(event.target.value)}
                  minLength={10}
                  maxLength={1000}
                  required
                  placeholder="Describe why this lifecycle change is needed."
                />
              </label>
              <div className="flex items-end gap-2 lg:col-span-4">
                <Button type="submit" isLoading={busy} disabled={reasonText.trim().length < 10}>
                  Apply lifecycle change
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSelected(null)}>
                  Close
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
