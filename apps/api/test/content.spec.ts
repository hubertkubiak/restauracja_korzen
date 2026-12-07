import { afterAll, describe, expect, it } from 'vitest';
import { createTestApp } from './helpers';

const { http, ctx, clock } = createTestApp();
afterAll(() => ctx.db.$disconnect());

describe('health', () => {
  it('reports ok with database', async () => {
    const res = await http().get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'ok', content: 'seed' });
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await http().get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('content', () => {
  it('serves the menu with ≥ 30 items incl. options and allergens', async () => {
    const res = await http().get('/api/v1/content/menu');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('s-maxage=60');
    expect(res.body.items.length).toBeGreaterThanOrEqual(30);
    const burger = res.body.items.find((i: { id: string }) => i.id === 'burger-korzen');
    expect(burger.optionGroups[0].options).toHaveLength(3);
    expect(burger.allergens).toContain('gluten');
    expect(res.body.categories.map((c: { slug: string }) => c.slug)).toEqual([
      'lunch',
      'na-start',
      'zupy',
      'dania-glowne',
      'brunch',
      'desery',
      'napoje',
    ]);
  });

  it('serves home content with today lunch, featured dishes and the holiday banner', async () => {
    clock.set('2026-12-07T12:00:00Z');
    const res = await http().get('/api/v1/content/home');
    expect(res.status).toBe(200);
    expect(res.body.lunchToday.date).toBe('2026-12-07');
    expect(res.body.featured).toHaveLength(6);
    expect(res.body.banner.text.pl).toContain('24–26.12');
    expect(res.body.nextEvent).not.toBeNull();
  });

  it('serves pages and 404s unknown slugs', async () => {
    expect((await http().get('/api/v1/content/pages/regulamin')).body.title.pl).toBe('Regulamin');
    expect((await http().get('/api/v1/content/pages/xyz')).status).toBe(404);
  });

  it('serves three upcoming events and business info', async () => {
    expect((await http().get('/api/v1/content/events')).body).toHaveLength(3);
    const biz = await http().get('/api/v1/content/business');
    expect(biz.body.business.address.postcode).toBe('02-512');
  });

  it('invalidates the cache via the CMS webhook (with secret only)', async () => {
    expect((await http().post('/api/v1/webhooks/cms').send({})).status).toBe(401);
    const ok = await http()
      .post('/api/v1/webhooks/cms')
      .set('x-webhook-secret', 'test-cms-secret')
      .send({ event: 'entry.update' });
    expect(ok.status).toBe(200);
  });

  it('assigns a demo_sid cookie', async () => {
    const res = await http().get('/api/v1/content/business');
    expect(String(res.headers['set-cookie'])).toContain('demo_sid=');
  });
});
