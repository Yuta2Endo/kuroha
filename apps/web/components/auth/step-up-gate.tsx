'use client';

import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Alert, Button, Input } from '@kuroha/ui';

import {
  confirmPasskeyStepUp,
  confirmStepUp,
  getPasskeyStepUpOptions,
  getStepUpMethods,
  type StepUpMethod,
} from '@/lib/step-up-api';
import { subscribeToStepUpChallenges, type StepUpChallenge } from '@/lib/step-up-challenge';
import { WikiApiError } from '@/lib/api-request';

type Method = 'password' | 'code' | 'passkey';

const CODE_PATTERN = /^\d{6,8}$/;

const SCOPE_LABELS: Record<string, string> = {
  'platform:tenants_read': 'view tenant details',
  'platform:tenants_manage': 'manage tenant lifecycle',
  'platform:support_access': 'manage support access',
  'platform:audit_read': 'review platform audit logs',
  'platform:flags_manage': 'manage feature flags',
  'platform:staff_manage': 'manage platform staff',
  'platform:access_review': 'review platform access',
  'platform:feedback_manage': 'triage beta feedback',
  'wiki:update': 'change Wiki settings',
  'wiki:manage_members': 'manage Wiki members',
  'wiki:manage_domains': 'manage Wiki domains',
  'wiki:manage_lifecycle': 'change the Wiki lifecycle',
  'wiki:export': 'export the Wiki archive',
  'page:review': 'review a page',
  'page:publish': 'publish a page',
  'media:manage': 'manage Wiki media',
  'search:reindex': 'rebuild the Wiki search index',
  'community:moderate': 'moderate community content',
  'community:settings': 'change community settings',
};

function toUiMethod(method: StepUpMethod): Method {
  return method === 'totp' ? 'code' : method;
}

function scopeLabel(scope: string): string {
  return SCOPE_LABELS[scope] ?? 'perform this sensitive action';
}

export function StepUpGate() {
  const [challenge, setChallenge] = useState<StepUpChallenge | null>(null);
  const [methods, setMethods] = useState<Method[]>([]);
  const [method, setMethod] = useState<Method>('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [loadingMethods, setLoadingMethods] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribeToStepUpChallenges((next) => {
      setChallenge(next);
      setError(null);
      setPassword('');
      setCode('');
      setBusy(false);
      setMethods([]);
      setLoadingMethods(true);

      getStepUpMethods()
        .then((result) => {
          const available = result.methods.map(toUiMethod);
          setMethods(available);
          setMethod(available[0] ?? 'password');
          if (available.length === 0) {
            setError('No confirmation method is available for this account.');
          }
        })
        .catch(() => {
          setMethods([]);
          setError('The confirmation methods could not be loaded.');
        })
        .finally(() => setLoadingMethods(false));
    });
  }, []);

  useEffect(() => {
    if (challenge) {
      dialogRef.current?.focus();
    }
  }, [challenge]);

  useEffect(() => {
    if (!challenge) {
      return;
    }

    const active = challenge;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        setChallenge(null);
        active.cancel();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );

      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [challenge, busy]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      if (method === 'passkey') {
        if (!browserSupportsWebAuthn()) {
          setError('This browser does not support passkeys.');
          return;
        }

        const options = await getPasskeyStepUpOptions(challenge.scope);
        const assertion = await startAuthentication({ optionsJSON: options });
        await confirmPasskeyStepUp(assertion);
      } else if (method === 'code') {
        await confirmStepUp({ code, scope: challenge.scope });
      } else {
        await confirmStepUp({ password, scope: challenge.scope });
      }

      const completed = challenge;
      setChallenge(null);
      completed.complete();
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
      setBusy(false);
    }
  }

  function handleCancel() {
    if (!challenge || busy) {
      return;
    }

    const cancelled = challenge;
    setChallenge(null);
    cancelled.cancel();
  }

  if (!challenge) {
    return null;
  }

  const submitDisabled =
    busy ||
    loadingMethods ||
    methods.length === 0 ||
    (method === 'password'
      ? password.length === 0
      : method === 'code'
        ? !CODE_PATTERN.test(code)
        : false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="step-up-gate-title"
        aria-describedby="step-up-gate-description"
        tabIndex={-1}
        className="w-full max-w-md rounded-[var(--radius-card)] border border-border bg-surface-1 p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start gap-3">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 text-text-muted" />
          <div className="space-y-1">
            <h2 id="step-up-gate-title" className="text-lg font-semibold text-text">
              Confirm this action
            </h2>
            <p id="step-up-gate-description" className="text-sm text-text-muted">
              To {scopeLabel(challenge.scope)}, confirm with your password, authenticator code, or a
              passkey. The confirmation is limited to this action.
            </p>
          </div>
        </div>

        {error ? <Alert variant="danger">{error}</Alert> : null}

        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <p id="step-up-gate-method-label" className="text-sm font-medium text-text">
              Confirmation method
            </p>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-labelledby="step-up-gate-method-label"
            >
              {methods.includes('password') ? (
                <Button
                  type="button"
                  size="sm"
                  variant={method === 'password' ? 'primary' : 'secondary'}
                  aria-pressed={method === 'password'}
                  onClick={() => setMethod('password')}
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
                  onClick={() => setMethod('code')}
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
                  onClick={() => setMethod('passkey')}
                >
                  Passkey
                </Button>
              ) : null}
            </div>
          </div>

          {method === 'password' ? (
            <Input
              ref={passwordRef}
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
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
            />
          ) : (
            <p className="rounded-md border border-border bg-surface-2 p-4 text-sm text-text-muted">
              Your browser will ask for the passkey registered to this account.
            </p>
          )}

          <div className="flex items-center justify-end gap-3">
            <Button type="button" variant="secondary" disabled={busy} onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitDisabled} isLoading={busy}>
              Confirm
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
