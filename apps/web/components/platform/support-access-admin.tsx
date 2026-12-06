'use client';

/* eslint-disable jsx-a11y/label-has-associated-control */

import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { PlatformTenant, SupportAccessGrant } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import {
  grantSupportAccess,
  listPlatformTenants,
  listSupportAccess,
  revokeSupportAccess,
} from '@/lib/platform-api';

import {
  formatDateTime,
  Input,
  selectClassName,
  statusVariant,
  supportReasonOptions,
  tableClassName,
  Textarea,
  thClassName,
} from './platform-shared';

export function SupportAccessAdmin({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const [grants, setGrants] = useState<SupportAccessGrant[]>([]);
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [wikiId, setWikiId] = useState('');
  const [kind, setKind] = useState<'standard' | 'break_glass'>('standard');
  const [duration, setDuration] = useState('30');
  const [reasonCode, setReasonCode] = useState('incident');
  const [reasonText, setReasonText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [grantsList, tenantList] = await Promise.all([
        listSupportAccess(),
        listPlatformTenants({}),
      ]);
      setGrants(grantsList.grants);
      setTenants(tenantList);
      if (!wikiId && tenantList[0]) {
        setWikiId(tenantList[0].id);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось загрузить доступ поддержки.'
            : 'Support access could not be loaded.',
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

  async function grant(event: React.FormEvent) {
    event.preventDefault();
    if (!wikiId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await grantSupportAccess(wikiId, {
        kind,
        reasonCode,
        reasonText,
        durationMinutes: Number(duration),
      });
      setReasonText('');
      setNotice(ru ? 'Доступ поддержки предоставлен.' : 'Support access granted.');
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось предоставить доступ поддержки.'
            : 'Support access could not be granted.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function revoke(grantId: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await revokeSupportAccess(
        grantId,
        ru ? 'Отозвано из консоли поддержки.' : 'Revoked from the support console.',
      );
      setNotice(ru ? 'Доступ поддержки отозван.' : 'Support access revoked.');
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : ru
            ? 'Не удалось отозвать доступ поддержки.'
            : 'Support access could not be revoked.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-text">
          {ru ? 'Доступ поддержки' : 'Support access'}
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          {ru
            ? 'Доступ ограничен по времени. Стандартный доступ действует до 480 минут, аварийный — до 60 минут и уведомляет администраторов платформы. Просмотр поддержки строго только для чтения.'
            : 'Grants are time-boxed. Standard grants last up to 480 minutes; break-glass grants last up to 60 minutes and notify platform administrators. The support view is strictly read-only.'}
        </p>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <h3 className="font-display text-base font-semibold text-text">
            {ru ? 'Предоставить доступ' : 'Grant access'}
          </h3>
          <form onSubmit={grant} className="mt-3 grid gap-3 lg:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">{ru ? 'Тенант' : 'Tenant'}</span>
              <select
                className={selectClassName}
                value={wikiId}
                onChange={(event) => setWikiId(event.target.value)}
                required
              >
                {tenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name} ({tenant.slug})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">{ru ? 'Тип' : 'Kind'}</span>
              <select
                className={selectClassName}
                value={kind}
                onChange={(event) => setKind(event.target.value as 'standard' | 'break_glass')}
              >
                <option value="standard">{ru ? 'Стандартный' : 'Standard'}</option>
                <option value="break_glass">{ru ? 'Аварийный' : 'Break glass'}</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">
                {ru ? 'Длительность (минуты)' : 'Duration (minutes)'}
              </span>
              <Input
                type="number"
                min={5}
                max={kind === 'break_glass' ? 60 : 480}
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                required
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">{ru ? 'Причина' : 'Reason'}</span>
              <select
                className={selectClassName}
                value={reasonCode}
                onChange={(event) => setReasonCode(event.target.value)}
              >
                {supportReasonOptions(locale).map(([value, label]) => (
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
              <Textarea
                value={reasonText}
                onChange={(event) => setReasonText(event.target.value)}
                minLength={10}
                maxLength={1000}
                required
                rows={3}
                placeholder={
                  ru
                    ? 'Опишите инцидент, запрос или миграцию.'
                    : 'Describe the incident, request, or migration.'
                }
              />
            </label>
            <div className="lg:col-span-2">
              <Button
                type="submit"
                isLoading={busy}
                disabled={!wikiId || reasonText.trim().length < 10}
              >
                {ru ? 'Предоставить доступ поддержки' : 'Grant support access'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="p-5 pb-2">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Гранты' : 'Grants'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className={tableClassName}>
              <thead>
                <tr>
                  <th className={thClassName}>{ru ? 'Тенант' : 'Tenant'}</th>
                  <th className={thClassName}>{ru ? 'Кому выдан' : 'Granted to'}</th>
                  <th className={thClassName}>{ru ? 'Тип' : 'Kind'}</th>
                  <th className={thClassName}>{ru ? 'Статус' : 'Status'}</th>
                  <th className={thClassName}>{ru ? 'Истекает' : 'Expires'}</th>
                  <th className={thClassName}>{ru ? 'Причина' : 'Reason'}</th>
                  <th className={thClassName}>{ru ? 'Действия' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {grants.map((entry) => (
                  <tr key={entry.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-3">
                      <p className="font-medium">{entry.wikiName}</p>
                      <p className="text-xs text-text-muted">{entry.wikiSlug}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p>{entry.grantedToName}</p>
                      <p className="text-xs text-text-muted">{entry.grantedToEmail}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={entry.kind === 'break_glass' ? 'warning' : 'neutral'}>
                        {entry.kind === 'break_glass'
                          ? ru
                            ? 'аварийный'
                            : 'break glass'
                          : ru
                            ? 'стандартный'
                            : 'standard'}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <Badge
                        variant={
                          entry.revokedAt
                            ? 'neutral'
                            : statusVariant(entry.active ? 'active' : 'archived')
                        }
                      >
                        {entry.revokedAt
                          ? ru
                            ? 'отозван'
                            : 'revoked'
                          : entry.active
                            ? ru
                              ? 'активен'
                              : 'active'
                            : ru
                              ? 'истёк'
                              : 'expired'}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-text-muted">{formatDateTime(entry.expiresAt)}</td>
                    <td className="px-3 py-3 text-text-muted">
                      {entry.reasonCode}
                      <span className="block text-xs">{entry.reasonText}</span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        {entry.active ? (
                          <>
                            <Link
                              href={`/platform/support/${entry.wikiId}`}
                              className="inline-flex h-9 items-center rounded-[var(--radius-control)] border border-border-strong bg-surface-1 px-3 text-sm font-medium text-text hover:bg-surface-2"
                            >
                              {ru ? 'Просмотр' : 'View'}
                            </Link>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void revoke(entry.id)}
                              isLoading={busy}
                            >
                              {ru ? 'Отозвать' : 'Revoke'}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!loading && grants.length === 0 ? (
            <p className="p-6 text-sm text-text-muted">
              {ru ? 'Грантов доступа поддержки пока нет.' : 'No support access grants yet.'}
            </p>
          ) : null}
          {loading ? (
            <p className="p-6 text-sm text-text-muted">
              {ru ? 'Загрузка грантов.' : 'Loading grants.'}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
