import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { notFound } from '../http/errors';
import { FakeGateway } from '../payments/fake-gateway';

/** Endpoints backing the local /__fake-checkout page (STRIPE_FAKE mode only). */
export function fakeCheckoutRouter(ctx: AppContext): Router {
  const r = Router();
  const gateway = ctx.payments;
  if (!(gateway instanceof FakeGateway)) return r;

  r.get('/__fake-checkout/:sessionId', (req, res) => {
    const s = gateway.getSession(req.params.sessionId);
    if (!s) throw notFound('Session');
    res.json({
      sessionId: s.id,
      description: s.request.description,
      amount: s.request.amount,
      email: s.request.customerEmail,
      state: s.state,
      cancelUrl: s.request.cancelUrl,
    });
  });

  r.post('/__fake-checkout/:sessionId/complete', async (req, res) => {
    const { outcome } = z.object({ outcome: z.enum(['success', 'failure']) }).parse(req.body);
    if (!gateway.getSession(req.params.sessionId)) throw notFound('Session');
    const redirectUrl = await gateway.complete(req.params.sessionId, outcome);
    res.json({ redirectUrl });
  });

  return r;
}
