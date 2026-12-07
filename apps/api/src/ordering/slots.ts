import { addDays, isAcceptingOnlineOrdersAt, localDateOf, orderSlots } from '@korzen/time';
import { isOrderSlotAvailable } from '@korzen/orders';
import type { AppContext } from '../context';
import type { ContentBundle } from '../content/content-source';
import { isOrderingOpen } from './settings';

const INACTIVE = ['expired', 'payment_failed', 'rejected', 'cancelled'] as const;

export async function slotUsage(ctx: AppContext, slots: Date[]): Promise<Map<number, number>> {
  if (slots.length === 0) return new Map();
  const rows = await ctx.db.order.groupBy({
    by: ['scheduledFor'],
    where: { isAsap: false, scheduledFor: { in: slots }, status: { notIn: [...INACTIVE] } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.scheduledFor!.getTime(), r._count._all]));
}

export interface SlotInfo {
  at: string;
  available: boolean;
}

/** Order slots for today and tomorrow with capacity flags. */
export async function orderingSlots(
  ctx: AppContext,
  bundle: ContentBundle,
  type: 'pickup' | 'delivery',
) {
  const now = ctx.clock();
  const lead = type === 'pickup' ? bundle.ordering.asapPickupMin : bundle.ordering.asapDeliveryMin;
  const today = localDateOf(now);
  const todaySlots = orderSlots(bundle.hours, today, now, lead);
  const tomorrowSlots = orderSlots(bundle.hours, addDays(today, 1), now, lead);
  const usage = await slotUsage(ctx, [...todaySlots, ...tomorrowSlots]);
  const info = (d: Date): SlotInfo => ({
    at: d.toISOString(),
    available: isOrderSlotAvailable(usage.get(d.getTime()) ?? 0, bundle.ordering.maxOrdersPerSlot),
  });
  return { today: todaySlots.map(info), tomorrow: tomorrowSlots.map(info) };
}

export interface AcceptingState {
  accepting: boolean;
  openNow: boolean;
  reason: 'paused' | 'closed' | null;
}

export async function acceptingState(
  ctx: AppContext,
  bundle: ContentBundle,
): Promise<AcceptingState> {
  const open = await isOrderingOpen(ctx.db);
  const openNow = isAcceptingOnlineOrdersAt(bundle.hours, ctx.clock());
  if (!open) return { accepting: false, openNow, reason: 'paused' };
  if (!openNow && !ctx.config.DEMO_ALWAYS_OPEN)
    return { accepting: false, openNow, reason: 'closed' };
  return { accepting: true, openNow, reason: null };
}
