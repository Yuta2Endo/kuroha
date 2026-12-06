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

import type { Locale } from '@/lib/i18n';
import {
  getPlatformReview,
  getPlatformSession,
  grantPlatformStaff,
  recordPlatformReview,
  updatePlatformStaff,
} from '@/lib/platform-api';
import { pluralize } from '@/lib/plural';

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

function roleLabel(role: PlatformRole, ru: boolean): string {
  switch (role) {
    case 'platform_admin':
      return ru ? 'администратор платформы' : 'platform admin';
    case 'support':
      return ru ? 'поддержка' : 'support';
    case 'auditor':
      return ru ? 'аудитор' : 'auditor';
  }
}

function staffStatusLabel(status: PlatformStaff['status'], ru: boolean): string {
  switch (status) {
    case 'active':
      return ru ? 'активен' : 'active';
    case 'suspended':
      return ru ? 'приостановлен' : 'suspended';
    case 'revoked':
      return ru ? 'отозван' : 'revoked';
  }
}

function findingSeverityLabel(severity: string, ru: boolean): string {
  if (severity === 'critical') return ru ? 'критично' : 'critical';
  if (severity === 'warning') return ru ? 'предупреждение' : 'warning';
  return ru ? 'инфо' : 'info';
}

function StaffRow({
  member,
  canManage,
  locale,
  onUpdated,
}: {
  member: PlatformStaff;
  canManage: boolean;
  locale: Locale;
  onUpdated: (member: PlatformStaff) => void;
}) {
  const ru = locale === 'ru';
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
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось обновить сотрудника.'
            : 'The staff member could not be updated.',
      );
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
            aria-label={ru ? `Роль для ${member.email}` : `Role for ${member.email}`}
            className={selectClassName}
            value={role}
            onChange={(event) => setRole(event.target.value as PlatformRole)}
          >
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {roleLabel(value, ru)}
              </option>
            ))}
          </select>
        ) : (
          <Badge variant="accent">{roleLabel(member.role, ru)}</Badge>
        )}
      </td>
      <td className="px-3 py-3">
        {canManage ? (
          <select
            aria-label={ru ? `Статус для ${member.email}` : `Status for ${member.email}`}
            className={selectClassName}
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="active">{staffStatusLabel('active', ru)}</option>
            <option value="suspended">{staffStatusLabel('suspended', ru)}</option>
            <option value="revoked">{staffStatusLabel('revoked', ru)}</option>
          </select>
        ) : (
          <Badge variant={statusVariant(member.status)}>
            {staffStatusLabel(member.status, ru)}
          </Badge>
        )}
      </td>
      <td className="px-3 py-3 text-text-muted">{formatDateTime(member.grantedAt)}</td>
      <td className="px-3 py-3 text-text-muted">
        {member.lastAuditAt ? formatDateTime(member.lastAuditAt) : ru ? 'Нет' : 'None'}
      </td>
      {canManage ? (
        <td className="px-3 py-3">
          <Button size="sm" variant="secondary" onClick={() => void save()} isLoading={busy}>
            {ru ? 'Сохранить' : 'Save'}
          </Button>
        </td>
      ) : null}
    </tr>
  );
}

