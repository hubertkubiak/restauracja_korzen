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

| Warstwa               | Technologie                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Front**             | <img src="https://img.shields.io/badge/Angular-22-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular 22" /> <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript strict" /> <img src="https://img.shields.io/badge/RxJS-B7178C?style=for-the-badge&logo=reactivex&logoColor=white" alt="RxJS" /> <img src="https://img.shields.io/badge/Sass-CC6699?style=for-the-badge&logo=sass&logoColor=white" alt="Sass" /> <img src="https://img.shields.io/badge/Angular_CDK-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular CDK" /><br/><sub>standalone, signals, nowy control flow, SSR + hydracja z event replay, `@defer`, Transloco (PL/EN), dialogi CDK z focus trap, fonty self-hosted (Inter, Fraunces)</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **API**               | <img src="https://img.shields.io/badge/Node.js-24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 24" /> <img src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express 5" /> <img src="https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod 4" /> <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 7" /> <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 16" /><br/><sub>PDFKit + qrcode, node-cron z `pg_advisory_lock`, SSE, pino, helmet, express-rate-limit, argon2id</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Płatności i CMS**   | <img src="https://img.shields.io/badge/Stripe-Checkout-635BFF?style=for-the-badge&logo=stripe&logoColor=white" alt="Stripe Checkout" /> <img src="https://img.shields.io/badge/Strapi-5-4945FF?style=for-the-badge&logo=strapi&logoColor=white" alt="Strapi 5" /> <img src="https://img.shields.io/badge/Cloudflare_Turnstile-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Cloudflare Turnstile" /><br/><sub>BLIK, Przelewy24 i karty przez Stripe Checkout + webhooki; Strapi z i18n PL/EN, Draft & Publish i tokenami API</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Monorepo i jakość** | <img src="https://img.shields.io/badge/Nx-143055?style=for-the-badge&logo=nx&logoColor=white" alt="Nx" /> <img src="https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm" /> <img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" /> <img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI%2BPHBhdGggZmlsbD0id2hpdGUiIGQ9Ik00IDVjMy0xIDYtMSA5IDB2NmMwIDMuNS0yIDYtNC41IDZTNCAxNC41IDQgMTF6Ii8%2BPHBhdGggZmlsbD0iIzJFQUQzMyIgZD0iTTYgOC41aDEuNk05LjQgOC41SDExIiBzdHJva2U9IiMyRUFEMzMiIHN0cm9rZS13aWR0aD0iMS40IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48cGF0aCBmaWxsPSJub25lIiBzdHJva2U9IiMyRUFEMzMiIHN0cm9rZS13aWR0aD0iMS4zIiBzdHJva2UtbGluZWNhcD0icm91bmQiIGQ9Ik02LjMgMTIuNWMxLjMgMS4yIDMuMSAxLjIgNC40IDAiLz48cGF0aCBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iLjc1IiBkPSJNMTIgOGMzLTEgNi0xIDggMHY2YzAgMy41LTIgNi00LjUgNi0xLjQgMC0yLjctLjgtMy41LTIuMSAxLjMtMS4zIDItMyAyLTVWOC40eiIvPjwvc3ZnPg%3D%3D" alt="Playwright" /> <img src="https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white" alt="ESLint" /> <img src="https://img.shields.io/badge/Prettier-F7B93E?style=for-the-badge&logo=prettier&logoColor=black" alt="Prettier" /> <img src="https://img.shields.io/badge/Lighthouse-CI-F44B21?style=for-the-badge&logo=lighthouse&logoColor=white" alt="Lighthouse CI" /><br/><sub>granice modułów Nx, angular-eslint z regułami a11y, axe w E2E, Lighthouse CI na profilu mobilnym</sub> |
| **Infrastruktura**    | <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" /> <img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" /><br/><sub>obrazy `web`, `api`, `cms`; CI: lint, testy, build, E2E, Lighthouse; Mailpit i stripe-cli w docker compose</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

## Jakość w liczbach

| Warstwa                                                  | Testy                                                                                                                        |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Domena (`pricing`, `vouchers`, `orders`, `reservations`) | 100% pokrycia linii i gałęzi; wszystkie ścieżki wyceny, zaokrąglenia napiwków, progi dowozu                                  |
| `shared/time`                                            | godziny, wyjątki świąteczne, sloty, **zmiana czasu w marcu i październiku**, północ                                          |
| API (integracyjne, prawdziwy Postgres)                   | 62 testy: webhooki z podpisem Stripe, ponowne dostarczenie zdarzenia, **wyścig dwóch zamówień na jeden voucher**, role, CSRF |
| Angular                                                  | komponenty: dialog opcji, koszyk, zgoda cookies, filtry menu                                                                 |
| E2E (Playwright)                                         | 10 scenariuszy ze specyfikacji + axe (zero naruszeń `serious`/`critical`) + SEO                                              |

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
- Postgres z `docker compose` działa na porcie **5433** (żeby nie kolidować z lokalnie zainstalowanym Postgresem na 5432). Inny port? Zmień `POSTGRES_PORT` i porty w `*_DATABASE_URL` w `.env`.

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

Publiczna instancja: [korzen.onrender.com](https://korzen.onrender.com/) (darmowy plan Render: po dłuższej przerwie pierwsze wejście trwa ok. minuty) · Autor: [Hubert Kubiak](https://github.com/hubertkubiak)

---

<sub>Korzeń jest restauracją fikcyjną. Adres, NIP, telefony i osoby są zmyślone. Fonty: OFL, ikony: Lucide (ISC) — szczegóły w [docs/credits.md](docs/credits.md).</sub>
