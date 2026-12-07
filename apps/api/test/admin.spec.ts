import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb } from './helpers';
import { ensureDemoStaff } from '../src/admin/auth';
import type { FakeGateway } from '../src/payments/fake-gateway';
import { hashVoucherCode } from '../src/vouchers/service';

const { app, http, ctx, clock } = createTestApp();
const gateway = ctx.payments as FakeGateway;
afterAll(() => ctx.db.$disconnect());

const PASSWORD = 'demo-password-123';

async function login(email: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/admin/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return { agent, csrf: res.body.csrfToken as string, me: res.body };
}

async function paidOrder(type: 'pickup' | 'delivery' = 'pickup') {
  const res = await http()
    .post('/api/v1/orders')
    .set('Idempotency-Key', `adm-${Math.random()}`)
    .send({
      type,
      scheduledFor: 'asap',
      lines: [{ menuItemId: 'burger-korzen', quantity: 2 }],
      customer: { name: 'Gość Testowy', phone: '+48 600 100 200', email: 'gosc@example.com' },
      consents: { terms: true },
      ...(type === 'delivery'
        ? {
            postcode: '02-512',
            address: { street: 'ul. Testowa 1', postcode: '02-512', city: 'Warszawa' },
          }
        : {}),
    });
  const o = await ctx.db.order.findUniqueOrThrow({ where: { publicId: res.body.publicId } });
  await gateway.complete(o.stripeSessionId!, 'success');
  return o;
}

beforeAll(async () => {
  await resetDb(ctx);
});
beforeEach(async () => {
  await resetDb(ctx);
  await ensureDemoStaff(ctx);
  clock.set('2026-12-07T12:00:00Z');
});

describe('auth', () => {
  it('rejects bad credentials and unauthenticated access', async () => {
    expect(
      (
        await http()
          .post('/api/v1/admin/auth/login')
          .send({ email: 'kuchnia@demo.korzen.test', password: 'x' })
      ).status,
    ).toBe(401);
    expect((await http().get('/api/v1/admin/orders')).status).toBe(401);
  });

  it('logs in with an HttpOnly session cookie and requires CSRF for mutations', async () => {
    const res = await http()
      .post('/api/v1/admin/auth/login')
      .send({ email: 'kuchnia@demo.korzen.test', password: PASSWORD });
    expect(String(res.headers['set-cookie'])).toMatch(/korzen_session=.*HttpOnly.*SameSite=Lax/);
    const { agent, csrf } = await login('kuchnia@demo.korzen.test');
    expect(
      (await agent.patch('/api/v1/admin/ordering').send({ open: false })).body.error.code,
    ).toBe('CSRF_INVALID');
    expect(
      (await agent.patch('/api/v1/admin/ordering').set('x-csrf-token', csrf).send({ open: false }))
        .body,
    ).toEqual({ open: false });
    expect((await agent.get('/api/v1/admin/auth/me')).body.role).toBe('kitchen');
    await agent.post('/api/v1/admin/auth/logout').set('x-csrf-token', csrf);
    expect((await agent.get('/api/v1/admin/auth/me')).status).toBe(401);
  });

  it('enforces roles in the API', async () => {
    const kitchen = await login('kuchnia@demo.korzen.test');
    expect(
      (await kitchen.agent.get('/api/v1/admin/reports/summary?from=2026-12-01&to=2026-12-07'))
        .status,
    ).toBe(403);
    expect((await kitchen.agent.get('/api/v1/admin/reservations')).status).toBe(403);
    const floor = await login('sala@demo.korzen.test');
    expect((await floor.agent.get('/api/v1/admin/orders')).status).toBe(403);
    expect((await floor.agent.get('/api/v1/admin/reservations')).status).toBe(200);
    const owner = await login('wlasciciel@demo.korzen.test');
    expect((await owner.agent.get('/api/v1/admin/orders')).status).toBe(200);
    expect((await owner.agent.get('/api/v1/admin/users')).body).toHaveLength(4);
  });

  it('blocks user management in demo mode', async () => {
    const owner = await login('wlasciciel@demo.korzen.test');
    const user = await ctx.db.staffUser.findFirstOrThrow({ where: { role: 'floor' } });
    const res = await owner.agent
      .post(`/api/v1/admin/users/${user.id}/password`)
      .set('x-csrf-token', owner.csrf)
      .send({ password: 'new-password-123' });
    expect(res.body.error.code).toBe('DEMO_RESTRICTED');
  });
});

