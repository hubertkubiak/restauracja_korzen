import type { Router } from 'express';
import type { AppContext } from './context';
import type { Limiters } from './http/rate-limit';
import { FakeGateway } from './payments/fake-gateway';
import { WebhookProcessor, stripeWebhookRouter } from './payments/webhooks';
import { orderingRouter } from './ordering/routes';
import { fakeCheckoutRouter } from './ordering/fake-checkout';
import { afterPaid, finishUnpaid, markOrderPaid } from './ordering/order-service';
import { vouchersRouter } from './vouchers/routes';
import { reservationsRouter } from './reservations/routes';
import { eventsRouter } from './events/routes';
import { authRouter } from './admin/auth';
import { adminRouter } from './admin/routes';
import { demoRouter } from './demo/routes';
import { jobDefinitions } from './jobs/jobs';
import { startScheduler } from './jobs/scheduler';
import { markVoucherPaid } from './vouchers/voucher-flow';

export interface Features {
  routers: ((ctx: AppContext, limiters: Limiters) => Router)[];
  rawRouters: ((ctx: AppContext) => Router)[];
  webhooks: WebhookProcessor;
  /** starts background jobs; returns a stop function */
  start: () => () => void;
}

/** Registry of feature modules (wired in one place for main.ts and tests). */
export function features(ctx: AppContext): Features {
  const webhooks = new WebhookProcessor(ctx)
    .register('order', {
      async paid(c, tx, id, pi) {
        const paid = await markOrderPaid(c, id, pi, tx);
        return paid ? () => afterPaid(c, paid) : undefined;
      },
      async failed(c, id, reason) {
        await finishUnpaid(c, id, reason, 'payment');
      },
    })
    .register('voucher', {
      async paid(c, tx, id) {
        return markVoucherPaid(c, tx, id);
      },
      async failed() {
        // Unpaid vouchers simply stay in pending_payment and never get a code.
      },
    });

  if (ctx.payments instanceof FakeGateway) {
    ctx.payments.deliver = async (raw, sig) => {
      await webhooks.handle(raw, sig);
    };
  }

  return {
    routers: [
      orderingRouter,
      fakeCheckoutRouter,
      vouchersRouter,
      reservationsRouter,
      eventsRouter,
      authRouter,
      adminRouter,
      demoRouter,
    ],
    rawRouters: [stripeWebhookRouter(webhooks)],
    webhooks,
    start: () =>
      ctx.config.JOBS_ENABLED && !ctx.config.isTest
        ? startScheduler(ctx, jobDefinitions(ctx))
        : () => undefined,
  };
}
