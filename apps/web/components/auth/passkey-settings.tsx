'use client';

import { KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import {
  addPasskey,
  AuthApiError,
  deletePasskey,
  listPasskeys,
  type PasskeySummary,
} from '@/lib/auth-api';

function supportsPasskeys(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined';
}

function formatDate(value: string | Date): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : date.toLocaleDateString();
}

export function PasskeySettings() {
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'load' | 'add' | 'remove' | null>('load');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setBusy('load');
    try {
      setPasskeys(await listPasskeys());
      setError(null);
    } catch (caught) {
      setError(caught instanceof AuthApiError ? caught.message : 'Passkeys could not be loaded.');
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy('add');
    try {
      await addPasskey(name.trim() || 'Passkey');
      setName('');
      setNotice('Passkey added. You can now use it to sign in.');
      await load();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : 'The passkey could not be added. The browser may have cancelled the request.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove(id: string) {
    setError(null);
    setNotice(null);
    setBusy('remove');
    try {
      await deletePasskey(id);
      setNotice('Passkey removed.');
      await load();
    } catch (caught) {
      setError(
        caught instanceof AuthApiError ? caught.message : 'The passkey could not be removed.',
      );
    } finally {
      setBusy(null);
    }
  }

  const supported = supportsPasskeys();

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <KeyRound aria-hidden className="size-5" />
          Passkeys
        </CardTitle>
        <Badge variant={passkeys.length > 0 ? 'success' : 'neutral'}>
          {passkeys.length > 0 ? `${passkeys.length} registered` : 'Not set up'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-text-muted">
          A passkey signs you in with your device unlock, fingerprint, or security key instead of
          typing a password. It is bound to this site and cannot be reused elsewhere.
        </p>

        {!supported ? (
          <Alert variant="info">
            This browser does not support passkeys. Try a current version of Chrome, Edge, Safari,
            or Firefox.
          </Alert>
        ) : null}

        {error ? <Alert variant="danger">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}

        {busy === 'load' ? (
          <p className="text-sm text-text-muted">Loading passkeys…</p>
        ) : passkeys.length === 0 ? (
          <p className="text-sm text-text-muted">No passkeys are registered yet.</p>
        ) : (
          <ul className="space-y-3">
            {passkeys.map((passkey) => (
              <li
                key={passkey.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface-1 p-4"
              >
                <div>
                  <p className="font-medium text-text">{passkey.name || 'Passkey'}</p>
                  <p className="text-sm text-text-muted">
                    Added {formatDate(passkey.createdAt)}
                    {passkey.deviceType === 'multiDevice' ? ' · synced across devices' : ''}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => void handleRemove(passkey.id)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}

        {supported ? (
          <form className="space-y-3" onSubmit={(event) => void handleAdd(event)}>
            <Input
              label="Passkey name"
              hint="Optional label, for example “Work laptop”."
              value={name}
              maxLength={64}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" disabled={busy !== null}>
              {busy === 'add' ? 'Waiting for your device…' : 'Add a passkey'}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
