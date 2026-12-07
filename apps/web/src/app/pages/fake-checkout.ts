import { DOCUMENT } from '@angular/common';
import { Component, inject, input, resource, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Logo, MoneyPipe } from '@korzen/ui';
import { Api } from '../core/api';
import { Seo } from '../core/seo';

/** STRIPE_FAKE: local stand-in for Stripe Checkout (used in CI/E2E and when no Stripe key is set). */
@Component({
  selector: 'k-fake-checkout',
  imports: [TranslocoPipe, MoneyPipe, Logo],
  template: `
    <main class="wrap" id="main">
      <div class="card box">
        <k-logo />
        <h1>{{ 'fakeCheckout.title' | transloco }}</h1>
        <p class="muted">{{ 'fakeCheckout.info' | transloco }}</p>
        @if (s.value(); as x) {
          <p>
            <strong>{{ x.description }}</strong
            ><br />{{ x.email }}
          </p>
          <p class="amount">{{ x.amount | money }}</p>
          <div class="actions">
            <button
              type="button"
              class="btn btn--lg btn--block"
              [disabled]="busy()"
              (click)="complete('success')"
            >
              {{ 'fakeCheckout.pay' | transloco: { amount: (x.amount | money) } }}
            </button>
            <button
              type="button"
              class="btn btn--ghost btn--block"
              [disabled]="busy()"
              (click)="complete('failure')"
            >
              {{ 'fakeCheckout.fail' | transloco }}
            </button>
            <a [href]="x.cancelUrl">{{ 'fakeCheckout.cancel' | transloco }}</a>
          </div>
        } @else if (s.error()) {
          <p class="alert alert--error" role="alert">{{ 'common.error' | transloco }}</p>
        }
      </div>
    </main>
  `,
  styles: `
    .wrap {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: repeating-linear-gradient(
        45deg,
        var(--c-cream),
        var(--c-cream) 20px,
        var(--c-cream-200) 20px,
        var(--c-cream-200) 40px
      );
    }
    .box {
      max-width: 440px;
      width: 100%;
      text-align: center;
    }
    h1 {
      font-size: 1.5rem;
      margin-top: 16px;
    }
    .amount {
      font-size: 2.4rem;
      font-family: var(--font-serif);
      color: var(--c-green);
      font-weight: 600;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 12px;
      align-items: center;
    }
  `,
})
export class FakeCheckoutPage {
  private readonly api = inject(Api);
  private readonly doc = inject(DOCUMENT);
  readonly session = input.required<string>();
  protected readonly busy = signal(false);
  protected readonly s = resource({
    params: () => this.session(),
    loader: ({ params }) => this.api.fakeSession(params),
  });

  constructor() {
    inject(Seo).set({ title: 'Test checkout', noindex: true });
  }

  protected async complete(outcome: 'success' | 'failure'): Promise<void> {
    this.busy.set(true);
    const { redirectUrl } = await this.api.fakeComplete(this.session(), outcome);
    const url = new URL(redirectUrl);
    this.doc.location.href = url.pathname + url.search;
  }
}
