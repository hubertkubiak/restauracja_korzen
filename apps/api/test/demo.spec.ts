import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb } from './helpers';
import type { FakeGateway } from '../src/payments/fake-gateway';
import { runAutoKitchen } from '../src/demo/auto-kitchen';
import { isDemoResetDue, resetDemo } from '../src/demo/seed-data';
import { runLocked } from '../src/jobs/scheduler';
import { alertUnacceptedOrders } from '../src/jobs/jobs';

const { app, http, ctx, clock } = createTestApp();
const gateway = ctx.payments as FakeGateway;
afterAll(() => ctx.db.$disconnect());
beforeEach(async () => {
  await resetDb(ctx);
  clock.set('2026-12-07T12:00:00Z');
});

async function placeOrder(agent = request.agent(app)) {
  const res = await agent
    .post('/api/v1/orders')
    .set('Idempotency-Key', `demo-${Math.random()}`)
    .send({
      type: 'pickup',
      scheduledFor: 'asap',
      lines: [{ menuItemId: 'zurek-na-zakwasie', quantity: 1 }],
      customer: { name: 'Demo Gość', phone: '+48 600 100 200', email: 'demo@example.com' },
      consents: { terms: true },
    });
  const o = await ctx.db.order.findUniqueOrThrow({ where: { publicId: res.body.publicId } });
  await gateway.complete(o.stripeSessionId!, 'success');
  return o;
}

describe('demo outbox', () => {
  it('shows each browser only its own messages and serves PDF attachments', async () => {
    const a = request.agent(app);
    const b = request.agent(app);
    await a.get('/api/v1/demo/info');
    await b.get('/api/v1/demo/info');
    await placeOrder(a);
    const inboxA = await a.get('/api/v1/demo/outbox');
    expect(inboxA.headers['x-robots-tag']).toBe('noindex');
    expect(inboxA.body).toHaveLength(1);
    expect((await b.get('/api/v1/demo/outbox')).body).toHaveLength(0);
    expect((await b.get(`/api/v1/demo/outbox/${inboxA.body[0].id}/attachment`)).status).toBe(404);
  });

  it('exposes demo info (accounts, test vouchers)', async () => {
    const info = await http().get('/api/v1/demo/info');
    expect(info.body.staffAccounts).toHaveLength(4);
    expect(info.body.testVouchers[0].code).toBe('KORZ-TEST-AAAA');
  });
});

describe('auto-kitchen', () => {
  it('moves statuses after 45/60/90/120 s without staff action', async () => {
    const o = await placeOrder();
    // events are stamped by the DB clock; move the test clock relative to "now"
    clock.set(new Date(Date.now() + 46_000).toISOString());
    expect(await runAutoKitchen(ctx)).toBe(1);
    expect((await ctx.db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe('accepted');
    expect(await runAutoKitchen(ctx)).toBe(0); // 60 s not yet elapsed
    clock.set(new Date(Date.now() + 61_000).toISOString());
    await runAutoKitchen(ctx);
    clock.set(new Date(Date.now() + 152_000).toISOString());
    await runAutoKitchen(ctx);
    clock.set(new Date(Date.now() + 273_000).toISOString());
    await runAutoKitchen(ctx);
    const done = await ctx.db.order.findUniqueOrThrow({ where: { id: o.id } });
    expect(done.status).toBe('completed');
  });
});

describe('jobs', () => {
  it('resets demo data with known vouchers, promo codes and order history', async () => {
    await placeOrder();
    await resetDemo(ctx);
    expect(await ctx.db.promoCode.count()).toBe(3);
    expect(await ctx.db.voucher.count()).toBe(3);
    expect(await ctx.db.order.count({ where: { status: 'completed' } })).toBeGreaterThan(20);
    expect(await ctx.db.order.count({ where: { status: 'paid' } })).toBe(0);
    expect(await ctx.db.staffUser.count()).toBe(4);
    const check = await http().post('/api/v1/vouchers/check').send({ code: 'KORZ-TEST-AAAA' });
    expect(check.body.balance).toBe(20000);
  });

  it('is due on an empty database and again 24 h after the last reset', async () => {
    expect(await isDemoResetDue(ctx)).toBe(true);
    await resetDemo(ctx);
    expect(await isDemoResetDue(ctx)).toBe(false);
    clock.advance(25 * 3600_000);
    expect(await isDemoResetDue(ctx)).toBe(true);
  });

  it('runs a job only once when called concurrently (advisory lock)', async () => {
    let runs = 0;
    const job = {
      name: 'test-lock',
      schedule: '* * * * *',
      run: async () => {
        runs++;
        await new Promise((r) => setTimeout(r, 200));
      },
    };
    const results = await Promise.all([runLocked(ctx, job), runLocked(ctx, job)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(runs).toBe(1);
  });

  it('alerts the manager once about paid orders waiting > 5 min', async () => {
    await placeOrder();
    clock.set(new Date(Date.now() + 6 * 60_000).toISOString());
    expect(await alertUnacceptedOrders(ctx)).toBe(1);
    expect(await alertUnacceptedOrders(ctx)).toBe(0);
  });
});
