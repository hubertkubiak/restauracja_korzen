export type VoucherTxType =
  'purchase' | 'hold' | 'release' | 'capture' | 'redeem' | 'adjust' | 'expire';

export interface VoucherTx {
  type: VoucherTxType;
  /** signed amount in grosze */
  amount: number;
  orderId?: string | null;
}

export class VoucherLedgerError extends Error {
  constructor(
    readonly code:
      | 'VOUCHER_INVALID'
      | 'VOUCHER_EXPIRED'
      | 'VOUCHER_EMPTY'
      | 'VOUCHER_INSUFFICIENT'
      | 'INVALID_AMOUNT',
    message: string,
  ) {
    super(message);
    this.name = 'VoucherLedgerError';
  }
}

/** Sign rules for every transaction type (spec §7.2). */
export function validateTx(tx: VoucherTx): void {
  if (!Number.isSafeInteger(tx.amount))
    throw new VoucherLedgerError('INVALID_AMOUNT', 'amount must be integer');
  const ok =
    (tx.type === 'purchase' && tx.amount > 0) ||
    (tx.type === 'hold' && tx.amount < 0) ||
    (tx.type === 'release' && tx.amount > 0) ||
    (tx.type === 'capture' && tx.amount === 0) ||
    (tx.type === 'redeem' && tx.amount < 0) ||
    (tx.type === 'adjust' && tx.amount !== 0) ||
    (tx.type === 'expire' && tx.amount <= 0);
  if (!ok)
    throw new VoucherLedgerError('INVALID_AMOUNT', `invalid amount ${tx.amount} for ${tx.type}`);
}

/** Balance = Σ amounts. */
export function balanceOf(txs: readonly VoucherTx[]): number {
  return txs.reduce((acc, tx) => acc + tx.amount, 0);
}

/** Amount still held for the order (holds not yet released and not captured). */
export function outstandingHold(txs: readonly VoucherTx[], orderId: string): number {
  const forOrder = txs.filter((t) => t.orderId === orderId);
  if (forOrder.some((t) => t.type === 'capture')) return 0;
  const held = forOrder.filter((t) => t.type === 'hold').reduce((a, t) => a - t.amount, 0);
  const released = forOrder.filter((t) => t.type === 'release').reduce((a, t) => a + t.amount, 0);
  return Math.max(held - released, 0);
}

export interface VoucherSnapshot {
  status: 'pending_payment' | 'active' | 'exhausted' | 'expired';
  expiresAt: Date;
  balance: number;
}

/** Throws when the voucher cannot be used right now. */
export function assertUsable(v: VoucherSnapshot, now: Date): void {
  if (v.status === 'pending_payment')
    throw new VoucherLedgerError('VOUCHER_INVALID', 'Voucher is not paid');
  if (v.status === 'expired' || now >= v.expiresAt) {
    throw new VoucherLedgerError('VOUCHER_EXPIRED', 'Voucher has expired');
  }
  if (v.balance <= 0) throw new VoucherLedgerError('VOUCHER_EMPTY', 'Voucher balance is zero');
}

/** Online use: hold as much as needed, up to the balance. */
export function planHold(v: VoucherSnapshot, needed: number, now: Date): VoucherTx | null {
  if (needed <= 0) return null;
  assertUsable(v, now);
  return { type: 'hold', amount: -Math.min(v.balance, needed) };
}

/** On-site use: the full requested amount must be available. */
export function planRedeem(v: VoucherSnapshot, amount: number, now: Date): VoucherTx {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new VoucherLedgerError('INVALID_AMOUNT', 'amount must be a positive integer');
  }
  assertUsable(v, now);
  if (amount > v.balance)
    throw new VoucherLedgerError('VOUCHER_INSUFFICIENT', 'Insufficient balance');
  return { type: 'redeem', amount: -amount };
}

/** Manual correction; may not push the balance below zero. */
export function planAdjust(balance: number, amount: number): VoucherTx {
  if (!Number.isSafeInteger(amount) || amount === 0) {
    throw new VoucherLedgerError('INVALID_AMOUNT', 'amount must be a non-zero integer');
  }
  if (balance + amount < 0)
    throw new VoucherLedgerError('VOUCHER_INSUFFICIENT', 'Balance would be negative');
  return { type: 'adjust', amount };
}

/** Status derived after a balance change. */
export function statusAfter(
  current: VoucherSnapshot['status'],
  balance: number,
  expiresAt: Date,
  now: Date,
): VoucherSnapshot['status'] {
  if (current === 'pending_payment') return current;
  if (now >= expiresAt) return 'expired';
  return balance > 0 ? 'active' : 'exhausted';
}

/** Expiry: zero out the remaining balance. Returns null when nothing to expire. */
export function planExpire(v: VoucherSnapshot, now: Date): VoucherTx | null {
  if (v.status === 'pending_payment' || now < v.expiresAt) return null;
  return v.balance > 0 ? { type: 'expire', amount: -v.balance } : null;
}

/** `months` calendar months later, clamped to month end (31 Jan + 1 month → 28/29 Feb). */
export function addMonthsUtc(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

export function voucherExpiry(purchasedAt: Date, validityMonths = 12): Date {
  return addMonthsUtc(purchasedAt, validityMonths);
}
