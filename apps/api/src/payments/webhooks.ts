import express, { Router } from 'express';
import { ErrorCode } from '@korzen/contracts';
import type { AppContext } from '../context';
import type { Tx } from '../db';
import { Prisma } from '../db';
import { AppError } from '../http/errors';
import type { GatewayEvent } from './gateway';

/** Handlers per checkout kind (orders, vouchers). Each runs inside the idempotency transaction. */
export interface PaymentHandlers {
  paid(
    ctx: AppContext,
    tx: Tx,
    id: string,
    paymentIntentId: string | null,
  ): Promise<(() => void) | void>;
  failed(ctx: AppContext, id: string, reason: 'expired' | 'payment_failed'): Promise<void>;
}

export class WebhookProcessor {
  private readonly handlers = new Map<string, PaymentHandlers>();

  constructor(private readonly ctx: AppContext) {}

  register(kind: 'order' | 'voucher', handlers: PaymentHandlers): this {
    this.handlers.set(kind, handlers);
    return this;
  }

  /** Verifies the signature and processes the event exactly once. */
  async handle(
    raw: Buffer | string,
    signature: string,
  ): Promise<{ duplicate: boolean; type: string }> {
    let event: GatewayEvent;
    try {
      event = this.ctx.payments.constructEvent(raw, signature);
    } catch {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Invalid Stripe signature');
    }
    return this.process(event);
  }

  async process(event: GatewayEvent): Promise<{ duplicate: boolean; type: string }> {
    const obj = event.data.object;
    const metadata = (obj['metadata'] ?? {}) as { kind?: string; id?: string };
    const handlers = metadata.kind ? this.handlers.get(metadata.kind) : undefined;
    const paymentIntent = typeof obj['payment_intent'] === 'string' ? obj['payment_intent'] : null;
    const after: (() => void)[] = [];
    const failures: (() => Promise<void>)[] = [];

    try {
      await this.ctx.db.$transaction(async (tx) => {
        // Insert first: a duplicate delivery hits the PK and aborts the whole transaction.
        await tx.stripeEvent.create({ data: { id: event.id, type: event.type } });

        switch (event.type) {
          case 'checkout.session.completed':
            // P24/BLIK may complete asynchronously → wait for async_payment_succeeded.
            if (obj['payment_status'] === 'paid' && handlers && metadata.id) {
              const cb = await handlers.paid(this.ctx, tx, metadata.id, paymentIntent);
              if (cb) after.push(cb);
            }
            break;
          case 'checkout.session.async_payment_succeeded':
            if (handlers && metadata.id) {
              const cb = await handlers.paid(this.ctx, tx, metadata.id, paymentIntent);
              if (cb) after.push(cb);
            }
            break;
          case 'checkout.session.async_payment_failed':
            if (handlers && metadata.id)
              failures.push(() => handlers.failed(this.ctx, metadata.id!, 'payment_failed'));
            break;
          case 'checkout.session.expired':
            if (handlers && metadata.id)
              failures.push(() => handlers.failed(this.ctx, metadata.id!, 'expired'));
            break;
          case 'charge.refunded': {
            const refunded = Number(obj['amount_refunded'] ?? 0);
            if (paymentIntent) {
              const order = await tx.order.findFirst({
                where: { stripePaymentIntentId: paymentIntent },
              });
              if (order && refunded > order.refundedAmount) {
                await tx.order.update({
                  where: { id: order.id },
                  data: { refundedAmount: Math.min(refunded, order.amountToPay) },
                });
              }
            }
            break;
          }
          default:
            break;
        }
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        this.ctx.log.info({ eventId: event.id }, 'Duplicate Stripe event ignored');
        return { duplicate: true, type: event.type };
      }
      throw err;
    }
    for (const f of failures) await f();
    for (const cb of after) cb();
    return { duplicate: false, type: event.type };
  }
}

/** POST /webhooks/stripe — raw body only for this route (spec §11). */
export function stripeWebhookRouter(processor: WebhookProcessor) {
  return (_ctx: AppContext) => {
    const r = Router();
    r.post(
      '/webhooks/stripe',
      express.raw({ type: 'application/json', limit: '1mb' }),
      async (req, res) => {
        const signature = req.get('stripe-signature');
        if (!signature || !Buffer.isBuffer(req.body)) {
          throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Missing signature');
        }
        const result = await processor.handle(req.body, signature);
        res.json({ received: true, ...result });
      },
    );
    return r;
  };
}
