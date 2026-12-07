# Decyzje techniczne (ADR)

Krótkie zapisy decyzji podjętych w trakcie implementacji (spec §0: „najprostsze rozsądne rozwiązanie zgodne z duchem dokumentu”).

## ADR-001 · Nx w trybie „package-based” + aliasy TS

Projekty to pakiety pnpm z własnymi skryptami (`lint`, `test`, `build`), Nx orkiestruje i cache’uje (`nx run-many`). Biblioteki są importowane ze źródeł TS (aliasy `@korzen/*` w `tsconfig.base.json` + zależności `workspace:*` dla Angulara). Brak osobnego kroku budowania bibliotek = prostsze DX.

## ADR-002 · `date-fns` + `@date-fns/tz`

Spec pozwala na `date-fns-tz` lub Temporal. Wybrano oficjalny `@date-fns/tz` (TZDate) — następca `date-fns-tz` dla date-fns v4. Cała logika stref w `libs/shared/time`.

## ADR-003 · Strapi poza workspace pnpm

Strapi v5 ma dużo zależności i własne oczekiwania co do `node_modules`. `apps/cms` ma własny `package-lock.json` i instalację `npm` (`pnpm cms:install`), jest wyłączony z `pnpm-workspace.yaml`. Skrypt `apps/cms/scripts/strapi.cjs` ładuje wspólny `.env` (zmienna `ENV_PATH`).

## ADR-004 · Wbudowany seed treści jako fallback CMS

Gdy `STRAPI_READ_TOKEN` jest pusty, API używa `SeedContentSource` (te same dane, z których powstaje seed Strapi). Dzięki temu CI, E2E i szybki start nie wymagają uruchomionego Strapi, a dane demo mają jedno źródło (`apps/api/src/content/seed`).

## ADR-005 · Status `payment_failed`

Diagram ze spec (§6.7) zna `expired`. Dla zdarzenia `checkout.session.async_payment_failed` dodano terminalny status `payment_failed` (czytelniejszy dla gościa i raportów). Blokada vouchera jest zwalniana tak samo jak przy `expired`.

## ADR-006 · Jedna linia w Stripe Checkout

Zgodnie z §11: Checkout dostaje jedną pozycję „Korzeń — zamówienie K-0042” na kwotę `amountToPay` liczoną po stronie serwera. Rabaty, voucher i napiwek są rozliczone w naszym systemie. Nowa wersja Stripe API używa pola `allowed_payment_method_types` (zamiast `payment_method_types`).

## ADR-007 · `STRIPE_FAKE` także bez klucza

Poza CI tryb fake włącza się automatycznie, gdy nie ustawiono poprawnego `sk_test_…`, żeby publiczne demo nigdy nie było „zepsute”. Fake gateway podpisuje zdarzenia prawdziwym mechanizmem Stripe (`generateTestHeaderString`) i przepuszcza je przez ten sam handler webhooków.

## ADR-008 · CSRF: synchronizer token zamiast `csrf-csrf`

Sesje są przechowywane w bazie, więc token CSRF trzymamy w rekordzie sesji i porównujemy z nagłówkiem `x-csrf-token` (timing-safe). To silniejsze niż double-submit cookie i nie wymaga dodatkowej biblioteki.

## ADR-009 · Bez 2FA w panelu (v1)

Świadomy wybór dla demo (spec §8). Następny krok: TOTP (RFC 6238) dla ról Właściciel/Manager + kody zapasowe.

## ADR-010 · Transloco z tłumaczeniami w bundlu, prefiks `/en`

Słowniki PL/EN są małe, więc są wkompilowane (brak żądań HTTP w SSR). Ścieżki są wspólne (`/menu`, `/en/menu`). Panel obsługi jest tylko po polsku.

## ADR-011 · Formularze reaktywne

Angular 22 oferuje Signal Forms, ale wybrano sprawdzone Reactive Forms (pełna kontrola nad `aria-invalid`/`aria-describedby`). Stan aplikacji — sygnały.

