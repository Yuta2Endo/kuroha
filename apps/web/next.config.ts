import type { NextConfig } from 'next';

const isProduction = process.env.NODE_ENV === 'production';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isProduction
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Playwright starts a second web server against the step-up-enabled API.
  // Each dev server needs its own build directory so Turbopack does not share
  // a lock with the default server.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  transpilePackages: ['@kuroha/config', '@kuroha/contracts', '@kuroha/ui'],
  // Do not add serverExternalPackages here. Next 16.5's Turbopack build rewrites
  // external package ids with a hash suffix (for example `pg-ad45...`), and the
  // deployed server then fails with MODULE_NOT_FOUND. Bundling works for both pg
  // and @node-rs/argon2; see docs/handover/DEPLOYMENT.md.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        source: '/w/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' }],
      },
    ];
  },
};

export default nextConfig;
