import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

const ENDPOINT = 'http://localhost/api/csp-report';

function reportRequest(options: { ip: string; contentType?: string; body: string }): Request {
  return new Request(ENDPOINT, {
    method: 'POST',
    headers: {
      'content-type': options.contentType ?? 'application/csp-report',
      'x-forwarded-for': options.ip,
    },
    body: options.body,
  });
}

function loggedReports(spy: { mock: { calls: unknown[][] } }): Array<Record<string, unknown>> {
  return spy.mock.calls.map((call) => JSON.parse(String(call[0])) as Record<string, unknown>);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CSP report intake', () => {
  it('accepts a legacy csp-report payload and logs sanitized fields', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await POST(
      reportRequest({
        ip: '198.51.100.1',
        body: JSON.stringify({
          'csp-report': {
            'document-uri': 'https://kuroha.example/wiki/page?token=secret#section',
            'violated-directive': "script-src 'self'",
            'effective-directive': 'script-src',
            'blocked-uri': 'inline',
            disposition: 'enforce',
            'source-file': 'https://cdn.example/app.js?v=1',
            'line-number': 42,
          },
        }),
      }),
    );

    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const [report] = loggedReports(warn);
    expect(report).toMatchObject({
      event: 'csp.violation',
      documentUri: 'https://kuroha.example/wiki/page',
      violatedDirective: "script-src 'self'",
      effectiveDirective: 'script-src',
      blockedUri: 'inline',
      disposition: 'enforce',
      sourceFile: 'https://cdn.example/app.js',
      lineNumber: '42',
    });
  });

  it('accepts a Reporting API array and logs every entry', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await POST(
      reportRequest({
        ip: '198.51.100.2',
        contentType: 'application/reports+json',
        body: JSON.stringify([
          {
            type: 'csp-violation',
            url: 'https://kuroha.example/wiki/one?x=1',
            body: {
              'document-uri': 'https://kuroha.example/wiki/one?x=1',
              'effective-directive': 'img-src',
              'blocked-uri': 'https://tracker.example/pixel.png?a=b',
              disposition: 'report',
            },
          },
          {
            type: 'csp-violation',
            url: 'https://kuroha.example/wiki/two',
            body: {
              'document-uri': 'https://kuroha.example/wiki/two',
              'effective-directive': 'style-src',
              'blocked-uri': 'inline',
              disposition: 'report',
            },
          },
        ]),
      }),
    );

    expect(response.status).toBe(204);
    const reports = loggedReports(warn);
    expect(reports).toHaveLength(2);
    expect(reports[0]).toMatchObject({
      effectiveDirective: 'img-src',
      blockedUri: 'https://tracker.example/pixel.png',
    });
    expect(reports[1]).toMatchObject({ effectiveDirective: 'style-src', blockedUri: 'inline' });
  });

  it('rejects an unsupported media type', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await POST(
      reportRequest({ ip: '198.51.100.3', contentType: 'text/plain', body: '{}' }),
    );

    expect(response.status).toBe(415);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(warn).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await POST(reportRequest({ ip: '198.51.100.4', body: '{"csp-report":' }));

    expect(response.status).toBe(400);
    expect(warn).not.toHaveBeenCalled();
  });

  it('rejects a payload whose byte length exceeds the limit even when code units do not', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const body = JSON.stringify({ 'csp-report': { 'document-uri': 'é'.repeat(5_000) } });
    expect(body.length).toBeLessThan(8 * 1024);
    expect(new TextEncoder().encode(body).byteLength).toBeGreaterThan(8 * 1024);

    const response = await POST(reportRequest({ ip: '198.51.100.5', body }));

    expect(response.status).toBe(413);
    expect(warn).not.toHaveBeenCalled();
  });

  it('strips control characters from logged values', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await POST(
      reportRequest({
        ip: '198.51.100.6',
        body: JSON.stringify({
          'csp-report': {
            'violated-directive': "script-src\n\t'self'\u0000",
            'blocked-uri': 'eval',
          },
        }),
      }),
    );

    expect(response.status).toBe(204);
    const report = loggedReports(warn)[0]!;
    expect(report.violatedDirective).toBe("script-src 'self'");
    expect(report.blockedUri).toBe('eval');
  });

  it('drops reports after the per-client limit without logging or retrying', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const ip = '198.51.100.7';
    const body = JSON.stringify({ 'csp-report': { 'effective-directive': 'script-src' } });

    for (let index = 0; index < 60; index += 1) {
      const response = await POST(reportRequest({ ip, body }));
      expect(response.status).toBe(204);
    }
    expect(warn).toHaveBeenCalledTimes(60);

    const dropped = await POST(reportRequest({ ip, body }));
    expect(dropped.status).toBe(204);
    expect(dropped.headers.get('cache-control')).toBe('no-store');
    expect(warn).toHaveBeenCalledTimes(60);
  });
});
