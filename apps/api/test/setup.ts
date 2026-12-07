import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';

loadEnv({ path: resolve(import.meta.dirname, '../../../.env'), quiet: true });
process.env['NODE_ENV'] = 'test';
process.env['DATABASE_URL'] =
  process.env['TEST_DATABASE_URL'] ?? 'postgresql://korzen:korzen@localhost:5433/korzen_test';
process.env['STRIPE_FAKE'] = 'true';
process.env['STRIPE_WEBHOOK_SECRET'] = 'whsec_test_secret';
process.env['STRAPI_READ_TOKEN'] = '';
process.env['STRAPI_WEBHOOK_SECRET'] = 'test-cms-secret';
process.env['DEMO_MODE'] = 'true';
process.env['DEMO_ALWAYS_OPEN'] = 'false';
process.env['MAIL_TRANSPORT'] = 'demo-outbox';
process.env['SESSION_SECRET'] ??= 'test-session-secret';
process.env['VOUCHER_PEPPER'] ??= 'test-voucher-pepper';
process.env['DEMO_STAFF_PASSWORD'] = 'demo-password-123';
process.env['TURNSTILE_SECRET_KEY'] = '';
