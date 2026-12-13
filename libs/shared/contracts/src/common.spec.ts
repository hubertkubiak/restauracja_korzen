import { describe, expect, it } from 'vitest';
import { isValidNip, isValidPostcode, normalizeNip, NipSchema, PostcodeSchema } from './common';
import { CreateOrderRequestSchema, QuoteRequestSchema } from './ordering';
import { VoucherCodeSchema } from './vouchers';
import { isApiErrorBody } from './errors';

describe('NIP validation', () => {
  it.each(['5260250274', '526-025-02-74', 'PL5260250274', '7740001454'])('accepts %s', (nip) => {
    expect(isValidNip(nip)).toBe(true);
  });
  it.each(['5260250275', '123', 'abcdefghij', '0000000000x', '1234567890'])('rejects %s', (nip) => {
    expect(isValidNip(nip)).toBe(false);
  });
  it('rejects a wrong check digit', () => {
    expect(isValidNip('1000000000')).toBe(false);
  });
  it('normalizes', () => {
    expect(normalizeNip('PL 526-025-02-74')).toBe('5260250274');
    expect(NipSchema.safeParse('5260250274').success).toBe(true);
  });
});

describe('postcode validation', () => {
  it('requires NN-NNN', () => {
    expect(isValidPostcode('02-512')).toBe(true);
    expect(isValidPostcode(' 02-512 ')).toBe(true);
    expect(isValidPostcode('02512')).toBe(false);
    expect(isValidPostcode('2-512')).toBe(false);
    expect(PostcodeSchema.safeParse('00-7AB').success).toBe(false);
  });
});

describe('order schemas', () => {
  const base = {
    type: 'delivery' as const,
    scheduledFor: 'asap',
    lines: [{ menuItemId: 'burger', quantity: 1 }],
    customer: { name: 'Jan Test', phone: '+48 600 100 200', email: 'jan@example.com' },
    consents: { terms: true as const },
  };
  it('requires an address for delivery', () => {
    expect(CreateOrderRequestSchema.safeParse(base).success).toBe(false);
    const ok = CreateOrderRequestSchema.safeParse({
      ...base,
      address: { street: 'Przykładowa 1', postcode: '02-512', city: 'Warszawa' },
    });
    expect(ok.success).toBe(true);
  });
  it('defaults tip to 0% and uppercases codes', () => {
    const q = QuoteRequestSchema.parse({ ...base, type: 'pickup', promoCode: 'witaj10' });
    expect(q.tip).toEqual({ kind: 'percent', value: 0 });
    expect(q.promoCode).toBe('WITAJ10');
  });
  it('limits item notes to 140 chars', () => {
    const r = QuoteRequestSchema.safeParse({
      ...base,
      lines: [{ menuItemId: 'x', quantity: 1, notes: 'a'.repeat(141) }],
    });
    expect(r.success).toBe(false);
  });
});

describe('voucher code', () => {
  it('validates the alphabet and format', () => {
    expect(VoucherCodeSchema.parse('korz-abcd-2345')).toBe('KORZ-ABCD-2345');
    expect(VoucherCodeSchema.safeParse('KORZ-ABC1-2345').success).toBe(false); // 1 not in alphabet
    expect(VoucherCodeSchema.safeParse('KORZ-ABCO-2345').success).toBe(false); // O not in alphabet
  });
  it.each(['korzabcd2345', ' KORZ ABCD 2345 ', 'KORZ-ABCD2345'])('normalizes %j', (code) => {
    expect(VoucherCodeSchema.parse(code)).toBe('KORZ-ABCD-2345');
  });
  it.each(['', 'ABCD-2345', 'KORZ-ABCD-234', 'KORZ-ABCD-23456'])('rejects %j', (code) => {
    expect(VoucherCodeSchema.safeParse(code).success).toBe(false);
  });
});

describe('isApiErrorBody', () => {
  it('detects error envelopes', () => {
    expect(isApiErrorBody({ error: { code: 'X', message: 'y' } })).toBe(true);
    expect(isApiErrorBody({})).toBe(false);
    expect(isApiErrorBody(null)).toBe(false);
  });
});
