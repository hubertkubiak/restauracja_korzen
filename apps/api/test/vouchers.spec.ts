import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb } from './helpers';
import type { FakeGateway } from '../src/payments/fake-gateway';
import { hashVoucherCode } from '../src/vouchers/service';
import { expireVouchers, sendScheduledVouchers } from '../src/vouchers/voucher-flow';

const { http, ctx, clock } = createTestApp();
const gateway = ctx.payments as FakeGateway;
afterAll(() => ctx.db.$disconnect());

const PEPPER = ctx.config.VOUCHER_PEPPER;

/** Creates an active voucher with a known code directly in the ledger. */
async function seedVoucher(
  code: string,
  amount: number,
  expiresAt = new Date('2027-12-01T00:00:00Z'),
) {
  const v = await ctx.db.voucher.create({
    data: {
      codeHash: hashVoucherCode(PEPPER, code),
      codeLast4: code.slice(-4),
      initialAmount: amount,
      expiresAt,
      template: 'uniwersalny',
      buyer: { name: 'Test', email: 'buyer@example.com' },
      status: 'active',
    },
  });
  await ctx.db.voucherTransaction.create({
    data: { voucherId: v.id, type: 'purchase', amount, actor: 'test' },
  });
  return v;
}

const customer = { name: 'Anna Testowa', phone: '+48 600 100 200', email: 'anna@example.com' };
const lines = [{ menuItemId: 'burger-korzen', quantity: 2 }]; // 88 zł + 4 zł packaging = 92 zł
const orderBody = (voucherCode: string) => ({
  type: 'pickup',
  scheduledFor: 'asap',
  lines,
  voucherCode,
  customer,
  consents: { terms: true },
});

beforeEach(async () => {
  await resetDb(ctx);
  clock.set('2026-12-07T12:00:00Z');
});

describe('voucher purchase', () => {
  it('E2E-6: purchase with scheduled send → buyer gets PDF now, recipient later', async () => {
    const res = await http()
      .post('/api/v1/vouchers/purchase')
      .send({
        amount: 15000,
        templateId: 'urodziny',
        buyer: { name: 'Kupujący Test', email: 'kupujacy@example.com' },
        recipient: { name: 'Ola', email: 'ola@example.com' },
        dedication: 'Wszystkiego najlepszego!',
        sendAt: '2026-12-24T08:00:00.000Z',
        consents: { terms: true },
      });
    expect(res.status).toBe(201);
    const v0 = await ctx.db.voucher.findUniqueOrThrow({ where: { id: res.body.voucherId } });
    expect(v0.status).toBe('pending_payment');

    await gateway.complete(v0.stripeSessionId!, 'success');
    await new Promise((r) => setTimeout(r, 1500)); // async delivery after commit

    const v1 = await ctx.db.voucher.findUniqueOrThrow({ where: { id: v0.id } });
    expect(v1.status).toBe('active');
    expect(v1.codeLast4).toMatch(/^[A-Z2-9]{4}$/);
    expect(v1.expiresAt.toISOString()).toBe('2027-12-07T12:00:00.000Z');
    const buyerMail = await ctx.db.demoOutbox.findFirstOrThrow({
      where: { to: 'kupujacy@example.com' },
    });
    expect(buyerMail.attachmentName).toMatch(/\.pdf$/);
    expect(Buffer.from(buyerMail.attachment!).subarray(0, 4).toString()).toBe('%PDF');
    expect(await ctx.db.demoOutbox.count({ where: { to: 'ola@example.com' } })).toBe(0);

    clock.set('2026-12-24T08:01:00Z');
    expect(await sendScheduledVouchers(ctx)).toBe(1);
    expect(await ctx.db.demoOutbox.count({ where: { to: 'ola@example.com' } })).toBe(1);
    expect(await sendScheduledVouchers(ctx)).toBe(0); // idempotent
    expect(
      (await ctx.db.voucher.findUniqueOrThrow({ where: { id: v0.id } })).codeSealed,
    ).toBeNull();
  });

  it('validates amounts and send date', async () => {
    const base = {
      templateId: 'uniwersalny',
      buyer: { name: 'Kup Test', email: 'k@example.com' },
      consents: { terms: true },
    };
    expect(
      (
        await http()
          .post('/api/v1/vouchers/purchase')
          .send({ ...base, amount: 4000 })
      ).status,
    ).toBe(400);
    expect(
      (
        await http()
          .post('/api/v1/vouchers/purchase')
          .send({ ...base, amount: 7550 })
      ).status,
    ).toBe(400);
    const far = await http()
      .post('/api/v1/vouchers/purchase')
      .send({
        ...base,
        amount: 10000,
        recipient: { name: 'Ola', email: 'o@example.com' },
        sendAt: '2027-08-01T00:00:00.000Z',
      });
    expect(far.status).toBe(400);
  });
});

