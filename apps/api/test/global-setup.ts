import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';

/** Applies migrations to the dedicated test database once per run. */
export default function setup() {
  const root = resolve(import.meta.dirname, '../../..');
  loadEnv({ path: resolve(root, '.env'), quiet: true });
  const url =
    process.env['TEST_DATABASE_URL'] ?? 'postgresql://korzen:korzen@localhost:5433/korzen_test';
  execSync('pnpm exec prisma migrate deploy', {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
