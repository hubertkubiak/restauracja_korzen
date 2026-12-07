import { Component, computed, effect, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Api } from '../../core/api';
import { LangService } from '../../core/i18n/i18n';
import { breadcrumbLd } from '../../core/json-ld';
import { Seo } from '../../core/seo';

/** Generic page from the CMS (about, legal). Text is rendered as plain paragraphs — never innerHTML. */
@Component({
  selector: 'k-cms-page',
  imports: [RouterLink, TranslocoPipe],
  template: `
    <article class="container page">
      @if (page.value(); as p) {
        <h1>{{ p.title[lang.lang()] }}</h1>
        @for (b of p.blocks; track $index) {
          @switch (b.type) {
            @case ('text') {
              <section class="block">
                @if (b.heading) {
                  <h2>{{ b.heading[lang.lang()] }}</h2>
                }
                @for (para of paragraphs(b.body[lang.lang()]); track $index) {
                  <p>{{ para }}</p>
                }
              </section>
            }
            @case ('suppliers') {
              <section class="block">
                <h2>{{ 'home.suppliers' | transloco }}</h2>
                <ul class="suppliers">
                  @for (s of b.items; track s.name) {
                    <li class="card">
                      <strong>{{ s.name }}</strong> <span class="muted">· {{ s.place }}</span
                      ><br />{{ s.what[lang.lang()] }}
                    </li>
                  }
                </ul>
              </section>
            }
            @case ('cta') {
              <section class="block cta card">
                @if (b.text) {
                  <p>{{ b.text[lang.lang()] }}</p>
                }
                <a class="btn" [routerLink]="lang.link(b.href)">{{ b.label[lang.lang()] }}</a>
              </section>
            }
          }
        }
      } @else if (page.error()) {
        <p class="alert alert--error" role="alert">{{ 'common.error' | transloco }}</p>
      }
    </article>
  `,
  styles: `
    .page {
      padding-top: 32px;
      max-width: 820px;
    }
    .block {
      margin-top: 28px;
    }
    .suppliers {
      list-style: none;
      padding: 0;
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    }
    .suppliers li {
      padding: 16px;
    }
    .cta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }
    .cta p {
      margin: 0;
    }
  `,
})
export class CmsPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);
  readonly slug = input.required<string>();
  protected readonly page = resource({
    params: () => this.slug(),
    loader: ({ params }) => this.api.page(params),
  });
  protected readonly isLegal = computed(() =>
    ['regulamin', 'polityka-prywatnosci', 'cookies'].includes(this.slug()),
  );

  constructor() {
    effect(() => {
      const p = this.page.value();
      const lang = this.lang.lang();
      if (!p) return;
      this.seo.set({
        title: p.seo.metaTitle[lang],
        description: p.seo.metaDescription[lang],
        jsonLd: [
          breadcrumbLd([
            { name: 'Korzeń', path: this.lang.link('/') },
            { name: p.title[lang], path: this.lang.link(`/${p.slug}`) },
          ]),
        ],
      });
    });
  }

  protected paragraphs(text: string): string[] {
    return text.split(/\n{2,}/);
  }
}
