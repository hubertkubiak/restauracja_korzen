<div align="center">

# 🌱 Korzeń — plant-based kitchen

**A complete system for a restaurant: website, online ordering with payments, gift vouchers, table reservations, a live kitchen board and a CMS.**

Portfolio project · the restaurant is fictional · payments run in test mode only

[Live demo](https://korzen.onrender.com/) · [How to test the demo](docs/demo-guide.md) · [Architecture](docs/architecture.md) · [Technical decisions](docs/decisions.md) · [Deployment](docs/deploy.md)

<sub>The linked documents are in Polish. The app itself is available in Polish and English.</sub>

</div>

![Home page](docs/screenshots/home.jpg)

## Features

| For guests                                                                                    | For the restaurant                                                                                        |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Server-rendered HTML menu with allergen filters in the URL and all 14 EU allergens            | Tablet kitchen board: live updates over SSE, new-order sound, timers                                      |
| Orders for pickup or bike delivery (zones by postcode), as soon as possible or for a set time | Accept with a preparation time, reject or cancel with an **automatic refund**, partial refunds            |
| Dish options (e.g. the protein in a bowl), notes, packaging, cutlery                          | 80 mm kitchen ticket printing, an "accepting orders" switch, dish availability                            |
| **BLIK, Przelewy24 and card** payments (Stripe Checkout), no delivery-platform commission     | Reservations (day and week views), confirmations, notes                                                   |
| Tip of 0/5/10/15% or a custom amount, no dark patterns, 100% goes to the team                 | Vouchers: QR scanning with the camera, on-site redemption, corrections with a reason, transaction history |
| Promo codes and vouchers in one cart, priced live                                             | Promo codes, event inquiries, reports with a chart and CSV export                                         |
| Live order status, e-mail and SMS                                                             | CMS (Strapi): menu, prices, opening hours, holiday exceptions, delivery zones, banners, pages             |
| PDF vouchers with a QR code, sent to the recipient on a chosen date                           | Roles: Owner, Manager, Kitchen, Floor, with permissions enforced in the API                               |
| Table booking with capacity control and cancellation from the e-mail                          | Demo mode: e-mail/SMS inbox, auto-kitchen, nightly data reset                                             |
| Polish and English (`/en/...`), full keyboard support, WCAG 2.1 AA                            | SEO: SSR, JSON-LD `Restaurant`/`Menu`/`Event`, hreflang, sitemap                                          |

<table>
<tr>
<td><img src="docs/screenshots/menu.jpg" alt="Menu with an allergen filter" /></td>
<td><img src="docs/screenshots/kitchen.jpg" alt="Kitchen board in the staff panel" /></td>
</tr>
<tr>
<td align="center">Menu styled like a restaurant card, with allergen filters in the URL</td>
<td align="center">Kitchen panel: a new order arriving live</td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/voucher.jpg" alt="Buying a voucher with a preview" /></td>
</tr>
<tr><td colspan="2" align="center">Buying a voucher with a live preview</td></tr>
</table>

## Order flow

```mermaid
flowchart LR
  M[Menu /zamow] --> D[Options dialog] --> K[Cart<br/>live pricing] --> P[Stripe Checkout<br/>BLIK · P24 · card]
  P -- webhook --> S[Live status<br/>SSE]
  P -- webhook --> Kitchen[Kitchen panel<br/>sound + card]
  Kitchen -- accept / statuses --> S
  S --> E[E-mail + SMS]
```

## Architecture

```mermaid
flowchart LR
  B[Browser] --> W[web · Angular 22 SSR]
  W -- proxy /api, SSE --> A[api · Express 5]
  A --> P[(PostgreSQL 16)]
  A -- 60 s cache + webhook --> C[cms · Strapi v5]
  A <-- Checkout / webhooks --> S[Stripe]
```

**Nx + pnpm** monorepo. **Zod** contracts are shared by the API and the front end, and the domain logic lives in framework-free libraries:

```
apps/   web (Angular SSR + panel) · api (Express) · cms (Strapi) · web-e2e (Playwright)
libs/   shared/{contracts, money, time} · domain/{pricing, vouchers, orders, reservations} · web/ui
```

More: [docs/architecture.md](docs/architecture.md).

## Stack

| Layer                    | Technologies                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Front end**            | <img src="https://img.shields.io/badge/Angular-22-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular 22" /> <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript strict" /> <img src="https://img.shields.io/badge/RxJS-B7178C?style=for-the-badge&logo=reactivex&logoColor=white" alt="RxJS" /> <img src="https://img.shields.io/badge/Sass-CC6699?style=for-the-badge&logo=sass&logoColor=white" alt="Sass" /> <img src="https://img.shields.io/badge/Angular_CDK-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular CDK" /><br/><sub>standalone components, signals, new control flow, SSR + hydration with event replay, `@defer`, Transloco (PL/EN), CDK dialogs with a focus trap, self-hosted fonts (Inter, Fraunces)</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **API**                  | <img src="https://img.shields.io/badge/Node.js-24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 24" /> <img src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express 5" /> <img src="https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod 4" /> <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 7" /> <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 16" /><br/><sub>PDFKit + qrcode, node-cron with `pg_advisory_lock`, SSE, pino, helmet, express-rate-limit, argon2id</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Payments and CMS**     | <img src="https://img.shields.io/badge/Stripe-Checkout-635BFF?style=for-the-badge&logo=stripe&logoColor=white" alt="Stripe Checkout" /> <img src="https://img.shields.io/badge/Strapi-5-4945FF?style=for-the-badge&logo=strapi&logoColor=white" alt="Strapi 5" /> <img src="https://img.shields.io/badge/Cloudflare_Turnstile-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Cloudflare Turnstile" /><br/><sub>BLIK, Przelewy24 and cards via Stripe Checkout + webhooks; Strapi with PL/EN i18n, Draft & Publish and API tokens</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Monorepo and quality** | <img src="https://img.shields.io/badge/Nx-143055?style=for-the-badge&logo=nx&logoColor=white" alt="Nx" /> <img src="https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm" /> <img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" /> <img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI%2BPHBhdGggZmlsbD0id2hpdGUiIGQ9Ik00IDVjMy0xIDYtMSA5IDB2NmMwIDMuNS0yIDYtNC41IDZTNCAxNC41IDQgMTF6Ii8%2BPHBhdGggZmlsbD0iIzJFQUQzMyIgZD0iTTYgOC41aDEuNk05LjQgOC41SDExIiBzdHJva2U9IiMyRUFEMzMiIHN0cm9rZS13aWR0aD0iMS40IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48cGF0aCBmaWxsPSJub25lIiBzdHJva2U9IiMyRUFEMzMiIHN0cm9rZS13aWR0aD0iMS4zIiBzdHJva2UtbGluZWNhcD0icm91bmQiIGQ9Ik02LjMgMTIuNWMxLjMgMS4yIDMuMSAxLjIgNC40IDAiLz48cGF0aCBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iLjc1IiBkPSJNMTIgOGMzLTEgNi0xIDggMHY2YzAgMy41LTIgNi00LjUgNi0xLjQgMC0yLjctLjgtMy41LTIuMSAxLjMtMS4zIDItMyAyLTVWOC40eiIvPjwvc3ZnPg%3D%3D" alt="Playwright" /> <img src="https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white" alt="ESLint" /> <img src="https://img.shields.io/badge/Prettier-F7B93E?style=for-the-badge&logo=prettier&logoColor=black" alt="Prettier" /> <img src="https://img.shields.io/badge/Lighthouse-CI-F44B21?style=for-the-badge&logo=lighthouse&logoColor=white" alt="Lighthouse CI" /><br/><sub>Nx module boundaries, angular-eslint with a11y rules, axe in E2E, Lighthouse CI on a mobile profile</sub> |
| **Infrastructure**       | <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" /> <img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" /><br/><sub>`web`, `api` and `cms` images plus a single-container image for Render's free plan; CI: lint, tests, build, E2E, Lighthouse; Mailpit and stripe-cli in docker compose</sub>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Quality in numbers

| Layer                                                    | Tests                                                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Domain (`pricing`, `vouchers`, `orders`, `reservations`) | 100% line and branch coverage; every pricing path, tip rounding, delivery thresholds                     |
| `shared/time`                                            | opening hours, holiday exceptions, slots, **DST changes in March and October**, midnight                 |
| API (integration, real Postgres)                         | 62 tests: Stripe-signed webhooks, redelivered events, **two orders racing for one voucher**, roles, CSRF |
| Angular                                                  | components: options dialog, cart, cookie consent, menu filters                                           |
| E2E (Playwright)                                         | 10 scenarios from the spec + axe (zero `serious`/`critical` violations) + SEO                            |

Amounts are always **integer grosze** (1/100 PLN), times are stored in UTC with logic in `Europe/Warsaw`, payment status comes **only from webhooks**, and orders and Stripe events are idempotent.

## Running locally

Requirements: Node 24, pnpm (corepack), Docker.

```bash
cp .env.example .env
docker compose up -d          # PostgreSQL + Mailpit
pnpm i
pnpm run setup                # migrations + seed (demo accounts, test vouchers, order history)
pnpm dev                      # web :4200 · api :3000 · cms :1337 (if installed)
```

- Without Stripe keys the app runs in **`STRIPE_FAKE`** mode (a local test payment gateway).
- Without Strapi the API uses built-in seed content. Full CMS: `pnpm cms:install`, start it (`pnpm dev`), copy the tokens printed in the CMS log into `.env`, then run `pnpm seed:cms`.
- Note: `pnpm setup` (without `run`) is a built-in pnpm command, so use `pnpm run setup`.
- Postgres from `docker compose` listens on port **5433** so it does not clash with a locally installed Postgres on 5432. Need another port? Change `POSTGRES_PORT` and the ports in `*_DATABASE_URL` in `.env`.
- In demo mode the API resets the demo data on startup if the last reset is more than 24 hours old.

Useful commands: `pnpm lint` · `pnpm test` · `pnpm build` · `pnpm --filter @korzen/web-e2e e2e` · `pnpm run seed` (reset demo data).

### Test data

| What           | Value                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| Staff panel    | `/panel` · `wlasciciel@`, `manager@`, `kuchnia@`, `sala@demo.korzen.test` · password from `DEMO_STAFF_PASSWORD` |
| Test card      | `4242 4242 4242 4242`, any future date and CVC                                                                  |
| Promo codes    | `WITAJ10` (−10% from PLN 60) · `ROWER5` (−PLN 5) · `WYGASLY` (expired)                                          |
| Vouchers       | `KORZ-TEST-AAAA` (PLN 200) · `KORZ-TEST-BBBB` (PLN 50) · `KORZ-TEST-CCCC` (expired)                             |
| Delivery zones | `02-512` (A) · `00-501` (B) · `30-001` (outside the zones)                                                      |

## Technical decisions (summary)

- **Seed content as a CMS fallback**: CI, E2E and a quick start without Strapi; one source of demo data.
- **`STRIPE_FAKE` mode** signs events with Stripe's real signing scheme and goes through the same webhook handler.
- **Voucher transaction ledger** (balance = sum of transactions, `hold`/`capture`/`release` under `SELECT … FOR UPDATE`).
- **SSE instead of WebSockets**: simpler, works through proxies, reconnects automatically.
- **Synchronizer-token CSRF** stored in the database session instead of a double-submit cookie.
- The full list with rationale, including a section on what a real launch would require (fiscal receipts, VAT on multi-purpose vouchers, KSeF e-invoicing, GDPR, the European Accessibility Act): [docs/decisions.md](docs/decisions.md).

## Demo

Live instance: [korzen.onrender.com](https://korzen.onrender.com/) (Render free plan: after a period of inactivity the first visit takes about a minute) · Author: [Hubert Kubiak](https://github.com/hubertkubiak)

---

<sub>Korzeń is a fictional restaurant. The address, tax ID, phone numbers and people are made up. Fonts: OFL, icons: Lucide (ISC); details in [docs/credits.md](docs/credits.md).</sub>
