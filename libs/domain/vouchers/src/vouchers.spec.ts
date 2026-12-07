import { describe, expect, it } from 'vitest';
import { VOUCHER_ALPHABET, generateVoucherCode, normalizeVoucherCode, voucherLast4 } from './code';
import {
  type VoucherSnapshot,
  type VoucherTx,
  VoucherLedgerError,
  addMonthsUtc,
  assertUsable,
  balanceOf,
  outstandingHold,
  planAdjust,
  planExpire,
  planHold,
  planRedeem,
  statusAfter,
  validateTx,
  voucherExpiry,
} from './ledger';
import { isValidSendAt, isValidVoucherAmount } from './amounts';

const now = new Date('2026-12-07T12:00:00Z');
const active = (balance: number): VoucherSnapshot => ({
  status: 'active',
  expiresAt: new Date('2027-12-07T12:00:00Z'),
  balance,
});

describe('voucher codes', () => {
  it('generates KORZ-XXXX-XXXX from the safe alphabet', () => {
    let i = 0;
    const code = generateVoucherCode(() => i++ % VOUCHER_ALPHABET.length);
    expect(code).toBe('KORZ-ABCD-EFGH');
    expect(voucherLast4(code)).toBe('EFGH');
  });
  it('rejects out-of-range random values', () => {
    expect(() => generateVoucherCode(() => 99)).toThrow(RangeError);
  });
  it('normalizes user input', () => {
    expect(normalizeVoucherCode(' korz abcd 2345 ')).toBe('KORZ-ABCD-2345');
    expect(normalizeVoucherCode('korzabcd2345')).toBe('KORZ-ABCD-2345');
    expect(normalizeVoucherCode(' xyz ')).toBe('XYZ');
  });
});

describe('ledger', () => {
  const txs: VoucherTx[] = [
    { type: 'purchase', amount: 20000 },
    { type: 'hold', amount: -5000, orderId: 'o1' },
    { type: 'capture', amount: 0, orderId: 'o1' },
    { type: 'hold', amount: -3000, orderId: 'o2' },
    { type: 'release', amount: 3000, orderId: 'o2' },
    { type: 'redeem', amount: -2000 },
    { type: 'adjust', amount: 500 },
  ];

  it('computes balance as the sum of transactions', () => {
    expect(balanceOf(txs)).toBe(13500);
    expect(balanceOf([])).toBe(0);
  });

  it('computes outstanding holds per order', () => {
    expect(outstandingHold(txs, 'o1')).toBe(0); // captured
    expect(outstandingHold(txs, 'o2')).toBe(0); // released
    expect(outstandingHold([...txs, { type: 'hold', amount: -700, orderId: 'o3' }], 'o3')).toBe(
      700,
    );
  });

  it('validates transaction signs', () => {
    for (const tx of txs) expect(() => validateTx(tx)).not.toThrow();
    expect(() => validateTx({ type: 'expire', amount: -1 })).not.toThrow();
    expect(() => validateTx({ type: 'hold', amount: 100 })).toThrow(VoucherLedgerError);
    expect(() => validateTx({ type: 'purchase', amount: -1 })).toThrow(VoucherLedgerError);
    expect(() => validateTx({ type: 'capture', amount: 5 })).toThrow(VoucherLedgerError);
    expect(() => validateTx({ type: 'adjust', amount: 0 })).toThrow(VoucherLedgerError);
    expect(() => validateTx({ type: 'redeem', amount: 1.5 })).toThrow(VoucherLedgerError);
  });
});

describe('usability', () => {
  it('rejects unpaid, expired and empty vouchers', () => {
    expect(() => assertUsable({ ...active(100), status: 'pending_payment' }, now)).toThrow(
      /not paid/,
    );
    expect(() => assertUsable({ ...active(100), status: 'expired' }, now)).toThrow(/expired/);
    expect(() => assertUsable({ ...active(100), expiresAt: now }, now)).toThrow(/expired/);
    expect(() => assertUsable(active(0), now)).toThrow(/zero/);
    expect(() => assertUsable(active(1), now)).not.toThrow();
  });
});

