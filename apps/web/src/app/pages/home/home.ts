import { Component, computed, effect, inject, resource } from '@angular/core';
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
import { todayText } from '../../layout/today';

@Component({
  selector: 'k-home',
  imports: [RouterLink, TranslocoPipe, MoneyPipe, Icon, DishCard, HeroArt],
  template: `
    <section class="hero" aria-labelledby="hero-h">
      <div class="container hero-grid">
        <div class="hero-copy">
          <p class="hero-eyebrow">{{ 'home.heroEyebrow' | transloco }}</p>
          <h1 id="hero-h" class="display">
            {{ 'home.heroLine1' | transloco }}
            <span class="accent">{{ 'home.heroLine2' | transloco }}</span>
          </h1>
          <p class="lead">{{ 'home.heroLead' | transloco }}</p>
          <div class="ctas">
            <a class="btn btn--lg" [routerLink]="lang.link('/zamow')"
              ><k-icon name="bag" />{{ 'home.ctaOrder' | transloco }}</a
            >
            <a class="btn btn--lg btn--light" [routerLink]="lang.link('/rezerwacja')"
              ><k-icon name="calendar" />{{ 'home.ctaReserve' | transloco }}</a
            >
            <a class="btn btn--lg btn--outline-light" [routerLink]="lang.link('/vouchery')"
              ><k-icon name="gift" />{{ 'home.ctaVoucher' | transloco }}</a
            >
          </div>
          <ul class="facts">
            @if (today(); as t) {
              <li [class.open]="t.open">
                <k-icon name="clock" [size]="18" />{{ t.key | transloco: t.params }}
              </li>
            }
            <li><k-icon name="pin" [size]="18" />{{ 'home.address' | transloco }}</li>
          </ul>
        </div>
        <k-hero-art class="hero-art" />
      </div>
    </section>

    <div class="marquee" aria-hidden="true">
      <div class="track">
        @for (_ of [0, 1]; track $index) {
          @for (w of marquee(); track $index) {
            <span>{{ w }}</span><span class="dot">✦</span>
          }
        }
      </div>
    </div>

    @if (home.value()?.lunchToday || home.value()?.nextEvent) {
      <section class="container section today" aria-labelledby="today-h">
        <h2 id="today-h" class="section-title">
          <span class="num">01</span>{{ 'home.todayTitle' | transloco }}
        </h2>
        <div class="bento">
          @if (home.value()?.lunchToday; as lunch) {
            <article class="tile tile--lunch">
              <p class="tile-label">
                {{ 'home.lunchTitle' | transloco }} ·
                <span class="price">{{ lunch.price | money: lang.lang() }}</span>
              </p>
              <h3 class="display">
                {{ lunch.soup[lang.lang()] }}<br /><span class="plus">+</span>
                {{ lunch.main[lang.lang()] }}
              </h3>
              <p class="muted">{{ 'home.lunchHours' | transloco }}</p>
              <a class="btn btn--green" [routerLink]="lang.link('/zamow')"
                >{{ 'home.lunchOrder' | transloco }} →</a
              >
            </article>
          }
          @if (home.value()?.nextEvent; as ev) {
            <article class="tile tile--event">
              <p class="tile-label">{{ 'home.eventTitle' | transloco }}</p>
              <p class="date">{{ dateLabel(ev.date) }}</p>
              <h3 class="display">{{ ev.title[lang.lang()] }}</h3>
              <p class="ev-desc">{{ ev.description[lang.lang()] }}</p>
              <a class="btn btn--light" [routerLink]="lang.link('/wydarzenia')"
                >{{ 'home.eventMore' | transloco }} · {{ ev.price | money: lang.lang() }}</a
              >
            </article>
          }
        </div>
      </section>
    }

    <section class="section container" aria-labelledby="featured-h">
      <div class="section-head">
        <h2 id="featured-h" class="section-title">
          <span class="num">02</span>{{ 'home.featured' | transloco }}
        </h2>
        <a class="link-arrow" [routerLink]="lang.link('/menu')"
          >{{ 'home.fullMenu' | transloco }} <span aria-hidden="true">→</span></a
        >
      </div>
      <div class="dishes">
        @for (item of (home.value()?.featured ?? []).slice(0, 5); track item.id; let i = $index) {
          <k-dish-card [item]="item" [class.feature]="i === 0" />
        }
      </div>
    </section>

    @defer (on viewport) {
      <section class="story" aria-labelledby="story-h">
        <div class="container story-grid">
          <div>
            <p class="hero-eyebrow">03 · {{ 'nav.about' | transloco }}</p>
            <h2 id="story-h" class="display">{{ 'home.storyTitle' | transloco }}</h2>
            <p class="story-text">{{ 'home.storyText' | transloco }}</p>
            <a class="btn btn--light" [routerLink]="lang.link('/o-nas')"
              >{{ 'home.storyMore' | transloco }} →</a
            >
          </div>
          <dl class="stats">
            <div>
              <dt>{{ 'home.statSeats' | transloco }}</dt>
              <dd class="display">{{ seats() }}</dd>
            </div>
            <div>
              <dt>{{ 'home.statPlant' | transloco }}</dt>
              <dd class="display">100%</dd>
            </div>
            <div>
              <dt>{{ 'home.statSuppliers' | transloco }}</dt>
              <dd class="display">{{ home.value()?.suppliers?.length ?? 6 }}</dd>
            </div>
          </dl>
        </div>
      </section>
      <section class="section container" aria-labelledby="suppliers-h">
        <h2 id="suppliers-h" class="section-title">
          <span class="num">04</span>{{ 'home.suppliers' | transloco }}
        </h2>
        <p class="muted lead-sm">{{ 'home.suppliersLead' | transloco }}</p>
        <ol class="suppliers">
          @for (s of home.value()?.suppliers ?? []; track s.name; let i = $index) {
            <li>
              <span class="idx">{{ (i + 1).toString().padStart(2, '0') }}</span>
              <strong>{{ s.name }}</strong>
              <span class="what">{{ s.what[lang.lang()] }}</span>
              <span class="place">{{ s.place }}</span>
            </li>
          }
        </ol>
      </section>
    } @placeholder {
      <div style="min-height: 600px"></div>
    }
  `,
  styles: `
    .hero {
      background: var(--c-green);
      color: var(--c-cream);
      border-radius: 0 0 var(--radius-xl) var(--radius-xl);
      padding: clamp(40px, 7vw, 96px) 0 clamp(48px, 7vw, 88px);
      overflow: hidden;
    }
    .hero-grid {
      display: grid;
      gap: 32px;
      align-items: center;
      grid-template-columns: 1fr;
    }
    @media (min-width: 960px) {
      .hero-grid {
        grid-template-columns: 1.15fr 0.85fr;
      }
    }
    .hero-eyebrow {
      font-size: 0.8rem;
      font-weight: 600;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--c-terracotta-300);
      margin: 0 0 20px;
    }
    h1 {
      color: var(--c-cream);
      font-size: clamp(3rem, 8vw, 6.2rem);
      margin: 0 0 24px;
    }
    h1 .accent {
      display: block;
      font-style: italic;
      font-weight: 400;
      color: var(--c-terracotta-300);
    }
    .lead {
      font-size: clamp(1.05rem, 1.6vw, 1.25rem);
      max-width: 52ch;
      color: rgb(246 241 231 / 88%);
    }
    .ctas {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin: 32px 0 28px;
    }
    .btn--outline-light {
      background: transparent;
      color: var(--c-cream);
      border-color: rgb(246 241 231 / 55%);
    }
    .btn--outline-light:hover {
      background: var(--c-cream);
      color: var(--c-green);
    }
    .facts {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 10px 24px;
      padding: 0;
      margin: 0;
      font-size: 0.95rem;
      color: rgb(246 241 231 / 85%);
    }
    .facts li {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .facts li.open {
      color: #b9dcc0;
    }
    .hero-art {
      max-width: 560px;
      justify-self: center;
      width: 100%;
    }

    .marquee {
      overflow: hidden;
      background: var(--c-terracotta-700);
      color: #fff;
      padding: 16px 0;
      margin-top: -1px;
      transform: rotate(-1.2deg) scale(1.02);
      margin-block: 28px 8px;
    }
    .track {
      display: flex;
      gap: 28px;
      width: max-content;
      animation: scroll 38s linear infinite;
      font-family: var(--font-serif);
      font-size: clamp(1.2rem, 2.4vw, 1.7rem);
      font-style: italic;
      white-space: nowrap;
    }
    .dot {
      font-style: normal;
      opacity: 0.7;
    }
    @keyframes scroll {
      to {
        transform: translateX(-50%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .track {
        animation: none;
      }
    }

    .bento {
      display: grid;
      gap: 16px;
      grid-template-columns: 1fr;
    }
    @media (min-width: 860px) {
      .bento {
        grid-template-columns: 1fr 1fr;
      }
    }
    .tile {
      border-radius: var(--radius-xl);
      padding: clamp(24px, 4vw, 44px);
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-height: 320px;
    }
    .tile h3 {
      font-size: clamp(1.5rem, 2.4vw, 2rem);
      margin: 0;
    }
    .tile .btn {
      align-self: flex-start;
      margin-top: auto;
    }
    .tile-label {
      font-size: 0.8rem;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      margin: 0;
    }
    .tile--lunch {
      background: var(--c-paper);
      box-shadow: var(--shadow);
    }
    .tile--lunch .tile-label {
      color: var(--c-terracotta-700);
    }
    .plus {
      color: var(--c-terracotta-700);
      font-style: italic;
    }
    .tile--event {
      background: var(--c-ink);
      color: var(--c-cream);
    }
    .tile--event h3 {
      color: var(--c-cream);
    }
    .tile--event .tile-label,
    .tile--event .date {
      color: var(--c-terracotta-300);
    }
    .date {
      margin: 0;
      font-weight: 600;
    }
    .ev-desc {
      color: rgb(246 241 231 / 80%);
    }

    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 16px;
      flex-wrap: wrap;
    }
    .link-arrow {
      font-weight: 600;
      text-decoration: none;
      color: var(--c-green);
      border-bottom: 2px solid var(--c-terracotta);
      padding-bottom: 2px;
    }
    .dishes {
      display: grid;
      gap: 20px;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    }
    @media (min-width: 960px) {
      .dishes {
        grid-template-columns: repeat(4, 1fr);
      }
      .dishes .feature {
        grid-column: span 2;
        grid-row: span 2;
      }
    }

    .story {
      background: var(--c-green);
      color: var(--c-cream);
      border-radius: var(--radius-xl);
      margin: 24px 12px;
      padding: clamp(48px, 8vw, 96px) 0;
    }
    .story-grid {
      display: grid;
      gap: 40px;
      grid-template-columns: 1fr;
      align-items: center;
    }
    @media (min-width: 960px) {
      .story-grid {
        grid-template-columns: 1.3fr 1fr;
      }
    }
    .story h2 {
      color: var(--c-cream);
      font-size: clamp(2.2rem, 5vw, 3.8rem);
    }
    .story-text {
      font-size: 1.15rem;
      max-width: 52ch;
      color: rgb(246 241 231 / 88%);
    }
    .stats {
      display: grid;
      gap: 20px;
      margin: 0;
    }
    .stats div {
      border-top: 1px solid rgb(246 241 231 / 25%);
      padding-top: 14px;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
    }
    .stats dt {
      color: rgb(246 241 231 / 80%);
    }
    .stats dd {
      margin: 0;
      font-size: clamp(2.4rem, 5vw, 3.6rem);
      color: var(--c-terracotta-300);
    }

    .lead-sm {
      max-width: 60ch;
      margin-top: -12px;
    }
    .suppliers {
      list-style: none;
      padding: 0;
      margin: 24px 0 0;
    }
    .suppliers li {
      display: grid;
      grid-template-columns: 48px 1fr;
      gap: 4px 16px;
      padding: 18px 0;
      border-top: 1px solid var(--c-line);
      align-items: baseline;
    }
    /* Mobile: description and place sit under the name, not in the number column. */
    .suppliers .what,
    .suppliers .place {
      grid-column: 2;
      text-align: left;
    }
    @media (min-width: 760px) {
      .suppliers li {
        grid-template-columns: 48px 1.2fr 1.5fr 0.8fr;
      }
      .suppliers .what,
      .suppliers .place {
        grid-column: auto;
      }
      .suppliers .place {
        text-align: right;
      }
    }
    .suppliers strong {
      font-family: var(--font-serif);
      font-size: 1.3rem;
      font-weight: 600;
      color: var(--c-green);
    }
    .idx {
      color: var(--c-terracotta-700);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .what {
      color: var(--c-ink-muted);
    }
    .place {
      color: var(--c-ink-muted);
      font-size: 0.9rem;
    }
  `,
})
export class HomePage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);
  private readonly content = inject(ContentStore);
  protected readonly home = resource({ loader: () => this.api.home() });
  protected readonly today = computed(() => {
    const b = this.content.business();
    return b ? todayText(b.hours, new Date(), this.lang.lang()) : null;
  });
  protected readonly seats = computed(() => this.home.value()?.business.seats ?? 40);
  protected marquee(): string[] {
    this.lang.lang();
    return this.lang.t('home.marquee') as unknown as string[];
  }

  constructor() {
    effect(() => {
      const lang = this.lang.lang();
      const biz = this.content.business();
      const ev = this.home.value()?.nextEvent;
      this.seo.set({
        title: this.lang.t('home.title'),
        description: this.lang.t('home.heroLead'),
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