describe('voucher check', () => {
  it('returns balance and expiry', async () => {
    await seedVoucher('KORZ-TEST-2345', 10000);
    const res = await http().post('/api/v1/vouchers/check').send({ code: 'korz-test-2345' });
    expect(res.body).toMatchObject({ last4: '2345', balance: 10000, status: 'active' });
    expect(
      (await http().post('/api/v1/vouchers/check').send({ code: 'KORZ-AAAA-BBBB' })).status,
    ).toBe(404);
  });
});

describe('vouchers in orders', () => {
  it('E2E-3: voucher covering 100% → paid without Stripe', async () => {
    await seedVoucher('KORZ-CASH-2345', 30000);
    const res = await http()
      .post('/api/v1/orders')
      .set('Idempotency-Key', 'k-full-123')
      .send(orderBody('KORZ-CASH-2345'));
    expect(res.status).toBe(201);
    expect(res.body.checkoutUrl).toBeNull();
    const o = await ctx.db.order.findUniqueOrThrow({ where: { publicId: res.body.publicId } });
    expect(o).toMatchObject({ status: 'paid', voucherAmount: 9200, amountToPay: 0 });
    const check = await http().post('/api/v1/vouchers/check').send({ code: 'KORZ-CASH-2345' });
    expect(check.body.balance).toBe(30000 - 9200);
  });

  it('E2E-4: partial voucher + card; failed payment releases the hold', async () => {
    await seedVoucher('KORZ-PART-2345', 5000);
    const res = await http()
      .post('/api/v1/orders')
      .set('Idempotency-Key', 'k-part-123')
      .send(orderBody('KORZ-PART-2345'));
    const o = await ctx.db.order.findUniqueOrThrow({ where: { publicId: res.body.publicId } });
    expect(o).toMatchObject({ voucherAmount: 5000, amountToPay: 4200 });
    expect(
      (await http().post('/api/v1/vouchers/check').send({ code: 'KORZ-PART-2345' })).body.balance,
    ).toBe(0);

    await gateway.complete(o.stripeSessionId!, 'failure');
    expect(
      (await http().post('/api/v1/vouchers/check').send({ code: 'KORZ-PART-2345' })).body.balance,
    ).toBe(5000);
  });

  it('race: two parallel orders on the same voucher never overspend', async () => {
    await seedVoucher('KORZ-RACE-2345', 10000);
    const [a, b] = await Promise.all([
      http()
        .post('/api/v1/orders')
        .set('Idempotency-Key', 'race-a-1')
        .send(orderBody('KORZ-RACE-2345')),
      http()
        .post('/api/v1/orders')
        .set('Idempotency-Key', 'race-b-1')
        .send(orderBody('KORZ-RACE-2345')),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 201]);
    const orders = await ctx.db.order.findMany();
    const used = orders.reduce((acc, o) => acc + o.voucherAmount, 0);
    expect(used).toBe(10000); // 9200 + 800
    const tx = await ctx.db.voucherTransaction.aggregate({ _sum: { amount: true } });
    expect(tx._sum.amount).toBe(0);
  });

  it('rejects expired vouchers at checkout', async () => {
    await seedVoucher('KORZ-AGED-2345', 5000, new Date('2026-12-01T00:00:00Z'));
    const res = await http()
      .post('/api/v1/orders')
      .set('Idempotency-Key', 'k-old-123')
      .send(orderBody('KORZ-AGED-2345'));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VOUCHER_EXPIRED');
  });

  it('daily job expires vouchers past their date', async () => {
    const v = await seedVoucher('KORZ-EXPR-2345', 5000, new Date('2026-12-07T00:00:00Z'));
    expect(await expireVouchers(ctx)).toBe(1);
    const after = await ctx.db.voucher.findUniqueOrThrow({
      where: { id: v.id },
      include: { transactions: true },
    });
    expect(after.status).toBe('expired');
    expect(after.transactions.reduce((a, t) => a + t.amount, 0)).toBe(0);
  });
});
