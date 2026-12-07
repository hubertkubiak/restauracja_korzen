import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env['E2E_PORT'] ?? 4000);
const CI = !!process.env['CI'];

/**
 * E2E against the production build of the web app (SSR) + API in STRIPE_FAKE mode.
 * The database is reset to demo seed data before the run (global-setup). Tests share one DB,
 * so they run serially.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './global-setup.ts',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter @korzen/api exec tsx --env-file-if-exists=../../.env src/main.ts',
      url: 'http://localhost:3000/api/v1/health',
      reuseExistingServer: !CI,
      timeout: 120_000,
      env: {
        STRIPE_FAKE: 'true',
        DEMO_MODE: 'true',
        DEMO_ALWAYS_OPEN: 'true',
        DEMO_AUTO_KITCHEN: 'false',
        TURNSTILE_SECRET_KEY: '',
        RATE_LIMIT_DISABLED: 'true',
      },
    },
    {
      command: 'node ../web/dist/web/server/server.mjs',
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: !CI,
      timeout: 120_000,
      env: { PORT: String(PORT), API_INTERNAL_URL: 'http://localhost:3000' },
    },
  ],
});
