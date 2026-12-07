import Stripe from 'stripe';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb } from './helpers';
import { type FakeGateway } from '../src/payments/fake-gateway';

const t = createTestApp();
const { http, ctx, clock } = t;
const gateway = ctx.payments as FakeGateway;
const stripe = new Stripe('sk_test_offline');

afterAll(() => ctx.db.$disconnect());
beforeEach(async () => {
  await resetDb(ctx);
  clock.set('2026-12-07T12:00:00Z'); // Monday 13:00 in Warsaw
  await ctx.db.promoCode.createMany({
    data: [
      {
        code: 'WITAJ10',
        kind: 'percent',
        value: 10,
        minOrder: 6000,
        validFrom: new Date('2026-01-01'),
        validTo: new Date('2030-01-01'),
      },
      {
        code: 'ROWER5',
        kind: 'amount',
        value: 500,
        minOrder: 0,
        validFrom: new Date('2026-01-01'),
        validTo: new Date('2030-01-01'),
      },
      {
        code: 'WYGASLY',
        kind: 'percent',
        value: 20,
        minOrder: 0,
        validFrom: new Date('2025-01-01'),
        validTo: new Date('2025-02-01'),
      },
    ],
  });
});

const customer = { name: 'Anna Testowa', phone: '+48 600 100 200', email: 'anna@example.com' };
const burger = {
  menuItemId: 'burger-korzen',
  quantity: 2,
  options: [{ groupId: 'dodatki', optionIds: ['frytki-z-batatow'] }],
};

function order(body: Record<string, unknown>, key = `key-${Math.random()}`) {
  return http()
    .post('/api/v1/orders')
    .set('Idempotency-Key', key)
    .send({
      type: 'pickup',
      scheduledFor: 'asap',
      lines: [burger],
      customer,
      consents: { terms: true },
      ...body,
    });
}

async function pay(publicId: string, outcome: 'success' | 'failure' = 'success') {
  const o = await ctx.db.order.findUniqueOrThrow({ where: { publicId } });
  return gateway.complete(o.stripeSessionId!, outcome);
}

describe('ordering status & delivery check', () => {
  it('lists today/tomorrow slots and tip presets', async () => {
    const res = await http().get('/api/v1/ordering/status');
    expect(res.body.accepting).toBe(true);
    expect(res.body.slots.today[0].at).toBe('2026-12-07T12:30:00.000Z');
    expect(res.body.tipPresets).toEqual([0, 5, 10, 15]);
  });

  it('closes outside hours unless DEMO_ALWAYS_OPEN', async () => {
    clock.set('2026-12-07T22:30:00Z');
    expect((await http().get('/api/v1/ordering/status')).body).toMatchObject({
      accepting: false,
      reason: 'closed',
    });
  });

  it('respects the kitchen pause switch', async () => {
    await ctx.db.appSetting.create({ data: { key: 'ordering_open', value: false } });
    expect((await http().get('/api/v1/ordering/status')).body.reason).toBe('paused');
    const res = await order({});
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ORDERING_CLOSED');
  });

  it('checks delivery zones', async () => {
    expect(
      (await http().post('/api/v1/delivery/check').send({ postcode: '02-512' })).body.zone.id,
    ).toBe('A');
    expect(
      (await http().post('/api/v1/delivery/check').send({ postcode: '30-001' })).body,
    ).toMatchObject({ valid: true, inZone: false });
    expect((await http().post('/api/v1/delivery/check').send({ postcode: 'abc' })).body.valid).toBe(
      false,
    );
  });
});

