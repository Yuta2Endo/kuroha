'use client';

import { ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { confirmStepUp, getStepUpStatus, revokeStepUp, type StepUpStatus } from '@/lib/step-up-api';
import { WikiApiError } from '@/lib/wiki-api';

type Method = 'password' | 'code';

const CODE_PATTERN = /^\d{6,8}$/;

function formatTime(value: string | null): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString();
}

export function StepUpSettings() {
  const [status, setStatus] = useState<StepUpStatus | null>(null);
  const [method, setMethod] = useState<Method>('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'load' | 'confirm' | 'lock' | null>('load');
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
    const input = method === 'password' ? { password } : { code };
    setBusy('confirm');
    setError(null);
    setNotice(null);
    try {
      const next = await confirmStepUp(input);
      setStatus(next);
      setPassword('');
      setCode('');
      setNotice('Sensitive actions are unlocked for a short time.');
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : 'The confirmation could not be completed.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleLock() {
    setBusy('lock');
    setError(null);
    setNotice(null);
    try {
      setStatus(await revokeStepUp());
      setPassword('');
      setCode('');
      setNotice('Sensitive actions are locked for this session.');
    } catch (caught) {
      setError(
        caught instanceof WikiApiError ? caught.message : 'Sensitive actions could not be locked.',
      );
    } finally {
      setBusy(null);
    }
  }

  function selectMethod(next: Method) {
    setMethod(next);
    setError(null);
    setNotice(null);
  }

  const submitDisabled =
    busy !== null || (method === 'password' ? password.length === 0 : !CODE_PATTERN.test(code));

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
          Platform administration and destructive Wiki changes ask for a fresh confirmation. Use
          your password or a six-digit code from your authenticator app. A confirmation lasts ten
          minutes by default.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">
            Status:{' '}
            {status?.active ? (
              <Badge variant="success">Unlocked until {formatTime(status.expiresAt)}</Badge>
            ) : (
              <Badge variant="neutral">Locked</Badge>
            )}
          </p>
          {status?.active ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={busy === 'lock'}
              disabled={busy !== null}
              onClick={handleLock}
            >
              Lock now
            </Button>
          ) : null}
        </div>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="danger">{error}</Alert> : null}

        <form className="space-y-4" onSubmit={handleConfirm}>
          <div className="space-y-2">
            <p id="step-up-method-label" className="text-sm font-medium text-text">
              Confirmation method
            </p>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-labelledby="step-up-method-label"
            >
              <Button
                type="button"
                size="sm"
                variant={method === 'password' ? 'primary' : 'secondary'}
                aria-pressed={method === 'password'}
                onClick={() => selectMethod('password')}
              >
                Password
              </Button>
              <Button
                type="button"
                size="sm"
                variant={method === 'code' ? 'primary' : 'secondary'}
                aria-pressed={method === 'code'}
                onClick={() => selectMethod('code')}
              >
                Authenticator code
              </Button>
            </div>
          </div>

          {method === 'password' ? (
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              hint="Confirms that you are still the person using this session."
            />
          ) : (
            <Input
              label="Authenticator code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={8}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))}
              hint="Six-digit code from the authenticator app you enrolled for this account."
            />
          )}

          <Button type="submit" disabled={submitDisabled}>
            {busy === 'confirm' ? 'Confirming...' : 'Unlock sensitive actions'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
