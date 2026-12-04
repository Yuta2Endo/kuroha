import { NextResponse } from 'next/server';

import { devOutboxEnabled, listDevEmails } from '@/lib/dev-outbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  if (!devOutboxEnabled()) {
    return new NextResponse(null, { status: 404 });
  }

  return NextResponse.json(
    { emails: listDevEmails() },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