describe('kitchen board', () => {
  it('E2E-8 (API): accept with ETA → statuses visible to the guest, SMS sent', async () => {
    const o = await paidOrder('delivery');
    const { agent, csrf } = await login('kuchnia@demo.korzen.test');
    const board = await agent.get('/api/v1/admin/orders');
    expect(board.body.map((x: { id: string }) => x.id)).toContain(o.id);

    const patch = (body: object) =>
      agent.patch(`/api/v1/admin/orders/${o.id}/status`).set('x-csrf-token', csrf).send(body);
    const accepted = await patch({ to: 'accepted', etaMinutes: 45 });
    expect(accepted.body.etaAt).toBe('2026-12-07T12:45:00.000Z');
    expect((await patch({ to: 'ready' })).status).toBe(409); // delivery cannot be "ready"
    await patch({ to: 'in_preparation' });
    await patch({ to: 'out_for_delivery' });
    await patch({ to: 'completed' });

    const pub = await http().get(`/api/v1/orders/${o.publicId}`);
    expect(pub.body.status).toBe('completed');
    expect(pub.body.timeline.map((e: { status: string }) => e.status)).toEqual([
      'pending_payment',
      'paid',
      'accepted',
      'in_preparation',
      'out_for_delivery',
      'completed',
    ]);
    expect(await ctx.db.demoOutbox.count({ where: { channel: 'sms' } })).toBe(2);
  });

  it('rejects with a reason → automatic refund, kitchen cannot cancel', async () => {
    const o = await paidOrder();
    const k = await login('kuchnia@demo.korzen.test');
    expect(
      (
        await k.agent
          .patch(`/api/v1/admin/orders/${o.id}/status`)
          .set('x-csrf-token', k.csrf)
          .send({ to: 'cancelled', reason: 'x' })
      ).status,
    ).toBe(403);
    expect(
      (
        await k.agent
          .patch(`/api/v1/admin/orders/${o.id}/status`)
          .set('x-csrf-token', k.csrf)
          .send({ to: 'rejected' })
      ).status,
    ).toBe(400);
    const res = await k.agent
      .patch(`/api/v1/admin/orders/${o.id}/status`)
      .set('x-csrf-token', k.csrf)
      .send({ to: 'rejected', reason: 'Brak składników' });
    expect(res.body.status).toBe('rejected');
    await new Promise((r) => setTimeout(r, 300)); // fake charge.refunded webhook
    const after = await ctx.db.order.findUniqueOrThrow({ where: { id: o.id } });
    expect(after.refundedAmount).toBe(after.amountToPay);
    expect(await ctx.db.demoOutbox.count({ where: { subject: { contains: 'zwrot' } } })).toBe(1);
  });

  it('toggles item availability and the POS flag', async () => {
    const o = await paidOrder();
    const { agent, csrf } = await login('kuchnia@demo.korzen.test');
    await agent
      .patch('/api/v1/admin/menu-availability')
      .set('x-csrf-token', csrf)
      .send({ itemId: 'gnocchi-z-dyni', status: 'unavailable' });
    const menu = await http().get('/api/v1/content/menu');
    expect(menu.body.items.find((i: { id: string }) => i.id === 'gnocchi-z-dyni').status).toBe(
      'unavailable',
    );
    await agent
      .patch('/api/v1/admin/menu-availability')
      .set('x-csrf-token', csrf)
      .send({ itemId: 'gnocchi-z-dyni', status: 'visible' });
    const pos = await agent
      .patch(`/api/v1/admin/orders/${o.id}/pos-registered`)
      .set('x-csrf-token', csrf)
      .send({ value: true });
    expect(pos.body.posRegistered).toBe(true);
  });
});

