import { Router } from 'express';
import { z } from 'zod';
import {
  ErrorCode,
  InquiryPatchSchema,
  MenuAvailabilityPatchSchema,
  OrderingToggleSchema,
  PromoCodeInputSchema,
  type AdminInquiry,
  type AdminReservation,
  type AdminVoucher,
  type PromoCode as PromoCodeDto,
  RefundRequestSchema,
  ReservationPatchSchema,
  UpdateOrderStatusSchema,
  VoucherAdjustSchema,
  VoucherRedeemSchema,
} from '@korzen/contracts';
import { ACTIVE_STATUSES } from '@korzen/orders';
import { addDays, localDateOf, zonedToUtc } from '@korzen/time';
import { VoucherLedgerError, planAdjust, planRedeem } from '@korzen/vouchers';
import type { AppContext } from '../context';
import type {
  EventInquiry,
  PromoCode,
  Reservation,
  Voucher,
  VoucherTransaction,
} from '../generated/prisma/client';
import { AppError, badRequest, conflict, notFound } from '../http/errors';
import type { Limiters } from '../http/rate-limit';
import { pid } from '../http/params';
import { toAdminOrder } from '../ordering/mapping';
import { partialRefund, transitionOrder } from '../ordering/order-service';
import { isOrderingOpen, setOrderingOpen } from '../ordering/settings';
import { openSse } from '../realtime/sse';
import { setReservationStatus } from '../reservations/service';
import {
  findVoucherByCode,
  lockVoucher,
  refreshVoucherStatus,
  snapshot,
  voucherBalance,
  voucherError,
} from '../vouchers/service';
import { requireRole, requireStaff } from './auth';
import { buildReport, reportCsv } from './reports';

const orderInclude = { items: true, events: true } as const;
/** UTF-8 BOM so Excel opens Polish characters correctly. */
const BOM = String.fromCharCode(0xfeff);

