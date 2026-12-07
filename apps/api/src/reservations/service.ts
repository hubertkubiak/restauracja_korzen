import {
  type AvailabilityResponse,
  type CreateReservationRequest,
  ErrorCode,
  type ReservationPublic,
  type ReservationStatus,
} from '@korzen/contracts';
import { type CapacityRules, canBook, canCancel } from '@korzen/reservations';
import { addDays, localDateOf, reservationSlots, zonedToUtc } from '@korzen/time';
import type { AppContext } from '../context';
import type { Tx } from '../db';
import type { Reservation } from '../generated/prisma/client';
import { AppError, badRequest, notFound } from '../http/errors';
import { randomId } from '../lib/random';
import { templates } from '../notifications/templates';

const ACTIVE: ReservationStatus[] = ['pending', 'confirmed'];

async function rulesAndSettings(ctx: AppContext) {
  const bundle = await ctx.content.get();
  const s = bundle.reservations;
  const rules: CapacityRules = {
    slotCapacity: s.slotCapacity,
    windowCapacity: s.windowCapacity,
    windowMinutes: s.windowMinutes,
    maxPartySize: s.maxPartySize,
  };
  const blocked = s.blockedRanges.map((b) => ({ from: new Date(b.from), to: new Date(b.to) }));
  return { bundle, rules, blocked, daysAhead: s.daysAhead };
}

async function bookingsAround(db: AppContext['db'] | Tx, date: string, windowMinutes: number) {
  const from = new Date(zonedToUtc(date, 0).getTime() - windowMinutes * 60_000);
  const to = new Date(zonedToUtc(addDays(date, 1), 0).getTime() + windowMinutes * 60_000);
  return db.reservation.findMany({
    where: { status: { in: ACTIVE }, startsAt: { gte: from, lt: to } },
    select: { startsAt: true, guests: true },
  });
}

function assertDateInRange(ctx: AppContext, date: string, daysAhead: number) {
  const today = localDateOf(ctx.clock());
  if (date < today || date > addDays(today, daysAhead)) {
    throw badRequest(
      ErrorCode.VALIDATION_ERROR,
      `Rezerwacje przyjmujemy na ${daysAhead} dni do przodu`,
    );
  }
}

export async function availability(
  ctx: AppContext,
  date: string,
  guests: number,
): Promise<AvailabilityResponse> {
  const { bundle, rules, blocked, daysAhead } = await rulesAndSettings(ctx);
  assertDateInRange(ctx, date, daysAhead);
  const slots = reservationSlots(bundle.hours, date, ctx.clock());
  const existing = await bookingsAround(ctx.db, date, rules.windowMinutes);
  return {
    date,
    slots: slots.map((s) => ({
      at: s.toISOString(),
      available: canBook(s, guests, existing, rules, blocked),
    })),
  };
}

export function cancelUrl(ctx: AppContext, r: { cancelToken: string; locale: string }) {
  return `${ctx.config.PUBLIC_WEB_URL}${r.locale === 'en' ? '/en' : ''}/rezerwacja/anuluj/${r.cancelToken}`;
}

function notify(
  ctx: AppContext,
  r: Reservation,
  kind: 'received' | 'confirmed' | 'rejected' | 'cancelled' | 'reminder',
) {
  const lang = r.locale === 'en' ? 'en' : 'pl';
  const t = templates.reservation(
    kind,
    { name: r.name, startsAt: r.startsAt, guests: r.guests, cancelUrl: cancelUrl(ctx, r) },
    lang,
  );
  return ctx.notifier.email({ to: r.email, ...t, demoSid: r.demoSid });
}

