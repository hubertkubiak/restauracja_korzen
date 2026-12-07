import { Router } from 'express';
import {
  CreateOrderRequestSchema,
  DeliveryCheckRequestSchema,
  type DeliveryCheckResponse,
  ErrorCode,
  type OrderingStatus,
  type OrderStatusEvent,
  QuoteRequestSchema,
} from '@korzen/contracts';
import { findZone } from '@korzen/pricing';
import type { AppContext } from '../context';
import { AppError, badRequest, notFound } from '../http/errors';
import type { Limiters } from '../http/rate-limit';
import { openSse } from '../realtime/sse';
import { toPublicOrder } from './mapping';
import { createOrder } from './order-service';
import { buildQuote } from './quote';
import { acceptingState, orderingSlots } from './slots';

export function orderingRouter(ctx: AppContext, limiters: Limiters): Router {
  const r = Router();

  r.get('/ordering/status', async (req, res) => {
    const bundle = await ctx.content.get();
    const type = req.query['type'] === 'delivery' ? 'delivery' : 'pickup';
    const state = await acceptingState(ctx, bundle);
    const body: OrderingStatus = {
      ...state,
      alwaysOpen: ctx.config.DEMO_ALWAYS_OPEN,
      asapPickupMin: bundle.ordering.asapPickupMin,
      asapDeliveryMin: bundle.ordering.asapDeliveryMin,
      slots: await orderingSlots(ctx, bundle, type),
      tipPresets: bundle.ordering.tipPresets,
    };
    res.set('Cache-Control', 'no-store').json(body);
  });

  r.post('/delivery/check', async (req, res) => {
    const { postcode } = DeliveryCheckRequestSchema.parse(req.body);
    const bundle = await ctx.content.get();
    const lookup = findZone(bundle.ordering.deliveryZones, postcode);
    const z = lookup.zone;
    const body: DeliveryCheckResponse = {
      valid: lookup.valid,
      inZone: z !== null,
      zone: z
        ? { id: z.id, name: z.name, minOrder: z.minOrder, fee: z.fee, freeFrom: z.freeFrom }
        : null,
    };
    res.json(body);
  });

  r.post('/cart/quote', async (req, res) => {
    const input = QuoteRequestSchema.parse(req.body);
    const { response } = await buildQuote(ctx, input);
    res.set('Cache-Control', 'no-store').json(response);
  });

  r.post('/orders', limiters.orders, async (req, res) => {
    const key = req.get('Idempotency-Key');
    if (!key || key.length < 8 || key.length > 100) {
      throw new AppError(
        400,
        ErrorCode.IDEMPOTENCY_KEY_REQUIRED,
        'Header Idempotency-Key is required',
      );
    }
    const input = CreateOrderRequestSchema.parse(req.body);
    const result = await createOrder(ctx, input, {
      idempotencyKey: key,
      ip: req.ip,
      demoSid: req.demoSid,
    });
    res.status(201).json(result);
  });

  r.get('/orders/:publicId', async (req, res) => {
    const order = await ctx.db.order.findUnique({
      where: { publicId: req.params.publicId },
      include: { items: true, events: true },
    });
    if (!order) throw notFound('Order');
    res.set('Cache-Control', 'no-store').json(toPublicOrder(order));
  });

  r.get('/orders/:publicId/stream', async (req, res) => {
    const publicId = req.params.publicId;
    if (!/^[\w-]{16}$/.test(publicId)) throw badRequest(ErrorCode.VALIDATION_ERROR, 'Invalid id');
    const order = await ctx.db.order.findUnique({ where: { publicId } });
    if (!order) throw notFound('Order');
    let unsubscribe = () => undefined as void;
    const sse = openSse(req, res, () => unsubscribe());
    const initial: OrderStatusEvent = {
      publicId,
      status: order.status,
      etaAt: order.etaAt?.toISOString() ?? null,
      at: ctx.clock().toISOString(),
    };
    sse.send('status', initial);
    unsubscribe = ctx.bus.onOrder((e) => {
      if (e.publicId === publicId)
        sse.send('status', { publicId, status: e.status, etaAt: e.etaAt, at: e.at });
    });
  });

  return r;
}
