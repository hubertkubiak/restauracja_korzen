import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, inject, input, signal } from '@angular/core';

export const CONSENT_KEY = 'korzen.consent';
export type ConsentChoice = 'accepted' | 'rejected';

/**
 * Cookie consent banner. Rendered only when something that needs consent is enabled
 * (`required` input). The default configuration uses only necessary cookies and cookieless
 * analytics, so it is not shown — but the component exists and is tested (spec §12.6).
 */
@Component({
  selector: 'k-consent-banner',
  template: `
    @if (required() && !choice()) {
      <section class="consent" role="dialog" aria-modal="false" aria-labelledby="consent-h">
        <h2 id="consent-h">Pliki cookie</h2>
        <p>Używamy niezbędnych plików cookie. Za Twoją zgodą włączymy też narzędzia analityczne.</p>
        <div class="row">
          <button type="button" class="btn btn--ghost" (click)="decide('rejected')">
            Tylko niezbędne
          </button>
          <button type="button" class="btn" (click)="decide('accepted')">Akceptuję</button>
        </div>
      </section>
    }
  `,
  styles: `
    .consent {
      position: fixed;
      left: 16px;
      right: 16px;
      bottom: 88px;
      max-width: 520px;
      z-index: 1200;
      background: var(--c-paper);
      padding: 20px;
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
    }
    .row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
  `,
})
export class ConsentBanner {
  readonly required = input(false);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly choice = signal<ConsentChoice | null>(this.read());

  private read(): ConsentChoice | null {
    if (!this.browser) return null;
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'accepted' || v === 'rejected' ? v : null;
  }

  protected decide(c: ConsentChoice): void {
    this.choice.set(c);
    if (this.browser) localStorage.setItem(CONSENT_KEY, c);
  }
}
