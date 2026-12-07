import { expect, test } from '@playwright/test';
import {
  addItem,
  expectAccessible,
  expectStatus,
  fakePay,
  fillCustomer,
  goToCart,
  submitOrder,
} from './helpers';

test.describe('Zamówienia online', () => {
  test('(1) odbiór osobisty opłacony kartą testową', async ({ page }) => {
    await page.goto('/zamow');
    await addItem(page, /Żurek/);
    await goToCart(page);
    await expectAccessible(page);
    await fillCustomer(page);
    await expect(page.getByText('Do zapłaty')).toBeVisible();
    await submitOrder(page);
    await fakePay(page);
    await expect(page).toHaveURL(/\/zamow\/status\//);
    await expectStatus(page, 'Opłacone — czeka na kuchnię');
    await expectAccessible(page);
  });

  test('(2) dowóz z kodem promocyjnym i napiwkiem 10%', async ({ page }) => {
    await page.goto('/zamow');
    await page.getByText('Dowóz', { exact: true }).click();
    await page.getByLabel('Kod pocztowy dostawy').fill('02-512');
    await expect(page.getByText(/Strefa A: dowóz/)).toBeVisible();
    await addItem(page, /Gnocchi/);
    await addItem(page, /Kotlet z boczniaków/);
    await goToCart(page);
    await page.getByLabel('Kod promocyjny').fill('WITAJ10');
    await page.getByRole('button', { name: 'Zastosuj' }).first().click();
    await expect(page.getByText('✓ WITAJ10')).toBeVisible();
    await page.getByRole('radio', { name: '10%' }).click();
    // 91 zł − 9,10 zł = 81,90 zł; tip 10% = 8,19 zł; packaging 4 zł; delivery 7 zł
    await expect(page.locator('.summary')).toContainText('−9,10 zł');
    await expect(page.locator('.summary')).toContainText('8,19 zł');
    await page.getByLabel('Ulica i numer').fill('ul. Puławska 10');
    await fillCustomer(page);
    await submitOrder(page);
    await fakePay(page);
    await expectStatus(page, 'Opłacone — czeka na kuchnię');
  });

  test('(5) płatność odrzucona', async ({ page }) => {
    await page.goto('/zamow');
    await addItem(page, /Kimchi domowe/);
    await goToCart(page);
    await fillCustomer(page);
    await submitOrder(page);
    await fakePay(page, 'failure');
    await expectStatus(page, 'Płatność nieudana');
    await expect(page.getByRole('link', { name: 'Złóż zamówienie ponownie' })).toBeVisible();
  });

  test('(10) kod pocztowy spoza strefy dowozu', async ({ page }) => {
    await page.goto('/zamow');
    await page.getByText('Dowóz', { exact: true }).click();
    await page.getByLabel('Kod pocztowy dostawy').fill('30-001');
    await expect(page.getByText(/nie dowozimy pod ten kod/)).toBeVisible();
    await addItem(page, /Gnocchi/);
    await goToCart(page);
    await expect(page.locator('.summary')).toContainText(/nie dowozimy/);
    await expect(page.getByRole('button', { name: /^Zamawiam/ })).toBeDisabled();
  });
});
