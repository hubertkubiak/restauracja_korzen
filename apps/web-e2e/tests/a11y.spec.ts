import { expect, test } from '@playwright/test';
import { expectAccessible } from './helpers';

for (const path of [
  '/',
  '/menu',
  '/kontakt',
  '/zamow',
  '/rezerwacja',
  '/vouchery',
  '/wydarzenia',
  '/en/menu',
]) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expectAccessible(page);
  });
}

test('menu filters live in the query string', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'bez orzechów' }).click();
  await expect(page).toHaveURL(/bez=nuts/);
  await expect(page.getByRole('heading', { name: /Gnocchi z dyni/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'bez orzechów' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('SEO: JSON-LD Restaurant, hreflang and robots', async ({ page, request }) => {
  await page.goto('/kontakt');
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(ld!)['@type']).toBe('Restaurant');
  await expect(page.locator('link[hreflang="en"]')).toHaveCount(1);
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /panel');
});
