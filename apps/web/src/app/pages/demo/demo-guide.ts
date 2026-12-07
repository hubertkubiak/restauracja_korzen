import { Component, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon, MoneyPipe } from '@korzen/ui';
import { ContentStore } from '../../core/content';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';

const REPO_URL = 'https://github.com/hubertkubiak/restauracja_korzen';

/** /demo — guide for visitors: what to test, test data, logins, architecture (PL; content of docs/demo-guide.md). */
@Component({
  selector: 'k-demo-guide',
  imports: [RouterLink, Icon, MoneyPipe],
  template: `
    <div class="container page">
      <p class="eyebrow">Projekt portfolio</p>
      <h1>Jak przetestować demo</h1>
      <p class="lead">
        Korzeń to fikcyjna restauracja, ale system działa naprawdę: zamówienia z płatnością online,
        vouchery z PDF i QR, rezerwacje, panel kuchni na żywo, CMS i raporty. Wszystkie e-maile i
        SMS-y z demo trafiają do
        <a [routerLink]="lang.link('/demo/skrzynka')">Twojej skrzynki demo</a>, a nie do prawdziwych
        odbiorców.
      </p>

      <section class="steps">
        <article class="card">
          <h2><k-icon name="bag" /> 1. Złóż zamówienie</h2>
          <p>
            Dodaj dania w <a [routerLink]="lang.link('/zamow')">Zamów online</a>, wybierz napiwek i
            zapłać. Kod <code>WITAJ10</code> daje −10% (od 60 zł), <code>ROWER5</code> −5 zł,
            <code>WYGASLY</code> pokazuje błąd wygasłego kodu. Spróbuj dowozu pod kod
            <code>02-512</code> (strefa A) i <code>30-001</code> (poza strefą).
          </p>
        </article>
        <article class="card">
          <h2><k-icon name="clock" /> 2. Obserwuj status</h2>
          <p>
            Po płatności status zmienia się na żywo (SSE). Jeśli nikt nie zareaguje w panelu,
            „auto-kuchnia” przyjmie zamówienie po 45 s i poprowadzi je dalej.
          </p>
        </article>
        <article class="card">
          <h2><k-icon name="users" /> 3. Zostań kuchnią</h2>
          <p>
            Otwórz <a routerLink="/panel">panel</a> w drugiej karcie (najlepiej na tablecie) i
            zaakceptuj zamówienie zanim zrobi to bot.
          </p>
        </article>
        <article class="card">
          <h2><k-icon name="gift" /> 4. Kup lub użyj vouchera</h2>
          <p>
            Kup <a [routerLink]="lang.link('/vouchery')">voucher</a> z wysyłką zaplanowaną na
            później albo zapłać voucherem testowym w koszyku.
          </p>
        </article>
      </section>

      <section class="card">
        <h2>Dane testowe płatności</h2>
        @if (demo.value()?.stripeFake) {
          <p class="alert">
            Ta instancja działa w trybie <strong>STRIPE_FAKE</strong>: zamiast Stripe Checkout
            zobaczysz lokalną bramkę testową z przyciskami „sukces” / „odrzuć”.
          </p>
        }
        <ul>
          <li>
            Karta: <code>4242 4242 4242 4242</code>, dowolna przyszła data ważności, dowolny CVC.
          </li>
          <li>
            Karta odrzucona: <code>4000 0000 0000 0002</code>; karta wymagająca 3-D Secure:
            <code>4000 0025 0000 3155</code>.
          </li>
          <li>
            BLIK (tryb testowy Stripe): wpisz dowolny 6-cyfrowy kod; scenariusze błędów symuluje się
            wzorcami adresu e-mail opisanymi w
            <a
              href="https://docs.stripe.com/payments/blik/accept-a-payment#simulate-failures"
              target="_blank"
              rel="noopener"
              >dokumentacji Stripe</a
            >.
          </li>
          <li>
            Przelewy24: wybierz dowolny bank i na stronie przekierowania kliknij „Complete test
            payment” (lub „Fail test payment”).
          </li>
        </ul>
      </section>

      <section class="grid">
        <div class="card">
          <h2>Konta panelu</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">E-mail</th>
                <th scope="col">Rola</th>
              </tr>
            </thead>
            <tbody>
              @for (a of demo.value()?.staffAccounts ?? []; track a.email) {
                <tr>
                  <td>
                    <code>{{ a.email }}</code>
                  </td>
                  <td>{{ roles[a.role] ?? a.role }}</td>
                </tr>
              }
            </tbody>
          </table>
          <p>
            Hasło:
            <code>{{ demo.value()?.staffPassword ?? '(ustawione w DEMO_STAFF_PASSWORD)' }}</code>. W
            demo właściciel nie może zmieniać haseł ani usuwać kont.
          </p>
          <a class="btn btn--green btn--sm" routerLink="/panel">Otwórz panel</a>
        </div>
        <div class="card">
          <h2>Vouchery testowe</h2>
          <ul>
            @for (v of demo.value()?.testVouchers ?? []; track v.code) {
              <li>
                <code>{{ v.code }}</code> — saldo {{ v.balance | money
                }}{{ v.balance === 0 ? ' (wygasły)' : '' }}
              </li>
            }
          </ul>
          <p class="muted">Dane demo są resetowane codziennie o 4:00.</p>
        </div>
      </section>

      <section class="card">
        <h2>Architektura</h2>
        <div
          class="arch"
          role="img"
          aria-label="Schemat: przeglądarka łączy się z aplikacją Angular SSR, która proxy'uje API Express. API korzysta z PostgreSQL, Strapi CMS, Stripe oraz wysyła wiadomości."
        >
          <div class="box">Przeglądarka<br /><small>Angular (hydracja, SSE)</small></div>
          <span aria-hidden="true">→</span>
          <div class="box">web · Angular SSR<br /><small>Express, proxy /api</small></div>
          <span aria-hidden="true">→</span>
          <div class="box main">api · Express 5<br /><small>Zod, Prisma, cron</small></div>
          <span aria-hidden="true">→</span>
          <div class="col">
            <div class="box">PostgreSQL 16</div>
            <div class="box">Strapi v5 (CMS)</div>
            <div class="box">Stripe (BLIK, P24, karta)</div>
            <div class="box">E-mail / SMS → skrzynka demo</div>
          </div>
        </div>
        <p>
          Monorepo Nx + pnpm: wspólne kontrakty Zod (API ⇄ web), czysta logika domenowa (wycena,
          vouchery, maszyna stanów, pojemność rezerwacji) pokryta testami w 100%, testy integracyjne
          API na prawdziwej bazie, E2E w Playwright z axe.
        </p>
        <p>
          <a [href]="repoUrl" target="_blank" rel="noopener"
            ><k-icon name="external" [size]="16" /> Kod źródłowy</a
          >
          · Autor:
          @if (demo.value()?.authorUrl) {
            <a [href]="demo.value()!.authorUrl" target="_blank" rel="noopener">{{
              demo.value()?.authorName ?? 'autor'
            }}</a>
          } @else {
            {{ demo.value()?.authorName ?? '{{AUTHOR_NAME}}' }}
          }
        </p>
      </section>
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .lead {
      font-size: 1.1rem;
      max-width: 75ch;
    }
    .steps,
    .grid {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    }
    h2 {
      font-size: 1.2rem;
      display: flex;
      gap: 8px;
      align-items: center;
    }
    code {
      background: var(--c-cream-200);
      padding: 1px 6px;
      border-radius: 6px;
      font-size: 0.9em;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    th,
    td {
      text-align: left;
      padding: 6px 4px;
      border-bottom: 1px solid var(--c-line);
    }
    .arch {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin: 12px 0 16px;
    }
    .box {
      border: 2px solid var(--c-green);
      border-radius: var(--radius);
      padding: 10px 14px;
      background: #fff;
      font-weight: 600;
      text-align: center;
    }
    .box.main {
      background: var(--c-green);
      color: #fff;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
  `,
})
export class DemoGuidePage {
  protected readonly lang = inject(LangService);
  private readonly content = inject(ContentStore);
  protected readonly demo = resource({ loader: () => this.content.loadDemo() });
  protected readonly repoUrl = REPO_URL;
  protected readonly roles: Record<string, string> = {
    owner: 'Właściciel',
    manager: 'Manager',
    kitchen: 'Kuchnia',
    floor: 'Sala',
  };

  constructor() {
    inject(Seo).set({
      title: 'Jak przetestować demo',
      description:
        'Przewodnik po aplikacji demo restauracji Korzeń: dane testowe, konta panelu, architektura.',
    });
  }
}
