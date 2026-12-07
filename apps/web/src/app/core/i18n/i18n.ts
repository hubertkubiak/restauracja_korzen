import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import {
  type Translation,
  type TranslocoLoader,
  TranslocoService,
  provideTransloco,
} from '@jsverse/transloco';
import { of } from 'rxjs';
import { en } from './en';
import { pl } from './pl';

export type Lang = 'pl' | 'en';

/** Translations are bundled (tiny) — no HTTP round-trip on SSR or in the browser. */
class InlineLoader implements TranslocoLoader {
  getTranslation(lang: string) {
    return of((lang === 'en' ? en : pl) as unknown as Translation);
  }
}

export function provideI18n() {
  return provideTransloco({
    config: {
      availableLangs: ['pl', 'en'],
      defaultLang: 'pl',
      fallbackLang: 'pl',
      reRenderOnLangChange: true,
      prodMode: true,
      missingHandler: { logMissingKey: false },
    },
    loader: InlineLoader,
  });
}

/** Current language (from the URL prefix /en) and helpers for localized links. */
@Injectable({ providedIn: 'root' })
export class LangService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  readonly lang = signal<Lang>('pl');
  readonly prefix = computed(() => (this.lang() === 'en' ? '/en' : ''));

  set(lang: Lang): void {
    if (this.lang() !== lang || this.transloco.getActiveLang() !== lang) {
      this.lang.set(lang);
      this.transloco.setActiveLang(lang);
    }
    this.document.documentElement.lang = lang;
  }

  /** `/menu` → `/en/menu` in English. */
  link(path: string): string {
    const clean = path === '/' ? '' : path;
    return `${this.prefix()}${clean}` || '/';
  }

  t(key: string, params?: Record<string, unknown>): string {
    return this.transloco.translate(key, params);
  }

  /** Same page in the other language. */
  switchUrl(currentUrl: string): string {
    const [path = '/', query] = currentUrl.split('?');
    const stripped = path.replace(/^\/en(?=\/|$)/, '') || '/';
    const target = this.lang() === 'en' ? stripped : `/en${stripped === '/' ? '' : stripped}`;
    return query ? `${target}?${query}` : target;
  }
}
