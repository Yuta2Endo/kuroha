import 'server-only';

import { Resend } from 'resend';

import { recordDevEmail } from './dev-outbox';

type AuthEmailInput = {
  to: string;
  subject: string;
  url: string;
  kind: 'verification' | 'password-reset';
};

const apiKey = process.env.RESEND_API_KEY;
const from = process.env.RESEND_FROM_EMAIL ?? 'KUROHA <noreply@kuroha.org>';
const resend = apiKey ? new Resend(apiKey) : null;

function renderText({ subject, url }: AuthEmailInput): string {
  return [
    `${subject}`,
    '',
    url,
    '',
    'If you did not request this, you can ignore this email.',
  ].join('\n');
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

function renderHtml({ subject, url, kind }: AuthEmailInput): string {
  const action = kind === 'verification' ? 'Verify email' : 'Reset password';
  return [
    '<div style="font-family:Inter,Arial,sans-serif;line-height:1.6;color:#17171d">',
    `<h1 style="font-family:'Exo 2',Arial,sans-serif;font-size:20px">${escapeHtml(subject)}</h1>`,
    `<p><a href="${escapeHtml(url)}" style="color:#b51f35">${escapeHtml(action)}</a></p>`,
    '<p>If you did not request this, you can ignore this email.</p>',
    '</div>',
  ].join('');
}

export function sendAuthEmail(input: AuthEmailInput): void {
  // Record synchronously for the local development outbox before any network work.
  recordDevEmail(input);

  if (!resend) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[auth-email:dev] ${input.subject} -> ${input.to}: captured in development outbox`,
      );
    } else {
      console.error('[auth-email] RESEND_API_KEY is not configured; the email was not sent.');
    }
    return;
  }

  // Do not await: email latency must not become an account-enumeration timing signal.
  void resend.emails
    .send({
      from,
      to: input.to,
      subject: input.subject,
      text: renderText(input),
      html: renderHtml(input),
    })
    .catch((error: unknown) => {
      console.error('[auth-email] delivery failed', error instanceof Error ? error.message : error);
    });
}
