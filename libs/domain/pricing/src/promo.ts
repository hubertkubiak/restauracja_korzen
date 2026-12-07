import { percentOf } from '@korzen/money';

export interface PromoDef {
  code: string;
  kind: 'percent' | 'amount';
  /** percent (1–100) or grosze */
  value: number;
  minOrder: number;
  validFrom: Date;
  validTo: Date;
  maxUses: number | null;
  usedCount: number;
  active: boolean;
}

export type PromoResult =
  | { ok: true; discount: number }
  | { ok: false; code: 'PROMO_INVALID' | 'PROMO_EXPIRED' | 'PROMO_EXHAUSTED' | 'PROMO_MIN_ORDER' };

/** Promo discount is computed from the items subtotal and never exceeds it. */
export function evaluatePromo(promo: PromoDef, itemsSubtotal: number, now: Date): PromoResult {
  if (!promo.active) return { ok: false, code: 'PROMO_INVALID' };
  if (now < promo.validFrom || now > promo.validTo) return { ok: false, code: 'PROMO_EXPIRED' };
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    return { ok: false, code: 'PROMO_EXHAUSTED' };
  }
  if (itemsSubtotal < promo.minOrder) return { ok: false, code: 'PROMO_MIN_ORDER' };
  const raw =
    promo.kind === 'percent' ? percentOf(itemsSubtotal, Math.min(promo.value, 100)) : promo.value;
  return { ok: true, discount: Math.min(raw, itemsSubtotal) };
}
