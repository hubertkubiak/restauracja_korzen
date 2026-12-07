# Korzeń — kuchnia roślinna · specyfikacja aplikacji demo

> **Dla kogo jest ten dokument:** dla Claude Code (i dla mnie) jako jedyne źródło prawdy przy budowie aplikacji.
> **Czym jest aplikacja:** projekt portfolio — w pełni działająca strona restauracji z własnym systemem zamówień, płatnościami, voucherami, rezerwacjami i CMS. Ma przekonać przyszłych klientów z branży gastro, że potrafię dowieźć taki system od A do Z.
> **Restauracja jest fikcyjna.** Wszystkie dane (adres, NIP, telefony, osoby) są zmyślone. Płatności działają wyłącznie w trybie testowym Stripe.

Wszystkie decyzje w tym dokumencie są ostateczne. Jeśli w trakcie implementacji czegoś brakuje, wybierz najprostsze rozsądne rozwiązanie zgodne z duchem dokumentu i zapisz decyzję w `docs/decisions.md`.

---

## 0. Instrukcje dla Claude Code

1. Pracuj **etapami z §16**, po kolei. Nie zaczynaj kolejnego etapu, dopóki poprzedni nie spełnia swojej „Definicji ukończenia”.
2. Po każdym etapie: `pnpm lint`, `pnpm test`, `pnpm build` muszą przechodzić. Potem commit z opisem etapu (Conventional Commits).
3. TypeScript `strict: true` wszędzie. Bez `any` (wyjątek: typy generowane / biblioteki — z komentarzem).
4. Kwoty pieniężne **zawsze w groszach jako `integer`**. Żadnych floatów w obliczeniach. Formatowanie do „zł” tylko w warstwie widoku (`Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' })`).
5. Czas: przechowywanie w UTC, cała logika godzin/slotów w strefie `Europe/Warsaw` (biblioteka `date-fns` + `date-fns-tz` lub `Temporal` polyfill — wybierz jedną i trzymaj się jej).
6. Sekrety tylko w zmiennych środowiskowych. `.env.example` zawsze aktualny.
7. Nie instaluj ciężkich bibliotek UI do strony publicznej. Angular CDK — tak. Gotowe kity (Material, PrimeNG) — nie na stronie publicznej; w panelu dopuszczalne tylko CDK + własne komponenty.
8. Kod i nazwy w kodzie po angielsku; teksty interfejsu po polsku (+ EN przez i18n); komentarze po angielsku; dokumentacja (`README`, `docs/`) po polsku.
9. Jeśli Strapi sprawia problemy w monorepo (zależności, pnpm), trzymaj go jako osobny pakiet z własnym `node_modules` (np. `shamefully-hoist` tylko dla niego) i opisz to w `docs/decisions.md`.

---

## 1. Restauracja (treść demo)

**Korzeń — kuchnia roślinna**, ul. Przykładowa 12, 02-512 Warszawa (adres fikcyjny). Ok. 40 miejsc. Sezonowa kuchnia roślinna, fermentacje, pieczywo na zakwasie z własnej piekarni, naturalne wina, kombucha własnej roboty.

- **Hasło:** „Jedzenie, które smakuje. Przy okazji roślinne.”
- **Godziny otwarcia:** pn–czw 12:00–22:00, pt–sob 12:00–23:00, nd 10:00–21:00. Kuchnia kończy 30 min przed zamknięciem.
- **Lunch:** pn–pt 12:00–16:00 (zestaw dnia: zupa + danie, 39 zł).
- **Brunch:** sob–nd 10:00–15:00 (w sobotę od 12:00, bo wtedy otwieramy).
- **Zamówienia online:** codziennie od otwarcia do godziny przed zamknięciem.
- **Dowóz:** własny kurier rowerowy, strefy wg kodów pocztowych (§7.2).
- **Wydarzenia:** kolacje degustacyjne raz w miesiącu, imprezy zamknięte do 40 osób.

### 1.1 Menu seed (min. 30 pozycji, w tym)

| Kategoria | Przykładowe pozycje (nazwa — cena) |
|---|---|
| Lunch | Zestaw dnia — 39 zł (codziennie inny, seed na 5 dni) |
| Na start | Hummus z pieczonej dyni, dukkah, zakwas — 29 zł · Tatar z buraka, kapary, żółtko z nerkowców — 34 zł · Pierogi z kapustą kiszoną i grzybami (6 szt.) — 32 zł |
| Zupy | Żurek na zakwasie z wędzonym tofu — 24 zł · Krem z pieczonej papryki, mleko kokosowe — 22 zł |
| Dania główne | Burger „Korzeń” (kotlet z czarnej fasoli i buraka) — 44 zł · Bowl z kimchi, tempeh, ryż jaśminowy — 42 zł · Gnocchi z dyni, szałwia, orzechy laskowe — 46 zł · Kotlet z boczniaków, puree, mizeria — 45 zł · Curry z ciecierzycy i szpinaku — 41 zł |
| Brunch | Szakszuka z tofu — 36 zł · Pancakes z jagodami i syropem klonowym — 32 zł · Kanapka z „łososiem” z marchwi — 34 zł |
| Desery | Sernik z nerkowców — 24 zł · Mus czekoladowy z aquafaby — 22 zł · Szarlotka na ciepło z lodami owsianymi — 25 zł |
| Napoje | Kombucha własna (imbir / hibiskus) — 16 zł · Lemoniada sezonowa — 15 zł · Kawa (espresso, flat white na owsianym) — 10–16 zł · Wino naturalne (kieliszek) — 28–36 zł |

- Każda pozycja ma realistyczny opis, gramaturę, alergeny (14 alergenów UE) i oznaczenia.
- Przykłady grup opcji: Burger → „Dodatki” (frytki z batatów +12 zł, wegański ser +6 zł, jalapeño +3 zł), „Bez” (bez cebuli, bez sosu). Bowl → „Białko” (tempeh / tofu wędzone / ciecierzyca — wymagane, jedno). Kawa → „Mleko” (owsiane / sojowe / migdałowe +2 zł).
- Kilka pozycji oznaczonych jako „tylko na miejscu” (wino, kawa) — niewidoczne w zamówieniach online.
- Zdjęcia: **placeholdery** z bezpiecznej licencji (Unsplash/Pexels, zapisane lokalnie z atrybucją w `docs/credits.md`) albo generowane gradienty z nazwą dania. Nie używaj zdjęć rozpoznawalnych osób.

---

## 2. Cele aplikacji demo

Pokazać przyszłemu klientowi (właścicielowi restauracji/kawiarni/piekarni), że:

