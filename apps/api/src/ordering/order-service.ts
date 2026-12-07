import {
  type CreateOrderRequest,
  type CreateOrderResponse,
  ErrorCode,
  type OrderStatus,
} from '@korzen/contracts';
import {
  InvalidTransitionError,
  assertTransition,
  orderNumber,
  requiresRefund,
} from '@korzen/orders';
import { VoucherLedgerError, planHold } from '@korzen/vouchers';
import type { AppContext } from '../context';
import type { Tx } from '../db';
import { Prisma } from '../db';
import { AppError, badRequest, conflict, notFound } from '../http/errors';
import { publicOrderId } from '../lib/random';
import { sms, templates } from '../notifications/templates';
import {
  lockVoucher,
  refreshVoucherStatus,
  snapshot,
  voucherBalance,
  voucherError,
} from '../vouchers/service';
import { type FullOrder, toSummary } from './mapping';
import { buildQuote } from './quote';

export const PAYMENT_WINDOW_MS = 30 * 60_000;

export function statusUrl(ctx: AppContext, o: { publicId: string; locale: string }): string {
  const prefix = o.locale === 'en' ? '/en' : '';
  return `${ctx.config.PUBLIC_WEB_URL}${prefix}/zamow/status/${o.publicId}`;
}

async function loadFull(db: AppContext['db'] | Tx, id: string): Promise<FullOrder> {
  return db.order.findUniqueOrThrow({ where: { id }, include: { items: true, events: true } });
}

