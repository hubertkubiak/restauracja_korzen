import { describe, expect, it } from 'vitest';
import {
  type PricingInput,
  calculatePricing,
  deliveryFee,
  packagingFee,
  tipAmount,
} from './pricing';

const ZONE_A = { minOrder: 5000, fee: 700, freeFrom: 12000 };
const PACKAGING = { perItem: 200, max: 1000 };

function input(overrides: Partial<PricingInput> = {}): PricingInput {
  return {
    lines: [{ unitPrice: 4400, quantity: 2, hot: true }],
    type: 'pickup',
    delivery: null,
    promoDiscount: 0,
    tip: { kind: 'percent', value: 0 },
    packaging: PACKAGING,
    voucherBalance: 0,
    ...overrides,
  };
}

describe('calculatePricing — order of operations (§6.5)', () => {
  it('computes a simple pickup order', () => {
    const { result, issues } = calculatePricing(input());
    expect(issues).toEqual([]);
    expect(result).toEqual({
      itemsSubtotal: 8800,
      promoDiscount: 0,
      itemsAfterPromo: 8800,
      packagingFee: 400,
      deliveryFee: 0,
      tip: 0,
      totalBeforeVoucher: 9200,
      voucherAmount: 0,
      amountToPay: 9200,
    });
  });

  it('applies promo, packaging, delivery, tip, voucher in that order', () => {
    const { result } = calculatePricing(
      input({
        type: 'delivery',
        delivery: ZONE_A,
        lines: [
          { unitPrice: 4400, quantity: 1, hot: true },
          { unitPrice: 2400, quantity: 1, hot: false },
        ],
        promoDiscount: 680,
        tip: { kind: 'percent', value: 10 },
        voucherBalance: 2000,
      }),
    );
    // 6800 − 680 = 6120; packaging 200; delivery 700 (below 120 zł); tip 10% of 6120 = 612
    expect(result.itemsAfterPromo).toBe(6120);
    expect(result.packagingFee).toBe(200);
    expect(result.deliveryFee).toBe(700);
    expect(result.tip).toBe(612);
    expect(result.totalBeforeVoucher).toBe(6120 + 200 + 700 + 612);
    expect(result.voucherAmount).toBe(2000);
    expect(result.amountToPay).toBe(7632 - 2000);
  });

  it('caps promo discount at the items subtotal', () => {
    const { result } = calculatePricing(input({ promoDiscount: 999999 }));
    expect(result.promoDiscount).toBe(8800);
    expect(result.itemsAfterPromo).toBe(0);
  });

  it('ignores negative promo discount', () => {
    expect(calculatePricing(input({ promoDiscount: -100 })).result.promoDiscount).toBe(0);
  });

  it('reports empty cart', () => {
    expect(calculatePricing(input({ lines: [] })).issues).toEqual([{ code: 'EMPTY_CART' }]);
  });
});

describe('delivery thresholds', () => {
  it('charges the fee below the free threshold and nothing at/above it', () => {
    expect(deliveryFee(11999, ZONE_A)).toBe(700);
    expect(deliveryFee(12000, ZONE_A)).toBe(0);
    expect(deliveryFee(12001, ZONE_A)).toBe(0);
  });

  it('checks the free-delivery threshold after promo', () => {
    const { result } = calculatePricing(
      input({
        type: 'delivery',
        delivery: ZONE_A,
        lines: [{ unitPrice: 12500, quantity: 1, hot: false }],
        promoDiscount: 1000,
      }),
    );
    expect(result.deliveryFee).toBe(700);
  });

  it('checks the minimum order on items after promo', () => {
    const { issues } = calculatePricing(
      input({
        type: 'delivery',
        delivery: ZONE_A,
        lines: [{ unitPrice: 5000, quantity: 1, hot: false }],
        promoDiscount: 500,
      }),
    );
    expect(issues).toEqual([{ code: 'MIN_ORDER_NOT_MET', minOrder: 5000, missing: 500 }]);
  });

  it('accepts exactly the minimum order', () => {
    const { issues } = calculatePricing(
      input({
        type: 'delivery',
        delivery: ZONE_A,
        lines: [{ unitPrice: 5000, quantity: 1, hot: false }],
      }),
    );
    expect(issues).toEqual([]);
  });

  it('reports out-of-zone delivery', () => {
    const { issues, result } = calculatePricing(input({ type: 'delivery', delivery: null }));
    expect(issues).toEqual([{ code: 'POSTCODE_OUT_OF_ZONE' }]);
    expect(result.deliveryFee).toBe(0);
  });

  it('never charges delivery for pickup', () => {
    expect(calculatePricing(input({ delivery: ZONE_A })).result.deliveryFee).toBe(0);
  });
});

