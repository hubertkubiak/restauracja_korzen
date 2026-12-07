import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  type ElementRef,
  PLATFORM_ID,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

const TEST_KEYS = [
  '1x00000000000000000000AA',
  '2x00000000000000000000AB',
  '3x00000000000000000000FF',
];

interface TurnstileApi {
  render(
    el: HTMLElement,
    opts: { sitekey: string; callback: (t: string) => void; language?: string },
  ): void;
}

/**
 * Cloudflare Turnstile widget. With no key or a Cloudflare test key nothing is loaded (the API
 * accepts requests without a token in that configuration — used locally and in E2E).
 */
@Component({
  selector: 'k-turnstile',
  template: `<div #box class="ts"></div>`,
  styles: `
    .ts {
      min-height: 0;
      margin-bottom: 12px;
    }
  `,
})
export class Turnstile {
  readonly siteKey = input<string | null>(null);
  readonly lang = input<'pl' | 'en'>('pl');
  readonly token = output<string>();
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor() {
    afterNextRender(() => {
      const key = this.siteKey();
      if (!this.browser || !key || TEST_KEYS.includes(key)) return;
      const w = this.doc.defaultView as (Window & { turnstile?: TurnstileApi }) | null;
      const render = () =>
        w?.turnstile?.render(this.box().nativeElement, {
          sitekey: key,
          callback: (t) => this.token.emit(t),
          language: this.lang(),
        });
      if (w?.turnstile) return render();
      const s = this.doc.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
      s.async = true;
      s.onload = render;
      this.doc.head.appendChild(s);
    });
  }
}
