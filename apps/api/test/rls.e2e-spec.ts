import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

describe('Row-level security policies (Stage B)', () => {
  it('enforces tenant isolation as a non-owner role', async () => {
    const cwd = path.resolve(__dirname, '..');

    try {
      const { stdout } = await run(process.execPath, ['scripts/verify-rls.mjs'], {
        cwd,
        env: {
          ...process.env,
          NODE_ENV: 'test',
        },
        timeout: 60_000,
      });

      expect(stdout).toContain('RLS verification passed');
    } catch (error) {
      const failure = error as { stdout?: string; stderr?: string };
      throw new Error(
        `RLS verification script failed.\nstdout:\n${failure.stdout ?? ''}\nstderr:\n${
          failure.stderr ?? ''
        }`,
      );
    }
  });
});