1. Strona jest szybka, ładna i dostępna na telefonie.
2. Restauracja może sama zmieniać menu i godziny (CMS).
3. Klient zamawia i płaci online (BLIK, P24, karta) bez prowizji platform.
4. Kuchnia ma wygodny panel do obsługi zamówień.
5. Vouchery można kupić online i zrealizować online lub na miejscu.
6. Rezerwacje działają.

Pokazać programiście/rekruterowi: architekturę, testy, CI, jakość kodu, decyzje techniczne.

---

## 3. Tryb demo (kluczowe dla portfolio)

Zmienna `DEMO_MODE=true` (domyślnie włączona na publicznej instancji).

- **Pasek demo** na górze każdej strony: „To demo portfolio. Płatności w trybie testowym — użyj karty 4242 4242 4242 4242 lub testowego BLIK-a. [Jak przetestować?] [Zobacz panel kuchni]”.
- **Strona `/demo`** — przewodnik po aplikacji: co przetestować, dane testowe Stripe (karta, BLIK, P24 — aktualne dane z dokumentacji Stripe), loginy do panelu, link do repozytorium, opis architektury z diagramem, lista technologii, link do mojego profilu/kontaktu (placeholder `{{AUTHOR_NAME}}`, `{{AUTHOR_URL}}`).
- **Konta demo panelu** (widoczne na `/demo`): `wlasciciel@demo.korzen.test`, `manager@…`, `kuchnia@…`, `sala@…`, hasło wspólne z `.env` (`DEMO_STAFF_PASSWORD`). W trybie demo konto właściciela **nie może** zmieniać haseł, usuwać użytkowników ani kluczy.
- **Skrzynka demo `/demo/skrzynka`** — wszystkie e-maile i SMS-y wysłane w trybie demo nie wychodzą na zewnątrz, tylko trafiają do tej skrzynki (tabela `demo_outbox`). Odwiedzający widzi wiadomości powiązane ze swoją sesją przeglądarki (ciasteczko `demo_sid`) — potwierdzenie zamówienia, voucher PDF, SMS „zamówienie gotowe”. To ważny element pokazu.
- **Auto-kuchnia** — jeśli nikt nie zaakceptuje zamówienia w panelu w ciągu 45 s, bot demo przesuwa statusy: `accepted` → (60 s) `in_preparation` → (90 s) `ready` / `out_for_delivery` → (120 s) `completed`. Odwiedzający widzi status zmieniający się na żywo. Bot wyłączany zmienną `DEMO_AUTO_KITCHEN`.
- **Reset danych** codziennie o 04:00 (Europe/Warsaw): czyszczenie zamówień, rezerwacji, voucherów i skrzynki, ponowny seed (w tym kilka przykładowych zamówień historycznych do raportów i 3 vouchery testowe o znanych kodach z `/demo`).
- **Godziny w demo:** żeby zamówienia dało się złożyć o każdej porze, w trybie demo godziny przyjmowania zamówień są pomijane (`DEMO_ALWAYS_OPEN=true`), ale UI nadal pokazuje prawdziwe godziny i logikę „otwarte/zamknięte” (testowana jednostkowo).
- **Ochrona przed nadużyciem:** rate limiting, limit 20 zamówień / IP / godzinę, limit długości pól, Turnstile na formularzach publicznych, `noindex` dla `/demo/skrzynka`.
- **SEO a demo:** strona jest indeksowalna (pokazuje umiejętności SEO), ale w `<title>` i opisie jest dopisek „(demo)”, a dane strukturalne `Restaurant` są generowane normalnie.

---

## 4. Stos technologiczny i struktura repo

### 4.1 Technologie

| Warstwa | Wybór |
|---|---|
| Monorepo | **Nx** + **pnpm** workspaces |
| Front-end | **Angular** (aktualna stabilna), standalone components, **signals**, nowa składnia control flow, **SSR + prerendering** (`@angular/ssr`), Angular CDK, SCSS z design tokens (CSS custom properties) |
| i18n | `@angular/localize` lub Transloco — wybierz Transloco (przełączanie bez osobnych buildów); ścieżki `/en/...` |
| API | **Node.js LTS + Express 5**, TypeScript |
| Walidacja | **Zod**, schematy w `libs/shared/contracts` współdzielone przez API i front |
| ORM / DB | **Prisma** + **PostgreSQL 16** |
| CMS | **Strapi v5** (osobna baza w tym samym Postgresie) |
| Płatności | **Stripe** (`stripe` SDK), Checkout Session, webhooki |
| E-mail | Resend (prod, poza demo) / **Mailpit** lokalnie; w trybie demo → `demo_outbox` |
| SMS | interfejs `SmsSender` + implementacja `DemoOutboxSmsSender` (prod: SMSAPI — tylko interfejs, bez implementacji w v1) |
| PDF | **PDFKit** + `qrcode` (vouchery) |
| Realtime | **SSE** (Server-Sent Events) dla panelu i statusu zamówienia |
| Zadania cykliczne | `node-cron` w procesie API (jedna instancja) z blokadą w DB (`pg_advisory_lock`) |
| Logi | `pino` + `pino-http` |
| Bezpieczeństwo | `helmet`, `express-rate-limit`, `argon2`, `csrf-csrf`, Cloudflare Turnstile |
| Testy | **Vitest** (API, libs), Angular: Vitest lub Jest (to, co wspiera aktualny Angular CLI), **Playwright** (E2E), `@axe-core/playwright` |
| Lint/format | ESLint (flat config, angular-eslint), Prettier |
| CI | GitHub Actions: lint, test, build, E2E (z Postgresem jako service), Lighthouse CI |
| Lokalnie | **docker compose**: postgres, mailpit, stripe-cli (forward webhooków) |
| Deploy | Docker (osobne obrazy: `web`, `api`, `cms`), hosting w UE (np. Fly.io / Render / Hetzner + Coolify) — instrukcja w `docs/deploy.md` |
| Monitoring | Sentry (opcjonalnie, przez zmienną `SENTRY_DSN`) |

### 4.2 Struktura repozytorium

```
korzen/
├── apps/
│   ├── web/                 # Angular SSR — strona publiczna + panel (/panel/**)
│   ├── api/                 # Express API
│   ├── cms/                 # Strapi v5
│   └── web-e2e/             # Playwright
├── libs/
│   ├── shared/contracts/    # Zod schemas + typy DTO (API ⇄ web)
│   ├── shared/money/        # operacje na groszach, formatowanie
│   ├── shared/time/         # godziny otwarcia, sloty, strefa Europe/Warsaw
│   ├── domain/pricing/      # wycena koszyka (czysta logika, 100% pokrycia testami)
│   ├── domain/vouchers/     # logika voucherów (czysta)
│   └── web/ui/              # komponenty UI (button, card, dialog, toast…)
├── prisma/                  # schema.prisma, migracje, seed
├── docker/                  # Dockerfile'e
├── docs/
│   ├── architecture.md      # diagram + opis przepływów
│   ├── decisions.md         # ADR-y (krótkie)
│   ├── demo-guide.md        # treść strony /demo
│   ├── deploy.md
│   └── credits.md
├── docker-compose.yml
├── .env.example
└── README.md                # wizytówka projektu (screeny, GIF, link do demo)
```

