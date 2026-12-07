<div align="center">

# 🌱 Korzeń — kuchnia roślinna

**Kompletny system dla restauracji: strona, zamówienia online z płatnościami, vouchery, rezerwacje, panel kuchni na żywo i CMS.**

Projekt portfolio · restauracja jest fikcyjna · płatności wyłącznie w trybie testowym

[Jak przetestować demo](docs/demo-guide.md) · [Architektura](docs/architecture.md) · [Decyzje techniczne](docs/decisions.md) · [Wdrożenie](docs/deploy.md)

</div>

![Strona główna](docs/screenshots/home.jpg)

## Co potrafi

| Dla gościa                                                                                          | Dla restauracji                                                                                    |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Menu w HTML (SSR) z filtrami alergenów w URL i 14 alergenami UE                                     | Tablica kuchni na tablet: SSE na żywo, dźwięk nowego zamówienia, licznik czasu                     |
| Zamówienia: odbiór lub dowóz rowerem (strefy wg kodów pocztowych), „jak najszybciej” lub na godzinę | Akceptacja z czasem realizacji, odrzucenie/anulowanie z **automatycznym zwrotem**, zwrot częściowy |
| Opcje dań (np. białko w bowlu), uwagi, opakowania, sztućce                                          | Druk bonu kuchennego 80 mm, przełącznik „Przyjmujemy zamówienia”, dostępność dań                   |
| Płatność **BLIK, Przelewy24, karta** (Stripe Checkout) — bez prowizji platform                      | Rezerwacje (dzień/tydzień), potwierdzanie, notatki                                                 |
| Napiwek 0/5/10/15% lub własny — bez dark patterns, 100% dla zespołu                                 | Vouchery: skan QR kamerą, realizacja na miejscu, korekty z powodem, historia transakcji            |
| Kody promocyjne + vouchery w jednym koszyku, wycena na żywo                                         | Kody promocyjne, zapytania o eventy, raporty z wykresem i eksportem CSV                            |
| Status zamówienia na żywo, e-mail i SMS                                                             | CMS (Strapi): menu, ceny, godziny, wyjątki świąteczne, strefy, banery, strony                      |
| Vouchery PDF z QR, wysyłka do obdarowanego w wybranym terminie                                      | Role: Właściciel, Manager, Kuchnia, Sala — uprawnienia egzekwowane w API                           |
| Rezerwacja stolika z kontrolą pojemności i anulowaniem z e-maila                                    | Tryb demo: skrzynka e-mail/SMS, auto-kuchnia, nocny reset danych                                   |
| Polski i angielski (`/en/...`), pełna obsługa klawiaturą, WCAG 2.1 AA                               | SEO: SSR, JSON-LD `Restaurant`/`Menu`/`Event`, hreflang, sitemap                                   |

<table>
<tr>
<td><img src="docs/screenshots/menu.jpg" alt="Menu z filtrem alergenów" /></td>
<td><img src="docs/screenshots/kitchen.jpg" alt="Tablica kuchni w panelu" /></td>
</tr>
<tr>
<td align="center">Menu w stylu karty restauracyjnej, z filtrami alergenów w URL</td>
<td align="center">Panel kuchni — nowe zamówienie na żywo</td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/voucher.jpg" alt="Zakup vouchera z podglądem" /></td>
</tr>
<tr><td colspan="2" align="center">Zakup vouchera z podglądem na żywo</td></tr>
</table>

## Ścieżka zamówienia

```mermaid
flowchart LR
  M[Menu /zamow] --> D[Dialog opcji] --> K[Koszyk<br/>wycena na żywo] --> P[Stripe Checkout<br/>BLIK · P24 · karta]
  P -- webhook --> S[Status na żywo<br/>SSE]
  P -- webhook --> Kitchen[Panel kuchni<br/>dźwięk + karta]
  Kitchen -- akceptacja / statusy --> S
  S --> E[E-mail + SMS]
```

## Architektura

```mermaid
flowchart LR
  B[Przeglądarka] --> W[web · Angular 22 SSR]
  W -- proxy /api, SSE --> A[api · Express 5]
  A --> P[(PostgreSQL 16)]
  A -- cache 60 s + webhook --> C[cms · Strapi v5]
  A <-- Checkout / webhooki --> S[Stripe]
```

Monorepo **Nx + pnpm**. Kontrakty **Zod** współdzielone przez API i front, czysta logika domenowa w bibliotekach bez frameworków:

```
apps/   web (Angular SSR + panel) · api (Express) · cms (Strapi) · web-e2e (Playwright)
libs/   shared/{contracts, money, time} · domain/{pricing, vouchers, orders, reservations} · web/ui
```

Więcej: [docs/architecture.md](docs/architecture.md).

## Stos