describe('POST /cart/quote', () => {
  it('prices options, packaging and tip', async () => {
    const res = await http()
      .post('/api/v1/cart/quote')
      .send({
        type: 'pickup',
        scheduledFor: 'asap',
        lines: [burger],
        tip: { kind: 'percent', value: 10 },
      });
    expect(res.status).toBe(200);
    expect(res.body.pricing).toMatchObject({
      itemsSubtotal: 11200,
      packagingFee: 400,
      tip: 1120,
      amountToPay: 12720,
    });
    expect(res.body.canOrder).toBe(true);
  });

  it('flags dine-in only items, unavailable items and missing required options', async () => {
    const res = await http()
      .post('/api/v1/cart/quote')
      .send({
        type: 'pickup',
        scheduledFor: 'asap',
        lines: [
          { menuItemId: 'espresso', quantity: 1 },
          { menuItemId: 'peczotto-z-burakiem', quantity: 1 },
          { menuItemId: 'bowl-z-kimchi', quantity: 1 },
        ],
      });
    expect(res.body.issues.map((i: { code: string }) => i.code)).toEqual([
      'ITEM_DINE_IN',
      'ITEM_UNAVAILABLE',
      'OPTIONS_INVALID',
    ]);
    expect(res.body.canOrder).toBe(false);
  });

  it('blocks brunch on weekdays', async () => {
    const res = await http()
      .post('/api/v1/cart/quote')
      .send({
        type: 'pickup',
        scheduledFor: 'asap',
        lines: [{ menuItemId: 'szakszuka-z-tofu', quantity: 1 }],
      });
    expect(res.body.issues[0].code).toBe('ITEM_TIME');
  });

  it('applies promo codes and reports expired ones', async () => {
    const ok = await http()
      .post('/api/v1/cart/quote')
      .send({ type: 'pickup', scheduledFor: 'asap', lines: [burger], promoCode: 'witaj10' });
    expect(ok.body.pricing.promoDiscount).toBe(1120);
    const expired = await http()
      .post('/api/v1/cart/quote')
      .send({ type: 'pickup', scheduledFor: 'asap', lines: [burger], promoCode: 'WYGASLY' });
    expect(expired.body.issues[0]).toMatchObject({ code: 'PROMO_EXPIRED', blocking: false });
  });

  it('checks the minimum order for delivery zones', async () => {
    const res = await http()
      .post('/api/v1/cart/quote')
      .send({
        type: 'delivery',
        postcode: '02-0 12'.replace(' ', ''),
        scheduledFor: 'asap',
        lines: [{ menuItemId: 'zurek-na-zakwasie', quantity: 1 }],
      });
    expect(res.body.issues[0].code).toBe('MIN_ORDER_NOT_MET');
  });
});