Granice modułów pilnowane przez `@nx/enforce-module-boundaries` (tagi: `scope:web`, `scope:api`, `scope:shared`, `type:domain`, `type:ui`). Biblioteki `domain/*` nie importują niczego z frameworków.

---

## 5. Strona publiczna

### 5.1 Mapa strony

```
/                        Strona główna
/menu                    Menu (zakładki: Lunch, Na start, Zupy, Dania główne, Brunch, Desery, Napoje)
/zamow                   Zamówienia online
/zamow/koszyk            Koszyk + dane + płatność
/zamow/status/:publicId  Status zamówienia na żywo
/rezerwacja              Rezerwacja stolika
/rezerwacja/anuluj/:token
/vouchery                Zakup vouchera
/vouchery/sprawdz        Saldo vouchera
/wydarzenia              Kolacje degustacyjne + formularz zapytania o event
/o-nas
/kontakt
/regulamin, /polityka-prywatnosci, /cookies
/demo, /demo/skrzynka    (§3)
/panel/**                Panel obsługi (§8)
/en/...                  Wersja angielska
```

### 5.2 Strona główna
- Hero ze zdjęciem (bez wideo), hasło, trzy CTA: **Zamów online**, **Zarezerwuj stolik**, **Kup voucher**.
- Pasek „dziś”: „Otwarte dziś 12:00–22:00 · kuchnia do 21:30” / „Zamknięte — otwieramy jutro o 12:00”. Uwzględnia wyjątki z CMS.
- Blok „Lunch dnia” (pn–pt), najbliższe wydarzenie, 6 polecanych dań, sekcja „Nasi dostawcy” (fikcyjne gospodarstwa), stopka z danymi z CMS.
- Mobile: przyklejony dolny pasek „Zamów” + „Zadzwoń”.
- Banner globalny z CMS (np. „24–26.12 zamknięte” — w seedzie aktywny w okresie świątecznym).

### 5.3 Menu
- HTML z SSR (nie PDF). Sticky zakładki kategorii z przewijaniem do sekcji (scroll-spy).
- Karta pozycji: nazwa, opis, cena, gramatura, oznaczenia (ikony z etykietą tekstową), rozwijana lista alergenów.
- Filtry: „bez glutenu”, „bez orzechów”, „bez soi”, „bez sezamu”, „nieostre” — filtr ukrywa pozycje zawierające alergen. Stan filtrów w query params.
- Pozycje „chwilowo niedostępne” wyszarzone z etykietą.
- Stała informacja o alergenach i kontaminacji krzyżowej.

### 5.4 Rezerwacje
- Formularz: data (dziś + 30 dni), godzina (sloty co 15 min w godzinach otwarcia, ostatni slot 90 min przed zamknięciem), liczba osób 1–8 (więcej → link do formularza eventów), imię, telefon, e-mail, uwagi, zgoda na regulamin.
- Pojemność: maks. **16 gości na slot 15-min** i **40 gości łącznie w oknie 2 h** (konfigurowalne w CMS). UI pokazuje tylko dostępne sloty.
- Status: `pending` → personel `confirmed` / `rejected`. Gość dostaje e-mail przy każdej zmianie. W trybie demo auto-potwierdzenie po 30 s.
- Link anulowania w e-mailu (`cancel_token`, ważny do godziny rezerwacji).
- Przypomnienie 24 h przed (e-mail).

### 5.5 Wydarzenia
- Lista wydarzeń z CMS (seed: 3 nadchodzące kolacje degustacyjne, np. „Kolacja fermentacyjna — 7 dań”, 189 zł). Zakup biletów **poza zakresem** — przycisk „Zapytaj o miejsce” otwiera formularz z wybranym wydarzeniem.
- Formularz zapytania: typ (firmowy / prywatny / catering), data, liczba osób, budżet, wiadomość, kontakt. Zapis do DB + e-mail do managera + widoczne w panelu.

### 5.6 Kontakt
- Dane z CMS, statyczna mapa (obrazek) z linkiem do Google Maps (bez skryptu Google przed zgodą), dojazd, informacja o dostępności (wejście bez progu, dostosowana toaleta).

---

## 6. Zamówienia online

### 6.1 Zasady
- Typy: **odbiór** i **dowóz**. Płatność tylko online.
- Termin: **jak najszybciej** (odbiór ~30 min, dowóz ~50 min — z CMS) lub **na godzinę dziś albo jutro** (sloty 15-min, maks. **6 zamówień na slot**).
- Przełącznik „Przyjmujemy zamówienia” w panelu (np. w szczycie). Gdy wyłączony — komunikat na `/zamow` i blokada w API.
- Pozycje z kategorii czasowych (lunch, brunch) dostępne tylko, gdy termin realizacji mieści się w ich godzinach.

### 6.2 Dowóz — strefy wg kodów pocztowych

| Strefa | Kody (prefiksy) | Min. zamówienie | Opłata | Darmowa od |
|---|---|---|---|---|
| A | 02-5, 02-6, 00-7 | 50 zł | 7 zł | 120 zł |
| B | 02-0, 02-7, 00-5, 00-6, 02-9 | 80 zł | 12 zł | 180 zł |

- Walidacja formatu `NN-NNN`. Kod spoza stref → komunikat + propozycja odbioru.
- Strefy edytowalne w CMS.

### 6.3 Opcje pozycji
- Grupy opcji: `single` / `multiple`, `required`, `min`, `max`, dopłata per opcja.
- Uwagi do pozycji (maks. 140 znaków).
- Opakowanie: 2 zł za każdą pozycję z kategorii dań gorących, maks. 10 zł (konfigurowalne).
- Checkbox „Dołącz sztućce” (domyślnie odznaczony).

### 6.4 Napiwki (online, wymagane w v1)
- W koszyku: **0% · 5% · 10% · 15% · własna kwota** (0–200 zł). Domyślnie 0% (bez dark patterns, bez preselekcji).
- Procent liczony od wartości pozycji po rabacie kodu promocyjnego, przed opłatą za dowóz. Zaokrąglenie do pełnych groszy (half-up), testy jednostkowe.
- Tekst pod wyborem: „100% napiwku trafia do zespołu kuchni i sali.”
- Napiwek widoczny osobno w potwierdzeniu, panelu i raporcie („Napiwki — suma za okres”).
- Voucher może pokryć także napiwek.

