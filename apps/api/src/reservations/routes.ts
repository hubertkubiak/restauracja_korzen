import { Router } from 'express';
import {
  AvailabilityQuerySchema,
  CancelReservationRequestSchema,
  CreateReservationRequestSchema,
} from '@korzen/contracts';
import type { AppContext } from '../context';
import type { Limiters } from '../http/rate-limit';
import { verifyTurnstile } from '../http/turnstile';
import { availability, cancelByToken, createReservation, findByToken } from './service';

export function reservationsRouter(ctx: AppContext, limiters: Limiters): Router {
  const r = Router();

  r.get('/reservations/availability', async (req, res) => {
    const q = AvailabilityQuerySchema.parse(req.query);
    res.set('Cache-Control', 'no-store').json(await availability(ctx, q.date, q.guests));
  });

  r.post('/reservations', limiters.reservations, async (req, res) => {
    const input = CreateReservationRequestSchema.parse(req.body);
    await verifyTurnstile(ctx.config.TURNSTILE_SECRET_KEY, input.turnstileToken, req.ip);
    res.status(201).json(await createReservation(ctx, input, req.demoSid));
  });

  r.get('/reservations/by-token/:token', async (req, res) => {
    const { token } = CancelReservationRequestSchema.parse({ token: req.params.token });
    res.set('Cache-Control', 'no-store').json(await findByToken(ctx, token));
  });

  r.post('/reservations/cancel', async (req, res) => {
    const { token } = CancelReservationRequestSchema.parse(req.body);
    res.json(await cancelByToken(ctx, token));
  });

  return r;
}
