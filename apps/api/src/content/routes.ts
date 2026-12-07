import { Router, type Response } from 'express';
import { timingSafeEqual } from 'node:crypto';
import type { BusinessContent, HomeContent, Menu } from '@korzen/contracts';
import { localDateOf } from '@korzen/time';
import type { AppContext } from '../context';
import { notFound, unauthorized } from '../http/errors';
import type { ContentBundle } from './content-source';

function cacheable(res: Response) {
  res.set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
}

export function activeBanner(bundle: ContentBundle, now: Date) {
  const b = bundle.banner;
  if (!b) return null;
  return now >= new Date(b.activeFrom) && now < new Date(b.activeTo) ? b : null;
}

/** Public menu: hidden items and invisible categories are removed; unavailable stay (greyed out). */
export function publicMenu(bundle: ContentBundle): Menu {
  const categories = bundle.menu.categories
    .filter((c) => c.visible)
    .sort((a, b) => a.order - b.order);
  const slugs = new Set(categories.map((c) => c.slug));
  return {
    categories,
    items: bundle.menu.items.filter((i) => i.status !== 'hidden' && slugs.has(i.category)),
    lunches: bundle.menu.lunches,
  };
}

export function contentRouter(ctx: AppContext): Router {
  const r = Router();

  r.get('/content/home', async (_req, res) => {
    const bundle = await ctx.content.get();
    const now = ctx.clock();
    const today = localDateOf(now);
    const menu = publicMenu(bundle);
    const body: HomeContent = {
      business: bundle.business,
      hours: bundle.hours,
      banner: activeBanner(bundle, now),
      lunchToday: bundle.menu.lunches.find((l) => l.date === today) ?? null,
      featured: menu.items.filter((i) => i.featured && i.status === 'visible').slice(0, 6),
      nextEvent:
        bundle.events
          .filter((e) => e.status === 'upcoming' && new Date(e.date) > now)
          .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null,
      suppliers: bundle.suppliers,
    };
    cacheable(res);
    res.json(body);
  });

  r.get('/content/menu', async (_req, res) => {
    cacheable(res);
    res.json(publicMenu(await ctx.content.get()));
  });

  r.get('/content/pages/:slug', async (req, res) => {
    const page = (await ctx.content.get()).pages.find((p) => p.slug === req.params.slug);
    if (!page) throw notFound('Page');
    cacheable(res);
    res.json(page);
  });

  r.get('/content/events', async (_req, res) => {
    const now = ctx.clock();
    const events = (await ctx.content.get()).events
      .filter((e) => new Date(e.date) > now && e.status !== 'cancelled')
      .sort((a, b) => a.date.localeCompare(b.date));
    cacheable(res);
    res.json(events);
  });

  r.get('/content/business', async (_req, res) => {
    const bundle = await ctx.content.get();
    const body: BusinessContent = {
      business: bundle.business,
      hours: bundle.hours,
      banner: activeBanner(bundle, ctx.clock()),
    };
    cacheable(res);
    res.json(body);
  });

  r.get('/content/settings', async (_req, res) => {
    const bundle = await ctx.content.get();
    cacheable(res);
    res.json({
      vouchers: bundle.vouchers,
      reservations: bundle.reservations,
      ordering: {
        tipPresets: bundle.ordering.tipPresets,
        deliveryZones: bundle.ordering.deliveryZones,
        packaging: bundle.ordering.packaging,
        asapPickupMin: bundle.ordering.asapPickupMin,
        asapDeliveryMin: bundle.ordering.asapDeliveryMin,
      },
      turnstileSiteKey: ctx.config.TURNSTILE_SITE_KEY || null,
    });
  });

  /** Strapi webhook → drop the cache so changes are visible immediately. */
  r.post('/webhooks/cms', (req, res) => {
    const expected = Buffer.from(ctx.config.STRAPI_WEBHOOK_SECRET);
    const given = Buffer.from(String(req.get('x-webhook-secret') ?? ''));
    if (!expected.length || expected.length !== given.length || !timingSafeEqual(expected, given)) {
      throw unauthorized();
    }
    ctx.content.invalidate();
    ctx.log.info(
      { event: (req.body as { event?: string })?.event },
      'Content cache invalidated by CMS webhook',
    );
    res.json({ ok: true });
  });

  return r;
}