### 6.5 Wycena (kolejność obliczeń)
```
items_subtotal   = Σ (cena bazowa + dopłaty opcji) × ilość
promo_discount   = kod promocyjny (od items_subtotal; nie więcej niż items_subtotal)
items_after_promo= items_subtotal − promo_discount
packaging_fee    = wg reguły §6.3
delivery_fee     = 0 jeśli items_after_promo ≥ próg darmowej dostawy, inaczej opłata strefy
tip              = wybór gościa (§6.4)
total_before_vch = items_after_promo + packaging_fee + delivery_fee + tip
voucher_amount   = min(saldo vouchera, total_before_vch)
amount_to_pay    = total_before_vch − voucher_amount   (Stripe; jeśli 0 → bez Stripe)
```
Minimalna wartość zamówienia sprawdzana na `items_after_promo`. Cała logika w `libs/domain/pricing` — czyste funkcje, pełne pokrycie testami (w tym przypadki brzegowe).

### 6.6 Ścieżka
1. `/zamow`: wybór odbiór/dowóz (+ kod pocztowy), termin → menu z przyciskami „Dodaj”, dialog opcji.
2. Koszyk w `localStorage` (wersjonowany schemat; przy niezgodności lub zmianie menu — walidacja z API i komunikat o zmianach).
3. `/zamow/koszyk`: pozycje, kod promocyjny, kod vouchera, napiwek, dane (imię, telefon, e-mail, adres przy dowozie, uwagi), opcjonalnie „Chcę fakturę” (NIP z walidacją sumy kontrolnej, nazwa, adres), zgody.
4. Wycena na żywo przez `POST /cart/quote` (debounce 300 ms).
5. `POST /orders` → status `pending_payment` → Stripe Checkout Session (`payment_method_types` z BLIK, P24, card; Apple/Google Pay automatycznie przez card) → przekierowanie.
6. Powrót na `/zamow/status/:publicId`. Status **wyłącznie z webhooka**, nie z parametru URL. SSE z aktualizacjami.

### 6.7 Statusy

```
pending_payment ─► paid ─► accepted ─► in_preparation ─► ready ───────────────► completed   (odbiór)
       │            │          │                          └► out_for_delivery ─► completed   (dowóz)
       ▼            ▼          ▼
    expired      rejected   cancelled        (rejected/cancelled po opłacie → automatyczny zwrot)
```
- `pending_payment` wygasa po 30 min → `expired`, zwolnienie blokady vouchera.
- Dozwolone przejścia zdefiniowane w jednej tabeli przejść (maszyna stanów w `libs/domain`); API odrzuca niedozwolone (409).
- Każda zmiana → `order_events` (kto/kiedy/z/na) + zdarzenie SSE + powiadomienie wg §6.8.
- Flaga `pos_registered` (checkbox „Nabite na kasę” w panelu) — tylko informacyjna.

### 6.8 Powiadomienia (w demo → `/demo/skrzynka`)

| Zdarzenie | Gość | Restauracja |
|---|---|---|
| `paid` | e-mail z podsumowaniem | dźwięk + karta w panelu |
| `accepted` | e-mail + SMS z szacowaną godziną | — |
| `ready` (odbiór) | SMS | — |
| `out_for_delivery` | SMS | — |
| `rejected` / `cancelled` | e-mail z informacją o zwrocie | — |
| brak akceptacji > 5 min (poza demo) | — | SMS do managera |

Szablony e-maili: HTML (MJML lub prosty, inline CSS) + wersja tekstowa, PL/EN wg języka zamówienia.

---

## 7. Vouchery i kody promocyjne

### 7.1 Voucher podarunkowy
- Kwoty: 100 / 150 / 200 / 300 zł lub własna 50–1000 zł (pełne złote).
- Ważność **12 miesięcy** od zakupu. Można użyć na wszystko (także napoje i napiwek), wielokrotnie, do wyczerpania salda. Nie wymienia się na gotówkę.
- Zakup `/vouchery`: kwota, szablon (Uniwersalny / Urodziny / Święta — z CMS), dane kupującego, opcjonalnie: imię i e-mail obdarowanego, dedykacja (maks. 200 znaków), **data i godzina wysyłki** (do 6 mies. w przód).
- Po opłaceniu (webhook): generowanie kodu, PDF (A5, z QR), e-mail do kupującego (zawsze) i do obdarowanego (w zaplanowanym terminie — zadanie cykliczne co minutę).
- Kod: `KORZ-XXXX-XXXX`, alfabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, `crypto.randomInt`. W DB: `code_hash` (HMAC-SHA256 z sekretem `VOUCHER_PEPPER`) + `code_last4`.
- `/vouchery/sprawdz`: saldo + ważność; rate limit 5 prób / 15 min / IP; Turnstile.

### 7.2 Księga transakcji vouchera
- Saldo = Σ `voucher_transactions.amount` (`purchase` +, `hold` −, `release` +, `capture` 0/przeksięgowanie, `redeem` −, `adjust` ±, `expire` −).
- Online: przy `POST /orders` — transakcja DB z `SELECT … FOR UPDATE` na voucherze, wpis `hold`. Webhook `paid` → `capture`. Wygaśnięcie/nieudana płatność → `release`.
- Na miejscu (panel, rola Sala/Manager): skan QR (kamera przez `BarcodeDetector` z fallbackiem na wpisanie kodu) → saldo → kwota → `redeem`.
- `adjust` tylko Manager/Właściciel, wymagany powód.
- Zadanie dzienne: wygaszanie po terminie (`expire`).

### 7.3 Kody promocyjne
- Typ: % lub kwota; ważność od–do; limit użyć łącznie; min. wartość koszyka; aktywny tak/nie.
- Jeden kod promocyjny na zamówienie; **łączy się z voucherem** (najpierw kod, potem voucher — §6.5).
- Seed: `WITAJ10` (−10%, min. 60 zł), `ROWER5` (−5 zł przy odbiorze… — zamiast tego: −5 zł, bez warunków), `WYGASLY` (przeterminowany — do pokazania błędu).
- Zarządzanie w panelu (Manager/Właściciel).

---

## 8. Panel obsługi (`/panel`)

Część aplikacji Angular, ładowana leniwie, bez SSR, `noindex`. Logowanie e-mail + hasło (sesja w ciasteczku `HttpOnly; Secure; SameSite=Lax`, CSRF token). 2FA poza zakresem v1 (opisz w `docs/decisions.md` jako świadomy wybór dla demo).

