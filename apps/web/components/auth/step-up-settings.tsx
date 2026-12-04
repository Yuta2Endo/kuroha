'use client';

import { ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { confirmStepUp, getStepUpStatus, type StepUpStatus } from '@/lib/step-up-api';
import { WikiApiError } from '@/lib/wiki-api';

function formatTime(value: string | null): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString();
}

export function StepUpSettings() {
  const [status, setStatus] = useState<StepUpStatus | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'load' | 'confirm' | null>('load');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setBusy('load');
    try {
      setStatus(await getStepUpStatus());
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof WikiApiError ? caught.message : 'The step-up status could not be loaded.',
      );
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('confirm');
    setError(null);
    setNotice(null);
    try {
      const next = await confirmStepUp(password);
      setStatus(next);
      setPassword('');
      setNotice('Sensitive actions are unlocked for a short time.');
    } catch (caught) {
      setError(
        caught instanceof WikiApiError ? caught.message : 'The password could not be confirmed.',
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-4" />
          Sensitive actions
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-text-muted">
          Platform administration and destructive Wiki changes ask for a fresh password
          confirmation. A confirmation lasts ten minutes by default.
        </p>

        <p className="text-sm">
          Status:{' '}
          {status?.active ? (
            <Badge variant="success">Unlocked until {formatTime(status.expiresAt)}</Badge>
          ) : (
            <Badge variant="neutral">Locked</Badge>
          )}
        </p>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="danger">{error}</Alert> : null}

        <form className="space-y-4" onSubmit={handleConfirm}>
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint="Confirms that you are still the person using this session."
          />
          <Button type="submit" disabled={busy !== null || password.length === 0}>
            {busy === 'confirm' ? 'Confirming...' : 'Unlock sensitive actions'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