describe('packaging', () => {
  it('charges per hot unit up to the cap', () => {
    expect(packagingFee([{ unitPrice: 1, quantity: 3, hot: true }], PACKAGING)).toBe(600);
    expect(packagingFee([{ unitPrice: 1, quantity: 7, hot: true }], PACKAGING)).toBe(1000);
    expect(packagingFee([{ unitPrice: 1, quantity: 7, hot: false }], PACKAGING)).toBe(0);
  });
});

describe('tips', () => {
  it('rounds percentage tips half-up to whole grosze', () => {
    expect(tipAmount({ kind: 'percent', value: 5 }, 4250)).toBe(213); // 212.5
    expect(tipAmount({ kind: 'percent', value: 5 }, 4249)).toBe(212); // 212.45
    expect(tipAmount({ kind: 'percent', value: 15 }, 3333)).toBe(500); // 499.95
    expect(tipAmount({ kind: 'percent', value: 10 }, 4255)).toBe(426); // 425.5
    expect(tipAmount({ kind: 'percent', value: 0 }, 99999)).toBe(0);
  });

  it('clamps custom tips to 0–200 zł', () => {
    expect(tipAmount({ kind: 'amount', value: 500 }, 0)).toBe(500);
    expect(tipAmount({ kind: 'amount', value: 25000 }, 0)).toBe(20000);
    expect(tipAmount({ kind: 'amount', value: -5 }, 0)).toBe(0);
  });

  it('computes the tip before delivery fee is added', () => {
    const { result } = calculatePricing(
      input({
        type: 'delivery',
        delivery: ZONE_A,
        lines: [{ unitPrice: 6000, quantity: 1, hot: false }],
        tip: { kind: 'percent', value: 15 },
      }),
    );
    expect(result.tip).toBe(900);
  });
});

describe('vouchers', () => {
  it('voucher smaller than total → partial', () => {
    const { result } = calculatePricing(input({ voucherBalance: 5000 }));
    expect(result.voucherAmount).toBe(5000);
    expect(result.amountToPay).toBe(4200);
  });

  it('voucher equal to total → nothing to pay', () => {
    const { result } = calculatePricing(input({ voucherBalance: 9200 }));
    expect(result.voucherAmount).toBe(9200);
    expect(result.amountToPay).toBe(0);
  });

  it('voucher larger than total → capped at total, covers the tip too', () => {
    const { result } = calculatePricing(
      input({ voucherBalance: 50000, tip: { kind: 'amount', value: 1000 } }),
    );
    expect(result.voucherAmount).toBe(10200);
    expect(result.amountToPay).toBe(0);
  });

  it('ignores negative balances', () => {
    expect(calculatePricing(input({ voucherBalance: -100 })).result.voucherAmount).toBe(0);
  });
});

describe('guards', () => {
  it('rejects float prices', () => {
    expect(() =>
      calculatePricing(input({ lines: [{ unitPrice: 10.5, quantity: 1, hot: false }] })),
    ).toThrow();
    expect(() => calculatePricing(input({ promoDiscount: 0.5 }))).toThrow();
    expect(() => calculatePricing(input({ voucherBalance: 0.5 }))).toThrow();
    expect(() => tipAmount({ kind: 'amount', value: 1.5 }, 0)).toThrow();
  });
});
