// Runs the Strapi CLI with the monorepo's root .env (Strapi honours ENV_PATH).
// If the CMS dependencies are not installed, explains how to do it and exits cleanly so that
// `pnpm dev` still starts web + api (the API falls back to built-in seed content).
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');
const { spawn } = require('node:child_process');

const root = resolve(__dirname, '..');
if (!existsSync(resolve(root, 'node_modules/@strapi/strapi'))) {
  console.warn('[cms] Strapi is not installed — run `pnpm cms:install` (API uses built-in seed content meanwhile).');
  process.exit(0);
}
process.env.ENV_PATH ??= resolve(root, '../../.env');
const child = spawn('npx', ['strapi', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit', shell: true, env: process.env });
child.on('exit', (code) => process.exit(code ?? 0));
