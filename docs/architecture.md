# Architektura

```mermaid
flowchart LR
  B[Przeglądarka<br/>Angular + hydracja] -- HTML/SSR --> W[web<br/>Angular SSR · Express]
  B -- /api/v1 · SSE --> W
  W -- proxy /api --> A[api<br/>Express 5 · Zod · Prisma]
  A --> P[(PostgreSQL 16<br/>korzen)]
  A -- REST, cache 60 s --> C[cms<br/>Strapi v5]
  C --> PC[(PostgreSQL 16<br/>korzen_cms)]
  C -- webhook: unieważnij cache --> A
  A -- Checkout Session, zwroty --> S[Stripe]
  S -- webhooki podpisane --> A
  A -- e-mail/SMS --> O[demo_outbox / SMTP]
```

## Monorepo

| Ścieżka                    | Rola                                                                   | Tagi Nx        |
| -------------------------- | ---------------------------------------------------------------------- | -------------- |
| `apps/web`                 | Angular 22 SSR — strona publiczna + panel `/panel` (lazy, client-only) | `scope:web`    |
| `apps/api`                 | Express 5 API, zadania cykliczne, webhooki                             | `scope:api`    |
| `apps/cms`                 | Strapi v5 (poza workspace pnpm — ADR-003)                              | —              |
| `apps/web-e2e`             | Playwright + axe                                                       | `scope:web`    |
| `libs/shared/contracts`    | schematy Zod i DTO współdzielone API ⇄ web                             | `scope:shared` |
| `libs/shared/money`        | grosze, zaokrąglenia half-up, formatowanie PLN                         | `scope:shared` |
| `libs/shared/time`         | godziny otwarcia, wyjątki, sloty, strefa `Europe/Warsaw`               | `scope:shared` |
| `libs/domain/pricing`      | wycena koszyka (§6.5) — czyste funkcje, 100% pokrycia                  | `type:domain`  |
| `libs/domain/vouchers`     | kody, księga transakcji, wygaszanie                                    | `type:domain`  |
| `libs/domain/orders`       | maszyna stanów zamówienia                                              | `type:domain`  |
| `libs/domain/reservations` | pojemność slotu i okna 2 h                                             | `type:domain`  |
| `libs/web/ui`              | ikony, pipe `money`, toasty, logo, grafiki dań                         | `type:ui`      |

Granice pilnuje `@nx/enforce-module-boundaries` (ESLint): biblioteki domenowe zależą tylko od `scope:shared`, UI nie widzi API itd.

## Przepływ zamówienia

```mermaid
sequenceDiagram
  participant G as Gość (web)
  participant A as API
  participant DB as PostgreSQL
  participant S as Stripe
  G->>A: POST /cart/quote (debounce 300 ms)
  A-->>G: wycena + problemy (pozycja niedostępna, min. kwota…)
  G->>A: POST /orders (Idempotency-Key)
  A->>DB: transakcja: SELECT … FOR UPDATE voucher, hold, order=pending_payment
  A->>S: Checkout Session (BLIK, P24, karta), expires_at +30 min
  A-->>G: checkoutUrl
  G->>S: płatność
  S->>A: webhook checkout.session.completed (podpis)
  A->>DB: transakcja: StripeEvent (idempotencja) + paid + capture vouchera
  A-->>G: SSE status: paid
  Note over A: panel kuchni dostaje SSE + dźwięk; powiadomienia → skrzynka demo
```

- **Status wyłącznie z webhooka** — strona sukcesu nie ufa parametrom URL.
- **Idempotencja**: `Idempotency-Key` przy tworzeniu, `StripeEvent.id` (PK) wstawiany w tej samej transakcji co zmiana stanu → ponowne dostarczenie webhooka jest ignorowane.
- **Voucher**: saldo = Σ transakcji; blokada `hold` pod `FOR UPDATE`, potem `capture` / `release`. Test wyścigu dwóch zamówień na jeden voucher jest w `apps/api/test/vouchers.spec.ts`.
- **Maszyna stanów** w `libs/domain/orders` — jedna tabela przejść; API zwraca 409 dla niedozwolonych.

## Czas i pieniądze

- Kwoty zawsze w groszach (`integer`), formatowanie tylko w widoku (`Intl.NumberFormat('pl-PL', PLN)`).
- Zapis w UTC, logika godzin w `Europe/Warsaw` (`date-fns` + `@date-fns/tz`); testy obejmują zmianę czasu w marcu i październiku oraz godziny po północy.

## Realtime

SSE (`EventSource`) dla statusu zamówienia (`/orders/:publicId/stream`) i tablicy kuchni (`/admin/orders/stream`). Po każdym (ponownym) połączeniu klient dostaje aktualny stan, więc zerwania sieci nie gubią zdarzeń. Heartbeat co 20 s, graceful shutdown zamyka strumienie.

## Zadania cykliczne

`node-cron` w procesie API, każde zadanie w transakcji z `pg_try_advisory_xact_lock` (druga instancja nie wykona go równolegle) i bez nakładania się uruchomień:

| Zadanie                                                                   | Harmonogram      |
| ------------------------------------------------------------------------- | ---------------- |
| wygaszanie `pending_payment` (30 min) + zwolnienie blokady vouchera       | co minutę        |
| wysyłka voucherów zaplanowanych na przyszłość                             | co minutę        |
| przypomnienia o rezerwacjach (24 h)                                       | co godzinę       |
| wygaszanie voucherów po terminie                                          | codziennie 03:15 |
| SMS do managera, gdy zamówienie czeka > 5 min (poza demo)                 | co minutę        |
| demo: auto-kuchnia (45/60/90/120 s), auto-potwierdzanie rezerwacji (30 s) | co 5–10 s        |
| demo: reset danych                                                        | codziennie 04:00 |

## Bezpieczeństwo

Helmet w API, nagłówki bezpieczeństwa w serwerze SSR, CSP generowane przez Angulara (`autoCsp`, hashe skryptów), rate limiting (globalny + logowanie 5/15 min, sprawdzanie vouchera 5/15 min, 20 zamówień/IP/h), Turnstile na formularzach, argon2id, sesje w DB z rotacją ID, token CSRF (synchronizer) dla mutacji panelu, Zod na każdym wejściu, losowe identyfikatory ≥ 96 bitów, kody voucherów przechowywane jako HMAC-SHA256 z pieprzem.
