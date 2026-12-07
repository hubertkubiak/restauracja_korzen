import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

/** Resets the database to the demo seed (known vouchers, promo codes, staff accounts). */
export default function globalSetup() {
  execSync('pnpm run seed', { cwd: resolve(import.meta.dirname, '../..'), stdio: 'inherit' });
}
