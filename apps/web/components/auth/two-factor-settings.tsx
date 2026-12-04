'use client';

import { ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import {
  AuthApiError,
  disableTwoFactor,
  enableTwoFactor,
  regenerateBackupCodes,
  verifyTwoFactorCode,
} from '@/lib/auth-api';

type Enrolment = {
  totpUri: string;
  secret: string | null;
  backupCodes: string[];
};

function extractSecret(uri: string): string | null {
  try {
    return new URL(uri).searchParams.get('secret');
  } catch {
    return null;
  }
}

export function TwoFactorSettings({ enabled }: { enabled: boolean }) {
  const [isEnabled, setIsEnabled] = useState(enabled);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [regeneratePassword, setRegeneratePassword] = useState('');
  const [newBackupCodes, setNewBackupCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<'start' | 'confirm' | 'disable' | 'regenerate' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function reset() {
    setPassword('');
    setCode('');
    setError(null);
  }

  async function handleStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy('start');

    try {
      const data = (await enableTwoFactor(password)) as {
        totpURI?: string;
        backupCodes?: string[];
      };
      const totpUri = data.totpURI ?? '';
      setEnrolment({
        totpUri,
        secret: extractSecret(totpUri),
        backupCodes: data.backupCodes ?? [],
      });
      setPassword('');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : 'Two-factor enrolment could not be started.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy('confirm');

    try {
      await verifyTwoFactorCode(code.trim());
      setIsEnabled(true);
      setEnrolment(null);
      setCode('');
      setNewBackupCodes(null);
      setRegenerateOpen(false);
      setRegeneratePassword('');
      setNotice('Two-factor authentication is enabled.');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : 'The authentication code could not be verified.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleDisable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy('disable');

    try {
      await disableTwoFactor(password);
      setIsEnabled(false);
      setNewBackupCodes(null);
      setRegenerateOpen(false);
      setRegeneratePassword('');
      reset();
      setNotice('Two-factor authentication is disabled.');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : 'Two-factor authentication could not be disabled.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleRegenerateBackupCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy('regenerate');

    try {
      const codes = await regenerateBackupCodes(regeneratePassword);
      if (codes.length === 0) {
        setError('No backup codes were returned. Try again.');
        return;
      }
      setNewBackupCodes(codes);
      setRegeneratePassword('');
      setRegenerateOpen(false);
      setNotice('New backup codes were generated. Previous codes no longer work.');
    } catch (caught) {
      setError(
        caught instanceof AuthApiError
          ? caught.message
          : 'New backup codes could not be generated.',
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-accent-text" aria-hidden="true" />
            Two-factor authentication
            <Badge variant={isEnabled ? 'accent' : 'neutral'}>{isEnabled ? 'On' : 'Off'}</Badge>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <Alert variant="danger">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}

        {isEnabled ? (
          <>
            <p className="text-sm text-text-muted">
              Sign-in requires a six-digit code from your authenticator app or a backup code.
              Disabling two-factor authentication asks for your password.
            </p>
            <div className="space-y-3 rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
              <div>
                <p className="text-sm font-medium text-text">Backup codes</p>
                <p className="text-sm text-text-muted">
                  Generate a new set if you lost them or think they were exposed. Previous codes
                  stop working immediately.
                </p>
              </div>

              {newBackupCodes ? (
                <div className="space-y-3">
                  <Alert variant="warning">
                    Store these codes now. They are shown only once, and previous codes no longer
                    work.
                  </Alert>
                  <ul className="grid gap-1 font-mono text-sm text-text sm:grid-cols-2">
                    {newBackupCodes.map((backupCode) => (
                      <li key={backupCode}>{backupCode}</li>
                    ))}
                  </ul>
                  <Button type="button" variant="secondary" onClick={() => setNewBackupCodes(null)}>
                    Done
                  </Button>
                </div>
              ) : regenerateOpen ? (
                <form className="space-y-4" onSubmit={handleRegenerateBackupCodes} noValidate>
                  <Input
                    label="Password"
                    type="password"
                    name="regenerate-password"
                    autoComplete="current-password"
                    hint="Required to replace the current codes."
                    required
                    value={regeneratePassword}
                    onChange={(event) => setRegeneratePassword(event.target.value)}
                  />
                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" isLoading={busy === 'regenerate'}>
                      Generate backup codes
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy === 'regenerate'}
                      onClick={() => {
                        setRegenerateOpen(false);
                        setRegeneratePassword('');
                        setError(null);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setRegenerateOpen(true);
                  }}
                >
                  Generate new backup codes
                </Button>
              )}
            </div>
            <form className="space-y-4" onSubmit={handleDisable} noValidate>
              <Input
                label="Password"
                type="password"
                name="disable-password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Button type="submit" variant="secondary" isLoading={busy === 'disable'}>
                Disable two-factor authentication
              </Button>
            </form>
          </>
        ) : enrolment ? (
          <>
            <p className="text-sm text-text-muted">
              Add this account to your authenticator app, then enter the current code to finish. The
              secret and backup codes are shown once.
            </p>
            {enrolment.secret ? (
              <div className="rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
                <p className="text-xs uppercase tracking-wide text-text-muted">Manual key</p>
                <code className="mt-1 block break-all font-mono text-sm text-text">
                  {enrolment.secret}
                </code>
                <p className="mt-3 text-xs uppercase tracking-wide text-text-muted">Setup URI</p>
                <code className="mt-1 block break-all font-mono text-xs text-text-muted">
                  {enrolment.totpUri}
                </code>
              </div>
            ) : (
              <Alert variant="warning">
                The authenticator setup URI could not be read. Start enrolment again.
              </Alert>
            )}
            {enrolment.backupCodes.length > 0 ? (
              <div className="rounded-[var(--radius-control)] border border-border bg-surface-2 p-4">
                <p className="text-xs uppercase tracking-wide text-text-muted">Backup codes</p>
                <ul className="mt-2 grid gap-1 font-mono text-sm text-text sm:grid-cols-2">
                  {enrolment.backupCodes.map((backupCode) => (
                    <li key={backupCode}>{backupCode}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <form className="space-y-4" onSubmit={handleConfirm} noValidate>
              <Input
                label="Authentication code"
                name="confirm-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
              <div className="flex flex-wrap gap-3">
                <Button type="submit" isLoading={busy === 'confirm'}>
                  Confirm and enable
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEnrolment(null);
                    setCode('');
                    setError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </>
        ) : (
          <>
            <p className="text-sm text-text-muted">
              Add a second factor with an authenticator app. Platform staff and Wiki owners must
              enable it before a production launch.
            </p>
            <form className="space-y-4" onSubmit={handleStart} noValidate>
              <Input
                label="Password"
                type="password"
                name="enable-password"
                autoComplete="current-password"
                hint="Required to start enrolment."
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Button type="submit" isLoading={busy === 'start'}>
                Set up two-factor authentication
              </Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
