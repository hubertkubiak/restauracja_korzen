import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { LangService } from './i18n/i18n';

export const SITE_URL = 'https://korzen.example';

interface SeoInput {
  title: string;
  description?: string;
  /** JSON-LD objects for this page (schema.org) */
  jsonLd?: object[];
  noindex?: boolean;
}

/** Title/meta/OG, canonical + hreflang and JSON-LD per page (spec §12.5). */
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly lang = inject(LangService);

  set(input: SeoInput): void {
    const demo = this.lang.lang() === 'en' ? '(demo)' : '(demo)';
    const full = `${input.title} · Korzeń — kuchnia roślinna ${demo}`;
    const description = `${input.description ?? this.lang.t('home.lead')} ${demo}`;
    this.title.setTitle(full);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: full });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({
      property: 'og:locale',
      content: this.lang.lang() === 'en' ? 'en_GB' : 'pl_PL',
    });
    this.meta.updateTag({
      name: 'robots',
      content: input.noindex ? 'noindex, nofollow' : 'index, follow',
    });

    const path = this.router.url.split('?')[0]?.split('#')[0] ?? '/';
    const plPath = path.replace(/^\/en(?=\/|$)/, '') || '/';
    const enPath = `/en${plPath === '/' ? '' : plPath}`;
    this.link('canonical', `${SITE_URL}${path}`);
    this.link('alternate', `${SITE_URL}${plPath}`, 'pl');
    this.link('alternate', `${SITE_URL}${enPath}`, 'en');
    this.link('alternate', `${SITE_URL}${plPath}`, 'x-default');
    this.meta.updateTag({ property: 'og:url', content: `${SITE_URL}${path}` });

    this.doc.querySelectorAll('script[data-seo]').forEach((s) => s.remove());
    for (const obj of input.jsonLd ?? []) {
      const script = this.doc.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo', '');
      // JSON-LD is data, not executable script; '<' is escaped to prevent breaking out.
      script.textContent = JSON.stringify(obj).replace(/</g, '\\u003c');
      this.doc.head.appendChild(script);
    }
  }

  private link(rel: string, href: string, hreflang?: string): void {
    const selector = hreflang
      ? `link[rel="${rel}"][hreflang="${hreflang}"]`
      : `link[rel="${rel}"]:not([hreflang])`;
    let el = this.doc.head.querySelector<HTMLLinkElement>(selector);
    if (!el) {
      el = this.doc.createElement('link');
      el.rel = rel;
      if (hreflang) el.hreflang = hreflang;
      this.doc.head.appendChild(el);
    }
    el.href = href;
  }
}
