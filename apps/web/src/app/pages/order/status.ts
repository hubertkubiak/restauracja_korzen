import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import type { OrderStatus, OrderStatusEvent, PublicOrder } from '@korzen/contracts';
import { Icon, MoneyPipe } from '@korzen/ui';
import { Analytics } from '../../core/analytics';
import { Api } from '../../core/api';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';

const PICKUP_STEPS: OrderStatus[] = ['paid', 'accepted', 'in_preparation', 'ready', 'completed'];
const DELIVERY_STEPS: OrderStatus[] = [
  'paid',
  'accepted',
  'in_preparation',
  'out_for_delivery',
  'completed',
];

/** Live order status: the state comes only from the server (webhook-driven), pushed over SSE. */
@Component({
  selector: 'k-status-page',
  imports: [RouterLink, TranslocoPipe, MoneyPipe, Icon],
  template: `
    <div class="container page">
      <div class="head">
        <h1>{{ 'status.title' | transloco }}</h1>
        <span class="conn" [class.live]="connected()" role="status">
          <span class="dot" aria-hidden="true"></span
          >{{ (connected() ? 'status.live' : 'status.connecting') | transloco }}
        </span>
      </div>
      @if (order(); as o) {
        <section class="card status-card">
          <p class="eyebrow">{{ 'status.thanks' | transloco: { name: o.customerName } }}</p>
          <h2 aria-live="polite" aria-atomic="true" data-testid="order-status">
            {{ 'status.' + o.status | transloco }}
          </h2>
          @if (o.etaAt && !finished()) {
            <p class="eta">{{ 'status.eta' | transloco: { time: time(o.etaAt) } }}</p>
          } @else if (o.scheduledFor && !finished()) {
            <p class="eta">{{ 'status.scheduled' | transloco: { time: time(o.scheduledFor) } }}</p>
          }
          @if (steps().length) {
            <ol class="steps">
              @for (s of steps(); track s; let i = $index) {
                <li
                  [class.done]="i <= stepIndex()"
                  [attr.aria-current]="i === stepIndex() ? 'step' : null"
                >
                  <span class="bullet">
                    @if (i <= stepIndex()) {
                      <k-icon name="check" [size]="14" />
                    }
                  </span>
                  {{ 'status.steps.' + s | transloco }}
                </li>
              }
            </ol>
          }
          @if (o.refundedAmount) {
            <p class="alert">
              {{
                'status.refunded' | transloco: { amount: (o.refundedAmount | money: lang.lang()) }
              }}
            </p>
          }
          @if (o.status === 'payment_failed' || o.status === 'expired') {
            <a class="btn" [routerLink]="lang.link('/zamow')">{{ 'status.retry' | transloco }}</a>
          }
          @if (o.status === 'paid' || o.status === 'accepted') {
            <p class="muted small">{{ 'status.demoHint' | transloco }}</p>
          }
          <p>
            <a [routerLink]="lang.link('/demo/skrzynka')"
              ><k-icon name="mail" [size]="16" /> {{ 'status.inbox' | transloco }}</a
            >
          </p>
        </section>

        <section class="card">
          <h2>{{ 'cart.yourOrder' | transloco }}</h2>
          <ul class="lines">
            @for (l of o.lines; track $index) {
              <li>
                <span
                  >{{ l.quantity }}× {{ l.name }}
                  @if (l.options.length) {
                    <span class="muted"> ({{ optionNames(l.options) }})</span>
                  }
                </span>
                <span class="price">{{ l.lineTotal | money: lang.lang() }}</span>
              </li>
            }
          </ul>
          <dl>
            <div>
              <dt>{{ 'cart.subtotal' | transloco }}</dt>
              <dd>{{ o.pricing.itemsSubtotal | money: lang.lang() }}</dd>
            </div>
            @if (o.pricing.promoDiscount) {
              <div>
                <dt>{{ 'cart.discount' | transloco }}</dt>
                <dd>−{{ o.pricing.promoDiscount | money: lang.lang() }}</dd>
              </div>
            }
            @if (o.pricing.packagingFee) {
              <div>
                <dt>{{ 'cart.packaging' | transloco }}</dt>
                <dd>{{ o.pricing.packagingFee | money: lang.lang() }}</dd>
              </div>
            }
            @if (o.type === 'delivery') {
              <div>
                <dt>{{ 'cart.deliveryFee' | transloco }}</dt>
                <dd>{{ o.pricing.deliveryFee | money: lang.lang() }}</dd>
              </div>
            }
            @if (o.pricing.tip) {
              <div>
                <dt>{{ 'cart.tipLine' | transloco }}</dt>
                <dd>{{ o.pricing.tip | money: lang.lang() }}</dd>
              </div>
            }
            @if (o.pricing.voucherAmount) {
              <div>
                <dt>{{ 'cart.voucherLine' | transloco }}</dt>
                <dd>−{{ o.pricing.voucherAmount | money: lang.lang() }}</dd>
              </div>
            }
            <div class="total">
              <dt>{{ 'cart.toPay' | transloco }}</dt>
              <dd>{{ o.pricing.amountToPay | money: lang.lang() }}</dd>
            </div>
          </dl>
          <h3>{{ 'status.timeline' | transloco }}</h3>
          <ul class="timeline">
            @for (e of o.timeline; track $index) {
              <li>
                <time>{{ time(e.at) }}</time> {{ 'status.' + e.status | transloco }}
              </li>
            }
          </ul>
        </section>
      } @else if (notFound()) {
        <p class="alert alert--error">{{ 'notFound.title' | transloco }}</p>
      } @else {
        <p class="muted">{{ 'common.loading' | transloco }}</p>
      }
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 820px;
    }
    .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .conn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.9rem;
      color: var(--c-ink-muted);
    }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #b0a58f;
    }
    .conn.live .dot {
      background: var(--c-success);
      box-shadow: 0 0 0 4px rgb(47 107 63 / 20%);
    }
    .status-card h2 {
      font-size: 1.8rem;
    }
    .eta {
      font-size: 1.15rem;
      font-weight: 600;
    }
    .steps {
      list-style: none;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 4px;
      margin: 20px 0;
      font-size: 0.85rem;
      text-align: center;
    }
    .steps li {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      color: var(--c-ink-muted);
    }
    .steps li.done {
      color: var(--c-green);
      font-weight: 600;
    }
    .bullet {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      border: 2px solid var(--c-line);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #fff;
    }
    .done .bullet {
      background: var(--c-green);
      border-color: var(--c-green);
      color: #fff;
    }
    .lines,
    .timeline {
      list-style: none;
      padding: 0;
      margin: 0 0 12px;
    }
    .lines li {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px solid var(--c-line);
    }
    .timeline li {
      font-size: 0.9rem;
      padding: 2px 0;
    }
    time {
      font-variant-numeric: tabular-nums;
      color: var(--c-ink-muted);
      margin-right: 8px;
    }
    dl div {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
    }
    dd {
      margin: 0;
      font-weight: 600;
    }
    .total {
      font-size: 1.1rem;
      color: var(--c-green);
    }
    .small {
      font-size: 0.9rem;
    }
  `,
})
export class StatusPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly analytics = inject(Analytics);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly publicId = input.required<string>();
  protected readonly order = signal<PublicOrder | null>(null);
  protected readonly connected = signal(false);
  protected readonly notFound = signal(false);
  protected readonly steps = computed(() => {
    const o = this.order();
    if (!o || !(o.type === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS).includes(o.status)) return [];
    return o.type === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
  });
  protected readonly stepIndex = computed(() =>
    this.steps().indexOf(this.order()?.status ?? 'paid'),
  );
  protected readonly finished = computed(() =>
    ['completed', 'rejected', 'cancelled', 'expired', 'payment_failed'].includes(
      this.order()?.status ?? '',
    ),
  );
  private tracked = false;

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      this.lang.lang();
      seo.set({ title: this.lang.t('status.title'), noindex: true });
    });
    const destroyRef = inject(DestroyRef);
    effect(() => {
      const id = this.publicId();
      if (!this.browser) return;
      void this.load(id);
      // EventSource reconnects automatically; on every (re)connect we get the current status.
      const es = new EventSource(`/api/v1/orders/${encodeURIComponent(id)}/stream`);
      es.onopen = () => this.connected.set(true);
      es.onerror = () => this.connected.set(false);
      es.addEventListener('status', (ev) => {
        this.connected.set(true);
        const data = JSON.parse((ev as MessageEvent<string>).data) as OrderStatusEvent;
        const cur = this.order();
        if (!cur || cur.status !== data.status || cur.etaAt !== data.etaAt) void this.load(id);
      });
      destroyRef.onDestroy(() => es.close());
    });
  }

  private async load(id: string): Promise<void> {
    try {
      const o = await this.api.order(id);
      this.order.set(o);
      if (!this.tracked && o.status !== 'pending_payment' && o.paidAt) {
        this.tracked = true;
        this.analytics.track('purchase_order', { value: o.pricing.amountToPay });
      }
    } catch {
      this.notFound.set(true);
    }
  }

  protected time(iso: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }

  protected optionNames(opts: { name: string }[]): string {
    return opts.map((o) => o.name).join(', ');
  }
}
