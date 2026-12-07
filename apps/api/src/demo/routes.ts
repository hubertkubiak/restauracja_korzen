import { Router } from 'express';
import type { DemoInfo, DemoMessage } from '@korzen/contracts';
import type { AppContext } from '../context';
import { DEMO_STAFF } from '../admin/auth';
import { notFound } from '../http/errors';
import { pid } from '../http/params';
import { DEMO_VOUCHERS } from './seed-data';

export function demoRouter(ctx: AppContext): Router {
  const r = Router();

  r.get('/demo/info', (_req, res) => {
    const c = ctx.config;
    const body: DemoInfo = {
      demoMode: c.DEMO_MODE,
      stripeFake: c.STRIPE_FAKE,
      staffPassword: c.DEMO_MODE ? c.DEMO_STAFF_PASSWORD || null : null,
      staffAccounts: c.DEMO_MODE ? DEMO_STAFF : [],
      testVouchers: c.DEMO_MODE
        ? DEMO_VOUCHERS.map((v) => ({ code: v.code, balance: v.expired ? 0 : v.amount }))
        : [],
      turnstileSiteKey: c.TURNSTILE_SITE_KEY || null,
      authorName: c.AUTHOR_NAME || null,
      authorUrl: c.AUTHOR_URL || null,
    };
    res.json(body);
  });

  if (!ctx.config.DEMO_MODE) return r;

  r.get('/demo/outbox', async (req, res) => {
    const messages = await ctx.db.demoOutbox.findMany({
      where: { demoSid: req.demoSid },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        channel: true,
        to: true,
        subject: true,
        bodyHtml: true,
        bodyText: true,
        attachmentName: true,
        createdAt: true,
      },
    });
    const body: DemoMessage[] = messages.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    }));
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }).json(body);
  });

  r.get('/demo/outbox/:id/attachment', async (req, res) => {
    const m = await ctx.db.demoOutbox.findFirst({ where: { id: pid(req), demoSid: req.demoSid } });
    if (!m?.attachment) throw notFound('Attachment');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${m.attachmentName ?? 'voucher.pdf'}"`,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    });
    res.send(Buffer.from(m.attachment));
  });

  return r;
}
