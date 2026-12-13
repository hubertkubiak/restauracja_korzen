# Wdrożenie

Aplikacja składa się z trzech obrazów Docker i bazy PostgreSQL 16. Rekomendowany hosting w UE: **Hetzner (Falkenstein/Helsinki) + Coolify** albo Fly.io (region `waw`/`ams`) / Render (Frankfurt).

| Obraz | Dockerfile              | Port | Opis                                                                                 |
| ----- | ----------------------- | ---- | ------------------------------------------------------------------------------------ |
| `web` | `docker/web.Dockerfile` | 4000 | Angular SSR; proxy `/api` → `API_INTERNAL_URL`, `robots.txt`, `sitemap.xml`          |
| `api` | `docker/api.Dockerfile` | 3000 | Express 5; przy starcie `prisma migrate deploy`; zadania cykliczne (jedna instancja) |
| `cms` | `docker/cms.Dockerfile` | 1337 | Strapi v5 (osobna baza `korzen_cms`)                                                 |

## Szybki start na jednym serwerze

```bash
cp .env.example .env            # uzupełnij sekrety (patrz niżej)
export POSTGRES_PASSWORD=…      # silne hasło
docker compose -f docker-compose.prod.yml up -d --build
```

Przed `web` postaw reverse proxy z TLS (Caddy / Traefik w Coolify). Publicznie wystawiasz **tylko** `web` (4000) i — jeśli redakcja ma pracować zdalnie — `cms` (1337, najlepiej pod osobną subdomeną). API jest dostępne wyłącznie przez proxy `web` (`/api`), dzięki czemu ciasteczka sesji są first-party i nie potrzeba CORS.

## Render.com

Plik [`render.yaml`](../render.yaml) (Blueprint) opisuje całość: `korzen-web` (publiczny), `korzen-api` (usługa prywatna) i bazę `korzen-db`, wszystko we Frankfurcie.

1. W panelu Rendera: _New → Blueprint_ → wskaż to repozytorium i gałąź `main`.
2. Sprawdź listę usług i koszt, zatwierdź _Apply_. Sekrety Render wygeneruje sam.
3. API przy pierwszym starcie wykona migracje i wypełni pustą bazę danymi demo. Strona działa pod adresem usługi `korzen-web`.

Koszt (grudzień 2026): ok. **20 USD/mies.** (dwie usługi po 7 USD + baza 6 USD). Plan darmowy nie wystarczy: darmowe usługi nie przyjmują ruchu z sieci prywatnej, a darmowa baza wygasa po 30 dniach.

- **Każdy push na `main` uruchamia deploy.** Aby czekać na zielone CI, dodaj obu usługom `autoDeployTrigger: checksPass`.
- **Własna domena:** podepnij ją do `korzen-web`, a w `render.yaml` zastąp `fromService` przy `PUBLIC_WEB_URL` (w obu usługach) wartością `value: https://twoja-domena`. SSR odpowiada tylko na host z `PUBLIC_WEB_URL`; kilka domen podaj po przecinku w `NG_ALLOWED_HOSTS`.
- **Stripe:** dodaj w panelu `STRIPE_SECRET_KEY` i podmień `STRIPE_WEBHOOK_SECRET` w `korzen-api` (patrz niżej). Bez klucza działa `STRIPE_FAKE`.
- **CMS:** Blueprint go nie obejmuje, API korzysta z wbudowanego seeda treści. Strapi wymagałby osobnej usługi z dyskiem na pliki i drugiej bazy.

## Sekrety (`.env`)

| Zmienna                                                                                                 | Jak wygenerować                                                                                                         |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`, `VOUCHER_PEPPER`                                                                      | `openssl rand -base64 48` — **`VOUCHER_PEPPER` nie zmieniaj po starcie** (unieważni kody voucherów)                     |
| `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `ENCRYPTION_KEY` | sekrety Strapi, `openssl rand -base64 32` (APP_KEYS: cztery wartości po przecinku)                                      |
| `STRAPI_READ_TOKEN`, `STRAPI_AVAILABILITY_TOKEN`                                                        | wypisywane w logu CMS przy pierwszym starcie (bootstrap tworzy je automatycznie) — skopiuj do `.env` i zrestartuj `api` |
| `STRAPI_WEBHOOK_SECRET`                                                                                 | dowolny losowy ciąg; ten sam w webhooku Strapi                                                                          |
| `DEMO_STAFF_PASSWORD`                                                                                   | hasło kont demo panelu i edytora CMS                                                                                    |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`                                                            | panel Cloudflare → Turnstile                                                                                            |

## Stripe (tryb testowy)

1. Konto Stripe w walucie **PLN**. W _Settings → Payment methods_ włącz **Cards**, **BLIK** i **Przelewy24** (Apple Pay / Google Pay działają automatycznie w ramach kart).
2. Klucz `sk_test_…` → `STRIPE_SECRET_KEY`, ustaw `STRIPE_FAKE=false`.
3. _Developers → Webhooks_: endpoint `https://twoja-domena/api/v1/webhooks/stripe`, zdarzenia:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. Sekret `whsec_…` → `STRIPE_WEBHOOK_SECRET`.
4. Lokalnie zamiast publicznego endpointu: `docker compose --profile stripe up -d stripe-cli` (forward na `localhost:3000`), a `whsec_…` weź z logu kontenera.

Bez klucza Stripe API automatycznie przechodzi w tryb `STRIPE_FAKE` (lokalna bramka `/__fake-checkout`) — demo zawsze działa.

## CMS (Strapi)

1. Pierwszy start: `docker compose … logs cms` → skopiuj `STRAPI_READ_TOKEN` i `STRAPI_AVAILABILITY_TOKEN` do `.env`.
2. Wypełnij treści: `pnpm seed:cms` (lokalnie, z dostępem do bazy CMS) — eksportuje seed z API do `apps/cms/data/seed.json` i zapisuje go w Strapi (PL + EN).
3. _Settings → Webhooks_: URL `http://api:3000/api/v1/webhooks/cms`, nagłówek `x-webhook-secret: <STRAPI_WEBHOOK_SECRET>`, zdarzenia _Entry: create/update/delete/publish/unpublish_. Dzięki temu zmiany są widoczne od razu (bez czekania na 60 s cache).
4. Konto redaktora: `cms@demo.korzen.test` (rola Editor, hasło = `DEMO_STAFF_PASSWORD`).

Bez `STRAPI_READ_TOKEN` API korzysta z wbudowanego seeda treści (przydatne w CI i przy szybkim starcie).

## Skalowanie i niezawodność

- `api` uruchamiaj w **jednej instancji** (SSE i event bus w pamięci). Zadania cykliczne i tak są chronione `pg_advisory_xact_lock`, więc przypadkowa druga instancja nie zdubluje zadań — ale nie dostanie zdarzeń SSE. Skalowanie poziome = Redis pub/sub (patrz `docs/decisions.md`).
- Graceful shutdown: SIGTERM zamyka strumienie SSE, serwer HTTP i pulę bazy.
- Kopie zapasowe: `pg_dump` obu baz (`korzen`, `korzen_cms`) + wolumen `cms-uploads`.
- Monitoring: `SENTRY_DSN` (opcjonalnie), healthcheck `GET /api/v1/health` (sprawdza bazę).

## Weryfikacja

- `docker/api.Dockerfile` i `docker/web.Dockerfile` zostały zbudowane i uruchomione lokalnie (health OK, SSR OK).
- `docker/cms.Dockerfile` — Strapi zweryfikowano lokalnie przez `strapi develop` + seed; sam obraz produkcyjny nie był budowany w ramach tej iteracji.
