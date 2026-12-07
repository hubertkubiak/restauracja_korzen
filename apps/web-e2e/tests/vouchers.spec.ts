import { expect, test } from '@playwright/test';
import { addItem, expectStatus, fakePay, fillCustomer, goToCart, submitOrder } from './helpers';

test.describe('Vouchery', () => {
  test('(3) voucher pokrywa 100% — bez bramki płatności', async ({ page }) => {
    await page.goto('/zamow');
    await addItem(page, /Żurek/);
    await goToCart(page);
    await page.getByLabel('Kod vouchera').fill('KORZ-TEST-AAAA');
    await page.getByRole('button', { name: 'Zastosuj' }).nth(1).click();
    await expect(page.getByText(/Saldo vouchera …AAAA/)).toBeVisible();
    await fillCustomer(page);
    await expect(page.getByRole('button', { name: 'Zamawiam (opłacone voucherem)' })).toBeEnabled();
    await page.getByRole('button', { name: 'Zamawiam (opłacone voucherem)' }).click();
    await expect(page).toHaveURL(/\/zamow\/status\//);
    await expectStatus(page, 'Opłacone — czeka na kuchnię');
  });

  test('(4) voucher częściowy + karta', async ({ page }) => {
    await page.goto('/zamow');
    await addItem(page, /Gnocchi/);
    await addItem(page, /Kotlet z boczniaków/);
    await goToCart(page);
    await page.getByLabel('Kod vouchera').fill('KORZ-TEST-BBBB');
    await page.getByRole('button', { name: 'Zastosuj' }).nth(1).click();
    await expect(page.locator('.summary')).toContainText('−50,00 zł');
    await fillCustomer(page);
    await submitOrder(page);
    await fakePay(page);
    await expectStatus(page, 'Opłacone — czeka na kuchnię');
    await page.goto('/vouchery/sprawdz');
    await page.getByLabel('Kod vouchera').fill('KORZ-TEST-BBBB');
    await page.getByRole('button', { name: 'Sprawdź' }).click();
    await expect(page.getByText('wykorzystany')).toBeVisible();
  });

  test('(6) zakup vouchera z wysyłką w przyszłości → skrzynka demo', async ({ page }) => {
    await page.goto('/vouchery');
    await page.getByRole('radio', { name: '200,00 zł' }).click();
    await page.getByLabel('Imię i nazwisko').fill('Kupujący Test');
    await page.getByLabel('E-mail (tu wyślemy voucher)').fill('kupujacy@example.com');
    await page.getByLabel('Imię obdarowanego').fill('Ola');
    await page.getByLabel('E-mail obdarowanego').fill('ola@example.com');
    await page.getByLabel('Dedykacja (maks. 200 znaków)').fill('Wszystkiego najlepszego!');
    await page.getByLabel('Wyślij obdarowanemu w wybranym terminie').check();
    const inAMonth = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 16);
    await page.getByLabel('Data i godzina wysyłki').fill(inAMonth);
    await page.getByLabel(/Akceptuję regulamin/).check();
    await page.getByRole('button', { name: /Kupuję za 200,00/ }).click();
    await fakePay(page);
    await expect(page.getByText(/Dziękujemy za zakup!/)).toBeVisible();
    await page.goto('/demo/skrzynka');
    await expect(page.getByRole('button', { name: /Twój voucher Korzeń/ })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('link', { name: /voucher-korzen-.*\.pdf/ })).toBeVisible();
    await expect(page.getByText('ola@example.com')).toHaveCount(0);
  });
});
