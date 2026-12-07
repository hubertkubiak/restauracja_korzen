import { Router } from 'express';
import { EventInquiryRequestSchema } from '@korzen/contracts';
import type { AppContext } from '../context';
import type { Limiters } from '../http/rate-limit';
import { verifyTurnstile } from '../http/turnstile';
import { templates } from '../notifications/templates';

export const MANAGER_EMAIL = 'manager@demo.korzen.test';

export function eventsRouter(ctx: AppContext, limiters: Limiters): Router {
  const r = Router();

  r.post('/event-inquiries', limiters.forms, async (req, res) => {
    const input = EventInquiryRequestSchema.parse(req.body);
    await verifyTurnstile(ctx.config.TURNSTILE_SECRET_KEY, input.turnstileToken, req.ip);
    const inquiry = await ctx.db.eventInquiry.create({
      data: {
        kind: input.kind,
        date: input.date,
        guests: input.guests,
        budget: input.budget ?? null,
        message: input.message,
        name: input.name,
        email: input.email,
        phone: input.phone,
        eventSlug: input.eventSlug ?? null,
      },
    });
    const t = templates.inquiry({ ...input, budget: input.budget ?? null });
    // In demo mode the "manager" e-mail lands in the visitor's demo inbox.
    void ctx.notifier.email({ to: MANAGER_EMAIL, ...t, demoSid: req.demoSid });
    res.status(201).json({ id: inquiry.id });
  });

  return r;
}
