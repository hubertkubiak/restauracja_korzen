import { ErrorCode } from '@korzen/contracts';
import {
  type VoucherSnapshot,
  VoucherLedgerError,
  assertUsable,
  normalizeVoucherCode,
  statusAfter,
} from '@korzen/vouchers';
import type { Db, Tx } from '../db';
import type { Voucher } from '../generated/prisma/client';
import { AppError } from '../http/errors';
import { hmacSha256 } from '../lib/random';

export function hashVoucherCode(pepper: string, code: string): string {
  return hmacSha256(pepper, normalizeVoucherCode(code));
}

export async function voucherBalance(db: Db | Tx, voucherId: string): Promise<number> {
  const agg = await db.voucherTransaction.aggregate({
    where: { voucherId },
    _sum: { amount: true },
  });
  return agg._sum.amount ?? 0;
}

export async function findVoucherByCode(
  db: Db | Tx,
  pepper: string,
  code: string,
): Promise<Voucher | null> {
  return db.voucher.findUnique({ where: { codeHash: hashVoucherCode(pepper, code) } });
}

export function snapshot(v: Voucher, balance: number): VoucherSnapshot {
  return { status: v.status, expiresAt: v.expiresAt, balance };
}

/** Locks the voucher row for the rest of the transaction (prevents double spending). */
export async function lockVoucher(tx: Tx, voucherId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Voucher" WHERE id = ${voucherId}::uuid FOR UPDATE`;
}

/** Recomputes status (active/exhausted/expired) after a ledger change. */
export async function refreshVoucherStatus(tx: Tx, voucherId: string, now: Date): Promise<void> {
  const v = await tx.voucher.findUniqueOrThrow({ where: { id: voucherId } });
  const balance = await voucherBalance(tx, voucherId);
  const status = statusAfter(v.status, balance, v.expiresAt, now);
  if (status !== v.status) await tx.voucher.update({ where: { id: voucherId }, data: { status } });
}

export function voucherError(err: unknown): never {
  if (err instanceof VoucherLedgerError) {
    const messages: Record<VoucherLedgerError['code'], string> = {
      VOUCHER_INVALID: 'Nieprawidłowy kod vouchera',
      VOUCHER_EXPIRED: 'Voucher wygasł',
      VOUCHER_EMPTY: 'Saldo vouchera wynosi 0 zł',
      VOUCHER_INSUFFICIENT: 'Niewystarczające saldo vouchera',
      INVALID_AMOUNT: 'Nieprawidłowa kwota',
    };
    const code = err.code === 'INVALID_AMOUNT' ? ErrorCode.VALIDATION_ERROR : ErrorCode[err.code];
    throw new AppError(err.code === 'VOUCHER_INSUFFICIENT' ? 409 : 400, code, messages[err.code]);
  }
  throw err;
}

export { assertUsable };
