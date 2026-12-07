import { orderNumber } from '@korzen/orders';
import type { AppContext } from '../context';
import { runAutoKitchen } from '../demo/auto-kitchen';
import { resetDemo } from '../demo/seed-data';
import { sms } from '../notifications/templates';
import { expireStaleOrders } from '../ordering/order-service';
import { autoConfirmReservations, sendReservationReminders } from '../reservations/service';
import { expireVouchers, sendScheduledVouchers } from '../vouchers/voucher-flow';
import type { JobDef } from './scheduler';

/** Outside demo: SMS the manager when a paid order waits > 5 min for acceptance. */
export async function alertUnacceptedOrders(ctx: AppContext): Promise<number> {
  const cutoff = new Date(ctx.clock().getTime() - 5 * 60_000);
  const waiting = await ctx.db.order.findMany({
    where: { status: 'paid', paidAt: { lte: cutoff }, events: { none: { actor: 'system:alert' } } },
  });
  const { business } = await ctx.content.get();
  for (const o of waiting) {
    await ctx.db.orderEvent.create({
      data: { orderId: o.id, fromStatus: 'paid', toStatus: 'paid', actor: 'system:alert' },
    });
    await ctx.notifier.text({ to: business.phone, text: sms.managerAlert(orderNumber(o.seq)) });
  }
  return waiting.length;
}

export function jobDefinitions(ctx: AppContext): JobDef[] {
  const c = ctx.config;
  const jobs: JobDef[] = [
    { name: 'expire-pending-orders', schedule: '* * * * *', run: expireStaleOrders },
    { name: 'send-scheduled-vouchers', schedule: '* * * * *', run: sendScheduledVouchers },
    { name: 'reservation-reminders', schedule: '5 * * * *', run: sendReservationReminders },
    { name: 'expire-vouchers', schedule: '15 3 * * *', run: expireVouchers },
  ];
  if (c.DEMO_MODE) {
    jobs.push({ name: 'demo-reset', schedule: '0 4 * * *', run: resetDemo });
    jobs.push({
      name: 'demo-auto-confirm-reservations',
      schedule: '*/10 * * * * *',
      run: autoConfirmReservations,
    });
    if (c.DEMO_AUTO_KITCHEN)
      jobs.push({ name: 'demo-auto-kitchen', schedule: '*/5 * * * * *', run: runAutoKitchen });
  } else {
    jobs.push({
      name: 'alert-unaccepted-orders',
      schedule: '* * * * *',
      run: alertUnacceptedOrders,
    });
  }
  return jobs;
}
