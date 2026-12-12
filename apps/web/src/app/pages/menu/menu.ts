import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { localDateOf } from '@korzen/time';
import { Icon, MoneyPipe } from '@korzen/ui';
import { Api } from '../../core/api';
import { LangService } from '../../core/i18n/i18n';
import { breadcrumbLd, menuLd } from '../../core/json-ld';
import { Seo } from '../../core/seo';
import { DishCard } from '../../components/dish-card';
import { MENU_FILTERS, type MenuFilter, applyFilters, parseFilters } from './filters';

@Component({
  selector: 'k-menu-page',
  imports: [TranslocoPipe, MoneyPipe, Icon, DishCard],
  template: `
    <div class="container page">
      <h1 class="display page-title">{{ 'menu.title' | transloco }}</h1>
      <p class="lead muted">{{ 'menu.lead' | transloco }}</p>

      <nav class="tabs" [attr.aria-label]="'menu.categories' | transloco">
        <ul>
          @for (c of menu.value()?.categories ?? []; track c.slug) {
            <li>
              <a
                [href]="lang.link('/menu') + '#' + c.slug"
                class="chip"
                [class.is-active]="active() === c.slug"
                [attr.aria-current]="active() === c.slug ? 'true' : null"
                (click)="scrollTo($event, c.slug)"
                >{{ c.name[lang.lang()] }}</a
              >
            </li>
          }
        </ul>
      </nav>

      <fieldset class="filters">
        <legend>{{ 'menu.filtersHint' | transloco }}</legend>
        <div class="chips">
          @for (f of allFilters; track f) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="filters().includes(f)"
              (click)="toggle(f)"
            >
              @if (filters().includes(f)) {
                <k-icon name="check" [size]="16" />
              }
              {{ 'filters.' + f | transloco }}
            </button>
          }
          @if (filters().length) {
            <button type="button" class="chip clear" (click)="setFilters([])">
              {{ 'menu.clear' | transloco }}
            </button>
          }
        </div>
      </fieldset>

      @if (menu.error()) {
        <p class="alert alert--error" role="alert">{{ 'common.error' | transloco }}</p>
      }

      @for (c of menu.value()?.categories ?? []; track c.slug; let ci = $index) {
        <section class="category" [id]="c.slug" [attr.aria-labelledby]="'h-' + c.slug">
          <h2 class="section-title" [id]="'h-' + c.slug">
            <span class="num">{{ (ci + 1).toString().padStart(2, '0') }}</span>{{
              c.name[lang.lang()]
            }}
          </h2>
          @if (c.slug === 'lunch' && lunch(); as l) {
            <p class="alert">
              <strong>{{ 'menu.lunchToday' | transloco }}:</strong> {{ l.soup[lang.lang()] }} +
              {{ l.main[lang.lang()] }} —
              <span class="price">{{ l.price | money: lang.lang() }}</span>
            </p>
          }
          <div class="grid">
            @for (item of itemsOf(c.slug); track item.id) {
              <k-dish-card [item]="item" [showArt]="false" variant="list" />
            } @empty {
              <p class="muted">{{ 'menu.noResults' | transloco }}</p>
            }
          </div>
        </section>
      }

      <aside class="card allergen-info" aria-labelledby="allergen-h">
        <h2 id="allergen-h"><k-icon name="info" /> {{ 'menu.allergenInfo' | transloco }}</h2>
        <p>{{ 'menu.allergenText' | transloco }}</p>
      </aside>
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
    }
    .lead {
      font-size: 1.1rem;
    }
    .tabs {
      position: sticky;
      top: var(--header-h);
      z-index: 20;
      background: var(--c-cream);
      padding: 10px 0;
      margin: 0 -16px;
      padding-left: 16px;
      padding-right: 16px;
      border-bottom: 1px solid var(--c-line);
    }
    .tabs ul {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      list-style: none;
      margin: 0;
      padding: 2px;
      scrollbar-width: thin;
    }
    .tabs a {
      text-decoration: none;
      white-space: nowrap;
    }
    .filters {
      border: 0;
      padding: 0;
      margin: 20px 0 8px;
    }
    legend {
      font-weight: 600;
      margin-bottom: 8px;
    }
    .clear {
      border-style: dashed;
    }
    .page-title {
      font-size: clamp(3.4rem, 10vw, 7rem);
      margin-bottom: 8px;
    }
    .category {
      padding-top: 56px;
    }
    .grid {
      display: grid;
      gap: 0 56px;
      grid-template-columns: 1fr;
      border-top: 2px solid var(--c-green);
    }
    @media (min-width: 860px) {
      .grid {
        grid-template-columns: 1fr 1fr;
      }
    }
    .allergen-info {
      margin-top: 40px;
    }
    .allergen-info h2 {
      font-size: 1.25rem;
      display: flex;
      align-items: center;
      gap: 8px;
    }
  `,
})
export class MenuPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  /** `?bez=gluten,nuts` — bound from the query string (withComponentInputBinding). */
  readonly bez = input<string>();
  protected readonly allFilters = MENU_FILTERS;
  protected readonly filters = computed(() => parseFilters(this.bez()));
  protected readonly menu = resource({ loader: () => this.api.menu() });
  protected readonly active = signal<string>('lunch');
  protected readonly lunch = computed(() => {
    const today = localDateOf(new Date());
    return this.menu.value()?.lunches.find((l) => l.date === today) ?? null;
  });
  private readonly filtered = computed(() =>
    applyFilters(this.menu.value()?.items ?? [], this.filters()),
  );

  constructor() {
    effect(() => {
      const m = this.menu.value();
      const lang = this.lang.lang();
      this.seo.set({
        title: this.lang.t('menu.title'),
        description: this.lang.t('menu.lead'),
        jsonLd: m
          ? [
              menuLd(m, lang),
              breadcrumbLd([
                { name: 'Korzeń', path: this.lang.link('/') },
                { name: this.lang.t('menu.title'), path: this.lang.link('/menu') },
              ]),
            ]
          : [],
      });
    });
    // Scroll-spy: highlight the category currently in view.
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!this.browser || !('IntersectionObserver' in window)) return;
      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
          if (visible) this.active.set(visible.target.id);
        },
        { rootMargin: '-140px 0px -60% 0px' },
      );
      const observe = () =>
        this.doc.querySelectorAll('section.category').forEach((s) => io.observe(s));
      observe();
      const t = setInterval(observe, 1000);
      setTimeout(() => clearInterval(t), 5000);
      destroyRef.onDestroy(() => io.disconnect());
    });
  }

  protected itemsOf(category: string) {
    return this.filtered().filter((i) => i.category === category);
  }

  protected toggle(f: MenuFilter): void {
    const cur = this.filters();
    this.setFilters(cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]);
  }

  protected setFilters(filters: MenuFilter[]): void {
    void this.router.navigate([], {
      queryParams: { bez: filters.length ? filters.join(',') : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
      preserveFragment: true,
    });
  }

  protected scrollTo(event: Event, slug: string): void {
    event.preventDefault();
    this.active.set(slug);
    const el = this.doc.getElementById(slug);
    const reduce = this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    el?.querySelector<HTMLElement>('h2')?.setAttribute('tabindex', '-1');
    el?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
}
