'use client';

import { ShieldCheck } from 'lucide-react';
import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser';
import { useEffect, useState, type FormEvent } from 'react';

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@kuroha/ui';

import { AUTH_CHANGED_EVENT } from '@/lib/auth-api';
import {
  confirmPasskeyStepUp,
  confirmStepUp,
  getPasskeyStepUpOptions,
  getStepUpMethods,
  getStepUpStatus,
  revokeStepUp,
  type StepUpMethod,
  type StepUpStatus,
} from '@/lib/step-up-api';
import { WikiApiError } from '@/lib/wiki-api';

type Method = 'password' | 'code' | 'passkey';

const CODE_PATTERN = /^\d{6,8}$/;

function toUiMethod(method: StepUpMethod): Method {
  return method === 'totp' ? 'code' : method;
}

function formatTime(value: string | null): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString();
}

export function StepUpSettings() {
  const [status, setStatus] = useState<StepUpStatus | null>(null);
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [method, setMethod] = useState<Method>('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'load' | 'confirm' | 'lock' | null>('load');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setBusy('load');
    try {
      const [nextStatus, nextMethods] = await Promise.all([getStepUpStatus(), getStepUpMethods()]);
      const available = nextMethods.methods.map(toUiMethod);

      setStatus(nextStatus);
      setMethods(available);
      setMethod((current) =>
        available.includes(current) ? current : (available[0] ?? 'password'),
      );
      setError(
        available.length === 0 ? 'No confirmation method is available for this account.' : null,
      );
    } catch (caught) {
      setMethods([]);
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : 'The step-up settings could not be loaded.',
      );
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();

    function handleAuthChanged() {
      void load();
    }

    window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
  }, []);

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('confirm');
    setError(null);
    setNotice(null);
    try {
      let next: StepUpStatus;

      if (method === 'passkey') {
        if (!browserSupportsWebAuthn()) {
          setError('This browser does not support passkeys.');
          return;
        }

        const options = await getPasskeyStepUpOptions();
        const assertion = await startAuthentication({ optionsJSON: options });
        next = await confirmPasskeyStepUp(assertion);
      } else {
        next = await confirmStepUp(method === 'password' ? { password } : { code });
      }

      setStatus(next);
      setPassword('');
      setCode('');
      setNotice('Sensitive actions are unlocked for a short time.');
    } catch (caught) {
      if (
        method === 'passkey' &&
        (caught as { name?: string } | null)?.name === 'NotAllowedError'
      ) {
        setError('Passkey confirmation was cancelled.');
      } else {
        setError(
          caught instanceof WikiApiError
            ? caught.message
            : 'The confirmation could not be completed.',
        );
      }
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
    busy !== null ||
    (method === 'password'
      ? password.length === 0
      : method === 'code'
        ? !CODE_PATTERN.test(code)
        : false);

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
          Platform administration and destructive Wiki changes ask for a fresh confirmation. Use one
          of the methods available to this account: password, authenticator code, or a registered
          passkey. A confirmation lasts ten minutes by default.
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

        {methods === null ? (
          <p className="text-sm text-text-muted">Loading confirmation methods…</p>
        ) : methods.length === 0 ? null : (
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
                {methods.includes('password') ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={method === 'password' ? 'primary' : 'secondary'}
                    aria-pressed={method === 'password'}
                    onClick={() => selectMethod('password')}
                  >
                    Password
                  </Button>
                ) : null}
                {methods.includes('code') ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={method === 'code' ? 'primary' : 'secondary'}
                    aria-pressed={method === 'code'}
                    onClick={() => selectMethod('code')}
                  >
                    Authenticator code
                  </Button>
                ) : null}
                {methods.includes('passkey') ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={method === 'passkey' ? 'primary' : 'secondary'}
                    aria-pressed={method === 'passkey'}
                    onClick={() => selectMethod('passkey')}
                  >
                    Passkey
                  </Button>
                ) : null}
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
            ) : method === 'code' ? (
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
            ) : (
              <div className="rounded-md border border-border bg-surface-2 p-4">
                <p className="text-sm text-text-muted">
                  Your browser will ask for the passkey registered to this account. Passkey
                  confirmation checks that the credential belongs to you and this site.
                </p>
              </div>
            )}

            <Button type="submit" disabled={submitDisabled}>
              {busy === 'confirm'
                ? 'Confirming...'
                : method === 'passkey'
                  ? 'Confirm with a passkey'
                  : 'Unlock sensitive actions'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
