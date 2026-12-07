import request from 'supertest';
import { loadConfig } from '../src/config';
import { createLogger } from '../src/logger';
import { buildContext } from '../src/bootstrap';
import { createApp } from '../src/app';
import { features } from '../src/features';
import type { AppContext } from '../src/context';

/** Mutable clock for deterministic tests. Default: Monday 2026-12-07 13:00 Warsaw. */
export class TestClock {
  constructor(public current = new Date('2026-12-07T12:00:00Z')) {}
  now = () => new Date(this.current.getTime());
  advance(ms: number) {
    this.current = new Date(this.current.getTime() + ms);
  }
  set(iso: string) {
    this.current = new Date(iso);
  }
}

export function createTestApp(overrides: Record<string, string> = {}) {
  const config = loadConfig({ ...process.env, ...overrides });
  const log = createLogger('silent', false);
  const clock = new TestClock();
  const ctx = buildContext(config, log, clock.now);
  const f = features(ctx);
  const app = createApp(ctx, { routers: f.routers, rawRouters: f.rawRouters });
  return { app, ctx, clock, http: () => request(app) };
}

const TABLES = [
  'OrderEvent',
  'OrderItem',
  'VoucherTransaction',
  'Order',
  'Voucher',
  'PromoCode',
  'Reservation',
  'EventInquiry',
  'Session',
  'StaffUser',
  'StripeEvent',
  'DemoOutbox',
  'AppSetting',
];

export async function resetDb(ctx: AppContext) {
  await ctx.db.$executeRawUnsafe(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(', ')} CASCADE`);
}
