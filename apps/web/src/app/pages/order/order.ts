import { Dialog } from '@angular/cdk/dialog';
import { Component, computed, effect, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import type { DeliveryCheckResponse, MenuItem } from '@korzen/contracts';
import { formatMoney } from '@korzen/money';
import { Icon, MoneyPipe, ToastService } from '@korzen/ui';
import { Api } from '../../core/api';
import { CartStore, type CartLineState } from '../../core/cart';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { CartLines } from '../../components/cart-lines';
import { DishCard } from '../../components/dish-card';
import { OptionsDialog } from '../../components/options-dialog';

@Component({
  selector: 'k-order-page',
  imports: [RouterLink, TranslocoPipe, MoneyPipe, Icon, DishCard, CartLines],
  template: `
    <div class="container page">
      <h1>{{ 'order.title' | transloco }}</h1>
      <p class="lead">{{ 'order.lead' | transloco }}</p>

      @if (status.value(); as st) {
        @if (st.reason === 'paused') {
          <p class="alert alert--warn" role="status">{{ 'order.paused' | transloco }}</p>
        } @else if (!st.openNow && st.alwaysOpen) {
          <p class="alert" role="status">{{ 'order.demoOpen' | transloco }}</p>
        } @else if (st.reason === 'closed') {
          <p class="alert alert--warn" role="status">{{ 'order.closed' | transloco }}</p>
        }
      }

      <div class="layout">
        <div>
          <section class="card setup" aria-labelledby="setup-h">
            <h2 id="setup-h" class="visually-hidden">{{ 'order.type' | transloco }}</h2>
            <fieldset>
              <legend>{{ 'order.type' | transloco }}</legend>
              <div class="type-grid" role="radiogroup">
                @for (t of types; track t) {
                  <label class="type" [class.is-active]="cart.state().type === t">
                    <input
                      type="radio"
                      name="type"
                      [value]="t"
                      [checked]="cart.state().type === t"
                      (change)="setType(t)"
                    />
                    <k-icon [name]="t === 'pickup' ? 'bag' : 'bike'" [size]="24" />
                    <span>
                      <strong>{{ 'order.' + t | transloco }}</strong>
                      <span class="muted small">{{
                        'order.' + t + 'Hint'
                          | transloco
                            : {
                                min:
                                  t === 'pickup'
                                    ? (status.value()?.asapPickupMin ?? 30)
                                    : (status.value()?.asapDeliveryMin ?? 50),
                              }
                      }}</span>
                    </span>
                  </label>
                }
              </div>
            </fieldset>

            @if (cart.state().type === 'delivery') {
              <form class="postcode" (submit)="$event.preventDefault(); checkPostcode()">
                <div class="field">
                  <label for="postcode">{{ 'order.postcode' | transloco }}</label>
                  <div class="row">
                    <input
                      id="postcode"
                      inputmode="numeric"
                      autocomplete="postal-code"
                      placeholder="02-512"
                      maxlength="6"
                      [value]="cart.state().postcode"
                      (input)="postcodeInput($any($event.target).value)"
                      aria-describedby="zone-msg"
                    />
                    <button class="btn btn--green" type="submit">
                      {{ 'order.postcodeCheck' | transloco }}
                    </button>
                  </div>
                  <span
                    id="zone-msg"
                    aria-live="polite"
                    [class]="zone()?.inZone ? 'hint' : 'error'"
                    >{{ zoneMessage() }}</span
                  >
                </div>
              </form>
            }

            <fieldset>
              <legend>{{ 'order.when' | transloco }}</legend>
              <div class="chips">
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="cart.state().scheduledFor === 'asap'"
                  (click)="cart.patch({ scheduledFor: 'asap' })"
                >
                  {{ 'order.asap' | transloco }}
                </button>
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="cart.state().scheduledFor !== 'asap'"
                  (click)="chooseLater()"
                >
                  {{ 'order.later' | transloco }}
                </button>
              </div>
              @if (cart.state().scheduledFor !== 'asap') {
                <div class="slots">
                  <div class="chips day">
                    <button
                      type="button"
                      class="chip"
                      [attr.aria-pressed]="day() === 'today'"
                      (click)="day.set('today')"
                    >
                      {{ 'order.today' | transloco }}
                    </button>
                    <button
                      type="button"
                      class="chip"
                      [attr.aria-pressed]="day() === 'tomorrow'"
                      (click)="day.set('tomorrow')"
                    >
                      {{ 'order.tomorrow' | transloco }}
                    </button>
                  </div>
                  <div class="field">
                    <label for="slot">{{ 'order.slot' | transloco }}</label>
                    <select
                      id="slot"
                      [value]="cart.state().scheduledFor"
                      (change)="cart.patch({ scheduledFor: $any($event.target).value })"
                    >
                      @for (s of slots(); track s.at) {
                        <option [value]="s.at" [disabled]="!s.available">
                          {{ time(s.at)
                          }}{{ s.available ? '' : ' — ' + ('order.slotFull' | transloco) }}
                        </option>
                      } @empty {
                        <option disabled value="">{{ 'order.noSlots' | transloco }}</option>
                      }
                    </select>
                  </div>
                </div>
              }
            </fieldset>
          </section>

          <p class="muted small">{{ 'order.hiddenOnline' | transloco }}</p>
          @for (c of categories(); track c.slug) {
            <section class="category" [attr.aria-labelledby]="'oc-' + c.slug">
              <h2 [id]="'oc-' + c.slug">{{ c.name[lang.lang()] }}</h2>
              <div class="grid">
                @for (item of itemsOf(c.slug); track item.id) {
                  <k-dish-card
                    [item]="item"
                    [addable]="true"
                    [showArt]="false"
                    (add)="add($event)"
                  />
                }
              </div>
            </section>
          }
        </div>

        <aside class="card cart-panel" aria-labelledby="cart-h">
          <h2 id="cart-h">{{ 'order.cart' | transloco }}</h2>
          <k-cart-lines />
          @if (cart.count() > 0) {
            <p class="sum">
              <span>{{ 'cart.subtotal' | transloco }}</span><span class="price">{{
                cart.estimate() | money: lang.lang()
              }}</span>
            </p>
            <a class="btn btn--block" [routerLink]="lang.link('/zamow/koszyk')">{{
              'order.goToCart' | transloco
            }}</a>
          }
        </aside>
      </div>
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
    }
    .layout {
      display: grid;
      gap: 24px;
      grid-template-columns: 1fr;
      align-items: start;
    }
    @media (min-width: 1024px) {
      .layout {
        grid-template-columns: 1fr 360px;
      }
      .cart-panel {
        position: sticky;
        top: 92px;
      }
    }
    fieldset {
      border: 0;
      padding: 0;
      margin: 0 0 16px;
    }
    legend {
      font-weight: 700;
      margin-bottom: 8px;
    }
    .type-grid {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }
    .type {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 14px;
      border: 2px solid var(--c-line);
      border-radius: var(--radius);
      cursor: pointer;
      background: #fff;
    }
    .type.is-active {
      border-color: var(--c-green);
      background: var(--c-green-100);
    }
    .type input {
      width: 18px;
      height: 18px;
      accent-color: var(--c-green);
    }
    .type span {
      display: flex;
      flex-direction: column;
    }
    .small {
      font-size: 0.85rem;
    }
    .row {
      display: flex;
      gap: 8px;
    }
    .row input {
      max-width: 160px;
    }
    .slots {
      margin-top: 12px;
    }
    .day {
      margin-bottom: 12px;
    }
    .category {
      margin-top: 24px;
    }
    .grid {
      display: grid;
      gap: 16px;
      grid-template-columns: 1fr;
    }
    @media (min-width: 700px) {
      .grid {
        grid-template-columns: 1fr 1fr;
      }
    }
    .sum {
      display: flex;
      justify-content: space-between;
      margin: 12px 0;
      font-weight: 600;
    }
  `,
})
export class OrderPage {
  protected readonly lang = inject(LangService);
  protected readonly cart = inject(CartStore);
  private readonly api = inject(Api);
  private readonly dialog = inject(Dialog);
  private readonly toast = inject(ToastService);
  protected readonly types = ['pickup', 'delivery'] as const;
  protected readonly day = signal<'today' | 'tomorrow'>('today');
  protected readonly zone = signal<DeliveryCheckResponse | null>(null);
  protected readonly menu = resource({ loader: () => this.api.menu() });
  protected readonly status = resource({
    params: () => this.cart.state().type,
    loader: ({ params }) => this.api.orderingStatus(params),
  });
  protected readonly slots = computed(() => this.status.value()?.slots[this.day()] ?? []);
  private readonly onlineItems = computed(() =>
    (this.menu.value()?.items ?? []).filter((i) => i.channel !== 'dine_in'),
  );
  protected readonly categories = computed(() =>
    (this.menu.value()?.categories ?? []).filter(
      (c) => c.channel !== 'dine_in' && this.onlineItems().some((i) => i.category === c.slug),
    ),
  );
  protected readonly zoneMessage = computed(() => {
    const z = this.zone();
    if (!z) return '';
    if (!z.valid) return this.lang.t('order.zoneInvalid');
    if (!z.zone) return this.lang.t('order.zoneOut');
    const m = (v: number) => formatMoney(v, this.lang.lang());
    return this.lang.t('order.zoneOk', {
      zone: z.zone.name,
      fee: m(z.zone.fee),
      min: m(z.zone.minOrder),
      free: m(z.zone.freeFrom),
    });
  });

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      this.lang.lang();
      seo.set({ title: this.lang.t('order.title'), description: this.lang.t('order.lead') });
    });
    if (this.cart.state().postcode) void this.checkPostcode();
  }

  protected itemsOf(category: string): MenuItem[] {
    return this.onlineItems().filter((i) => i.category === category);
  }

  protected setType(type: 'pickup' | 'delivery'): void {
    this.cart.patch({ type, scheduledFor: 'asap' });
  }

  protected postcodeInput(raw: string): void {
    let v = raw.replace(/[^\d-]/g, '');
    if (/^\d{3,}$/.test(v)) v = `${v.slice(0, 2)}-${v.slice(2, 5)}`;
    this.cart.patch({ postcode: v });
    this.zone.set(null);
    if (/^\d{2}-\d{3}$/.test(v)) void this.checkPostcode();
  }

  protected async checkPostcode(): Promise<void> {
    const pc = this.cart.state().postcode;
    if (!pc) return;
    try {
      this.zone.set(await this.api.deliveryCheck(pc));
    } catch {
      this.zone.set({ valid: false, inZone: false, zone: null });
    }
  }

  protected chooseLater(): void {
    const first =
      this.slots().find((s) => s.available) ??
      this.status.value()?.slots.tomorrow.find((s) => s.available);
    if (first) this.cart.patch({ scheduledFor: first.at });
  }

  protected time(iso: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }

  protected add(item: MenuItem): void {
    if (item.optionGroups.length === 0) {
      this.addLine({
        menuItemId: item.id,
        name: item.name[this.lang.lang()],
        unitPrice: item.price,
        quantity: 1,
        options: [],
        optionLabels: [],
        notes: '',
      });
      return;
    }
    const ref = this.dialog.open<Omit<CartLineState, 'key'>>(OptionsDialog, {
      data: { item },
      backdropClass: 'k-backdrop',
      ariaLabelledBy: 'opt-title',
      autoFocus: 'first-tabbable',
    });
    ref.closed.subscribe((line) => line && this.addLine(line));
  }

  private addLine(line: Omit<CartLineState, 'key'>): void {
    this.cart.add(line);
    this.toast.show(this.lang.t('order.added', { name: line.name }), 'success');
  }
}