describe('vouchers on site', () => {
  async function voucher(code: string, amount: number) {
    const v = await ctx.db.voucher.create({
      data: {
        codeHash: hashVoucherCode(ctx.config.VOUCHER_PEPPER, code),
        codeLast4: code.slice(-4),
        initialAmount: amount,
        expiresAt: new Date('2027-12-01'),
        template: 'uniwersalny',
        buyer: { name: 'Kupiec', email: 'kupiec@example.com' },
        status: 'active',
      },
    });
    await ctx.db.voucherTransaction.create({
      data: { voucherId: v.id, type: 'purchase', amount, actor: 'test' },
    });
    return v;
  }

  it('E2E-9 (API): floor staff looks up and redeems; manager adjusts with reason', async () => {
    const v = await voucher('KORZ-SALA-2345', 20000);
    const floor = await login('sala@demo.korzen.test');
    const lookup = await floor.agent
      .post('/api/v1/admin/vouchers/lookup')
      .set('x-csrf-token', floor.csrf)
      .send({ code: 'korz-sala-2345' });
    expect(lookup.body.balance).toBe(20000);
    const redeem = await floor.agent
      .post('/api/v1/admin/vouchers/redeem')
      .set('x-csrf-token', floor.csrf)
      .send({ code: 'KORZ-SALA-2345', amount: 12000 });
    expect(redeem.body.balance).toBe(8000);
    const tooMuch = await floor.agent
      .post('/api/v1/admin/vouchers/redeem')
      .set('x-csrf-token', floor.csrf)
      .send({ code: 'KORZ-SALA-2345', amount: 9000 });
    expect(tooMuch.status).toBe(409);
    expect(
      (
        await floor.agent
          .post(`/api/v1/admin/vouchers/${v.id}/adjust`)
          .set('x-csrf-token', floor.csrf)
          .send({ amount: 100, reason: 'test' })
      ).status,
    ).toBe(403);

    const mgr = await login('manager@demo.korzen.test');
    const adj = await mgr.agent
      .post(`/api/v1/admin/vouchers/${v.id}/adjust`)
      .set('x-csrf-token', mgr.csrf)
      .send({ amount: -1000, reason: 'Korekta testowa' });
    expect(adj.body.balance).toBe(7000);
    const search = await mgr.agent.get('/api/v1/admin/vouchers?query=2345');
    expect(search.body[0].balance).toBe(7000);
    const details = await mgr.agent.get(`/api/v1/admin/vouchers/${v.id}`);
    expect(details.body.transactions.map((t: { type: string }) => t.type)).toEqual([
      'purchase',
      'redeem',
      'adjust',
    ]);
  });
});

describe('manager tools', () => {
  it('manages promo codes', async () => {
    const { agent, csrf } = await login('manager@demo.korzen.test');
    const created = await agent.post('/api/v1/admin/promo-codes').set('x-csrf-token', csrf).send({
      code: 'zima15',
      kind: 'percent',
      value: 15,
      validFrom: '2026-12-01T00:00:00.000Z',
      validTo: '2027-03-01T00:00:00.000Z',
    });
    expect(created.status).toBe(201);
    expect(created.body.code).toBe('ZIMA15');
    expect((await agent.get('/api/v1/admin/promo-codes')).body).toHaveLength(1);
    await agent.delete(`/api/v1/admin/promo-codes/${created.body.id}`).set('x-csrf-token', csrf);
    expect((await agent.get('/api/v1/admin/promo-codes')).body).toHaveLength(0);
  });

  it('builds reports with tips and CSV export', async () => {
    await paidOrder();
    await paidOrder('delivery');
    const { agent } = await login('manager@demo.korzen.test');
    const rep = await agent.get('/api/v1/admin/reports/summary?from=2026-12-01&to=2026-12-07');
    expect(rep.body.orders).toMatchObject({ count: 2, pickup: 1, delivery: 1 });
    expect(rep.body.series).toHaveLength(7);
    expect(rep.body.topItems[0]).toMatchObject({ quantity: 4 });
    const csv = await agent.get('/api/v1/admin/reports/export.csv?from=2026-12-01&to=2026-12-07');
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text.split('\r\n')).toHaveLength(3);
  });
});