export function adminRouter(ctx: AppContext, _limiters: Limiters): Router {
  const r = Router();
  r.use('/admin', requireStaff(ctx));
  const kitchen = requireRole('kitchen', 'manager');
  const manager = requireRole('manager');
  const floor = requireRole('floor', 'manager');

  // ---------- orders ----------
  r.get('/admin/orders', kitchen, async (req, res) => {
    const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
    const date =
      typeof req.query['date'] === 'string' ? req.query['date'] : localDateOf(ctx.clock());
    const from = zonedToUtc(date, 0);
    const to = zonedToUtc(addDays(date, 1), 0);
    const orders = await ctx.db.order.findMany({
      where: status
        ? { status: status as never, createdAt: { gte: from, lt: to } }
        : {
            OR: [
              { status: { in: [...ACTIVE_STATUSES] } },
              {
                status: { in: ['completed', 'rejected', 'cancelled'] },
                createdAt: { gte: from, lt: to },
              },
            ],
          },
      include: orderInclude,
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    res.set('Cache-Control', 'no-store').json(orders.map(toAdminOrder));
  });

  r.get('/admin/orders/stream', kitchen, (req, res) => {
    let unsubscribe = () => undefined as void;
    const sse = openSse(req, res, () => unsubscribe());
    sse.send('hello', { at: ctx.clock().toISOString() });
    unsubscribe = ctx.bus.onOrder((e) => {
      if (e.status === 'pending_payment') return;
      void ctx.db.order
        .findUnique({ where: { id: e.orderId }, include: orderInclude })
        .then((o) => o && sse.send('order', { order: toAdminOrder(o), isNew: e.isNew }));
    });
  });

  r.patch('/admin/orders/:id/status', kitchen, async (req, res) => {
    const input = UpdateOrderStatusSchema.parse(req.body);
    if (input.to === 'cancelled' && req.staff!.role === 'kitchen') {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'Anulować może tylko manager');
    }
    const updated = await transitionOrder(ctx, pid(req), input, `staff:${req.staff!.email}`);
    res.json(toAdminOrder(updated));
  });

  r.post('/admin/orders/:id/refund', manager, async (req, res) => {
    const input = RefundRequestSchema.parse(req.body);
    const amount = await partialRefund(ctx, pid(req), input.amount, input.reason, req.staff!.email);
    res.json({ amount });
  });

  r.patch('/admin/orders/:id/pos-registered', kitchen, async (req, res) => {
    const { value } = z.object({ value: z.boolean() }).parse(req.body);
    const o = await ctx.db.order.update({
      where: { id: pid(req) },
      data: { posRegistered: value },
      include: { items: true, events: true },
    });
    res.json(toAdminOrder(o));
  });

  // ---------- ordering switch & availability ----------
  r.get('/admin/ordering', kitchen, async (_req, res) => {
    res.json({ open: await isOrderingOpen(ctx.db) });
  });
  r.patch('/admin/ordering', kitchen, async (req, res) => {
    const { open } = OrderingToggleSchema.parse(req.body);
    await setOrderingOpen(ctx.db, open);
    res.json({ open });
  });

  r.get('/admin/menu-availability', kitchen, async (_req, res) => {
    const { menu } = await ctx.content.get();
    res
      .set('Cache-Control', 'no-store')
      .json(
        menu.items
          .filter((i) => i.status !== 'hidden')
          .map((i) => ({
            id: i.id,
            name: i.name.pl,
            category: i.category,
            status: i.status,
            channel: i.channel,
          })),
      );
  });
  r.patch('/admin/menu-availability', kitchen, async (req, res) => {
    const input = MenuAvailabilityPatchSchema.parse(req.body);
    await ctx.content.setItemStatus(input.itemId, input.status);
    res.json(input);
  });

  // ---------- reservations ----------
  const toReservation = (x: Reservation): AdminReservation => ({
    id: x.id,
    startsAt: x.startsAt.toISOString(),
    guests: x.guests,
    name: x.name,
    phone: x.phone,
    email: x.email,
    notes: x.notes,
    staffNotes: x.staffNotes,
    status: x.status,
    createdAt: x.createdAt.toISOString(),
  });
  r.get('/admin/reservations', floor, async (req, res) => {
    const from =
      typeof req.query['from'] === 'string' ? req.query['from'] : localDateOf(ctx.clock());
    const days = Math.min(Number(req.query['days'] ?? 1) || 1, 31);
    const list = await ctx.db.reservation.findMany({
      where: { startsAt: { gte: zonedToUtc(from, 0), lt: zonedToUtc(addDays(from, days), 0) } },
      orderBy: { startsAt: 'asc' },
    });
    res.set('Cache-Control', 'no-store').json(list.map(toReservation));
  });
  r.patch('/admin/reservations/:id', floor, async (req, res) => {
    const patch = ReservationPatchSchema.parse(req.body);
    res.json(toReservation(await setReservationStatus(ctx, pid(req), patch)));
  });

  // ---------- vouchers ----------
  const toVoucher = (v: Voucher, balance: number, txs?: VoucherTransaction[]): AdminVoucher => {
    const buyer = v.buyer as { name: string; email: string };
    const recipient = v.recipient as { name: string; email: string } | null;
    return {
      id: v.id,
      last4: v.codeLast4,
      initialAmount: v.initialAmount,
      balance,
      status: v.status,
      expiresAt: v.expiresAt.toISOString(),
      buyerName: buyer.name,
      buyerEmail: buyer.email,
      recipientName: recipient?.name ?? null,
      recipientEmail: recipient?.email ?? null,
      createdAt: v.createdAt.toISOString(),
      ...(txs
        ? {
            transactions: txs.map((t) => ({
              id: t.id,
              type: t.type,
              amount: t.amount,
              orderId: t.orderId,
              actor: t.actor,
              reason: t.reason,
              createdAt: t.createdAt.toISOString(),
            })),
          }
        : {}),
    };
  };

  r.get('/admin/vouchers', floor, async (req, res) => {
    const q = String(req.query['query'] ?? '').trim();
    const where = q
      ? {
          status: { not: 'pending_payment' as const },
          OR: [
            { codeLast4: q.toUpperCase().slice(-4) },
            { buyer: { path: ['email'], string_contains: q.toLowerCase() } },
            { recipient: { path: ['email'], string_contains: q.toLowerCase() } },
          ],
        }
      : { status: { not: 'pending_payment' as const } };
    const list = await ctx.db.voucher.findMany({ where, orderBy: { createdAt: 'desc' }, take: 50 });
    const out = await Promise.all(
      list.map(async (v) => toVoucher(v, await voucherBalance(ctx.db, v.id))),
    );
    res.set('Cache-Control', 'no-store').json(out);
  });

  r.get('/admin/vouchers/:id', floor, async (req, res) => {
    const v = await ctx.db.voucher.findUnique({
      where: { id: pid(req) },
      include: { transactions: { orderBy: { createdAt: 'asc' } } },
    });
    if (!v) throw notFound('Voucher');
    res
      .set('Cache-Control', 'no-store')
      .json(toVoucher(v, await voucherBalance(ctx.db, v.id), v.transactions));
  });

  r.post('/admin/vouchers/lookup', floor, async (req, res) => {
    const { code } = z.object({ code: z.string().trim().max(32) }).parse(req.body);
    const v = await findVoucherByCode(ctx.db, ctx.config.VOUCHER_PEPPER, code);
    if (!v || v.status === 'pending_payment') throw notFound('Voucher');
    const full = await ctx.db.voucher.findUniqueOrThrow({
      where: { id: v.id },
      include: { transactions: { orderBy: { createdAt: 'asc' } } },
    });
    res.json(toVoucher(full, await voucherBalance(ctx.db, v.id), full.transactions));
  });

  r.post('/admin/vouchers/redeem', floor, async (req, res) => {
    const { code, amount } = VoucherRedeemSchema.parse(req.body);
    const found = await findVoucherByCode(ctx.db, ctx.config.VOUCHER_PEPPER, code);
    if (!found) throw notFound('Voucher');
    try {
      const balance = await ctx.db.$transaction(async (tx) => {
        await lockVoucher(tx, found.id);
        const v = await tx.voucher.findUniqueOrThrow({ where: { id: found.id } });
        const plan = planRedeem(snapshot(v, await voucherBalance(tx, v.id)), amount, ctx.clock());
        await tx.voucherTransaction.create({
          data: {
            voucherId: v.id,
            type: 'redeem',
            amount: plan.amount,
            actor: `staff:${req.staff!.email}`,
            reason: 'on-site',
          },
        });
        await refreshVoucherStatus(tx, v.id, ctx.clock());
        return voucherBalance(tx, v.id);
      });
      res.json({ balance });
    } catch (err) {
      if (err instanceof VoucherLedgerError) voucherError(err);
      throw err;
    }
  });

  r.post('/admin/vouchers/:id/adjust', manager, async (req, res) => {
    const { amount, reason } = VoucherAdjustSchema.parse(req.body);
    try {
      const balance = await ctx.db.$transaction(async (tx) => {
        await lockVoucher(tx, pid(req));
        const plan = planAdjust(await voucherBalance(tx, pid(req)), amount);
        await tx.voucherTransaction.create({
          data: {
            voucherId: pid(req),
            type: 'adjust',
            amount: plan.amount,
            actor: `staff:${req.staff!.email}`,
            reason,
          },
        });
        await refreshVoucherStatus(tx, pid(req), ctx.clock());
        return voucherBalance(tx, pid(req));
      });
      res.json({ balance });
    } catch (err) {
      if (err instanceof VoucherLedgerError) voucherError(err);
      throw err;
    }
  });

  // ---------- promo codes ----------
  const toPromo = (p: PromoCode): PromoCodeDto => ({
    id: p.id,
    code: p.code,
    kind: p.kind,
    value: p.value,
    minOrder: p.minOrder,
    validFrom: p.validFrom.toISOString(),
    validTo: p.validTo.toISOString(),
    maxUses: p.maxUses,
    usedCount: p.usedCount,
    active: p.active,
  });
  const promoData = (input: ReturnType<typeof PromoCodeInputSchema.parse>) => {
    if (input.kind === 'percent' && input.value > 100)
      throw badRequest(ErrorCode.VALIDATION_ERROR, 'Rabat procentowy maks. 100%');
    if (new Date(input.validTo) <= new Date(input.validFrom))
      throw badRequest(ErrorCode.VALIDATION_ERROR, 'Data końca musi być po dacie początku');
    return { ...input, validFrom: new Date(input.validFrom), validTo: new Date(input.validTo) };
  };
  r.get('/admin/promo-codes', manager, async (_req, res) => {
    res.json((await ctx.db.promoCode.findMany({ orderBy: { createdAt: 'desc' } })).map(toPromo));
  });
  r.post('/admin/promo-codes', manager, async (req, res) => {
    const data = promoData(PromoCodeInputSchema.parse(req.body));
    if (await ctx.db.promoCode.findUnique({ where: { code: data.code } }))
      throw conflict(ErrorCode.VALIDATION_ERROR, 'Kod już istnieje');
    res.status(201).json(toPromo(await ctx.db.promoCode.create({ data })));
  });
  r.put('/admin/promo-codes/:id', manager, async (req, res) => {
    const data = promoData(PromoCodeInputSchema.parse(req.body));
    res.json(toPromo(await ctx.db.promoCode.update({ where: { id: pid(req) }, data })));
  });
  r.delete('/admin/promo-codes/:id', manager, async (req, res) => {
    // Codes used by orders are deactivated instead of deleted (history stays intact).
    const used = await ctx.db.order.count({ where: { promoCodeId: pid(req) } });
    if (used > 0)
      await ctx.db.promoCode.update({ where: { id: pid(req) }, data: { active: false } });
    else await ctx.db.promoCode.delete({ where: { id: pid(req) } });
    res.json({ ok: true, deactivated: used > 0 });
  });

  // ---------- event inquiries ----------
  const toInquiry = (i: EventInquiry): AdminInquiry => ({
    ...i,
    createdAt: i.createdAt.toISOString(),
  });
  r.get('/admin/event-inquiries', manager, async (_req, res) => {
    res.json(
      (await ctx.db.eventInquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 100 })).map(
        toInquiry,
      ),
    );
  });
  r.patch('/admin/event-inquiries/:id', manager, async (req, res) => {
    const { status } = InquiryPatchSchema.parse(req.body);
    res.json(
      toInquiry(await ctx.db.eventInquiry.update({ where: { id: pid(req) }, data: { status } })),
    );
  });

  // ---------- reports ----------
  r.get('/admin/reports/summary', manager, async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await buildReport(ctx, req.query));
  });
  r.get('/admin/reports/export.csv', manager, async (req, res) => {
    const { filename, csv } = await reportCsv(ctx, req.query);
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(`${BOM}${csv}`);
  });

  return r;
}
