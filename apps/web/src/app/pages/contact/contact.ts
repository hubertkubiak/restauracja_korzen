import { Component, computed, effect, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatMinutes, getDaySchedule } from '@korzen/time';
import { Icon } from '@korzen/ui';
import { Analytics } from '../../core/analytics';
import { ContentStore } from '../../core/content';
import { LangService } from '../../core/i18n/i18n';
import { breadcrumbLd, restaurantLd } from '../../core/json-ld';
import { Seo } from '../../core/seo';

@Component({
  selector: 'k-contact-page',
  imports: [TranslocoPipe, Icon],
  template: `
    <div class="container page">
      <h1>{{ 'contact.title' | transloco }}</h1>
      @if (biz(); as b) {
        <div class="grid">
          <div class="card">
            <h2><k-icon name="pin" /> {{ 'contact.address' | transloco }}</h2>
            <address>
              <strong>{{ b.business.name }}</strong><br />{{ b.business.address.street }}<br />{{
                b.business.address.postcode
              }}
              {{ b.business.address.city }}
            </address>
            <h2><k-icon name="phone" /> {{ 'contact.phone' | transloco }}</h2>
            <p>
              <a
                [href]="'tel:' + b.business.phone.replaceAll(' ', '')"
                (click)="analytics.track('click_phone')"
                >{{ b.business.phone }}</a
              >
            </p>
            <h2><k-icon name="mail" /> {{ 'contact.email' | transloco }}</h2>
            <p>
              <a [href]="'mailto:' + b.business.email">{{ b.business.email }}</a>
            </p>
          </div>
          <div class="card">
            <h2><k-icon name="clock" /> {{ 'contact.hours' | transloco }}</h2>
            <table class="hours">
              <tbody>
                @for (row of hours(); track row.day) {
                  <tr>
                    <th scope="row">{{ row.label }}</th>
                    <td>{{ row.value }}</td>
                  </tr>
                }
              </tbody>
            </table>
            <p class="muted">{{ 'contact.kitchen' | transloco }}</p>
          </div>
        </div>
        <a
          class="map"
          [href]="mapsUrl()"
          target="_blank"
          rel="noopener"
          (click)="analytics.track('click_directions')"
        >
          <!-- Static schematic map (no Google scripts before consent) -->
          <svg viewBox="0 0 800 300" role="img" [attr.aria-label]="'contact.mapAlt' | transloco">
            <rect width="800" height="300" fill="#E3EBE4" />
            <path
              d="M0 120h800M0 230h800M180 0v300M520 0v300M660 0v300"
              stroke="#fff"
              stroke-width="22"
            />
            <path d="M0 60 800 180" stroke="#fff" stroke-width="12" />
            <rect x="560" y="20" width="80" height="80" rx="8" fill="#cfe0cf" />
            <rect x="200" y="140" width="290" height="70" rx="8" fill="#d7e5d6" />
            <circle cx="350" cy="120" r="18" fill="#9C4824" stroke="#fff" stroke-width="5" />
            <text
              x="380"
              y="106"
              font-family="Inter Variable, sans-serif"
              font-size="20"
              font-weight="700"
              fill="#1F3B2D"
            >
              Korzeń
            </text>
            <text
              x="540"
              y="262"
              font-family="Inter Variable, sans-serif"
              font-size="14"
              fill="#1F3B2D"
            >
              M Wierzbno
            </text>
          </svg>
          <span class="btn btn--sm btn--light map-btn"
            ><k-icon name="external" [size]="16" /> {{ 'contact.map' | transloco }}</span
          >
        </a>
        <div class="grid">
          <div class="card">
            <h2><k-icon name="accessibility" /> {{ 'contact.access' | transloco }}</h2>
            <p>{{ 'contact.accessText' | transloco }}</p>
          </div>
          <div class="card">
            <h2><k-icon name="bike" /> {{ 'contact.transport' | transloco }}</h2>
            <p>{{ 'contact.transportText' | transloco }}</p>
          </div>
        </div>
        <p class="muted small">
          {{ 'contact.company' | transloco }}: {{ b.business.name }}, NIP {{ b.business.nip }} —
          {{ 'footer.fictional' | transloco }}
        </p>
      }
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
    }
    .grid {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      margin-bottom: 16px;
    }
    h2 {
      font-size: 1.1rem;
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
    }
    address {
      font-style: normal;
      margin-bottom: 12px;
    }
    .hours {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    .hours th {
      text-align: left;
      font-weight: 500;
      padding: 4px 0;
    }
    .hours td {
      text-align: right;
    }
    .map {
      position: relative;
      display: block;
      border-radius: var(--radius-lg);
      overflow: hidden;
      margin-bottom: 16px;
      box-shadow: var(--shadow);
    }
    .map svg {
      display: block;
      width: 100%;
      height: auto;
    }
    .map-btn {
      position: absolute;
      right: 12px;
      bottom: 12px;
    }
    .small {
      font-size: 0.85rem;
    }
  `,
})
export class ContactPage {
  protected readonly lang = inject(LangService);
  protected readonly analytics = inject(Analytics);
  private readonly seo = inject(Seo);
  private readonly content = inject(ContentStore);
  protected readonly biz = this.content.business;
  protected readonly mapsUrl = computed(() => {
    const b = this.biz()?.business;
    return b ? `https://www.google.com/maps/search/?api=1&query=${b.geo.lat},${b.geo.lng}` : '#';
  });
  protected readonly hours = computed(() => {
    const b = this.biz();
    if (!b) return [];
    const days = this.lang.t('contact.days') as unknown as string[];
    return [1, 2, 3, 4, 5, 6, 7].map((day) => {
      const s = getDaySchedule(
        { weekly: b.hours.weekly, exceptions: [] },
        `2026-01-${String(4 + day).padStart(2, '0')}`,
      );
      return {
        day,
        label: days[day]!,
        value: s ? `${formatMinutes(s.open)}–${formatMinutes(s.close)}` : '—',
      };
    });
  });

  constructor() {
    void this.content.loadBusiness().catch(() => undefined);
    effect(() => {
      const b = this.biz();
      this.lang.lang();
      this.seo.set({
        title: this.lang.t('contact.title'),
        description: b
          ? `${b.business.address.street}, ${b.business.address.postcode} ${b.business.address.city} · ${b.business.phone}`
          : undefined,
        jsonLd: b
          ? [
              restaurantLd(b),
              breadcrumbLd([
                { name: 'Korzeń', path: this.lang.link('/') },
                { name: this.lang.t('contact.title'), path: this.lang.link('/kontakt') },
              ]),
            ]
          : [],
      });
    });
  }
}
