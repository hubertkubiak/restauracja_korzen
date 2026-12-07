import {
  ErrorCode,
  type VoucherCheckResponse,
  type VoucherPurchaseRequest,
  type VoucherPurchaseResponse,
} from '@korzen/contracts';
import {
  generateVoucherCode,
  isValidSendAt,
  isValidVoucherAmount,
  planExpire,
  voucherExpiry,
  voucherLast4,
} from '@korzen/vouchers';
import type { AppContext } from '../context';
import type { Tx } from '../db';
import { Prisma } from '../db';
import type { Voucher } from '../generated/prisma/client';
import { AppError, badRequest, notFound } from '../http/errors';
import { randomId, randomInt, seal, unseal } from '../lib/random';
import { templates } from '../notifications/templates';
import { renderVoucherPdf } from './pdf';
import { hashVoucherCode, lockVoucher, voucherBalance } from './service';

interface Party {
  name: string;
  email: string;
}

export async function purchaseVoucher(
  ctx: AppContext,
  req: VoucherPurchaseRequest,
  demoSid: string,
): Promise<VoucherPurchaseResponse> {
  const { vouchers: settings } = await ctx.content.get();
  const now = ctx.clock();
  if (!isValidVoucherAmount(req.amount, settings)) {
    throw badRequest(ErrorCode.VALIDATION_ERROR, 'Nieprawidłowa kwota vouchera');
  }
  if (!settings.templates.some((t) => t.id === req.templateId)) {
    throw badRequest(ErrorCode.VALIDATION_ERROR, 'Nieznany szablon vouchera');
  }
  const sendAt = req.sendAt ? new Date(req.sendAt) : null;
  if (sendAt && !req.recipient)
    throw badRequest(ErrorCode.VALIDATION_ERROR, 'Podaj obdarowanego, aby zaplanować wysyłkę');
  if (sendAt && !isValidSendAt(sendAt, now)) {
    throw badRequest(
      ErrorCode.VALIDATION_ERROR,
      'Datę wysyłki można ustawić maksymalnie 6 miesięcy do przodu',
    );
  }

  const voucher = await ctx.db.voucher.create({
    data: {
      // Real code is generated only after payment (webhook); placeholder keeps the column unique.
      codeHash: `pending:${randomId(16)}`,
      codeLast4: '',
      initialAmount: req.amount,
      expiresAt: voucherExpiry(now, settings.validityMonths),
      template: req.templateId,
      buyer: req.buyer as unknown as Prisma.InputJsonValue,
      recipient: req.recipient
        ? (req.recipient as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      dedication: req.dedication || null,
      sendAt,
      status: 'pending_payment',
      locale: req.locale,
      demoSid,
      createdAt: now,
    },
  });

  const prefix = req.locale === 'en' ? '/en' : '';
  try {
    const session = await ctx.payments.createCheckout({
      kind: 'voucher',
      id: voucher.id,
      description: `Korzeń — voucher ${req.amount / 100} zł`,
      amount: req.amount,
      customerEmail: req.buyer.email,
      locale: req.locale,
      successUrl: `${ctx.config.PUBLIC_WEB_URL}${prefix}/vouchery?status=dziekujemy&id=${voucher.id}`,
      cancelUrl: `${ctx.config.PUBLIC_WEB_URL}${prefix}/vouchery?status=anulowano`,
      expiresAt: new Date(now.getTime() + 30 * 60_000),
    });
    await ctx.db.voucher.update({
      where: { id: voucher.id },
      data: { stripeSessionId: session.sessionId },
    });
    return { voucherId: voucher.id, checkoutUrl: session.url };
  } catch (err) {
    ctx.log.error({ err }, 'Voucher checkout failed');
    throw new AppError(502, ErrorCode.PAYMENT_ERROR, 'Nie udało się rozpocząć płatności.');
  }
}

/** Webhook: voucher paid → generate code, credit the ledger. Returns a post-commit callback. */
export async function markVoucherPaid(
  ctx: AppContext,
  tx: Tx,
  voucherId: string,
): Promise<(() => void) | undefined> {
  await lockVoucher(tx, voucherId);
  const v = await tx.voucher.findUnique({ where: { id: voucherId } });
  if (!v || v.status !== 'pending_payment') return undefined;
  const { vouchers: settings } = await ctx.content.get();
  const now = ctx.clock();
  const code = generateVoucherCode(randomInt);
  await tx.voucher.update({
    where: { id: voucherId },
    data: {
      codeHash: hashVoucherCode(ctx.config.VOUCHER_PEPPER, code),
      codeLast4: voucherLast4(code),
      status: 'active',
      expiresAt: voucherExpiry(now, settings.validityMonths),
      codeSealed: seal(ctx.config.VOUCHER_PEPPER, code),
    },
  });
  await tx.voucherTransaction.create({
    data: {
      voucherId,
      type: 'purchase',
      amount: v.initialAmount,
      actor: 'payment',
      createdAt: now,
    },
  });
  return () =>
    void deliverAfterPurchase(ctx, voucherId).catch((err: unknown) =>
      ctx.log.error({ err }, 'Voucher delivery failed'),
    );
}

async function pdfFor(ctx: AppContext, v: Voucher, code: string): Promise<Buffer> {
  const { vouchers: settings } = await ctx.content.get();
  const template = settings.templates.find((t) => t.id === v.template) ?? settings.templates[0]!;
  const recipient = v.recipient as Party | null;
  return renderVoucherPdf({
    code,
    amount: v.initialAmount,
    expiresAt: v.expiresAt,
    template,
    recipientName: recipient?.name ?? null,
    dedication: v.dedication,
    lang: v.locale === 'en' ? 'en' : 'pl',
  });
}

async function deliverAfterPurchase(ctx: AppContext, voucherId: string) {
  const v = await ctx.db.voucher.findUniqueOrThrow({ where: { id: voucherId } });
  if (!v.codeSealed) return;
  const code = unseal(ctx.config.VOUCHER_PEPPER, v.codeSealed);
  const pdf = await pdfFor(ctx, v, code);
  const buyer = v.buyer as unknown as Party;
  const recipient = v.recipient as Party | null;
  const lang = v.locale === 'en' ? 'en' : 'pl';
  const now = ctx.clock();
  const sendNow = recipient && (!v.sendAt || v.sendAt <= now);
  const t = templates.voucherPurchased({
    code,
    amount: v.initialAmount,
    expiresAt: v.expiresAt,
    recipientName: recipient?.name ?? null,
    sendAt: sendNow ? null : v.sendAt,
    lang,
  });
  const attachment = { filename: `voucher-korzen-${v.codeLast4}.pdf`, content: pdf };
  await ctx.notifier.email({ to: buyer.email, ...t, attachment, demoSid: v.demoSid });
  if (sendNow) await sendToRecipient(ctx, v, code, pdf);
  else if (!recipient)
    await ctx.db.voucher.update({ where: { id: v.id }, data: { codeSealed: null } });
}

async function sendToRecipient(ctx: AppContext, v: Voucher, code: string, pdf: Buffer) {
  const recipient = v.recipient as Party | null;
  if (!recipient) return;
  const buyer = v.buyer as unknown as Party;
  const t = templates.voucherGift({
    code,
    amount: v.initialAmount,
    expiresAt: v.expiresAt,
    buyerName: buyer.name,
    dedication: v.dedication,
    lang: v.locale === 'en' ? 'en' : 'pl',
  });
  await ctx.notifier.email({
    to: recipient.email,
    ...t,
    attachment: { filename: `voucher-korzen-${v.codeLast4}.pdf`, content: pdf },
    demoSid: v.demoSid,
  });
  // The plaintext code is no longer needed once delivered.
  await ctx.db.voucher.update({
    where: { id: v.id },
    data: { sentAt: ctx.clock(), codeSealed: null },
  });
}

/** Job (every minute): send vouchers scheduled for a future date. Idempotent. */
export async function sendScheduledVouchers(ctx: AppContext): Promise<number> {
  const due = await ctx.db.voucher.findMany({
    where: {
      status: { in: ['active', 'exhausted'] },
      sendAt: { lte: ctx.clock() },
      sentAt: null,
      codeSealed: { not: null },
    },
    take: 50,
  });
  for (const v of due) {
    const code = unseal(ctx.config.VOUCHER_PEPPER, v.codeSealed!);
    await sendToRecipient(ctx, v, code, await pdfFor(ctx, v, code));
  }
  return due.length;
}

/** Job (daily): zero out expired vouchers. Idempotent. */
export async function expireVouchers(ctx: AppContext): Promise<number> {
  const now = ctx.clock();
  const expired = await ctx.db.voucher.findMany({
    where: { status: { in: ['active', 'exhausted'] }, expiresAt: { lte: now } },
    select: { id: true },
  });
  for (const { id } of expired) {
    await ctx.db.$transaction(async (tx) => {
      await lockVoucher(tx, id);
      const v = await tx.voucher.findUniqueOrThrow({ where: { id } });
      const balance = await voucherBalance(tx, id);
      const plan = planExpire({ status: v.status, expiresAt: v.expiresAt, balance }, now);
      if (plan)
        await tx.voucherTransaction.create({
          data: { voucherId: id, type: 'expire', amount: plan.amount, actor: 'system' },
        });
      await tx.voucher.update({ where: { id }, data: { status: 'expired' } });
    });
  }
  return expired.length;
}

export async function checkVoucher(ctx: AppContext, code: string): Promise<VoucherCheckResponse> {
  const v = await ctx.db.voucher.findUnique({
    where: { codeHash: hashVoucherCode(ctx.config.VOUCHER_PEPPER, code) },
  });
  if (!v || v.status === 'pending_payment') throw notFound('Voucher');
  const balance = await voucherBalance(ctx.db, v.id);
  const expired = v.status === 'expired' || v.expiresAt <= ctx.clock();
  return {
    last4: v.codeLast4,
    balance: expired ? 0 : balance,
    initialAmount: v.initialAmount,
    expiresAt: v.expiresAt.toISOString(),
    status: expired ? 'expired' : balance > 0 ? 'active' : 'exhausted',
  };
}