### 8.1 Role

| Rola | Dostęp |
|---|---|
| Właściciel | wszystko + raporty + użytkownicy (w demo tylko podgląd użytkowników) |
| Manager | zamówienia, rezerwacje, vouchery (w tym korekty), kody promocyjne, eventy, raporty |
| Kuchnia | tablica zamówień, dostępność pozycji, przełącznik przyjmowania zamówień |
| Sala | rezerwacje, realizacja voucherów |

Uprawnienia sprawdzane w API (middleware `requireRole`), UI tylko ukrywa elementy.

### 8.2 Tablica zamówień (Kuchnia)
- Widok pod tablet poziomo: kolumny **Nowe · W przygotowaniu · Gotowe / W drodze**, duże przyciski akcji.
- Nowe zamówienie: dźwięk (Web Audio, z przyciskiem „Włącz dźwięk” — wymóg przeglądarek), pulsująca karta, licznik czasu od opłacenia.
- Szczegóły: pozycje z opcjami, uwagi (wyróżnione), termin, typ, adres z linkiem do mapy, telefon, napiwek, faktura tak/nie.
- Akcje: Akceptuj (z wyborem czasu: 15/30/45/60 min), Odrzuć (z powodem → zwrot), Dalej, Anuluj (Manager), Zwrot częściowy (Manager), „Nabite na kasę”.
- Druk bonu kuchennego: widok `@media print` 80 mm.
- Przełącznik „Przyjmujemy zamówienia” + szybka lista pozycji z przełącznikiem dostępności.
- SSE z automatycznym wznowieniem; wskaźnik połączenia („Na żywo” / „Łączenie…”).

### 8.3 Pozostałe widoki
- **Rezerwacje:** lista dzień/tydzień, potwierdź/odrzuć, notatki.
- **Vouchery:** wyszukiwanie (ostatnie 4 znaki, e-mail), szczegóły z historią transakcji, realizacja, korekta.
- **Kody promocyjne:** CRUD.
- **Zapytania o eventy:** lista, status (nowe/w kontakcie/zamknięte).
- **Raporty:** dziennie/tygodniowo/miesięcznie — liczba i wartość zamówień, średni koszyk, odbiór vs dowóz, top 10 pozycji, napiwki, vouchery sprzedane / zrealizowane / saldo otwarte. Wykres słupkowy (lekka biblioteka lub własny SVG). Eksport CSV.

---

## 9. CMS (Strapi)

Restauracja edytuje treści w Strapi (`/admin`, PL). Konta demo Strapi: `cms@demo.korzen.test` z rolą Editor (bez dostępu do ustawień i użytkowników). Na `/demo` link „Zobacz CMS”.

### 9.1 Typy treści

| Typ | Pola |
|---|---|
| `menu-category` | name (i18n), slug, order, visible, channel (`dine_in`/`online`/`both`), availability (dni + godziny, opcjonalnie) |
| `menu-item` | name, description (i18n), price (int, grosze), portion, image (+ alt wymagany), category, tags (enum: gluten_free, spicy, contains_nuts, new, seasonal, soy_free), allergens (enum ×14), status (`visible`/`hidden`/`unavailable`), channel, optionGroups (komponent powtarzalny) |
| `option-group` (komponent) | name (i18n), type (`single`/`multiple`), required, min, max, options[] (name i18n, priceDelta int) |
| `daily-lunch` | date, soup, main (i18n), price, availableOnline, portionsLimit |
| `opening-hours` (single type) | weekly[] (dzień, open, close, kitchenClose, onlineOrdersClose), exceptions[] (date, closed, open, close, note i18n) |
| `ordering-settings` (single) | asapPickupMin, asapDeliveryMin, maxOrdersPerSlot, packagingRule, tipPresets, deliveryZones[] (name, prefixes[], minOrder, fee, freeFrom) |
| `reservation-settings` (single) | slotCapacity, windowCapacity, maxPartySize, blockedRanges[] |
| `voucher-settings` (single) | presetAmounts[], customMin, customMax, validityMonths, templates[] (name, image, colors) |
| `event` | title, slug, date, description, image, price, seats, status |
| `page` | title, slug, blocks (dynamic zone: text, image, gallery, cta, suppliers) |
| `banner` (single) | text (i18n), variant, activeFrom, activeTo |
| `business-info` (single) | name, address, phone, email, NIP, socials, geo (lat/lng), priceRange — **jedno źródło** dla stopki, kontaktu, schema.org |
| `seo` (komponent) | metaTitle, metaDescription, ogImage — w każdej stronie |

### 9.2 Integracja CMS ⇄ API ⇄ web
- API pobiera menu i ustawienia ze Strapi (REST, token tylko do odczytu), **cache w pamięci 60 s** + unieważnianie webhookiem Strapi (`POST /webhooks/cms` z sekretem).
- Web (SSR) pobiera treści przez API (nie bezpośrednio ze Strapi) — jedno źródło, jeden cache, ukryty token.
- Zamówienia zapisują **snapshot** nazwy, ceny i opcji — zmiany menu nie wpływają na złożone zamówienia.
- Strony prerenderowane odświeżane po webhooku (lub SSR z nagłówkami `Cache-Control: s-maxage=60, stale-while-revalidate`).
- Seed Strapi: skrypt `pnpm seed:cms` wypełniający wszystkie typy treści danymi z §1 (PL + EN).
- Draft & Publish włączone dla menu, stron i wydarzeń.

---

## 10. API (Express) — kontrakt

Prefiks `/api/v1`. JSON. Błędy: `{ "error": { "code": "VOUCHER_EXPIRED", "message": "…", "details"?: … } }`. Kody błędów jako enum w `libs/shared/contracts`.

### 10.1 Publiczne
| Metoda | Ścieżka | Opis |
|---|---|---|
| GET | `/content/home`, `/content/menu`, `/content/pages/:slug`, `/content/events`, `/content/business` | treści (z cache) |
| GET | `/ordering/status` | przyjmowanie zamówień, dostępne sloty (dziś/jutro) |
| POST | `/delivery/check` | `{ postcode }` → strefa, opłata, próg |
| POST | `/cart/quote` | pełna wycena wg §6.5 + lista problemów (pozycja niedostępna, min. wartość itd.) |
| POST | `/orders` | → `{ publicId, checkoutUrl \| null }` (header `Idempotency-Key` wymagany) |
| GET | `/orders/:publicId` | status + podsumowanie (publicId: 16 znaków, losowy) |
| GET | `/orders/:publicId/stream` | SSE statusu |
| POST | `/vouchers/purchase` | → `{ checkoutUrl }` |
| POST | `/vouchers/check` | saldo, ważność |
| GET | `/reservations/availability?date=&guests=` | wolne sloty |
| POST | `/reservations` | nowa rezerwacja |
| POST | `/reservations/cancel` | `{ token }` |
| POST | `/event-inquiries` | zapytanie |
| GET | `/demo/outbox` | wiadomości dla `demo_sid` (tylko `DEMO_MODE`) |
| GET | `/demo/outbox/:id/attachment` | PDF vouchera |
| POST | `/webhooks/stripe` | surowe body, weryfikacja podpisu |
| POST | `/webhooks/cms` | unieważnienie cache |
| GET | `/health` | liveness + DB |