## ADR-012 · Grafiki zamiast zdjęć

Zamiast zdjęć stockowych: ilustracja SVG w hero i generowane gradienty dla dań (`DishArt`) — zero zapytań, zero problemów z licencją i osobami na zdjęciach. `NgOptimizedImage` zostanie użyty, gdy restauracja doda zdjęcia w CMS.

## ADR-013 · Kontrast palety

`#C4623A` (terakota) ma 3,6:1 na kremowym tle — za mało dla tekstu. Używamy go dekoracyjnie, a do tekstu i przycisków ciemniejszego `#9C4824` (5,6:1 na kremie, 6,2:1 z białym). Szablon vouchera „Urodziny” również korzysta z ciemniejszego odcienia. Axe w E2E pilnuje zero naruszeń `serious`/`critical`.

## ADR-014 · `pnpm run setup` zamiast `pnpm setup`

`pnpm setup` to wbudowana komenda pnpm (konfiguruje PATH w profilu powłoki), więc skrypt projektu trzeba wywołać jako `pnpm run setup`.

## ADR-015 · Port Postgresa konfigurowalny

Kontener Postgresa wystawia domyślnie port **5433** (`${POSTGRES_PORT:-5433}` w `docker-compose.yml`, wartości w `.env.example`). Na wielu maszynach (szczególnie Windows) 5432 zajmuje lokalnie zainstalowany Postgres — połączenia z `localhost` trafiałyby wtedy do niego i kończyły się błędem `P1000`. Wewnątrz sieci kontenerów (CI, `docker-compose.prod.yml`) baza nadal działa na 5432.

## ADR-016 · Jedna instancja API

SSE i event bus są w pamięci procesu. Do skalowania poziomego: Redis pub/sub dla `EventBus` + sticky sessions dla SSE. Zadania cykliczne już teraz są bezpieczne przy wielu instancjach (advisory locks).

---

## Czego wymagałoby prawdziwe wdrożenie

- **Fiskalizacja** — sprzedaż gastronomiczna wymaga kasy fiskalnej; zamówienia online trzeba nabijać na kasę (dziś flaga „Nabite na kasę”) albo zintegrować POS / kasę online.
- **VAT od voucherów** — voucher na „wszystko” to bon różnego przeznaczenia (MPV): VAT rozlicza się w chwili realizacji, nie sprzedaży; raporty muszą to rozróżniać.
- **Faktury w KSeF** — obowiązkowe e-faktury dla firm; checkbox „Chcę fakturę” zbiera dane, wystawienie wymaga integracji z systemem księgowym/KSeF.
- **RODO** — umowy powierzenia z dostawcami (Stripe, hosting, e-mail, SMS), rejestr czynności, retencja danych, obsługa żądań osób.
- **Regulamin i polityki** — tu są wzorcowe; przed startem musi je zweryfikować prawnik.
- **Dostępność (EAA)** — Europejski Akt o Dostępności obejmuje e-commerce od 28.06.2025; mikroprzedsiębiorstwa są częściowo zwolnione, ale WCAG 2.1 AA warto utrzymać niezależnie od wielkości firmy.
- **Alergeny** — informacja przy daniach musi być aktualna przy każdej zmianie receptury (odpowiedzialność restauracji, CMS to ułatwia).

## Następne kroki (poza zakresem v1)

- Integracja z POS / kasą fiskalną i KSeF.
- Płatne bilety na wydarzenia (Checkout z limitem miejsc).
- PWA z powiadomieniami push o statusie zamówienia.
- Konta klientów, historia zamówień, program lojalnościowy.
- 2FA w panelu, tryb ciemny.
- Integracje z Pyszne.pl / Glovo / Wolt (jedna tablica kuchni dla wszystkich kanałów).
- Geokodowanie adresów i strefy jako wielokąty na mapie zamiast prefiksów kodów.
- Implementacja `SmsSender` dla SMSAPI i `MailTransport` dla Resend (interfejsy gotowe).