export async function createReservation(
  ctx: AppContext,
  req: CreateReservationRequest,
  demoSid: string,
): Promise<ReservationPublic> {
  const { bundle, rules, blocked, daysAhead } = await rulesAndSettings(ctx);
  const startsAt = new Date(req.startsAt);
  const date = localDateOf(startsAt);
  assertDateInRange(ctx, date, daysAhead);
  const validSlot = reservationSlots(bundle.hours, date, ctx.clock()).some(
    (s) => s.getTime() === startsAt.getTime(),
  );
  if (!validSlot)
    throw new AppError(409, ErrorCode.RESERVATION_UNAVAILABLE, 'Wybrana godzina jest niedostępna');

  const created = await ctx.db.$transaction(async (tx) => {
    // Serialize bookings per day so two requests cannot both take the last seats.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`reservation:${date}`}))`;
    const existing = await bookingsAround(tx, date, rules.windowMinutes);
    if (!canBook(startsAt, req.guests, existing, rules, blocked)) {
      throw new AppError(
        409,
        ErrorCode.RESERVATION_UNAVAILABLE,
        'Brak wolnych miejsc o tej godzinie',
      );
    }
    return tx.reservation.create({
      data: {
        startsAt,
        guests: req.guests,
        name: req.name,
        phone: req.phone,
        email: req.email,
        notes: req.notes,
        locale: req.locale,
        cancelToken: randomId(16),
        demoSid,
        createdAt: ctx.clock(),
      },
    });
  });
  void notify(ctx, created, 'received');
  return toPublic(created);
}

export function toPublic(r: Reservation): ReservationPublic {
  return {
    id: r.id,
    startsAt: r.startsAt.toISOString(),
    guests: r.guests,
    name: r.name,
    status: r.status,
  };
}

export async function findByToken(ctx: AppContext, token: string) {
  const r = await ctx.db.reservation.findUnique({ where: { cancelToken: token } });
  if (!r) throw notFound('Reservation');
  return { ...toPublic(r), cancellable: canCancel(r.startsAt, ctx.clock(), r.status) };
}

export async function cancelByToken(ctx: AppContext, token: string) {
  const r = await ctx.db.reservation.findUnique({ where: { cancelToken: token } });
  if (!r) throw notFound('Reservation');
  if (!canCancel(r.startsAt, ctx.clock(), r.status)) {
    throw new AppError(
      409,
      ErrorCode.RESERVATION_NOT_CANCELLABLE,
      'Tej rezerwacji nie można już anulować',
    );
  }
  const updated = await ctx.db.reservation.update({
    where: { id: r.id },
    data: { status: 'cancelled' },
  });
  void notify(ctx, updated, 'cancelled');
  return toPublic(updated);
}

/** Staff status change (confirm / reject / cancel) with guest e-mail. */
export async function setReservationStatus(
  ctx: AppContext,
  id: string,
  patch: { status?: 'confirmed' | 'rejected' | 'cancelled'; staffNotes?: string },
) {
  const r = await ctx.db.reservation.findUnique({ where: { id } });
  if (!r) throw notFound('Reservation');
  if (patch.status && !ACTIVE.includes(r.status)) {
    throw new AppError(409, ErrorCode.INVALID_TRANSITION, 'Rezerwacja jest już zamknięta');
  }
  const updated = await ctx.db.reservation.update({
    where: { id },
    data: {
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.staffNotes !== undefined ? { staffNotes: patch.staffNotes } : {}),
    },
  });
  if (patch.status && patch.status !== r.status) void notify(ctx, updated, patch.status);
  return updated;
}

/** Job (hourly): reminder ~24 h before, only for bookings made earlier than that. Idempotent. */
export async function sendReservationReminders(ctx: AppContext): Promise<number> {
  const now = ctx.clock();
  const in24h = new Date(now.getTime() + 24 * 3600_000);
  const due = await ctx.db.reservation.findMany({
    where: { status: 'confirmed', reminderSentAt: null, startsAt: { gt: now, lte: in24h } },
  });
  let sent = 0;
  for (const r of due) {
    if (r.createdAt.getTime() > r.startsAt.getTime() - 24 * 3600_000) continue;
    await ctx.db.reservation.update({ where: { id: r.id }, data: { reminderSentAt: now } });
    await notify(ctx, r, 'reminder');
    sent++;
  }
  return sent;
}

/** Demo: pending reservations are confirmed automatically after 30 s. */
export async function autoConfirmReservations(ctx: AppContext): Promise<number> {
  const cutoff = new Date(ctx.clock().getTime() - 30_000);
  const pending = await ctx.db.reservation.findMany({
    where: { status: 'pending', createdAt: { lte: cutoff } },
  });
  for (const r of pending) await setReservationStatus(ctx, r.id, { status: 'confirmed' });
  return pending.length;
}
