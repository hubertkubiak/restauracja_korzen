import { assertGrosze, multiply, percentOf, sum } from '@korzen/money';

export interface PricedLine {
  /** base price + option deltas, in grosze */
  unitPrice: number;
  quantity: number;
  /** item comes from a hot-dish category → packaging fee applies */
  hot: boolean;
}

export type Tip = { kind: 'percent'; value: number } | { kind: 'amount'; value: number };

export const MAX_TIP_AMOUNT = 20_000; // 200 zł
export const TIP_PERCENTS = [0, 5, 10, 15] as const;

export interface PackagingRule {
  perItem: number;
  max: number;
}

export interface DeliveryTerms {
  minOrder: number;
  fee: number;
  freeFrom: number;
}

export interface PricingInput {
  lines: readonly PricedLine[];
  type: 'pickup' | 'delivery';
  /** required for delivery; null = out of zone / unknown */
  delivery: DeliveryTerms | null;
  promoDiscount: number;
  tip: Tip;
  packaging: PackagingRule;
  /** available voucher balance (0 = no voucher) */
  voucherBalance: number;
}

export interface PricingResult {
  itemsSubtotal: number;
  promoDiscount: number;
  itemsAfterPromo: number;
  packagingFee: number;
  deliveryFee: number;
  tip: number;
  totalBeforeVoucher: number;
  voucherAmount: number;
  amountToPay: number;
}

export type PricingIssue =
  | { code: 'EMPTY_CART' }
  | { code: 'POSTCODE_OUT_OF_ZONE' }
  | { code: 'MIN_ORDER_NOT_MET'; minOrder: number; missing: number };

export function lineTotal(line: PricedLine): number {
  assertGrosze(line.unitPrice, 'unitPrice');
  return multiply(line.unitPrice, line.quantity);
}

export function itemsSubtotal(lines: readonly PricedLine[]): number {
  return sum(lines.map(lineTotal));
}

export function packagingFee(lines: readonly PricedLine[], rule: PackagingRule): number {
  const hotUnits = lines.filter((l) => l.hot).reduce((acc, l) => acc + l.quantity, 0);
  return Math.min(hotUnits * rule.perItem, rule.max);
}

export function deliveryFee(itemsAfterPromo: number, terms: DeliveryTerms): number {
  return itemsAfterPromo >= terms.freeFrom ? 0 : terms.fee;
}

/** Tip: percent of items after promo (before delivery), half-up; or a custom amount 0–200 zł. */
export function tipAmount(tip: Tip, itemsAfterPromo: number): number {
  if (tip.kind === 'percent') return percentOf(itemsAfterPromo, tip.value);
  assertGrosze(tip.value, 'tip');
  return Math.min(Math.max(tip.value, 0), MAX_TIP_AMOUNT);
}

/** Full quote in the order defined by spec §6.5. Pure function. */
export function calculatePricing(input: PricingInput): {
  result: PricingResult;
  issues: PricingIssue[];
} {
  const issues: PricingIssue[] = [];
  const subtotal = itemsSubtotal(input.lines);
  if (input.lines.length === 0) issues.push({ code: 'EMPTY_CART' });

  assertGrosze(input.promoDiscount, 'promoDiscount');
  const promoDiscount = Math.min(Math.max(input.promoDiscount, 0), subtotal);
  const itemsAfterPromo = subtotal - promoDiscount;
  const packaging = packagingFee(input.lines, input.packaging);

  let delivery = 0;
  if (input.type === 'delivery') {
    if (!input.delivery) {
      issues.push({ code: 'POSTCODE_OUT_OF_ZONE' });
    } else {
      delivery = deliveryFee(itemsAfterPromo, input.delivery);
      if (itemsAfterPromo < input.delivery.minOrder) {
        issues.push({
          code: 'MIN_ORDER_NOT_MET',
          minOrder: input.delivery.minOrder,
          missing: input.delivery.minOrder - itemsAfterPromo,
        });
      }
    }
  }

  const tip = tipAmount(input.tip, itemsAfterPromo);
  const totalBeforeVoucher = itemsAfterPromo + packaging + delivery + tip;
  assertGrosze(input.voucherBalance, 'voucherBalance');
  const voucherAmount = Math.min(Math.max(input.voucherBalance, 0), totalBeforeVoucher);

  return {
    result: {
      itemsSubtotal: subtotal,
      promoDiscount,
      itemsAfterPromo,
      packagingFee: packaging,
      deliveryFee: delivery,
      tip,
      totalBeforeVoucher,
      voucherAmount,
      amountToPay: totalBeforeVoucher - voucherAmount,
    },
    issues,
  };
}
