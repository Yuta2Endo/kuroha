import { NextResponse } from 'next/server';

const MAX_REPORT_BYTES = 8 * 1024;
const MAX_FIELD_LENGTH = 512;

type CspReportBody = {
  'csp-report'?: Record<string, unknown>;
  body?: Record<string, unknown>;
};

function readString(report: Record<string, unknown>, key: string): string {
  const value = report[key];
  if (typeof value !== 'string') return '';
  return value.slice(0, MAX_FIELD_LENGTH);
}

export async function POST(request: Request) {
  const contentType = request.headers.get('content-type') ?? '';
  const accepted =
    contentType.includes('application/csp-report') ||
    contentType.includes('application/reports+json') ||
    contentType.includes('application/json');

  if (!accepted) {
    return new NextResponse(null, { status: 415 });
  }

  const text = await request.text();
  if (text.length > MAX_REPORT_BYTES) {
    return new NextResponse(null, { status: 413 });
  }

  let payload: CspReportBody | Record<string, unknown>;
  try {
    payload = JSON.parse(text) as CspReportBody | Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const report =
    (payload as CspReportBody)['csp-report'] ??
    (payload as CspReportBody).body ??
    (payload as Record<string, unknown>);

  console.warn(
    JSON.stringify({
      event: 'csp.violation',
      documentUri: readString(report, 'document-uri'),
      violatedDirective: readString(report, 'violated-directive'),
      effectiveDirective: readString(report, 'effective-directive'),
      blockedUri: readString(report, 'blocked-uri'),
      disposition: readString(report, 'disposition'),
      sourceFile: readString(report, 'source-file'),
      lineNumber: readString(report, 'line-number'),
    }),
  );

  return new NextResponse(null, { status: 204 });
}
