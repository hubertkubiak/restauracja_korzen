import AxeBuilder from '@axe-core/playwright';
import { type Page, expect } from '@playwright/test';

export const STAFF_PASSWORD = process.env['DEMO_STAFF_PASSWORD'] ?? 'korzen-demo-2026';

/** Fails on serious/critical WCAG violations (spec §12.2). */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

export async function addItem(page: Page, name: RegExp) {
  await page
    .getByRole('button', { name: new RegExp(`Dodaj do koszyka: ${name.source}`) })
    .first()
    .click();
}

export async function goToCart(page: Page) {
  await page.getByRole('link', { name: 'Przejdź do koszyka' }).click();
  await expect(page.getByRole('heading', { name: 'Koszyk i płatność' })).toBeVisible();
}

export async function fillCustomer(page: Page) {
  await page.getByLabel('Imię i nazwisko').fill('Anna Testowa');
  await page.getByLabel('Telefon').fill('+48 600 100 200');
  await page.getByLabel('E-mail', { exact: true }).fill('anna@example.com');
  await page.getByLabel(/Akceptuję regulamin/).check();
}

export async function submitOrder(page: Page) {
  const pay = page.getByRole('button', { name: /^Zamawiam/ });
  await expect(pay).toBeEnabled();
  await pay.click();
}

export async function fakePay(page: Page, outcome: 'success' | 'failure' = 'success') {
  await expect(page.getByRole('heading', { name: 'Testowa bramka płatności' })).toBeVisible();
  if (outcome === 'success') await page.getByRole('button', { name: /\(sukces\)/ }).click();
  else await page.getByRole('button', { name: 'Symuluj odrzuconą płatność' }).click();
}

export async function expectStatus(page: Page, text: string | RegExp) {
  await expect(page.getByTestId('order-status')).toHaveText(text);
}

export async function staffLogin(page: Page, email: string) {
  await page.goto('/panel/logowanie');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Hasło').fill(STAFF_PASSWORD);
  await page.getByRole('button', { name: 'Zaloguj' }).click();
}
