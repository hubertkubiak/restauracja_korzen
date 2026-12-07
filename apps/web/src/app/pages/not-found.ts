import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RESPONSE_INIT } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LangService } from '../core/i18n/i18n';
import { Seo } from '../core/seo';

@Component({
  selector: 'k-not-found',
  imports: [RouterLink, TranslocoPipe],
  template: `<div class="container page">
    <h1>{{ 'notFound.title' | transloco }}</h1>
    <p>{{ 'notFound.text' | transloco }}</p>
    <p>
      <a class="btn" [routerLink]="lang.link('/menu')">{{ 'nav.menu' | transloco }}</a>
      <a [routerLink]="lang.link('/')">{{ 'notFound.home' | transloco }}</a>
    </p>
  </div>`,
  styles: `
    .page {
      padding: 64px 16px;
    }
  `,
})
export class NotFoundPage {
  protected readonly lang = inject(LangService);
  constructor() {
    const init = inject(RESPONSE_INIT, { optional: true });
    if (init) init.status = 404;
    inject(Seo).set({ title: '404', noindex: true });
  }
}
