import { expect, test } from '@playwright/test';
import {
  addItem,
  expectStatus,
  fakePay,
  fillCustomer,
  goToCart,
  staffLogin,
  submitOrder,
} from './helpers';

test('(8) panel: kuchnia akceptuje, gość widzi statusy na żywo (SSE)', async ({ browser }) => {
  const guest = await browser.newPage();
  await guest.goto('/zamow');
  await addItem(guest, /Barszcz/);
  await goToCart(guest);
  await fillCustomer(guest);
  await submitOrder(guest);
  await fakePay(guest);
  await expectStatus(guest, 'Opłacone — czeka na kuchnię');
  await expect(guest.getByText('Na żywo')).toBeVisible();

  const kitchen = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  await staffLogin(kitchen, 'kuchnia@demo.korzen.test');
  await expect(kitchen.getByText('Na żywo')).toBeVisible();
  const card = kitchen.locator('k-order-card').filter({ hasText: 'Barszcz' }).first();
  await card.getByRole('button', { name: 'Akceptuj 30′' }).click();
  await expectStatus(guest, 'Przyjęte — gotujemy!');
  await expect(guest.getByText(/Szacowany czas/)).toBeVisible();

  await kitchen
    .locator('k-order-card')
    .filter({ hasText: 'Barszcz' })
    .first()
    .getByRole('button', { name: 'Zacznij przygotowanie' })
    .click();
  await expectStatus(guest, 'W przygotowaniu');
  await kitchen
    .locator('k-order-card')
    .filter({ hasText: 'Barszcz' })
    .first()
    .getByRole('button', { name: 'Gotowe do odbioru' })
    .click();
  await expectStatus(guest, 'Gotowe do odbioru');
});

test('(9) sala realizuje voucher na miejscu', async ({ page }) => {
  await staffLogin(page, 'sala@demo.korzen.test');
  await page.getByRole('link', { name: 'Vouchery' }).click();
  await page.getByLabel('Kod vouchera').fill('KORZ-TEST-AAAA');
  await page.getByRole('button', { name: 'Sprawdź' }).click();
  await expect(page.getByText(/Voucher …AAAA/)).toBeVisible();
  await page.getByLabel('Kwota do realizacji (zł)').fill('10');
  await page.getByRole('button', { name: 'Zrealizuj' }).click();
  await expect(page.getByText(/Zrealizowano/)).toBeVisible();
  await expect(page.getByRole('cell', { name: 'realizacja' })).toBeVisible();
});