### 10.2 Panel (`/admin/*`, sesja + `requireRole`)
| Metoda | Ścieżka |
|---|---|
| POST | `/admin/auth/login`, `/admin/auth/logout`; GET `/admin/auth/me` |
| GET | `/admin/orders?status=&date=`; GET `/admin/orders/stream` (SSE) |
| PATCH | `/admin/orders/:id/status` `{ to, etaMinutes?, reason? }` |
| POST | `/admin/orders/:id/refund` `{ amount?, reason }` |
| PATCH | `/admin/orders/:id/pos-registered` |
| GET/PATCH | `/admin/ordering` (przełącznik) |
| GET/PATCH | `/admin/menu-availability` (lista + przełączniki → zapis do Strapi przez token z prawem zapisu tylko do pola `status`) |
| GET/PATCH | `/admin/reservations`, `/admin/reservations/:id` |
| GET | `/admin/vouchers?query=`; GET `/admin/vouchers/:id` |
| POST | `/admin/vouchers/redeem` `{ code, amount }`; POST `/admin/vouchers/:id/adjust` |
| CRUD | `/admin/promo-codes` |
| GET/PATCH | `/admin/event-inquiries` |
| GET | `/admin/reports/summary?from=&to=`, `/admin/reports/export.csv?…` |

### 10.3 Model danych (Prisma — skrót)
```
Order            id, publicId (unique), type, status, scheduledFor, isAsap, locale,
                 customerName, phone, email, address Json?, notes, cutlery,
                 itemsSubtotal, promoDiscount, packagingFee, deliveryFee, tip,
                 voucherAmount, amountToPay, total, promoCodeId?, voucherId?,
                 invoice Json?, stripeSessionId?, stripePaymentIntentId?,
                 refundedAmount, posRegistered, demoSid?, createdAt, updatedAt
OrderItem        id, orderId, menuItemId, nameSnapshot, unitPrice, quantity,
                 options Json, notes, lineTotal
OrderEvent       id, orderId, fromStatus?, toStatus, actor, meta Json?, createdAt
Voucher          id, codeHash (unique), codeLast4, initialAmount, expiresAt, template,
                 buyer Json, recipient Json?, dedication?, sendAt?, sentAt?,
                 status (pending_payment|active|exhausted|expired), stripeSessionId?,
                 locale, demoSid?, createdAt
VoucherTransaction id, voucherId, type, amount, orderId?, actor, reason?, createdAt
PromoCode        id, code (unique, uppercase), kind, value, minOrder, validFrom, validTo,
                 maxUses?, usedCount, active
Reservation      id, startsAt, guests, name, phone, email, notes, status, cancelToken,
                 locale, demoSid?, createdAt
EventInquiry     id, kind, date, guests, budget?, message, name, email, phone, status, eventSlug?, createdAt
StaffUser        id, email (unique), passwordHash, role, active, createdAt
Session          id, userId, expiresAt, createdAt
StripeEvent      id (= event.id), type, processedAt
DemoOutbox       id, demoSid, channel (email|sms), to, subject?, bodyHtml?, bodyText,
                 attachment Bytes?, attachmentName?, createdAt
AppSetting       key, value Json        (np. ordering_open)
```
Indeksy: `Order(status, scheduledFor)`, `Order(createdAt)`, `Reservation(startsAt)`, `DemoOutbox(demoSid, createdAt)`.

---

## 11. Stripe

