import { fileURLToPath } from 'node:url';

import { transformWithOxc } from 'vite';
import { defineConfig } from 'vitest/config';

const resolveFromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  // The web app keeps `jsx: preserve` for Next.js, which the test transform does
  // not compile. Compile TSX with Oxc first so component tests can run.
  plugins: [
    {
      name: 'test-compile-tsx',
      enforce: 'pre',
      async transform(code, id) {
        if (!id.endsWith('.tsx')) {
          return null;
        }
        const result = await transformWithOxc(code, id, {
          jsx: { runtime: 'automatic' },
        });
        return { code: result.code, map: result.map };
      },
    },
  ],
  resolve: {
    alias: {
      '@kuroha/config': resolveFromRoot('./packages/config/src'),
      '@kuroha/contracts': resolveFromRoot('./packages/contracts/src'),
      '@kuroha/ui': resolveFromRoot('./packages/ui/src'),
      '@': resolveFromRoot('./apps/web'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: [
      'packages/config/src/**/*.test.ts',
      'packages/contracts/src/**/*.test.ts',
      'packages/ui/src/**/*.test.{ts,tsx}',
      'apps/web/**/*.test.{ts,tsx}',
      'apps/worker/src/**/*.test.ts',
      'apps/api/scripts/**/*.test.mjs',
    ],
    exclude: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/e2e/**'],
    css: false,
  },
});
