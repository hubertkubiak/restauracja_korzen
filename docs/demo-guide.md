# Przewodnik po demo

Ta treść jest też na stronie `/demo` aplikacji.

## Co przetestować

1. **Zamówienie z odbiorem** — `/zamow`, dodaj dania (burger ma dialog opcji), w koszyku wybierz napiwek, zapłać. Status zmienia się na żywo.
2. **Dowóz** — kod `02-512` (strefa A: min. 50 zł, dowóz 7 zł, darmowy od 120 zł), `00-501` (strefa B), `30-001` (poza strefą → propozycja odbioru).
3. **Kody promocyjne** — `WITAJ10` (−10%, od 60 zł), `ROWER5` (−5 zł), `WYGASLY` (błąd).
4. **Vouchery testowe** — `KORZ-TEST-AAAA` (200 zł), `KORZ-TEST-BBBB` (50 zł), `KORZ-TEST-CCCC` (wygasły). Voucher pokrywający całość pomija bramkę płatności.
5. **Zakup vouchera** — z wysyłką do obdarowanego w przyszłości; PDF z QR trafia do `/demo/skrzynka`.
6. **Rezerwacja** — wybierz termin; potwierdzenie przychodzi po 30 s (auto-potwierdzanie), link anulowania jest w e-mailu.
7. **Panel** — `/panel`, konta (hasło z `DEMO_STAFF_PASSWORD`):
   - `wlasciciel@demo.korzen.test` — wszystko (w demo bez zmiany haseł/usuwania kont),
   - `manager@demo.korzen.test` — zamówienia, rezerwacje, vouchery z korektami, kody, zapytania, raporty,
   - `kuchnia@demo.korzen.test` — tablica zamówień, dostępność dań, przełącznik zamówień,
   - `sala@demo.korzen.test` — rezerwacje, realizacja voucherów (skan QR).
8. **CMS** — `cms@demo.korzen.test` (rola Editor): zmień cenę dania i zobacz ją na `/menu` (natychmiast po webhooku, najpóźniej po 60 s).

## Płatności testowe (Stripe test mode)

- Karta: `4242 4242 4242 4242`, dowolna przyszła data i CVC. Odrzucona: `4000 0000 0000 0002`. 3-D Secure: `4000 0025 0000 3155`.
- BLIK: dowolny 6-cyfrowy kod; scenariusze błędów — wzorce e-maila z [dokumentacji Stripe](https://docs.stripe.com/payments/blik/accept-a-payment#simulate-failures).
- Przelewy24: wybierz bank, na stronie przekierowania „Complete test payment” / „Fail test payment”.

W trybie `STRIPE_FAKE=true` (CI, instancja bez kluczy) zamiast Stripe pojawia się lokalna bramka z przyciskami „sukces”/„odrzuć”.

## Test manualny z prawdziwym Stripe (DoD etapu 5)

1. `.env`: `STRIPE_SECRET_KEY=sk_test_…`, `STRIPE_FAKE=false`.
2. `docker compose --profile stripe up -d stripe-cli`; z `docker compose logs stripe-cli` skopiuj `whsec_…` do `STRIPE_WEBHOOK_SECRET`, zrestartuj API.
3. Złóż zamówienie, w Checkout wybierz **BLIK**, wpisz kod testowy.
4. Sprawdź: status `Opłacone` na stronie statusu, karta w panelu kuchni, e-mail w `/demo/skrzynka`, zdarzenie w logu `stripe-cli`.
5. W panelu odrzuć zamówienie → w Stripe pojawia się zwrot, a po `charge.refunded` kwota zwrotu na stronie statusu.

## Reset

Dane demo (zamówienia, rezerwacje, vouchery, skrzynka) są czyszczone codziennie o 04:00 (Europe/Warsaw) i ponownie seedowane. Ręcznie: `pnpm run seed`.
