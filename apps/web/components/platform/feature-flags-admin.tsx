'use client';

/* eslint-disable jsx-a11y/label-has-associated-control */

import { useEffect, useState } from 'react';

import type { FeatureFlag, PlatformTenant } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent } from '@kuroha/ui';

import {
  createFeatureFlag,
  listFeatureFlags,
  listPlatformTenants,
  removeFeatureFlagOverride,
  setFeatureFlagOverride,
  updateFeatureFlag,
} from '@/lib/platform-api';

import { formatDateTime, Input, selectClassName, Textarea } from './platform-shared';

function FlagCard({
  flag,
  tenants,
  onUpdated,
  onError,
}: {
  flag: FeatureFlag;
  tenants: PlatformTenant[];
  onUpdated: (flag: FeatureFlag) => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState(flag.name);
  const [description, setDescription] = useState(flag.description);
  const [enabled, setEnabled] = useState(flag.enabled);
  const [rollout, setRollout] = useState(String(flag.rolloutPercentage));
  const [isPublic, setIsPublic] = useState(flag.isPublic);
  const [overrideWiki, setOverrideWiki] = useState('');
  const [overrideEnabled, setOverrideEnabled] = useState('true');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      onUpdated(
        await updateFeatureFlag(flag.key, {
          name,
          description,
          enabled,
          rolloutPercentage: Number(rollout),
          isPublic,
        }),
      );
    } catch (caught) {
      onError(caught instanceof Error ? caught.message : 'The flag could not be updated.');
    } finally {
      setBusy(false);
    }
  }

  async function addOverride() {
    if (!overrideWiki) return;
    setBusy(true);
    try {
      onUpdated(await setFeatureFlagOverride(flag.key, overrideWiki, overrideEnabled === 'true'));
    } catch (caught) {
      onError(caught instanceof Error ? caught.message : 'The override could not be set.');
    } finally {
      setBusy(false);
    }
  }

  async function removeOverride(wikiId: string) {
    setBusy(true);
    try {
      await removeFeatureFlagOverride(flag.key, wikiId);
      onUpdated({
        ...flag,
        overrides: flag.overrides.filter((override) => override.wikiId !== wikiId),
      });
    } catch (caught) {
      onError(caught instanceof Error ? caught.message : 'The override could not be removed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-sm font-medium text-text">{flag.key}</p>
            <p className="text-xs text-text-muted">
              Updated {formatDateTime(flag.updatedAt)}
              {flag.isPublic ? ' · public' : ' · internal'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={flag.enabled ? 'success' : 'neutral'}>
              {flag.enabled ? 'enabled' : 'disabled'}
            </Badge>
            <Badge variant="neutral">{flag.rolloutPercentage}%</Badge>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-text">Name</span>
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-text">Rollout percentage</span>
            <Input
              type="number"
              min={0}
              max={100}
              value={rollout}
              onChange={(event) => setRollout(event.target.value)}
            />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="mb-1 block font-medium text-text">Description</span>
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            Enabled globally
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
            />
            Exposed to public clients
          </label>
          <Button size="sm" variant="secondary" onClick={() => void save()} isLoading={busy}>
            Save flag
          </Button>
        </div>

        <div className="border-t border-border pt-4">
          <h4 className="text-sm font-medium text-text">Tenant overrides</h4>
          {flag.overrides.length === 0 ? (
            <p className="mt-1 text-sm text-text-muted">No overrides.</p>
          ) : (
            <ul className="mt-2 space-y-2 text-sm">
              {flag.overrides.map((override) => (
                <li
                  key={override.wikiId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-2"
                >
                  <span>
                    {override.wikiName}{' '}
                    <span className="text-xs text-text-muted">({override.wikiSlug})</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge variant={override.enabled ? 'success' : 'neutral'}>
                      {override.enabled ? 'enabled' : 'disabled'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void removeOverride(override.wikiId)}
                    >
                      Remove
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-56 flex-1 text-sm">
              <span className="mb-1 block font-medium text-text">Tenant</span>
              <select
                className={selectClassName}
                value={overrideWiki}
                onChange={(event) => setOverrideWiki(event.target.value)}
              >
                <option value="">Choose a tenant</option>
                {tenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name} ({tenant.slug})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Value</span>
              <select
                className={selectClassName}
                value={overrideEnabled}
                onChange={(event) => setOverrideEnabled(event.target.value)}
              >
                <option value="true">enabled</option>
                <option value="false">disabled</option>
              </select>
            </label>
            <Button
              size="sm"
              onClick={() => void addOverride()}
              disabled={!overrideWiki}
              isLoading={busy}
            >
              Set override
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function FeatureFlagsAdmin() {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [rollout, setRollout] = useState('100');
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [flagList, tenantList] = await Promise.all([
        listFeatureFlags(),
        listPlatformTenants({}),
      ]);
      setFlags(flagList.flags);
      setTenants(tenantList);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Feature flags could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const flag = await createFeatureFlag({
        key,
        name,
        description,
        enabled,
        rolloutPercentage: Number(rollout),
        isPublic,
      });
      setFlags((current) => [...current, flag].sort((a, b) => a.key.localeCompare(b.key)));
      setKey('');
      setName('');
      setDescription('');
      setEnabled(false);
      setRollout('100');
      setIsPublic(false);
      setNotice(`Flag ${flag.key} created.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The flag could not be created.');
    } finally {
      setBusy(false);
    }
  }

  if (loading && flags.length === 0) {
    return (
      <Card>
        <CardContent className="p-6" aria-busy="true">
          <p className="text-sm text-text-muted">Loading feature flags.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-text">Feature flags</h2>
        <p className="mt-1 text-sm text-text-muted">
          Global flags, deterministic percentage rollouts, and per-tenant overrides. Overrides take
          precedence.
        </p>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <h3 className="font-display text-base font-semibold text-text">Create a flag</h3>
          <form onSubmit={create} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Key</span>
              <Input
                value={key}
                onChange={(event) => setKey(event.target.value)}
                required
                pattern="[a-z0-9_.-]{2,64}"
                placeholder="feature.name"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Name</span>
              <Input value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-text">Rollout percentage</span>
              <Input
                type="number"
                min={0}
                max={100}
                value={rollout}
                onChange={(event) => setRollout(event.target.value)}
              />
            </label>
            <label className="text-sm sm:col-span-2 lg:col-span-3">
              <span className="mb-1 block font-medium text-text">Description</span>
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={2}
              />
            </label>
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-3">
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(event) => setEnabled(event.target.checked)}
                />
                Enabled
              </label>
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(event) => setIsPublic(event.target.checked)}
                />
                Public
              </label>
              <Button type="submit" isLoading={busy}>
                Create flag
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {flags.map((flag) => (
          <FlagCard
            key={flag.key}
            flag={flag}
            tenants={tenants}
            onUpdated={(updated) => {
              setFlags((current) =>
                current.map((entry) => (entry.key === updated.key ? updated : entry)),
              );
              setNotice(`${updated.key} saved.`);
            }}
            onError={setError}
          />
        ))}
      </div>
    </div>
  );
}
