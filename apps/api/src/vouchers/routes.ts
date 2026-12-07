import { Router } from 'express';
import { VoucherCheckRequestSchema, VoucherPurchaseRequestSchema } from '@korzen/contracts';
import type { AppContext } from '../context';
import type { Limiters } from '../http/rate-limit';
import { verifyTurnstile } from '../http/turnstile';
import { checkVoucher, purchaseVoucher } from './voucher-flow';

export function vouchersRouter(ctx: AppContext, limiters: Limiters): Router {
  const r = Router();

  r.post('/vouchers/purchase', limiters.forms, async (req, res) => {
    const input = VoucherPurchaseRequestSchema.parse(req.body);
    await verifyTurnstile(ctx.config.TURNSTILE_SECRET_KEY, input.turnstileToken, req.ip);
    res.status(201).json(await purchaseVoucher(ctx, input, req.demoSid));
  });

  r.post('/vouchers/check', limiters.voucherCheck, async (req, res) => {
    const input = VoucherCheckRequestSchema.parse(req.body);
    await verifyTurnstile(ctx.config.TURNSTILE_SECRET_KEY, input.turnstileToken, req.ip);
    res.set('Cache-Control', 'no-store').json(await checkVoucher(ctx, input.code));
  });

  r.get('/vouchers/purchase/:id', async (req, res) => {
    // Minimal status for the "thank you" page — never exposes the code.
    const v = await ctx.db.voucher.findUnique({
      where: { id: req.params.id },
      select: { status: true, initialAmount: true, sendAt: true },
    });
    res
      .set('Cache-Control', 'no-store')
      .json(v ? { status: v.status, amount: v.initialAmount, sendAt: v.sendAt } : null);
  });

  return r;
}
