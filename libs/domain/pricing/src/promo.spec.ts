import { describe, expect, it } from 'vitest';
import { type PromoDef, evaluatePromo } from './promo';

const now = new Date('2026-12-07T12:00:00Z');
const base: PromoDef = {
  code: 'WITAJ10',
  kind: 'percent',
  value: 10,
  minOrder: 6000,
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validTo: new Date('2027-12-31T23:59:59Z'),
  maxUses: null,
  usedCount: 0,
  active: true,
};

describe('evaluatePromo', () => {
  it('applies percentage discount with half-up rounding', () => {
    expect(evaluatePromo(base, 6805, now)).toEqual({ ok: true, discount: 681 });
  });
  it('applies amount discount capped at the subtotal', () => {
    const rower: PromoDef = { ...base, code: 'ROWER5', kind: 'amount', value: 500, minOrder: 0 };
    expect(evaluatePromo(rower, 3000, now)).toEqual({ ok: true, discount: 500 });
    expect(evaluatePromo(rower, 300, now)).toEqual({ ok: true, discount: 300 });
  });
  it('enforces min order', () => {
    expect(evaluatePromo(base, 5999, now)).toEqual({ ok: false, code: 'PROMO_MIN_ORDER' });
  });
  it('rejects expired, not yet valid, inactive and exhausted codes', () => {
    expect(evaluatePromo({ ...base, validTo: new Date('2026-01-01') }, 9000, now)).toEqual({
      ok: false,
      code: 'PROMO_EXPIRED',
    });
    expect(evaluatePromo({ ...base, validFrom: new Date('2027-01-01') }, 9000, now).ok).toBe(false);
    expect(evaluatePromo({ ...base, active: false }, 9000, now)).toEqual({
      ok: false,
      code: 'PROMO_INVALID',
    });
    expect(evaluatePromo({ ...base, maxUses: 3, usedCount: 3 }, 9000, now)).toEqual({
      ok: false,
      code: 'PROMO_EXHAUSTED',
    });
    expect(evaluatePromo({ ...base, maxUses: 3, usedCount: 2 }, 9000, now).ok).toBe(true);
  });
});
