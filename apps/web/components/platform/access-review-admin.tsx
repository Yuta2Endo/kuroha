'use client';

/* eslint-disable jsx-a11y/label-has-associated-control */

import { useEffect, useState } from 'react';

import type {
  PlatformAccess,
  PlatformReview,
  PlatformRole,
  PlatformStaff,
} from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent } from '@kuroha/ui';

import {
  getPlatformReview,
  getPlatformSession,
  grantPlatformStaff,
  recordPlatformReview,
  updatePlatformStaff,
} from '@/lib/platform-api';

import {
  findingVariant,
  formatDateTime,
  Input,
  selectClassName,
  statusVariant,
  tableClassName,
  Textarea,
  thClassName,
} from './platform-shared';

const ROLES: PlatformRole[] = ['platform_admin', 'support', 'auditor'];

function StaffRow({
  member,
  canManage,
  onUpdated,
}: {
  member: PlatformStaff;
  canManage: boolean;
  onUpdated: (member: PlatformStaff) => void;
}) {
  const [role, setRole] = useState<PlatformRole>(member.role);
  const [status, setStatus] = useState(member.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await updatePlatformStaff(member.userId, { role, status }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The staff member could not be updated.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr className="border-b border-border align-top last:border-0">
      <td className="px-3 py-3">
        <p className="font-medium text-text">{member.displayName}</p>
        <p className="text-xs text-text-muted">{member.email}</p>
        {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
      </td>
      <td className="px-3 py-3">
        {canManage ? (
          <select
            aria-label={`Role for ${member.email}`}
            className={selectClassName}
            value={role}
            onChange={(event) => setRole(event.target.value as PlatformRole)}
          >
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        ) : (
          <Badge variant="accent">{member.role.replaceAll('_', ' ')}</Badge>
        )}
      </td>
      <td className="px-3 py-3">
        {canManage ? (
          <select
            aria-label={`Status for ${member.email}`}
            className={selectClassName}
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="active">active</option>
            <option value="suspended">suspended</option>
            <option value="revoked">revoked</option>
          </select>
        ) : (
          <Badge variant={statusVariant(member.status)}>{member.status}</Badge>
        )}
      </td>
      <td className="px-3 py-3 text-text-muted">{formatDateTime(member.grantedAt)}</td>
      <td className="px-3 py-3 text-text-muted">
        {member.lastAuditAt ? formatDateTime(member.lastAuditAt) : 'None'}
      </td>
      {canManage ? (
        <td className="px-3 py-3">
          <Button size="sm" variant="secondary" onClick={() => void save()} isLoading={busy}>
            Save
          </Button>
        </td>
      ) : null}
    </tr>
  );
}

export function AccessReviewAdmin() {
  const [review, setReview] = useState<PlatformReview | null>(null);
  const [access, setAccess] = useState<PlatformAccess | null>(null);
  const [notes, setNotes] = useState('');
  const [email, setEmail] = useState('');
  const [newRole, setNewRole] = useState<PlatformRole>('support');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [nextReview, session] = await Promise.all([getPlatformReview(), getPlatformSession()]);
      setReview(nextReview);
      setAccess(session.access);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The access review could not load.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function addStaff(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await grantPlatformStaff(email, newRole);
      setEmail('');
      setNotice('Platform access granted.');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Platform access could not be granted.');
    } finally {
      setBusy(false);
    }
  }

  async function record(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await recordPlatformReview(notes);
      setNotes('');
      setNotice(`Access review recorded with ${created.findings.length} finding(s).`);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The review could not be recorded.');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !review) {
    return (
      <Card>
        <CardContent className="p-6" aria-busy="true">
          <p className="text-sm text-text-muted">Loading access review.</p>
        </CardContent>
      </Card>
    );
  }
  if (error && !review) return <Alert variant="danger">{error}</Alert>;
  if (!review) return null;

  const canManageStaff = access?.permissions.includes('platform:staff_manage') ?? false;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-text">Access review</h2>
        <p className="mt-1 text-sm text-text-muted">
          Generated {formatDateTime(review.generatedAt)}. Findings are derived from current staff,
          tenant, grant, and audit state.
        </p>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={review.auditVerification.valid ? 'success' : 'danger'}>
          Audit {review.auditVerification.valid ? 'valid' : 'broken'}
        </Badge>
        <Badge variant="neutral">{review.staff.length} staff</Badge>
        <Badge variant="neutral">{review.tenants.length} tenants</Badge>
        <Badge variant="neutral">{review.activeGrants.length} active grants</Badge>
        <Badge
          variant={
            review.findings.some((finding) => finding.severity === 'critical')
              ? 'danger'
              : 'warning'
          }
        >
          {review.findings.length} findings
        </Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <h3 className="font-display text-base font-semibold text-text">Findings</h3>
          {review.findings.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">No findings in this review.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {review.findings.map((finding, index) => (
                <li
                  key={`${finding.code}-${finding.wikiSlug ?? ''}-${index}`}
                  className="rounded-[var(--radius-control)] border border-border p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={findingVariant(finding.severity)}>{finding.severity}</Badge>
                    <span className="font-mono text-xs text-text-muted">{finding.code}</span>
                    {finding.wikiSlug ? <span className="text-xs">{finding.wikiSlug}</span> : null}
                  </div>
                  <p className="mt-1">{finding.message}</p>
                  {finding.userEmail ? (
                    <p className="text-xs text-text-muted">{finding.userEmail}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="p-5 pb-2">
            <h3 className="font-display text-base font-semibold text-text">Platform staff</h3>
          </div>
          <div className="overflow-x-auto">
            <table className={tableClassName}>
              <thead>
                <tr>
                  <th className={thClassName}>Staff</th>
                  <th className={thClassName}>Role</th>
                  <th className={thClassName}>Status</th>
                  <th className={thClassName}>Granted</th>
                  <th className={thClassName}>Last audit</th>
                  {canManageStaff ? <th className={thClassName}>Update</th> : null}
                </tr>
              </thead>
              <tbody>
                {review.staff.map((member) => (
                  <StaffRow
                    key={member.userId}
                    member={member}
                    canManage={canManageStaff}
                    onUpdated={(updated) => {
                      setReview((current) =>
                        current
                          ? {
                              ...current,
                              staff: current.staff.map((entry) =>
                                entry.userId === updated.userId ? updated : entry,
                              ),
                            }
                          : current,
                      );
                      setNotice(`${updated.displayName} updated.`);
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {canManageStaff ? (
        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              Grant platform access
            </h3>
            <form onSubmit={addStaff} className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm sm:col-span-2">
                <span className="mb-1 block font-medium text-text">User email</span>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  placeholder="person@example.com"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-text">Role</span>
                <select
                  className={selectClassName}
                  value={newRole}
                  onChange={(event) => setNewRole(event.target.value as PlatformRole)}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sm:col-span-3">
                <Button type="submit" isLoading={busy}>
                  Grant access
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="p-5">
          <h3 className="font-display text-base font-semibold text-text">Record a review</h3>
          <form onSubmit={record} className="mt-3 space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-text">Reviewer notes</span>
              <Textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                minLength={10}
                maxLength={2000}
                required
                rows={4}
                placeholder="Summarize the review, decisions, and any follow-up."
              />
            </label>
            <Button type="submit" isLoading={busy} disabled={notes.trim().length < 10}>
              Record access review
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              Active support grants
            </h3>
            {review.activeGrants.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">No active grants.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {review.activeGrants.map((grant) => (
                  <li key={grant.id} className="rounded border border-border p-2">
                    <p>
                      {grant.wikiSlug} · {grant.grantedToName}
                    </p>
                    <p className="text-xs text-text-muted">
                      {grant.kind.replace('_', ' ')} · {grant.reasonCode} · expires{' '}
                      {formatDateTime(grant.expiresAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">Recent reviews</h3>
            {review.recentReviews.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">No reviews recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-3 text-sm">
                {review.recentReviews.map((entry) => (
                  <li key={entry.id} className="rounded border border-border p-3">
                    <p className="font-medium">
                      {entry.reviewerName} · {formatDateTime(entry.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-text-muted">{entry.notes}</p>
                    <p className="mt-1 text-xs text-text-muted">
                      {entry.findings.length} finding(s)
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
