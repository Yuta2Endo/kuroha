'use client';

/* eslint-disable jsx-a11y/label-has-associated-control */

import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { PlatformTenant } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import { applyTenantLifecycle, listPlatformTenants } from '@/lib/platform-api';

import {
  formatDateTime,
  Input,
  selectClassName,
  statusVariant,
  tableClassName,
  tenantReasonOptions,
  thClassName,
} from './platform-shared';

export function TenantAdmin({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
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
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось загрузить тенантов.'
            : 'Tenants could not be loaded.',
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
      setNotice(
        ru
          ? `${updated.name}: новый статус — ${updated.status}.`
          : `${updated.name} is now ${updated.status}.`,
      );
      setSelected(updated);
      setReasonText('');
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось изменить жизненный цикл тенанта.'
            : 'The lifecycle action failed.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-text">
          {ru ? 'Тенанты' : 'Tenants'}
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          {ru
            ? 'Приостановка или архивирование тенанта меняет его статус жизненного цикла. Контент тенанта не изменяется.'
            : 'Suspending or archiving a tenant changes its lifecycle status. Tenant content is not modified.'}
        </p>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">{ru ? 'Поиск' : 'Search'}</span>
              <Input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder={
                  ru ? 'Slug, название или email владельца' : 'Slug, name, or owner email'
                }
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">{ru ? 'Статус' : 'Status'}</span>
              <select
                className={selectClassName}
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">{ru ? 'Любой' : 'Any'}</option>
                <option value="draft">{ru ? 'Черновик' : 'Draft'}</option>
                <option value="active">{ru ? 'Активен' : 'Active'}</option>
                <option value="suspended">{ru ? 'Приостановлен' : 'Suspended'}</option>
                <option value="archived">{ru ? 'В архиве' : 'Archived'}</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">
                {ru ? 'Видимость' : 'Visibility'}
              </span>
              <select
                className={selectClassName}
                value={visibility}
                onChange={(event) => setVisibility(event.target.value)}
              >
                <option value="">{ru ? 'Любая' : 'Any'}</option>
                <option value="public">{ru ? 'Публичная' : 'Public'}</option>
                <option value="unlisted">{ru ? 'Скрытая' : 'Unlisted'}</option>
                <option value="private">{ru ? 'Приватная' : 'Private'}</option>
              </select>
            </label>
            <div className="flex items-end">
              <Button type="submit" isLoading={loading}>
                {ru ? 'Применить фильтры' : 'Apply filters'}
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
                  <th className={thClassName}>{ru ? 'Тенант' : 'Tenant'}</th>
                  <th className={thClassName}>{ru ? 'Статус' : 'Status'}</th>
                  <th className={thClassName}>{ru ? 'Владелец' : 'Owner'}</th>
                  <th className={thClassName}>{ru ? 'Участники' : 'Members'}</th>
                  <th className={thClassName}>{ru ? 'Страницы' : 'Pages'}</th>
                  <th className={thClassName}>{ru ? 'Открытые жалобы' : 'Open reports'}</th>
                  <th className={thClassName}>{ru ? 'Последний аудит' : 'Last audit'}</th>
                  <th className={thClassName}>{ru ? 'Управление' : 'Manage'}</th>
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
                      {tenant.lastAuditAt
                        ? formatDateTime(tenant.lastAuditAt)
                        : ru
                          ? 'Нет'
                          : 'None'}
                    </td>
                    <td className="px-3 py-3">
                      <Button size="sm" variant="secondary" onClick={() => setSelected(tenant)}>
                        {ru ? 'Жизненный цикл' : 'Lifecycle'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!loading && tenants.length === 0 ? (
            <p className="p-6 text-sm text-text-muted">
              {ru
                ? 'Нет тенантов, соответствующих фильтрам.'
                : 'No tenants match the current filters.'}
            </p>
          ) : null}
          {loading ? (
            <p className="p-6 text-sm text-text-muted">
              {ru ? 'Загрузка тенантов.' : 'Loading tenants.'}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {selected ? (
        <Card>
          <CardContent className="p-6">
            <h3 className="font-display text-lg font-semibold text-text">
              {ru ? 'Жизненный цикл' : 'Lifecycle'}: {selected.name}
            </h3>
            <p className="mt-1 text-sm text-text-muted">
              {ru ? 'Текущий статус: ' : 'Current status: '}
              <strong>{selected.status}</strong>
              {ru
                ? '. Каждое изменение требует причины и записывается в журнал аудита.'
                : '. Every change requires a reason and is written to the audit trail.'}
            </p>
            <form onSubmit={applyLifecycle} className="mt-4 grid gap-3 lg:grid-cols-4">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-text">
                  {ru ? 'Действие' : 'Action'}
                </span>
                <select
                  className={selectClassName}
                  value={action}
                  onChange={(event) =>
                    setAction(event.target.value as 'activate' | 'suspend' | 'archive')
                  }
                >
                  <option value="activate">{ru ? 'Активировать' : 'Activate'}</option>
                  <option value="suspend">{ru ? 'Приостановить' : 'Suspend'}</option>
                  <option value="archive">{ru ? 'Архивировать' : 'Archive'}</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-text">
                  {ru ? 'Причина' : 'Reason'}
                </span>
                <select
                  className={selectClassName}
                  value={reasonCode}
                  onChange={(event) => setReasonCode(event.target.value)}
                >
                  {tenantReasonOptions(locale).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm lg:col-span-2">
                <span className="mb-1 block font-medium text-text">
                  {ru ? 'Детали причины' : 'Reason details'}
                </span>
                <Input
                  value={reasonText}
                  onChange={(event) => setReasonText(event.target.value)}
                  minLength={10}
                  maxLength={1000}
                  required
                  placeholder={
                    ru
                      ? 'Опишите, зачем нужно это изменение жизненного цикла.'
                      : 'Describe why this lifecycle change is needed.'
                  }
                />
              </label>
              <div className="flex items-end gap-2 lg:col-span-4">
                <Button type="submit" isLoading={busy} disabled={reasonText.trim().length < 10}>
                  {ru ? 'Применить изменение' : 'Apply lifecycle change'}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSelected(null)}>
                  {ru ? 'Закрыть' : 'Close'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