describe('holds and redemptions', () => {
  it('holds min(balance, needed)', () => {
    expect(planHold(active(5000), 9200, now)).toEqual({ type: 'hold', amount: -5000 });
    expect(planHold(active(50000), 9200, now)).toEqual({ type: 'hold', amount: -9200 });
    expect(planHold(active(5000), 0, now)).toBeNull();
  });

  it('redeems only when the full amount is available', () => {
    expect(planRedeem(active(5000), 5000, now)).toEqual({ type: 'redeem', amount: -5000 });
    expect(() => planRedeem(active(5000), 5001, now)).toThrow(/Insufficient/);
    expect(() => planRedeem(active(5000), 0, now)).toThrow(VoucherLedgerError);
    expect(() => planRedeem(active(5000), 1.2, now)).toThrow(VoucherLedgerError);
  });

  it('adjusts without going negative', () => {
    expect(planAdjust(1000, -1000)).toEqual({ type: 'adjust', amount: -1000 });
    expect(planAdjust(1000, 500)).toEqual({ type: 'adjust', amount: 500 });
    expect(() => planAdjust(1000, -1001)).toThrow(/negative/);
    expect(() => planAdjust(1000, 0)).toThrow(VoucherLedgerError);
  });
});

describe('status and expiry', () => {
  it('derives status after a balance change', () => {
    const exp = new Date('2027-01-01');
    expect(statusAfter('active', 0, exp, now)).toBe('exhausted');
    expect(statusAfter('exhausted', 100, exp, now)).toBe('active');
    expect(statusAfter('active', 100, new Date('2026-01-01'), now)).toBe('expired');
    expect(statusAfter('pending_payment', 100, exp, now)).toBe('pending_payment');
  });

  it('plans expiry for vouchers past their date', () => {
    const past = { ...active(4200), expiresAt: new Date('2026-12-01') };
    expect(planExpire(past, now)).toEqual({ type: 'expire', amount: -4200 });
    expect(planExpire({ ...past, balance: 0 }, now)).toBeNull();
    expect(planExpire(active(4200), now)).toBeNull();
    expect(planExpire({ ...past, status: 'pending_payment' }, now)).toBeNull();
  });

  it('is valid for 12 months, clamping to month end', () => {
    expect(voucherExpiry(new Date('2026-12-07T12:00:00Z')).toISOString()).toBe(
      '2027-12-07T12:00:00.000Z',
    );
    expect(addMonthsUtc(new Date('2027-01-31T10:00:00Z'), 1).toISOString()).toBe(
      '2027-02-28T10:00:00.000Z',
    );
    expect(addMonthsUtc(new Date('2028-01-31T10:00:00Z'), 1).toISOString()).toBe(
      '2028-02-29T10:00:00.000Z',
    );
  });
});

describe('purchase rules', () => {
  const rules = { presetAmounts: [10000, 15000, 20000, 30000], customMin: 5000, customMax: 100000 };
  it('accepts presets and whole-złoty custom amounts in range', () => {
    expect(isValidVoucherAmount(15000, rules)).toBe(true);
    expect(isValidVoucherAmount(5000, rules)).toBe(true);
    expect(isValidVoucherAmount(100000, rules)).toBe(true);
    expect(isValidVoucherAmount(4900, rules)).toBe(false);
    expect(isValidVoucherAmount(100100, rules)).toBe(false);
    expect(isValidVoucherAmount(7550, rules)).toBe(false);
    expect(isValidVoucherAmount(-100, rules)).toBe(false);
  });
  it('allows scheduled sending up to 6 months ahead', () => {
    expect(isValidSendAt(new Date('2027-06-01T00:00:00Z'), now)).toBe(true);
    expect(isValidSendAt(new Date('2027-06-08T00:00:00Z'), now)).toBe(false);
    expect(isValidSendAt(new Date('2026-12-01T00:00:00Z'), now)).toBe(false);
  });
});
