import { rateLimit, type Options } from 'express-rate-limit';
import { ErrorCode } from '@korzen/contracts';

function limiter(windowMs: number, limit: number, disabled: boolean, extra: Partial<Options> = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => disabled,
    handler: (_req, res) => {
      res
        .status(429)
        .json({
          error: { code: ErrorCode.RATE_LIMITED, message: 'Zbyt wiele prób. Spróbuj później.' },
        });
    },
    ...extra,
  });
}

export function createLimiters(disabled: boolean) {
  return {
    global: limiter(60_000, 300, disabled),
    voucherCheck: limiter(15 * 60_000, 5, disabled),
    login: limiter(15 * 60_000, 5, disabled),
    orders: limiter(60 * 60_000, 20, disabled),
    reservations: limiter(60 * 60_000, 10, disabled),
    forms: limiter(60 * 60_000, 10, disabled),
  };
}
export type Limiters = ReturnType<typeof createLimiters>;