export async function createOrder(
  ctx: AppContext,
  req: CreateOrderRequest,
  meta: { idempotencyKey: string; ip: string | undefined; demoSid: string },
): Promise<CreateOrderResponse> {
  const existing = await ctx.db.order.findUnique({
    where: { idempotencyKey: meta.idempotencyKey },
  });
  if (existing) return { publicId: existing.publicId, checkoutUrl: existing.checkoutUrl };

  const { response: quote, internals } = await buildQuote(ctx, req);
  if (req.promoCode && internals.promoError) {
    throw badRequest(
      internals.promoError as ErrorCode,
      quote.issues.find((i) => i.code === internals.promoError)!.message,
    );
  }
  if (req.voucherCode && internals.voucherError) {
    throw badRequest(
      internals.voucherError as ErrorCode,
      quote.issues.find((i) => i.code === internals.voucherError)!.message,
    );
  }
  if (!quote.canOrder) {
    const closed = quote.issues.some((i) => i.code === 'ORDERING_CLOSED');
    throw new AppError(
      409,
      closed ? ErrorCode.ORDERING_CLOSED : ErrorCode.CART_INVALID,
      'Nie można złożyć zamówienia',
      {
        issues: quote.issues,
      },
    );
  }
  if (req.type === 'delivery' && req.address && req.address.postcode !== req.postcode) {
    throw badRequest(
      ErrorCode.VALIDATION_ERROR,
      'Kod pocztowy adresu różni się od kodu użytego do wyceny',
    );
  }

  const now = ctx.clock();
  const p = quote.pricing;

  let created: FullOrder;
  try {
    created = await ctx.db.$transaction(async (tx) => {
      // Recompute the voucher amount under a row lock — two parallel orders can never overspend.
      let voucherAmount = 0;
      if (internals.voucher) {
        await lockVoucher(tx, internals.voucher.id);
        const v = await tx.voucher.findUniqueOrThrow({ where: { id: internals.voucher.id } });
        const balance = await voucherBalance(tx, v.id);
        const hold = planHold(snapshot(v, balance), p.totalBeforeVoucher, now);
        voucherAmount = hold ? -hold.amount : 0;
      }
      const amountToPay = p.totalBeforeVoucher - voucherAmount;
      const order = await tx.order.create({
        data: {
          publicId: publicOrderId(),
          createdAt: now,
          type: req.type,
          status: 'pending_payment',
          isAsap: internals.isAsap,
          scheduledFor: internals.scheduledFor,
          locale: req.locale,
          customerName: req.customer.name,
          phone: req.customer.phone,
          email: req.customer.email,
          address: req.address
            ? (req.address as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          notes: req.notes,
          cutlery: req.cutlery,
          itemsSubtotal: p.itemsSubtotal,
          promoDiscount: p.promoDiscount,
          packagingFee: p.packagingFee,
          deliveryFee: p.deliveryFee,
          tip: p.tip,
          voucherAmount,
          amountToPay,
          total: p.totalBeforeVoucher,
          promoCodeId: internals.promo?.id ?? null,
          voucherId: internals.voucher?.id ?? null,
          invoice: req.invoice
            ? (req.invoice as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          idempotencyKey: meta.idempotencyKey,
          clientIp: meta.ip ?? null,
          demoSid: meta.demoSid,
          items: {
            create: internals.pricedLines.map((l) => ({
              menuItemId: l.item.id,
              nameSnapshot: l.name,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              options: l.options as unknown as Prisma.InputJsonValue,
              notes: l.notes,
              lineTotal: l.unitPrice * l.quantity,
            })),
          },
          events: {
            create: {
              fromStatus: null,
              toStatus: 'pending_payment',
              actor: 'guest',
              createdAt: now,
            },
          },
        },
      });
      if (internals.voucher && voucherAmount > 0) {
        await tx.voucherTransaction.create({
          data: {
            voucherId: internals.voucher.id,
            type: 'hold',
            amount: -voucherAmount,
            orderId: order.id,
            actor: 'guest',
          },
        });
        await refreshVoucherStatus(tx, internals.voucher.id, now);
      }
      return loadFull(tx, order.id);
    });
  } catch (err) {
    if (err instanceof VoucherLedgerError) voucherError(err);
    throw err;
  }

  // Fully covered by the voucher → no payment provider involved.
  if (created.amountToPay === 0) {
    await markOrderPaid(ctx, created.id, null);
    return { publicId: created.publicId, checkoutUrl: null };
  }

  try {
    const session = await ctx.payments.createCheckout({
      kind: 'order',
      id: created.id,
      description: `Korzeń — zamówienie ${orderNumber(created.seq)}`,
      amount: created.amountToPay,
      customerEmail: created.email,
      locale: req.locale,
      successUrl: statusUrl(ctx, created),
      cancelUrl: statusUrl(ctx, created),
      expiresAt: new Date(now.getTime() + PAYMENT_WINDOW_MS),
    });
    await ctx.db.order.update({
      where: { id: created.id },
      data: { stripeSessionId: session.sessionId, checkoutUrl: session.url },
    });
    return { publicId: created.publicId, checkoutUrl: session.url };
  } catch (err) {
    ctx.log.error({ err, orderId: created.id }, 'Checkout session creation failed');
    await finishUnpaid(ctx, created.id, 'payment_failed', 'system');
    throw new AppError(
      502,
      ErrorCode.PAYMENT_ERROR,
      'Nie udało się rozpocząć płatności. Spróbuj ponownie.',
    );
  }
}

/** Applies a validated status change inside a transaction and writes the audit event. */
async function applyTransition(
  tx: Tx,
  order: FullOrder,
  to: OrderStatus,
  actor: string,
  data: Prisma.OrderUpdateInput = {},
  meta?: Record<string, unknown>,
) {
  try {
    assertTransition(order.status, to, order.type);
  } catch (err) {
    if (err instanceof InvalidTransitionError) {
      throw conflict(
        ErrorCode.INVALID_TRANSITION,
        `Niedozwolona zmiana statusu: ${order.status} → ${to}`,
      );
    }
    throw err;
  }
  await tx.order.update({ where: { id: order.id }, data: { ...data, status: to } });
  await tx.orderEvent.create({
    data: {
      orderId: order.id,
      fromStatus: order.status,
      toStatus: to,
      actor,
      meta: meta ? (meta as Prisma.InputJsonValue) : Prisma.JsonNull,
    },
  });
}

async function lockOrder(tx: Tx, id: string): Promise<FullOrder> {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id}::uuid FOR UPDATE`;
  return loadFull(tx, id);
}

function publish(ctx: AppContext, o: FullOrder, isNew = false) {
  ctx.bus.publishOrder({
    orderId: o.id,
    publicId: o.publicId,
    status: o.status,
    etaAt: o.etaAt?.toISOString() ?? null,
    at: ctx.clock().toISOString(),
    isNew,
  });
}

/** Webhook/voucher-only path: pending_payment → paid. Idempotent. */
export async function markOrderPaid(
  ctx: AppContext,
  orderId: string,
  paymentIntentId: string | null,
  tx0?: Tx,
) {
  const run = async (tx: Tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.status !== 'pending_payment') return null;
    await applyTransition(tx, order, 'paid', 'payment', {
      paidAt: ctx.clock(),
      stripePaymentIntentId: paymentIntentId,
    });
    if (order.voucherId && order.voucherAmount > 0) {
      await tx.voucherTransaction.create({
        data: {
          voucherId: order.voucherId,
          type: 'capture',
          amount: 0,
          orderId: order.id,
          actor: 'payment',
        },
      });
    }
    if (order.promoCodeId) {
      await tx.promoCode.update({
        where: { id: order.promoCodeId },
        data: { usedCount: { increment: 1 } },
      });
    }
    return loadFull(tx, orderId);
  };
  if (tx0) return run(tx0); // caller runs afterPaid() once the transaction commits
  const paid = await ctx.db.$transaction(run);
  if (paid) afterPaid(ctx, paid);
  return paid;
}

export function afterPaid(ctx: AppContext, o: FullOrder) {
  publish(ctx, o, true);
  const lang = o.locale === 'en' ? 'en' : 'pl';
  const t = templates.orderPaid(toSummary(o), statusUrl(ctx, o), lang);
  void ctx.notifier.email({ to: o.email, ...t, demoSid: o.demoSid });
}

/** pending_payment → expired / payment_failed; releases the voucher hold. Idempotent. */
export async function finishUnpaid(
  ctx: AppContext,
  orderId: string,
  to: 'expired' | 'payment_failed',
  actor: string,
) {
  const result = await ctx.db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.status !== 'pending_payment') return null;
    await applyTransition(tx, order, to, actor);
    await releaseVoucher(ctx, tx, order, actor, order.voucherAmount);
    return loadFull(tx, orderId);
  });
  if (result) publish(ctx, result);
  return result;
}

async function releaseVoucher(
  ctx: AppContext,
  tx: Tx,
  order: FullOrder,
  actor: string,
  amount: number,
) {
  if (!order.voucherId || amount <= 0) return;
  await lockVoucher(tx, order.voucherId);
  await tx.voucherTransaction.create({
    data: {
      voucherId: order.voucherId,
      type: 'release',
      amount,
      orderId: order.id,
      actor,
      reason: 'order not completed',
    },
  });
  await refreshVoucherStatus(tx, order.voucherId, ctx.clock());
}

export interface TransitionInput {
  to: OrderStatus;
  etaMinutes?: number;
  reason?: string;
}

/** Staff / auto-kitchen transitions with notifications and automatic refunds (spec §6.7–6.8). */
export async function transitionOrder(
  ctx: AppContext,
  orderId: string,
  input: TransitionInput,
  actor: string,
) {
  if (
    input.to === 'paid' ||
    input.to === 'pending_payment' ||
    input.to === 'expired' ||
    input.to === 'payment_failed'
  ) {
    throw conflict(ErrorCode.INVALID_TRANSITION, 'Ten status ustawia wyłącznie system płatności');
  }
  if ((input.to === 'rejected' || input.to === 'cancelled') && !input.reason) {
    throw badRequest(ErrorCode.VALIDATION_ERROR, 'Podaj powód');
  }
  let refund = 0;
  const updated = await ctx.db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId).catch(() => {
      throw notFound('Order');
    });
    const data: Prisma.OrderUpdateInput = {};
    if (input.to === 'accepted') {
      const minutes = input.etaMinutes ?? 30;
      const base = order.isAsap || !order.scheduledFor ? ctx.clock() : order.scheduledFor;
      data.etaAt =
        order.isAsap || !order.scheduledFor ? new Date(base.getTime() + minutes * 60_000) : base;
    }
    await applyTransition(
      tx,
      order,
      input.to,
      actor,
      data,
      input.reason ? { reason: input.reason } : undefined,
    );
    if (requiresRefund(order.status, input.to)) {
      refund = order.amountToPay - order.refundedAmount;
      await releaseVoucher(ctx, tx, order, actor, order.voucherAmount);
    }
    return loadFull(tx, orderId);
  });

  if (refund > 0 && updated.stripePaymentIntentId) {
    await ctx.payments
      .refund({
        paymentIntentId: updated.stripePaymentIntentId,
        amount: refund,
        idempotencyKey: `refund-${updated.id}-full`,
      })
      .catch((err: unknown) => ctx.log.error({ err, orderId }, 'Automatic refund failed'));
  }

  publish(ctx, updated);
  notifyTransition(ctx, updated, input.reason ?? '', refund);
  return updated;
}

function notifyTransition(ctx: AppContext, o: FullOrder, reason: string, refund: number) {
  const lang = o.locale === 'en' ? 'en' : 'pl';
  const number = orderNumber(o.seq);
  const summary = toSummary(o);
  switch (o.status) {
    case 'accepted': {
      const t = templates.orderAccepted(summary, statusUrl(ctx, o), lang);
      void ctx.notifier.email({ to: o.email, ...t, demoSid: o.demoSid });
      void ctx.notifier.text({
        to: o.phone,
        text: sms.accepted(number, o.etaAt, lang),
        demoSid: o.demoSid,
      });
      break;
    }
    case 'ready':
      if (o.type === 'pickup')
        void ctx.notifier.text({ to: o.phone, text: sms.ready(number, lang), demoSid: o.demoSid });
      break;
    case 'out_for_delivery':
      void ctx.notifier.text({
        to: o.phone,
        text: sms.outForDelivery(number, lang),
        demoSid: o.demoSid,
      });
      break;
    case 'rejected':
    case 'cancelled': {
      const t = templates.orderRefunded(summary, reason, refund, lang);
      void ctx.notifier.email({ to: o.email, ...t, demoSid: o.demoSid });
      break;
    }
    default:
      break;
  }
}

/** Partial refund (manager). Status stays; refundedAmount is updated by charge.refunded. */
export async function partialRefund(
  ctx: AppContext,
  orderId: string,
  amount: number | undefined,
  reason: string,
  actor: string,
) {
  const order = await ctx.db.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound('Order');
  if (!order.stripePaymentIntentId)
    throw conflict(ErrorCode.PAYMENT_ERROR, 'Zamówienie nie ma płatności online do zwrotu');
  const max = order.amountToPay - order.refundedAmount;
  const value = amount ?? max;
  if (value <= 0 || value > max)
    throw badRequest(ErrorCode.VALIDATION_ERROR, 'Nieprawidłowa kwota zwrotu');
  const count = await ctx.db.orderEvent.count({
    where: { orderId, actor: { startsWith: 'refund:' } },
  });
  await ctx.payments.refund({
    paymentIntentId: order.stripePaymentIntentId,
    amount: value,
    idempotencyKey: `refund-${order.id}-${count + 1}`,
  });
  await ctx.db.orderEvent.create({
    data: {
      orderId,
      fromStatus: order.status,
      toStatus: order.status,
      actor: `refund:${actor}`,
      meta: { amount: value, reason },
    },
  });
  return value;
}

/** Expires unpaid orders after the payment window (job, every minute). */
export async function expireStaleOrders(ctx: AppContext): Promise<number> {
  const cutoff = new Date(ctx.clock().getTime() - PAYMENT_WINDOW_MS);
  const stale = await ctx.db.order.findMany({
    where: { status: 'pending_payment', createdAt: { lt: cutoff } },
    select: { id: true },
  });
  for (const o of stale) await finishUnpaid(ctx, o.id, 'expired', 'system');
  return stale.length;
}
