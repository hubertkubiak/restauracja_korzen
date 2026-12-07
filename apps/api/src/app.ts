import express, { Router } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import type { AppContext } from './context';
import { errorHandler, notFoundHandler } from './http/errors';
import { demoSid } from './http/demo-sid';
import { createLimiters } from './http/rate-limit';
import { contentRouter } from './content/routes';

export interface AppOptions {
  /** extra routers mounted under /api/v1 (feature modules) */
  routers?: ((ctx: AppContext, limiters: ReturnType<typeof createLimiters>) => Router)[];
  /** routers that need the raw body (Stripe webhooks) — mounted before the JSON parser */
  rawRouters?: ((ctx: AppContext) => Router)[];
}

export function createApp(ctx: AppContext, options: AppOptions = {}) {
  const app = express();
  const limiters = createLimiters(ctx.config.isTest || ctx.config.RATE_LIMIT_DISABLED);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(
    helmet({
      // JSON API: the strictest CSP is fine; HTML is served by the web app.
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      hsts: ctx.config.isProd,
    }),
  );
  if (!ctx.config.isTest)
    app.use(
      pinoHttp({ logger: ctx.log, autoLogging: { ignore: (req) => req.url === '/api/v1/health' } }),
    );
  app.use(cookieParser(ctx.config.SESSION_SECRET));

  const api = Router();
  for (const make of options.rawRouters ?? []) api.use(make(ctx));
  api.use(express.json({ limit: '100kb' }));
  api.use(demoSid(ctx.config.isProd));
  api.use(limiters.global);

  api.get('/health', async (_req, res) => {
    let db: 'ok' | 'error' = 'ok';
    try {
      await ctx.db.$queryRaw`SELECT 1`;
    } catch {
      db = 'error';
    }
    res.status(db === 'ok' ? 200 : 503).json({
      status: db === 'ok' ? 'ok' : 'degraded',
      db,
      content: ctx.content.sourceName,
      demo: ctx.config.DEMO_MODE,
      time: ctx.clock().toISOString(),
    });
  });

  api.use(contentRouter(ctx));
  for (const make of options.routers ?? []) api.use(make(ctx, limiters));

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