- Tryb testowy w demo (klucze `sk_test_…`). Konto w PLN, metody: card, blik, p24 (włączone w dashboardzie Stripe — opisz w `docs/deploy.md`).
- Checkout Session: `mode: 'payment'`, `line_items` budowane z wyceny serwera (pozycje + osobne linie: opakowanie, dowóz, napiwek; rabaty jako ujemne linie nie są dozwolone → użyj jednej linii „Zamówienie #…” z kwotą `amountToPay` **albo** kuponów Stripe — wybierz jedną linię z opisem; szczegóły zamówienia i tak są w naszym systemie), `customer_email`, `locale: 'pl' | 'en'`, `expires_at` = +30 min, `metadata: { kind: 'order' | 'voucher', id }`, `success_url`/`cancel_url`.
- Webhooki: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`.
  - Express: `express.raw({ type: 'application/json' })` tylko dla tej trasy.
  - Idempotencja przez `StripeEvent` (insert w tej samej transakcji co zmiana stanu).
  - `completed` z `payment_status !== 'paid'` (P24 async) → czekamy na `async_payment_succeeded`.
- Zwroty: `stripe.refunds.create` z `idempotencyKey`; status aktualizowany po `charge.refunded`.
- Lokalnie: `stripe listen --forward-to localhost:3000/api/v1/webhooks/stripe` (kontener w compose).

---

## 12. Wymagania niefunkcjonalne

### 12.1 Wydajność (sprawdzane w CI przez Lighthouse CI, profil mobilny)
- `/`, `/menu`, `/kontakt`: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
- LCP < 2,5 s, CLS < 0,1, INP < 200 ms (lab: TBT < 200 ms).
- Obrazy: `NgOptimizedImage`, `srcset`, WebP/AVIF, priorytet dla hero. Fonty self-hosted, `font-display: swap`, maks. 2 kroje.
- Budżety bundli w `angular.json` (initial < 250 kB gz dla strony publicznej). Panel w osobnym chunku.
- Hydration z event replay; `@defer` dla bloków poniżej pierwszego ekranu.

### 12.2 Dostępność
- WCAG 2.1 AA. `axe` w testach E2E dla kluczowych stron i całej ścieżki zamówienia (zero naruszeń `serious`/`critical`).
- Pełna obsługa klawiaturą, widoczny focus, `aria-live` dla wyceny koszyka i statusu zamówienia, błędy formularzy powiązane z polami (`aria-describedby`), dialogi przez CDK (focus trap, Esc).
- `prefers-reduced-motion`, kontrast sprawdzony dla palety.

### 12.3 Bezpieczeństwo
- Helmet + CSP (bez `unsafe-inline` dla skryptów; nonce dla SSR), HSTS.
- Rate limiting: globalny + ostrzejszy dla `/vouchers/check`, `/orders`, `/reservations`, `/admin/auth/login` (5/15 min).
- Turnstile na: zakup vouchera, sprawdzenie vouchera, rezerwacja, zapytanie o event (w testach E2E — klucz testowy Turnstile zawsze przechodzący).
- argon2id dla haseł, sesje w DB, rotacja ID sesji po logowaniu, CSRF dla mutacji panelu.
- Walidacja Zod na każdym wejściu; limity długości pól; sanityzacja tekstów wyświetlanych w panelu (Angular escapuje domyślnie — nie używaj `innerHTML`).
- Brak danych kart w systemie. `publicId` i tokeny anulowania losowe (≥ 96 bitów).

### 12.4 Niezawodność
- Zadania cykliczne (z `pg_advisory_lock`): co minutę — wygaszanie `pending_payment`, wysyłka zaplanowanych voucherów, bot auto-kuchni (demo); co godzinę — przypomnienia o rezerwacjach; codziennie — wygaszanie voucherów, reset demo (04:00).
- Wszystkie zadania idempotentne.
- Graceful shutdown API (zamykanie SSE, puli DB).

### 12.5 SEO
- SSR/prerendering stron publicznych, `hreflang` PL/EN, kanoniczne URL-e, `sitemap.xml` i `robots.txt` (blokada `/panel`, `/zamow/koszyk`, `/zamow/status`, `/demo/skrzynka`).
- JSON-LD generowany z `business-info` i menu: `Restaurant` (`servesCuisine: ["Vegan", "Polish"]`, `acceptsReservations`, `hasMenu`, `openingHoursSpecification`, `address`, `geo`, `priceRange: "$$"`), `Menu`/`MenuSection`/`MenuItem` (`suitableForDiet: https://schema.org/VeganDiet`, `offers`), `Event`, `BreadcrumbList`.
- Meta i OG z CMS z rozsądnymi wartościami domyślnymi; dynamiczne `<title>` dla każdej strony.

### 12.6 Analityka
- Plausible lub Umami (bez cookies) — skrypt włączany zmienną `ANALYTICS_URL`; zdarzenia: `begin_checkout`, `purchase_order`, `purchase_voucher`, `reservation_submit`, `event_inquiry_submit`, `click_phone`, `click_directions`.
- Baner cookies tylko, jeśli włączono coś wymagającego zgody (w domyślnej konfiguracji — nie ma, ale komponent zgody istnieje i jest testowany).

### 12.7 Przeglądarki
- Ostatnie 2 wersje Chrome, Safari (iOS/macOS), Firefox, Edge. Od 320 px. Panel: tablet 1024×768+.

---

## 13. Treści prawne (demo)

- Regulamin, polityka prywatności i cookies — **wzorcowe treści z widocznym dopiskiem „Dokument przykładowy w aplikacji demonstracyjnej”**.
- W regulaminie: zasady zamówień, płatności, zwrotów przy odrzuceniu, voucherów (12 mies., brak wymiany na gotówkę), napiwków (100% dla zespołu), reklamacji.
- Informacja o 14 alergenach przy menu.
- W `docs/decisions.md` sekcja „Czego wymagałoby prawdziwe wdrożenie”: fiskalizacja zamówień gastronomicznych (kasa fiskalna / integracja POS), VAT od voucherów (bon różnego przeznaczenia), faktury w KSeF, umowa powierzenia danych (RODO), weryfikacja regulaminu przez prawnika, wymogi dostępności (EAA) zależne od wielkości firmy. To pokazuje klientom, że znam te tematy.

---

## 14. Design

- Kierunek: ciepły, „ziemisty”, dużo powietrza. Paleta: głęboka zieleń (`#1F3B2D`), kremowe tło (`#F6F1E7`), terakota jako akcent (`#C4623A`), grafit tekstu (`#1E1E1C`). Sprawdź kontrast wszystkich par AA.
- Typografia: szeryf do nagłówków (np. Fraunces), bezszeryf do treści (np. Inter) — self-hosted, subset latin-ext (polskie znaki!).
- Zaokrąglenia 12–16 px, delikatne cienie, ikony liniowe (Lucide — tylko użyte ikony).
- Logo: prosty znak SVG (stylizowany korzeń/kiełek) + logotyp „Korzeń” — wygeneruj własny, prosty.
- Tryb ciemny: nie w v1.
- Mobile-first; desktop: menu w dwóch kolumnach, koszyk jako boczny panel na `/zamow`.

---

## 15. Testy

| Rodzaj | Zakres | Narzędzie |
|---|---|---|
| Jednostkowe | `domain/pricing` (wszystkie ścieżki §6.5, zaokrąglenia napiwku, progi dowozu, voucher > / = / < total), `domain/vouchers` (księga, saldo, wygaśnięcie), `shared/time` (godziny, wyjątki, sloty, **zmiana czasu marzec/październik**, północ), maszyna stanów zamówienia, walidacja NIP i kodów pocztowych | Vitest |
| Integracyjne API | endpointy z prawdziwą bazą (Testcontainers lub Postgres z compose), webhooki Stripe z podpisanymi payloadami (`stripe.webhooks.generateTestHeaderString`), ponowne dostarczenie tego samego eventu, wyścig dwóch zamówień na ten sam voucher | Vitest + supertest |
| Komponenty | koszyk, dialog opcji, wybór napiwku, filtry menu | runner Angulara |
| E2E | (1) zamówienie z odbiorem kartą testową, (2) dowóz z kodem promocyjnym i napiwkiem 10%, (3) voucher pokrywa 100% — bez Stripe, (4) voucher częściowy + karta, (5) płatność odrzucona, (6) zakup vouchera z wysyłką w przyszłości → skrzynka demo, (7) rezerwacja + anulowanie, (8) panel: login Kuchnia, akceptacja, statusy, widoczne u gościa przez SSE, (9) realizacja vouchera na miejscu (Sala), (10) kod spoza strefy dowozu | Playwright |
| Dostępność | axe na stronach publicznych + ścieżce zamówienia | @axe-core/playwright |
| Wydajność | Lighthouse CI na `/`, `/menu`, `/kontakt` | @lhci/cli |

Płatności w E2E: Stripe Checkout jest stroną zewnętrzną — w CI używaj trybu `STRIPE_FAKE=true`, w którym API zamiast Checkout zwraca URL do lokalnej strony `/__fake-checkout` symulującej sukces/porażkę i wysyła podpisany webhook. Jeden test manualny (opisany w `docs/demo-guide.md`) z prawdziwym Stripe test mode.

---

## 16. Etapy implementacji

Każdy etap kończy się zielonym `lint`/`test`/`build` i commitem.

### Etap 1 — Fundament
- Nx + pnpm, aplikacje `web`, `api`, `cms`, `web-e2e`, biblioteki z §4.2, tagi i granice modułów.
- docker compose (postgres, mailpit, stripe-cli), `.env.example`, Prisma schema + pierwsza migracja, `GET /health`.
- ESLint, Prettier, Vitest, GitHub Actions (lint/test/build).
- **DoD:** `pnpm dev` uruchamia web (4200), api (3000), cms (1337); `/api/v1/health` zwraca OK z bazą.

### Etap 2 — Domena
- `shared/money`, `shared/time`, `domain/pricing`, `domain/vouchers`, maszyna stanów zamówienia, schematy Zod w `contracts`.
- **DoD:** pokrycie testami libs domenowych ≥ 95% linii; wszystkie przypadki z §15 (jednostkowe) zielone.

### Etap 3 — CMS i treści
- Typy treści §9.1, role Strapi, webhook do API, `pnpm seed:cms` (PL + EN, menu z §1.1, wydarzenia, strony, ustawienia).
- Endpointy `/content/*` z cache.
- **DoD:** po seedzie `GET /api/v1/content/menu` zwraca ≥ 30 pozycji z opcjami i alergenami; zmiana ceny w Strapi widoczna w API w ≤ 60 s (a natychmiast po webhooku).

### Etap 4 — Strona publiczna
- Layout, design system w `web/ui`, strona główna, menu z filtrami, o nas, wydarzenia (+ formularz), kontakt, strony prawne, i18n PL/EN, SSR/prerender, SEO (§12.5), pasek „dziś”, banner.
- **DoD:** Lighthouse progi z §12.1 lokalnie; axe bez poważnych błędów; JSON-LD przechodzi walidację (schema.org validator — sprawdź ręcznie i opisz).

### Etap 5 — Zamówienia i płatności
- `/zamow`, koszyk, wycena na żywo, strefy, napiwki, kody promocyjne, `POST /orders`, Stripe Checkout + webhooki + tryb `STRIPE_FAKE`, strona statusu z SSE, e-maile/SMS przez `Notifier` z implementacją `DemoOutbox` i `Mailpit`.
- **DoD:** E2E 1, 2, 5, 10 zielone; ręcznie: pełna płatność BLIK testowym przez prawdziwy Stripe test mode i webhook przez stripe-cli.

### Etap 6 — Vouchery
- Zakup, PDF z QR, wysyłka zaplanowana, sprawdzanie salda, użycie w koszyku (hold/capture/release), wygaszanie.
- **DoD:** E2E 3, 4, 6 zielone; test wyścigu (dwa równoległe zamówienia na ten sam voucher) — saldo nigdy ujemne.

### Etap 7 — Panel
- Logowanie, role, tablica kuchni z SSE i dźwiękiem, statusy, zwroty, dostępność pozycji, przełącznik zamówień, rezerwacje, vouchery (realizacja, korekta), kody promocyjne, zapytania o eventy, raporty + CSV, druk bonu.
- **DoD:** E2E 8, 9 zielone; panel używalny na tablecie 1024×768.

### Etap 8 — Rezerwacje
- Dostępność slotów, formularz, potwierdzenia, anulowanie, przypomnienia.
- **DoD:** E2E 7 zielony; test jednostkowy pojemności (slot i okno 2 h).

### Etap 9 — Tryb demo i wykończenie
- Pasek demo, `/demo`, `/demo/skrzynka`, auto-kuchnia, auto-potwierdzanie rezerwacji, reset nocny, konta demo, limity nadużyć.
- Lighthouse CI i E2E w GitHub Actions, Dockerfile'e, `docs/deploy.md`.
- **README.md** jako wizytówka: opis, zrzuty ekranu (strona, menu, koszyk, panel kuchni, voucher PDF), GIF ścieżki zamówienia, diagram architektury (Mermaid), lista funkcji, „Jak uruchomić lokalnie” (≤ 5 komend), decyzje techniczne, link do demo.
- **DoD:** świeży klon + `docker compose up -d && pnpm i && pnpm setup && pnpm dev` daje działającą aplikację z danymi; wszystkie E2E zielone w CI.

---

## 17. Zmienne środowiskowe (`.env.example`)

```
# Ogólne
NODE_ENV=development
PUBLIC_WEB_URL=http://localhost:4200
PUBLIC_API_URL=http://localhost:3000
DEMO_MODE=true
DEMO_AUTO_KITCHEN=true
DEMO_ALWAYS_OPEN=true
DEMO_STAFF_PASSWORD=
TZ=Europe/Warsaw

# Baza
DATABASE_URL=postgresql://korzen:korzen@localhost:5432/korzen
CMS_DATABASE_URL=postgresql://korzen:korzen@localhost:5432/korzen_cms

# Strapi
STRAPI_URL=http://localhost:1337
STRAPI_READ_TOKEN=
STRAPI_AVAILABILITY_TOKEN=
STRAPI_WEBHOOK_SECRET=
APP_KEYS=
API_TOKEN_SALT=
ADMIN_JWT_SECRET=
JWT_SECRET=
TRANSFER_TOKEN_SALT=

# Stripe
STRIPE_SECRET_KEY=sk_test_
STRIPE_WEBHOOK_SECRET=whsec_
STRIPE_FAKE=false

# Bezpieczeństwo
SESSION_SECRET=
VOUCHER_PEPPER=
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# Wiadomości
MAIL_TRANSPORT=demo-outbox   # demo-outbox | smtp | resend
SMTP_URL=smtp://localhost:1025
RESEND_API_KEY=
MAIL_FROM="Korzeń <zamowienia@korzen.example>"

# Opcjonalne
SENTRY_DSN=
ANALYTICS_URL=
AUTHOR_NAME=
AUTHOR_URL=
```

---

## 18. Poza zakresem v1

- Integracja z POS / kasą fiskalną, KSeF.
- Bilety na wydarzenia (płatne online).
- Aplikacja mobilna, PWA z powiadomieniami push.
- Program lojalnościowy, konta klientów (zamówienia jako gość).
- 2FA w panelu, tryb ciemny.
- Integracja z Pyszne/Glovo/Wolt.
- Geokodowanie adresów (strefy tylko po kodach pocztowych).

Każdy z tych punktów opisz krótko w `docs/decisions.md` jako „następny krok” — pokazuje klientowi ścieżkę rozwoju.