describe('order lifecycle with fake Stripe', () => {
  it('requires an Idempotency-Key', async () => {
    const res = await http().post('/api/v1/orders').send({});
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  it('E2E-1: pickup order paid by card → paid via webhook, e-mail in demo outbox', async () => {
    const res = await order({});
    expect(res.status).toBe(201);
    expect(res.body.checkoutUrl).toContain('/__fake-checkout?session=cs_fake_');
    const pending = await http().get(`/api/v1/orders/${res.body.publicId}`);
    expect(pending.body.status).toBe('pending_payment');

    await pay(res.body.publicId);
    const paid = await http().get(`/api/v1/orders/${res.body.publicId}`);
    expect(paid.body.status).toBe('paid');
    expect(paid.body.timeline.map((e: { status: string }) => e.status)).toEqual([
      'pending_payment',
      'paid',
    ]);
    const mail = await ctx.db.demoOutbox.findFirst({ where: { channel: 'email' } });
    expect(mail?.subject).toContain('opłacone');
  });

  it('is idempotent for the same Idempotency-Key', async () => {
    const a = await order({}, 'same-key-123');
    const b = await order({}, 'same-key-123');
    expect(b.body.publicId).toBe(a.body.publicId);
    expect(await ctx.db.order.count()).toBe(1);
  });

  it('E2E-2: delivery with promo code and 10% tip', async () => {
    const res = await order({
      type: 'delivery',
      postcode: '02-512',
      promoCode: 'WITAJ10',
      tip: { kind: 'percent', value: 10 },
      address: { street: 'ul. Testowa 1', postcode: '02-512', city: 'Warszawa' },
    });
    expect(res.status).toBe(201);
    const o = await ctx.db.order.findUniqueOrThrow({ where: { publicId: res.body.publicId } });
    // 11200 − 1120 = 10080; packaging 400; delivery 700 (< 120 zł); tip 1008
    expect(o).toMatchObject({
      promoDiscount: 1120,
      deliveryFee: 700,
      tip: 1008,
      amountToPay: 10080 + 400 + 700 + 1008,
    });
    await pay(res.body.publicId);
    const promo = await ctx.db.promoCode.findUniqueOrThrow({ where: { code: 'WITAJ10' } });
    expect(promo.usedCount).toBe(1);
  });

  it('E2E-5: failed payment → payment_failed', async () => {
    const res = await order({});
    await pay(res.body.publicId, 'failure');
    expect((await http().get(`/api/v1/orders/${res.body.publicId}`)).body.status).toBe(
      'payment_failed',
    );
  });

  it('E2E-10: out-of-zone postcode is rejected', async () => {
    const res = await order({
      type: 'delivery',
      postcode: '30-001',
      address: { street: 'ul. Daleka 1', postcode: '30-001', city: 'Kraków' },
    });
    expect(res.status).toBe(409);
    expect(res.body.error.details.issues[0].code).toBe('POSTCODE_OUT_OF_ZONE');
  });

  it('rejects an expired promo code at checkout', async () => {
    const res = await order({ promoCode: 'WYGASLY' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PROMO_EXPIRED');
  });

  it('expires unpaid orders after 30 minutes', async () => {
    const { expireStaleOrders } = await import('../src/ordering/order-service');
    const res = await order({});
    clock.advance(31 * 60_000);
    expect(await expireStaleOrders(ctx)).toBe(1);
    expect((await http().get(`/api/v1/orders/${res.body.publicId}`)).body.status).toBe('expired');
  });
});

describe('Stripe webhooks', () => {
  async function signed(event: object) {
    const payload = JSON.stringify(event);
    const header = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: 'whsec_test_secret',
    });
    return http()
      .post('/api/v1/webhooks/stripe')
      .set('stripe-signature', header)
      .set('content-type', 'application/json')
      .send(payload);
  }

  it('rejects invalid signatures', async () => {
    const res = await http()
      .post('/api/v1/webhooks/stripe')
      .set('stripe-signature', 't=1,v1=bad')
      .set('content-type', 'application/json')
      .send('{}');
    expect(res.status).toBe(400);
  });

  it('processes each event once (re-delivery is ignored) and waits for async payments', async () => {
    const res = await order({});
    const o = await ctx.db.order.findUniqueOrThrow({ where: { publicId: res.body.publicId } });
    const base = {
      object: 'event',
      data: {
        object: {
          id: o.stripeSessionId,
          payment_intent: 'pi_123',
          metadata: { kind: 'order', id: o.id },
        },
      },
    };

    // P24: completed but unpaid → still pending
    const unpaid = { ...base, id: 'evt_1', type: 'checkout.session.completed' };
    unpaid.data = {
      object: { ...base.data.object, payment_status: 'unpaid' } as typeof base.data.object,
    };
    expect((await signed(unpaid)).status).toBe(200);
    expect((await ctx.db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe(
      'pending_payment',
    );

    const succeeded = { ...base, id: 'evt_2', type: 'checkout.session.async_payment_succeeded' };
    expect((await signed(succeeded)).body.duplicate).toBe(false);
    expect((await signed(succeeded)).body.duplicate).toBe(true);
    const paid = await ctx.db.order.findUniqueOrThrow({
      where: { id: o.id },
      include: { events: true },
    });
    expect(paid.status).toBe('paid');
    expect(paid.events.filter((e) => e.toStatus === 'paid')).toHaveLength(1);

    const refunded = {
      id: 'evt_3',
      object: 'event',
      type: 'charge.refunded',
      data: { object: { payment_intent: 'pi_123', amount_refunded: 500 } },
    };
    await signed(refunded);
    expect((await ctx.db.order.findUniqueOrThrow({ where: { id: o.id } })).refundedAmount).toBe(
      500,
    );
  });
});
