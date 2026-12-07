import { expect, test } from '@playwright/test';
import { expectAccessible } from './helpers';

test('(7) rezerwacja stolika i anulowanie linkiem z e-maila', async ({ page }) => {
  await page.goto('/rezerwacja');
  const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
  await page.getByLabel('Data').fill(tomorrow);
  await page.getByLabel('Liczba osób').selectOption('4');
  await page.getByRole('radio').first().click();
  await page.getByLabel('Imię i nazwisko').fill('Jan Gość');
  await page.getByLabel('Telefon').fill('+48 600 200 300');
  await page.getByLabel('E-mail').fill('jan@example.com');
  await page.getByLabel(/Akceptuję regulamin/).check();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Rezerwuję' }).click();
  await expect(page.getByText(/Prośba o rezerwację/)).toBeVisible();

  const outbox = (await (await page.request.get('/api/v1/demo/outbox')).json()) as {
    bodyText: string;
  }[];
  const link = outbox
    .map((m) => /\/rezerwacja\/anuluj\/([\w-]+)/.exec(m.bodyText)?.[0])
    .find(Boolean);
  expect(link).toBeTruthy();
  await page.goto(link!);
  await page.getByRole('button', { name: 'Anuluj rezerwację' }).click();
  await expect(page.getByText('Rezerwacja została anulowana.')).toBeVisible();
});