export function AccessReviewAdmin({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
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
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось загрузить проверку доступа.'
            : 'The access review could not load.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addStaff(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await grantPlatformStaff(email, newRole);
      setEmail('');
      setNotice(ru ? 'Доступ к платформе предоставлен.' : 'Platform access granted.');
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось предоставить доступ к платформе.'
            : 'Platform access could not be granted.',
      );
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
      setNotice(
        ru
          ? `Проверка доступа записана: находок — ${created.findings.length}.`
          : `Access review recorded with ${created.findings.length} finding(s).`,
      );
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось записать проверку.'
            : 'The review could not be recorded.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading && !review) {
    return (
      <Card>
        <CardContent className="p-6" aria-busy="true">
          <p className="text-sm text-text-muted">
            {ru ? 'Загрузка проверки доступа.' : 'Loading access review.'}
          </p>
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
        <h2 className="font-display text-xl font-semibold text-text">
          {ru ? 'Проверка доступа' : 'Access review'}
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          {ru
            ? `Сформировано ${formatDateTime(
                review.generatedAt,
              )}. Находки основаны на текущих сотрудниках, тенантах, грантах и аудите.`
            : `Generated ${formatDateTime(
                review.generatedAt,
              )}. Findings are derived from current staff, tenant, grant, and audit state.`}
        </p>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={review.auditVerification.valid ? 'success' : 'danger'}>
          {ru
            ? `Аудит ${review.auditVerification.valid ? 'валиден' : 'нарушен'}`
            : `Audit ${review.auditVerification.valid ? 'valid' : 'broken'}`}
        </Badge>
        <Badge variant="neutral">
          {ru
            ? `${review.staff.length} ${pluralize(
                review.staff.length,
                { one: 'сотрудник', few: 'сотрудника', many: 'сотрудников' },
                'ru',
              )}`
            : `${review.staff.length} staff`}
        </Badge>
        <Badge variant="neutral">
          {ru
            ? `${review.tenants.length} ${pluralize(
                review.tenants.length,
                { one: 'тенант', few: 'тенанта', many: 'тенантов' },
                'ru',
              )}`
            : `${review.tenants.length} tenants`}
        </Badge>
        <Badge variant="neutral">
          {ru
            ? `${review.activeGrants.length} ${pluralize(
                review.activeGrants.length,
                { one: 'активный грант', few: 'активных гранта', many: 'активных грантов' },
                'ru',
              )}`
            : `${review.activeGrants.length} active grants`}
        </Badge>
        <Badge
          variant={
            review.findings.some((finding) => finding.severity === 'critical')
              ? 'danger'
              : 'warning'
          }
        >
          {ru
            ? `${review.findings.length} ${pluralize(
                review.findings.length,
                { one: 'находка', few: 'находки', many: 'находок' },
                'ru',
              )}`
            : `${review.findings.length} findings`}
        </Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <h3 className="font-display text-base font-semibold text-text">
            {ru ? 'Находки' : 'Findings'}
          </h3>
          {review.findings.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">
              {ru ? 'В этой проверке находок нет.' : 'No findings in this review.'}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {review.findings.map((finding, index) => (
                <li
                  key={`${finding.code}-${finding.wikiSlug ?? ''}-${index}`}
                  className="rounded-[var(--radius-control)] border border-border p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={findingVariant(finding.severity)}>
                      {findingSeverityLabel(finding.severity, ru)}
                    </Badge>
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
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Сотрудники платформы' : 'Platform staff'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className={tableClassName}>
              <thead>
                <tr>
                  <th className={thClassName}>{ru ? 'Сотрудник' : 'Staff'}</th>
                  <th className={thClassName}>{ru ? 'Роль' : 'Role'}</th>
                  <th className={thClassName}>{ru ? 'Статус' : 'Status'}</th>
                  <th className={thClassName}>{ru ? 'Выдан' : 'Granted'}</th>
                  <th className={thClassName}>{ru ? 'Последний аудит' : 'Last audit'}</th>
                  {canManageStaff ? (
                    <th className={thClassName}>{ru ? 'Обновить' : 'Update'}</th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {review.staff.map((member) => (
                  <StaffRow
                    key={member.userId}
                    member={member}
                    canManage={canManageStaff}
                    locale={locale}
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
                      setNotice(
                        ru ? `${updated.displayName} обновлён.` : `${updated.displayName} updated.`,
                      );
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
              {ru ? 'Предоставить доступ к платформе' : 'Grant platform access'}
            </h3>
            <form onSubmit={addStaff} className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm sm:col-span-2">
                <span className="mb-1 block font-medium text-text">
                  {ru ? 'Email пользователя' : 'User email'}
                </span>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  placeholder="person@example.com"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-text">{ru ? 'Роль' : 'Role'}</span>
                <select
                  className={selectClassName}
                  value={newRole}
                  onChange={(event) => setNewRole(event.target.value as PlatformRole)}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel(role, ru)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sm:col-span-3">
                <Button type="submit" isLoading={busy}>
                  {ru ? 'Предоставить доступ' : 'Grant access'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="p-5">
          <h3 className="font-display text-base font-semibold text-text">
            {ru ? 'Записать проверку' : 'Record a review'}
          </h3>
          <form onSubmit={record} className="mt-3 space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-text">
                {ru ? 'Заметки проверяющего' : 'Reviewer notes'}
              </span>
              <Textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                minLength={10}
                maxLength={2000}
                required
                rows={4}
                placeholder={
                  ru
                    ? 'Кратко опишите проверку, решения и дальнейшие шаги.'
                    : 'Summarize the review, decisions, and any follow-up.'
                }
              />
            </label>
            <Button type="submit" isLoading={busy} disabled={notes.trim().length < 10}>
              {ru ? 'Записать проверку доступа' : 'Record access review'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Активные гранты поддержки' : 'Active support grants'}
            </h3>
            {review.activeGrants.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">
                {ru ? 'Нет активных грантов.' : 'No active grants.'}
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {review.activeGrants.map((grant) => (
                  <li key={grant.id} className="rounded border border-border p-2">
                    <p>
                      {grant.wikiSlug} · {grant.grantedToName}
                    </p>
                    <p className="text-xs text-text-muted">
                      {ru
                        ? grant.kind === 'break_glass'
                          ? 'аварийный доступ'
                          : 'стандартный доступ'
                        : grant.kind.replace('_', ' ')}{' '}
                      · {grant.reasonCode} ·{' '}
                      {ru
                        ? `истекает ${formatDateTime(grant.expiresAt)}`
                        : `expires ${formatDateTime(grant.expiresAt)}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Последние проверки' : 'Recent reviews'}
            </h3>
            {review.recentReviews.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">
                {ru ? 'Проверок пока нет.' : 'No reviews recorded yet.'}
              </p>
            ) : (
              <ul className="mt-3 space-y-3 text-sm">
                {review.recentReviews.map((entry) => (
                  <li key={entry.id} className="rounded border border-border p-3">
                    <p className="font-medium">
                      {entry.reviewerName} · {formatDateTime(entry.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-text-muted">{entry.notes}</p>
                    <p className="mt-1 text-xs text-text-muted">
                      {ru
                        ? `${entry.findings.length} ${pluralize(
                            entry.findings.length,
                            { one: 'находка', few: 'находки', many: 'находок' },
                            'ru',
                          )}`
                        : `${entry.findings.length} finding(s)`}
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
