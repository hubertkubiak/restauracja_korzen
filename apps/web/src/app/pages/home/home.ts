import { Component, effect, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon, MoneyPipe } from '@korzen/ui';
import { Api } from '../../core/api';
import { ContentStore } from '../../core/content';
import { LangService } from '../../core/i18n/i18n';
import { eventLd, restaurantLd } from '../../core/json-ld';
import { Seo } from '../../core/seo';
import { DishCard } from '../../components/dish-card';
import { HeroArt } from '../../components/hero-art';

@Component({
  selector: 'k-home',
  imports: [RouterLink, TranslocoPipe, MoneyPipe, Icon, DishCard, HeroArt],
  template: `
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <p class="eyebrow">Korzeń — kuchnia roślinna</p>
          <h1>{{ 'home.title' | transloco }}</h1>
          <p class="slogan">
            {{ home.value()?.business?.tagline?.[lang.lang()] ?? ('footer.tagline' | transloco) }}
          </p>
          <p class="lead">{{ 'home.lead' | transloco }}</p>
          <div class="ctas">
            <a class="btn btn--lg" [routerLink]="lang.link('/zamow')"
              ><k-icon name="bag" />{{ 'home.ctaOrder' | transloco }}</a
            >
            <a class="btn btn--lg btn--green" [routerLink]="lang.link('/rezerwacja')"
              ><k-icon name="calendar" />{{ 'home.ctaReserve' | transloco }}</a
            >
            <a class="btn btn--lg btn--ghost" [routerLink]="lang.link('/vouchery')"
              ><k-icon name="gift" />{{ 'home.ctaVoucher' | transloco }}</a
            >
          </div>
        </div>
        <k-hero-art />
      </div>
    </section>

    <section class="container highlights">
      @if (home.value()?.lunchToday; as lunch) {
        <article class="card lunch">
          <p class="eyebrow">{{ 'home.lunchTitle' | transloco }}</p>
          <h2>{{ lunch.soup[lang.lang()] }} + {{ lunch.main[lang.lang()] }}</h2>
          <p class="muted">
            {{ 'home.lunchHours' | transloco }} ·
            <span class="price">{{ lunch.price | money: lang.lang() }}</span>
          </p>
          <a class="btn btn--sm" [routerLink]="lang.link('/zamow')">{{
            'home.lunchOrder' | transloco
          }}</a>
        </article>
      }
      @if (home.value()?.nextEvent; as ev) {
        <article class="card event">
          <p class="eyebrow">{{ 'home.eventTitle' | transloco }}</p>
          <h2>{{ ev.title[lang.lang()] }}</h2>
          <p class="muted">
            {{ dateLabel(ev.date) }} ·
            <span class="price">{{ ev.price | money: lang.lang() }}</span>
          </p>
          <a class="btn btn--sm btn--green" [routerLink]="lang.link('/wydarzenia')">{{
            'home.eventMore' | transloco
          }}</a>
        </article>
      }
    </section>

    <section class="section container" aria-labelledby="featured-h">
      <div class="section-head">
        <div>
          <h2 id="featured-h">{{ 'home.featured' | transloco }}</h2>
          <p class="muted">{{ 'home.featuredLead' | transloco }}</p>
        </div>
        <a [routerLink]="lang.link('/menu')">{{ 'home.fullMenu' | transloco }} →</a>
      </div>
      <div class="dishes">
        @for (item of home.value()?.featured ?? []; track item.id) {
          <k-dish-card [item]="item" />
        }
      </div>
    </section>

    @defer (on viewport) {
      <section class="pillars">
        <div class="container pillar-grid">
          @for (p of pillars(); track $index) {
            <div class="pillar">
              <k-icon [name]="pillarIcons[$index]!" [size]="28" /><span>{{ p }}</span>
            </div>
          }
        </div>
      </section>
      <section class="section container" aria-labelledby="suppliers-h">
        <h2 id="suppliers-h">{{ 'home.suppliers' | transloco }}</h2>
        <p class="muted">{{ 'home.suppliersLead' | transloco }}</p>
        <ul class="suppliers">
          @for (s of home.value()?.suppliers ?? []; track s.name) {
            <li class="card">
              <strong>{{ s.name }}</strong
              ><span class="muted">{{ s.place }}</span
              ><span>{{ s.what[lang.lang()] }}</span>
            </li>
          }
        </ul>
      </section>
    } @placeholder {
      <div style="min-height: 400px"></div>
    }
  `,
  styles: `
    .hero {
      padding: 40px 0 24px;
    }
    .hero-grid {
      display: grid;
      gap: 32px;
      align-items: center;
      grid-template-columns: 1fr;
    }
    @media (min-width: 900px) {
      .hero-grid {
        grid-template-columns: 1.05fr 1fr;
      }
    }
    .slogan {
      font-family: var(--font-serif);
      font-size: 1.35rem;
      color: var(--c-terracotta-700);
    }
    .lead {
      font-size: 1.1rem;
      max-width: 54ch;
    }
    .ctas {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 24px;
    }
    .highlights {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    }
    .highlights h2 {
      font-size: 1.4rem;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .dishes {
      display: grid;
      gap: 20px;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    }
    .pillars {
      background: var(--c-green);
      color: var(--c-cream);
      padding: 32px 0;
    }
    .pillar-grid {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }
    .pillar {
      display: flex;
      align-items: center;
      gap: 12px;
      font-family: var(--font-serif);
      font-size: 1.25rem;
    }
    .suppliers {
      list-style: none;
      padding: 0;
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    }
    .suppliers li {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 16px 18px;
    }
  `,
})
export class HomePage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);
  private readonly content = inject(ContentStore);
  protected readonly home = resource({ loader: () => this.api.home() });
  protected readonly pillarIcons = ['sprout', 'leaf', 'calendar'] as const;
  protected pillars(): string[] {
    return this.lang.t('home.pillars') as unknown as string[];
  }

  constructor() {
    effect(() => {
      const lang = this.lang.lang();
      const biz = this.content.business();
      const ev = this.home.value()?.nextEvent;
      this.seo.set({
        title: this.lang.t('home.title'),
        description: this.lang.t('home.lead'),
        jsonLd: biz ? [restaurantLd(biz), ...(ev ? [eventLd(ev, biz, lang)] : [])] : [],
      });
    });
  }

  protected dateLabel(iso: string): string {
    return new Intl.DateTimeFormat(this.lang.lang() === 'pl' ? 'pl-PL' : 'en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }
}
