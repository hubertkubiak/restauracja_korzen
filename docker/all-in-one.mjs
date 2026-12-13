// Runs migrations, the API and the SSR web server in one container (see all-in-one.Dockerfile).
// The web server starts only once the API is healthy, so a cold start never serves (or lets the CDN
// cache) pages rendered without content. If either process exits, the container exits too.
import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';

const api = `http://127.0.0.1:${process.env.API_PORT ?? 3000}`;
const children = new Set();
let stopping = false;

function run(...args) {
  const child = spawn(process.execPath, args, {
    stdio: 'inherit',
    env: { ...process.env, API_INTERNAL_URL: api },
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code; // Node exits on its own once the children are gone
  for (const child of children) child.kill('SIGTERM');
}

process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));

/**
 * The Prisma CLI needs about a minute on a 0.1 CPU free instance, and it would run on every wake-up.
 * Skip it when all migrations are recorded as applied; on any doubt let Prisma decide.
 */
async function migrationsApplied() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    await db.connect();
    const { rows } = await db.query(
      'SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL',
    );
    const applied = new Set(rows.map((row) => row.migration_name));
    const entries = await readdir('prisma/migrations', { withFileTypes: true });
    return entries.every((entry) => !entry.isDirectory() || applied.has(entry.name));
  } catch {
    return false; // e.g. an empty database
  } finally {
    await db.end().catch(() => undefined);
  }
}

if (!(await migrationsApplied()) && !stopping) {
  const migrate = run('node_modules/prisma/build/index.js', 'migrate', 'deploy');
  const code = await new Promise((done) => migrate.once('exit', done));
  if (code !== 0) stop(1);
}

if (!stopping) run('apps/api/dist/main.js').once('exit', (code) => stop(code || 1));
while (!stopping) {
  const healthy = await fetch(`${api}/api/v1/health`).then(
    (res) => res.ok,
    () => false,
  );
  if (healthy) break;
  await sleep(250);
}
if (!stopping) run('apps/web/dist/web/server/server.mjs').once('exit', (code) => stop(code || 1));
