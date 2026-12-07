import type { Router } from 'express';
import type { AppContext } from './context';
import type { Limiters } from './http/rate-limit';
import { FakeGateway } from './payments/fake-gateway';
import { WebhookProcessor, stripeWebhookRouter } from './payments/webhooks';
import { orderingRouter } from './ordering/routes';
import { fakeCheckoutRouter } from './ordering/fake-checkout';
import { finishUnpaid, markOrderPaid } from './ordering/order-service';

export interface Features {
  routers: ((ctx: AppContext, limiters: Limiters) => Router)[];
  rawRouters: ((ctx: AppContext) => Router)[];
  webhooks: WebhookProcessor;
  /** starts background jobs; returns a stop function */
  start: () => () => void;
}

/** Registry of feature modules (wired in one place for main.ts and tests). */
export function features(ctx: AppContext): Features {
  const webhooks = new WebhookProcessor(ctx).register('order', {
    async paid(c, tx, id, pi) {
      const paid = await markOrderPaid(c, id, pi, tx);
      return paid ? () => undefined : undefined;
    },
    async failed(c, id, reason) {
      await finishUnpaid(c, id, reason, 'payment');
    },
  });

  if (ctx.payments instanceof FakeGateway) {
    ctx.payments.deliver = async (raw, sig) => {
      await webhooks.handle(raw, sig);
    };
  }

  return {
    routers: [orderingRouter, fakeCheckoutRouter],
    rawRouters: [stripeWebhookRouter(webhooks)],
    webhooks,
    start: () => () => undefined,
  };
}
