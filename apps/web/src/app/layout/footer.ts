import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatMinutes, getDaySchedule } from '@korzen/time';
import { Logo } from '@korzen/ui';
import { ContentStore } from '../core/content';
import { LangService } from '../core/i18n/i18n';

@Component({
  selector: 'k-footer',
  imports: [RouterLink, TranslocoPipe, Logo],
  template: `
    <footer class="footer">
      <div class="container grid">
        <div>
          <k-logo color="#F6F1E7" />
          <p class="tag">{{ 'footer.tagline' | transloco }}</p>
          @if (biz(); as b) {
            <address>
              {{ b.business.address.street }}<br />{{ b.business.address.postcode }}
              {{ b.business.address.city }}<br />
              <a [href]="'tel:' + b.business.phone.replaceAll(' ', '')">{{
                b.business.phone
              }}</a><br />
              <a [href]="'mailto:' + b.business.email">{{ b.business.email }}</a>
            </address>
          }
        </div>
        <div>
          <h2>{{ 'footer.hours' | transloco }}</h2>
          <ul class="hours">
            @for (row of hours(); track row.day) {
              <li>
                <span>{{ row.label }}</span
                ><span>{{ row.value }}</span>
              </li>
            }
          </ul>
        </div>
        <div>
          <h2>{{ 'footer.links' | transloco }}</h2>
          <ul>
            <li>
              <a [routerLink]="lang.link('/menu')">{{ 'nav.menu' | transloco }}</a>
            </li>
            <li>
              <a [routerLink]="lang.link('/zamow')">{{ 'nav.order' | transloco }}</a>
            </li>
            <li>
              <a [routerLink]="lang.link('/rezerwacja')">{{ 'nav.reserve' | transloco }}</a>
            </li>
            <li>
              <a [routerLink]="lang.link('/vouchery')">{{ 'nav.vouchers' | transloco }}</a>
            </li>
            <li>
              <a [routerLink]="lang.link('/vouchery/sprawdz')">{{
                'vouchers.check' | transloco
              }}</a>
            </li>
            <li>
              <a [routerLink]="lang.link('/demo')">{{ 'demo.how' | transloco }}</a>
            </li>
          </ul>
        </div>
        <div>
          <h2>{{ 'footer.legal' | transloco }}</h2>
          <ul>
            <li>
              <a [routerLink]="lang.link('/regulamin')">{{ 'common.termsLink' | transloco }}</a>
            </li>
            <li>
              <a [routerLink]="lang.link('/polityka-prywatnosci')">{{
                'common.privacy' | transloco
              }}</a>
            </li>
            <li>
              <a [routerLink]="lang.link('/cookies')">{{ 'common.cookies' | transloco }}</a>
            </li>
          </ul>
          @if (biz(); as b) {
            <p class="small">NIP {{ b.business.nip }}</p>
          }
          <p class="small">{{ 'footer.fictional' | transloco }}</p>
        </div>
      </div>
    </footer>
  `,
  styles: `
    .footer {
      background: var(--c-green);
      color: var(--c-cream);
      padding: 48px 0 96px;
      margin-top: 48px;
    }
    .grid {
      display: grid;
      gap: 32px;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    }
    h2 {
      color: var(--c-cream);
      font-size: 1.1rem;
      font-family: var(--font-sans);
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    a {
      color: var(--c-cream);
    }
    a:hover {
      color: #fff;
    }
    ul {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 6px;
    }
    .hours li {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-variant-numeric: tabular-nums;
    }
    address {
      font-style: normal;
      line-height: 1.8;
    }
    .tag {
      font-family: var(--font-serif);
      font-size: 1.1rem;
      margin-top: 12px;
    }
    .small {
      font-size: 0.85rem;
      opacity: 0.85;
      margin: 8px 0 0;
    }
    @media (min-width: 980px) {
      .footer {
        padding-bottom: 48px;
      }
    }
  `,
})
export class Footer {
  protected readonly lang = inject(LangService);
  private readonly content = inject(ContentStore);
  protected readonly biz = this.content.business;
  protected readonly hours = computed(() => {
    const b = this.biz();
    if (!b) return [];
    const names =
      this.lang.lang() === 'pl'
        ? ['pn', 'wt', 'śr', 'czw', 'pt', 'sob', 'nd']
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    // Use a reference week (no "now" needed) to show regular weekly hours.
    return [1, 2, 3, 4, 5, 6, 7].map((day) => {
      const s = getDaySchedule(
        { weekly: b.hours.weekly, exceptions: [] },
        `2026-01-${String(4 + day).padStart(2, '0')}`,
      );
      return {
        day,
        label: names[day - 1]!,
        value: s ? `${formatMinutes(s.open)}–${formatMinutes(s.close)}` : '—',
      };
    });
  });
}
