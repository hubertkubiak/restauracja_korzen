import { Component, effect, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { VoucherCheckResponse } from '@korzen/contracts';
import { MoneyPipe } from '@korzen/ui';
import { Api, toApiError } from '../../core/api';
import { ContentStore } from '../../core/content';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { Turnstile } from '../../components/turnstile';

@Component({
  selector: 'k-voucher-check',
  imports: [TranslocoPipe, MoneyPipe, Turnstile],
  template: `
    <div class="container page">
      <h1>{{ 'vouchers.checkTitle' | transloco }}</h1>
      <form class="card" (submit)="$event.preventDefault(); check()">
        <div class="field">
          <label for="code">{{ 'vouchers.code' | transloco }}</label>
          <input
            id="code"
            [value]="code()"
            (input)="code.set($any($event.target).value)"
            placeholder="KORZ-XXXX-XXXX"
            autocomplete="off"
            aria-describedby="code-hint"
          />
          <span class="hint" id="code-hint">{{ 'vouchers.codeHint' | transloco }}</span>
        </div>
        <k-turnstile [siteKey]="siteKey()" [lang]="lang.lang()" (token)="token = $event" />
        <button class="btn" type="submit" [disabled]="busy()">
          {{ 'vouchers.checkBtn' | transloco }}
        </button>
      </form>
      <div aria-live="polite">
        @if (result(); as r) {
          <dl class="card result">
            <div>
              <dt>{{ 'vouchers.balance' | transloco }}</dt>
              <dd class="big">{{ r.balance | money: lang.lang() }}</dd>
            </div>
            <div>
              <dt>{{ 'vouchers.validUntil' | transloco }}</dt>
              <dd>{{ r.expiresAt.slice(0, 10) }}</dd>
            </div>
            <div>
              <dt>{{ 'vouchers.statusLabel' | transloco }}</dt>
              <dd>{{ 'vouchers.status.' + r.status | transloco }}</dd>
            </div>
          </dl>
        }
        @if (error()) {
          <p class="alert alert--error" role="alert">{{ error() }}</p>
        }
      </div>
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
      max-width: 560px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .result div {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid var(--c-line);
    }
    dd {
      margin: 0;
      font-weight: 600;
    }
    .big {
      font-size: 1.6rem;
      color: var(--c-green);
      font-family: var(--font-serif);
    }
  `,
})
export class VoucherCheckPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  protected readonly code = signal('');
  protected readonly result = signal<VoucherCheckResponse | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly siteKey = signal<string | null>(null);
  protected token = '';

  constructor() {
    void inject(ContentStore)
      .settings()
      .then((s) => this.siteKey.set(s.turnstileSiteKey));
    const seo = inject(Seo);
    effect(() => {
      this.lang.lang();
      seo.set({ title: this.lang.t('vouchers.checkTitle') });
    });
  }

  protected async check(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.result.set(null);
    try {
      this.result.set(
        await this.api.checkVoucher(this.code().trim().toUpperCase(), this.token || undefined),
      );
    } catch (err) {
      const e = toApiError(err);
      this.error.set(e.status === 404 ? this.lang.t('vouchers.notFound') : e.message);
    } finally {
      this.busy.set(false);
    }
  }
}