**Front:** Angular 22 (standalone, signals, nowy control flow, SSR + hydracja z event replay, `@defer`), Angular CDK (dialogi z focus trap), Transloco, SCSS z design tokens, fonty self-hosted (Inter, Fraunces).
**API:** Node 24, Express 5, Zod, Prisma 7 + PostgreSQL 16, Stripe SDK, PDFKit + qrcode, node-cron z `pg_advisory_lock`, pino, helmet, express-rate-limit, argon2id.
**CMS:** Strapi v5 (i18n PL/EN, Draft & Publish, tokeny API).
**Jakość:** TypeScript `strict`, ESLint (flat config, angular-eslint z regułami a11y, granice modułów Nx), Prettier, Vitest, Playwright + axe, Lighthouse CI, GitHub Actions.

## Jakość w liczbach

| Warstwa                                                  | Testy                                                                                                                         |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Domena (`pricing`, `vouchers`, `orders`, `reservations`) | 100% pokrycia linii i gałęzi; wszystkie ścieżki wyceny, zaokrąglenia napiwków, progi dowozu                                   |
| `shared/time`                                            | godziny, wyjątki świąteczne, sloty, **zmiana czasu w marcu i październiku**, północ                                           |
| API (integracyjne, prawdziwy Postgres)                   | 61 testów: webhooki z podpisem Stripe, ponowne dostarczenie zdarzenia, **wyścig dwóch zamówień na jeden voucher**, role, CSRF |
| Angular                                                  | komponenty: dialog opcji, koszyk, zgoda cookies, filtry menu                                                                  |
| E2E (Playwright)                                         | 10 scenariuszy ze specyfikacji + axe (zero naruszeń `serious`/`critical`) + SEO                                               |

Kwoty zawsze w **groszach jako integer**, czas w UTC z logiką w `Europe/Warsaw`, status płatności **wyłącznie z webhooka**, idempotencja zamówień i zdarzeń Stripe.

## Uruchomienie lokalne

Wymagania: Node 24, pnpm (corepack), Docker.

```bash
cp .env.example .env
docker compose up -d          # PostgreSQL + Mailpit
pnpm i
pnpm run setup                # migracje + seed (konta demo, vouchery testowe, historia zamówień)
pnpm dev                      # web :4200 · api :3000 · cms :1337 (jeśli zainstalowany)
```

- Bez kluczy Stripe aplikacja działa w trybie **`STRIPE_FAKE`** (lokalna bramka testowa).
- Bez Strapi API korzysta z wbudowanego seeda treści. Pełny CMS: `pnpm cms:install`, start (`pnpm dev`), wpisz do `.env` tokeny wypisane w logu CMS, potem `pnpm seed:cms`.
- Uwaga: `pnpm setup` (bez `run`) to wbudowana komenda pnpm — używaj `pnpm run setup`.
- Port 5432 zajęty? Ustaw `POSTGRES_PORT` i port w `DATABASE_URL` w `.env`.

Przydatne komendy: `pnpm lint` · `pnpm test` · `pnpm build` · `pnpm --filter @korzen/web-e2e e2e` · `pnpm run seed` (reset danych demo).

### Dane do testów

| Co              | Wartość                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------- |
| Panel           | `/panel` · `wlasciciel@`, `manager@`, `kuchnia@`, `sala@demo.korzen.test` · hasło z `DEMO_STAFF_PASSWORD` |
| Karta testowa   | `4242 4242 4242 4242`, dowolna przyszła data i CVC                                                        |
| Kody promocyjne | `WITAJ10` (−10% od 60 zł) · `ROWER5` (−5 zł) · `WYGASLY`                                                  |
| Vouchery        | `KORZ-TEST-AAAA` (200 zł) · `KORZ-TEST-BBBB` (50 zł) · `KORZ-TEST-CCCC` (wygasły)                         |
| Strefy dowozu   | `02-512` (A) · `00-501` (B) · `30-001` (poza strefą)                                                      |

## Decyzje techniczne (skrót)

- **Seed treści jako fallback CMS** — CI, E2E i szybki start bez Strapi; jedno źródło danych demo.
- **Tryb `STRIPE_FAKE`** podpisuje zdarzenia prawdziwym mechanizmem Stripe i przechodzi przez ten sam handler webhooków.
- **Księga transakcji vouchera** (saldo = suma transakcji, `hold`/`capture`/`release` pod `SELECT … FOR UPDATE`).
- **SSE zamiast WebSocketów** — prostsze, przechodzi przez proxy, automatyczne wznawianie.
- **Synchronizer token CSRF** w sesji z bazy zamiast double-submit cookie.
- Pełna lista z uzasadnieniami i sekcją „Czego wymagałoby prawdziwe wdrożenie” (fiskalizacja, VAT od voucherów MPV, KSeF, RODO, EAA): [docs/decisions.md](docs/decisions.md).

## Demo

Publiczna instancja: _link wkrótce_ · Autor: `{{AUTHOR_NAME}}` — `{{AUTHOR_URL}}`

---

<sub>Korzeń jest restauracją fikcyjną. Adres, NIP, telefony i osoby są zmyślone. Fonty: OFL, ikony: Lucide (ISC) — szczegóły w [docs/credits.md](docs/credits.md).</sub>
