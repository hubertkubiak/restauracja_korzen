import { nextStatus } from '@korzen/orders';
import type { AppContext } from '../context';
import { transitionOrder } from '../ordering/order-service';

/** Seconds an order waits in a status before the demo bot moves it on (spec §3). */
export const AUTO_KITCHEN_DELAYS: Record<string, number> = {
  paid: 45,
  accepted: 60,
  in_preparation: 90,
  ready: 120,
  out_for_delivery: 120,
};

/**
 * Demo "auto-kitchen": if nobody acts in the panel, statuses advance automatically so visitors
 * can watch their order progress live. Disabled with DEMO_AUTO_KITCHEN=false.
 */
export async function runAutoKitchen(ctx: AppContext): Promise<number> {
  const now = ctx.clock().getTime();
  const orders = await ctx.db.order.findMany({
    where: { status: { in: ['paid', 'accepted', 'in_preparation', 'ready', 'out_for_delivery'] } },
    include: { events: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  let moved = 0;
  for (const o of orders) {
    const since = o.events[0]?.createdAt.getTime() ?? o.updatedAt.getTime();
    const delay = AUTO_KITCHEN_DELAYS[o.status];
    const to = nextStatus(o.status, o.type);
    if (!delay || !to || now - since < delay * 1000) continue;
    try {
      await transitionOrder(
        ctx,
        o.id,
        { to, ...(to === 'accepted' ? { etaMinutes: 30 } : {}) },
        'demo-bot',
      );
      moved++;
    } catch (err) {
      ctx.log.debug({ err, orderId: o.id }, 'Auto-kitchen skipped order');
    }
  }
  return moved;
}
