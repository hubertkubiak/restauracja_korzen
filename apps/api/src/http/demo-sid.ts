import type { RequestHandler } from 'express';
import { randomId } from '../lib/random';

export const DEMO_SID_COOKIE = 'demo_sid';

/** Assigns every browser an anonymous id so demo e-mails/SMS can be shown back to it. */
export function demoSid(secure: boolean): RequestHandler {
  return (req, res, next) => {
    const existing: unknown = req.cookies?.[DEMO_SID_COOKIE];
    if (typeof existing === 'string' && /^[\w-]{16,32}$/.test(existing)) {
      req.demoSid = existing;
    } else {
      req.demoSid = randomId(16);
      res.cookie(DEMO_SID_COOKIE, req.demoSid, {
        httpOnly: true,
        sameSite: 'lax',
        secure,
        maxAge: 30 * 24 * 3600 * 1000,
        path: '/',
      });
    }
    next();
  };
}
