import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, type AbstractControl } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { type QuoteResponse, isValidNip } from '@korzen/contracts';
import { Icon, MoneyPipe } from '@korzen/ui';
import { Analytics } from '../../core/analytics';
import { Api, toApiError } from '../../core/api';
import { CartStore } from '../../core/cart';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { CartLines } from '../../components/cart-lines';

const nipValidator = (c: AbstractControl) =>
  !c.value || isValidNip(String(c.value)) ? null : { nip: true };

@Component({
  selector: 'k-cart-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoPipe, MoneyPipe, Icon, CartLines],
  template: `
    <div class="container page">
      <h1>{{ 'cart.title' | transloco }}</h1>
      @if (cart.notice()) {
        <p class="alert alert--warn" role="status">{{ 'cart.changed' | transloco }}</p>
      }
      <form class="layout" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div>
          <section class="card">
            <h2>{{ 'cart.yourOrder' | transloco }}</h2>
            <p class="muted">
              {{ 'order.' + cart.state().type | transloco }} ·
              {{
                cart.state().scheduledFor === 'asap'
                  ? ('order.asap' | transloco)
                  : when(cart.state().scheduledFor)
              }}
              @if (cart.state().type === 'delivery') {
                · {{ cart.state().postcode }}
              }
              · <a [routerLink]="lang.link('/zamow')">{{ 'cart.backToMenu' | transloco }}</a>
            </p>
            <k-cart-lines [problems]="lineProblems()" />
            <label class="check cutlery">
              <input
                type="checkbox"
                [checked]="cart.state().cutlery"
                (change)="cart.patch({ cutlery: $any($event.target).checked })"
              />
              {{ 'cart.cutlery' | transloco }}
            </label>
          </section>

          <section class="card">
            <div class="grid-2">
              <div class="field">
                <label for="promo">{{ 'cart.promo' | transloco }}</label>
                <div class="row">
                  <input
                    id="promo"
                    [value]="promoInput()"
                    (input)="promoInput.set($any($event.target).value)"
                    autocomplete="off"
                  />
                  @if (cart.state().promoCode) {
                    <button type="button" class="btn btn--ghost btn--sm" (click)="setPromo('')">
                      {{ 'cart.removeCode' | transloco }}
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="btn btn--green btn--sm"
                      (click)="setPromo(promoInput())"
                    >
                      {{ 'cart.apply' | transloco }}
                    </button>
                  }
                </div>
                @if (quote()?.promo; as p) {
                  <span class="hint ok">✓ {{ p.code }} {{ p.description }}</span>
                }
              </div>
              <div class="field">
                <label for="voucher">{{ 'cart.voucher' | transloco }}</label>
                <div class="row">
                  <input
                    id="voucher"
                    [value]="voucherInput()"
                    (input)="voucherInput.set($any($event.target).value)"
                    placeholder="KORZ-XXXX-XXXX"
                    autocomplete="off"
                  />
                  @if (cart.state().voucherCode) {
                    <button type="button" class="btn btn--ghost btn--sm" (click)="setVoucher('')">
                      {{ 'cart.removeCode' | transloco }}
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="btn btn--green btn--sm"
                      (click)="setVoucher(voucherInput())"
                    >
                      {{ 'cart.apply' | transloco }}
                    </button>
                  }
                </div>
                @if (quote()?.voucher; as v) {
                  <span class="hint ok"
                    >✓
                    {{
                      'cart.voucherBalance'
                        | transloco: { last4: v.last4, balance: (v.balance | money: lang.lang()) }
                    }}</span
                  >
                }
              </div>
            </div>
            @for (i of codeIssues(); track i.code) {
              <p class="error" role="alert">{{ i.message }}</p>
            }

            <fieldset class="tip">
              <legend>{{ 'cart.tip' | transloco }}</legend>
              <div class="chips" role="radiogroup">
                @for (p of tipPresets; track p) {
                  <button
                    type="button"
                    role="radio"
                    class="chip"
                    [attr.aria-checked]="tipKind() === 'percent' && tipValue() === p"
                    (click)="setTipPercent(p)"
                  >
                    {{ p }}%
                  </button>
                }
                <button
                  type="button"
                  role="radio"
                  class="chip"
                  [attr.aria-checked]="tipKind() === 'amount'"
                  (click)="setTipAmount(0)"
                >
                  {{ 'cart.tipCustom' | transloco }}
                </button>
              </div>
              @if (tipKind() === 'amount') {
                <div class="field custom-tip">
                  <label for="tip-amount">{{ 'cart.tipAmount' | transloco }}</label>
                  <input
                    id="tip-amount"
                    type="number"
                    min="0"
                    max="200"
                    step="1"
                    [value]="tipValue() / 100"
                    (input)="setTipAmount(+$any($event.target).value * 100)"
                  />
                </div>
              }
              <p class="hint">{{ 'cart.tipNote' | transloco }}</p>
            </fieldset>
          </section>

          <section class="card" aria-labelledby="details-h">
            <h2 id="details-h">{{ 'cart.details' | transloco }}</h2>
            <div class="grid-2">
              <div class="field">
                <label for="name">{{ 'cart.name' | transloco }}</label>
                <input
                  id="name"
                  formControlName="name"
                  autocomplete="name"
                  [attr.aria-invalid]="bad('name')"
                  aria-describedby="name-e"
                />
                @if (bad('name')) {
                  <span class="error" id="name-e">{{ 'common.required' | transloco }}</span>
                }
              </div>
              <div class="field">
                <label for="phone">{{ 'cart.phone' | transloco }}</label>
                <input
                  id="phone"
                  type="tel"
                  formControlName="phone"
                  autocomplete="tel"
                  [attr.aria-invalid]="bad('phone')"
                  aria-describedby="phone-e"
                />
                @if (bad('phone')) {
                  <span class="error" id="phone-e">{{ 'common.invalidPhone' | transloco }}</span>
                }
              </div>
            </div>
            <div class="field">
              <label for="email">{{ 'cart.email' | transloco }}</label>
              <input
                id="email"
                type="email"
                formControlName="email"
                autocomplete="email"
                [attr.aria-invalid]="bad('email')"
                aria-describedby="email-e"
              />
              @if (bad('email')) {
                <span class="error" id="email-e">{{ 'common.invalidEmail' | transloco }}</span>
              }
            </div>
            @if (cart.state().type === 'delivery') {
              <fieldset class="address">
                <legend>{{ 'cart.address' | transloco }}</legend>
                <div class="grid-2">
                  <div class="field">
                    <label for="street">{{ 'cart.street' | transloco }}</label>
                    <input
                      id="street"
                      formControlName="street"
                      autocomplete="address-line1"
                      [attr.aria-invalid]="bad('street')"
                      aria-describedby="street-e"
                    />
                    @if (bad('street')) {
                      <span class="error" id="street-e">{{ 'common.required' | transloco }}</span>
                    }
                  </div>
                  <div class="field">
                    <label for="flat">{{ 'cart.flat' | transloco }}</label>
                    <input id="flat" formControlName="flat" autocomplete="address-line2" />
                  </div>
                  <div class="field">
                    <label for="city">{{ 'cart.city' | transloco }}</label>
                    <input id="city" formControlName="city" autocomplete="address-level2" />
                  </div>
                  <div class="field">
                    <label for="instructions">{{ 'cart.instructions' | transloco }}</label>
                    <input id="instructions" formControlName="instructions" maxlength="200" />
                  </div>
                </div>
              </fieldset>
            }
            <div class="field">
              <label for="notes">{{ 'cart.notes' | transloco }}</label>
              <textarea id="notes" rows="2" maxlength="500" formControlName="notes"></textarea>
            </div>
            <label class="check"
              ><input type="checkbox" formControlName="invoice" />
              {{ 'cart.invoice' | transloco }}</label
            >
            @if (form.controls.invoice.value) {
              <div class="grid-2">
                <div class="field">
                  <label for="nip">{{ 'cart.nip' | transloco }}</label>
                  <input
                    id="nip"
                    formControlName="nip"
                    inputmode="numeric"
                    [attr.aria-invalid]="bad('nip')"
                    aria-describedby="nip-e"
                  />
                  @if (bad('nip')) {
                    <span class="error" id="nip-e">{{ 'cart.nipInvalid' | transloco }}</span>
                  }
                </div>
                <div class="field">
                  <label for="company">{{ 'cart.company' | transloco }}</label>
                  <input id="company" formControlName="companyName" />
                </div>
              </div>
              <div class="field">
                <label for="company-address">{{ 'cart.companyAddress' | transloco }}</label>
                <input id="company-address" formControlName="companyAddress" />
              </div>
            }
            <label class="check">
              <input
                type="checkbox"
                formControlName="terms"
                [attr.aria-invalid]="bad('terms')"
                aria-describedby="terms-e"
              />
              <span
                >{{ 'common.terms' | transloco }} (<a
                  [routerLink]="lang.link('/regulamin')"
                  target="_blank"
                  >{{ 'common.termsLink' | transloco }}</a
                >)</span
              >
            </label>
            @if (bad('terms')) {
              <p class="error" id="terms-e">{{ 'cart.termsRequired' | transloco }}</p>
            }
          </section>
        </div>

        <aside class="card summary" aria-labelledby="sum-h">
          <h2 id="sum-h">{{ 'cart.summary' | transloco }}</h2>
          <div aria-live="polite" aria-atomic="true">
            @if (quote(); as q) {
              <dl>
                <div>
                  <dt>{{ 'cart.subtotal' | transloco }}</dt>
                  <dd>{{ q.pricing.itemsSubtotal | money: lang.lang() }}</dd>
                </div>
                @if (q.pricing.promoDiscount) {
                  <div>
                    <dt>{{ 'cart.discount' | transloco }}</dt>
                    <dd>−{{ q.pricing.promoDiscount | money: lang.lang() }}</dd>
                  </div>
                }
                @if (q.pricing.packagingFee) {
                  <div>
                    <dt>{{ 'cart.packaging' | transloco }}</dt>
                    <dd>{{ q.pricing.packagingFee | money: lang.lang() }}</dd>
                  </div>
                }
                @if (cart.state().type === 'delivery') {
                  <div>
                    <dt>{{ 'cart.deliveryFee' | transloco }}</dt>
                    <dd>{{ q.pricing.deliveryFee | money: lang.lang() }}</dd>
                  </div>
                }
                @if (q.pricing.tip) {
                  <div>
                    <dt>{{ 'cart.tipLine' | transloco }}</dt>
                    <dd>{{ q.pricing.tip | money: lang.lang() }}</dd>
                  </div>
                }
                @if (q.pricing.voucherAmount) {
                  <div>
                    <dt>{{ 'cart.voucherLine' | transloco }}</dt>
                    <dd>−{{ q.pricing.voucherAmount | money: lang.lang() }}</dd>
                  </div>
                }
                <div class="total">
                  <dt>{{ 'cart.toPay' | transloco }}</dt>
                  <dd>{{ q.pricing.amountToPay | money: lang.lang() }}</dd>
                </div>
              </dl>
              @for (i of blockingIssues(); track $index) {
                <p class="alert alert--error">{{ i.message }}</p>
              }
            } @else if (loading()) {
              <p class="muted">{{ 'common.loading' | transloco }}</p>
            }
          </div>
          @if (submitError()) {
            <p class="alert alert--error" role="alert">{{ submitError() }}</p>
          }
          <button
            class="btn btn--lg btn--block"
            type="submit"
            [disabled]="busy() || !quote()?.canOrder"
          >
            @if (busy()) {
              {{ 'cart.paying' | transloco }}
            } @else if (quote()?.pricing?.amountToPay === 0 && quote()?.pricing?.voucherAmount) {
              {{ 'cart.payVoucher' | transloco }}
            } @else {
              {{
                'cart.pay'
                  | transloco: { amount: quote()?.pricing?.amountToPay ?? 0 | money: lang.lang() }
              }}
            }
          </button>
          <p class="hint center">
            <k-icon name="check" [size]="14" /> {{ 'cart.methods' | transloco }}
          </p>
        </aside>
      </form>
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
    .layout > div {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    @media (min-width: 1024px) {
      .layout {
        grid-template-columns: 1fr 380px;
      }
      .summary {
        position: sticky;
        top: 92px;
      }
    }
    .row {
      display: flex;
      gap: 8px;
    }
    .ok {
      color: var(--c-success);
      font-weight: 600;
    }
    .error {
      color: var(--c-danger);
      font-size: 0.9rem;
      margin: 4px 0;
    }
    .hint {
      font-size: 0.85rem;
      color: var(--c-ink-muted);
    }
    .center {
      text-align: center;
      display: flex;
      justify-content: center;
      gap: 6px;
      align-items: center;
    }
    fieldset {
      border: 0;
      padding: 0;
      margin: 12px 0 0;
    }
    legend {
      font-weight: 700;
      margin-bottom: 8px;
    }
    .custom-tip {
      max-width: 220px;
      margin-top: 12px;
    }
    .cutlery {
      margin-top: 12px;
    }
    dl {
      margin: 0 0 16px;
    }
    dl div {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      border-bottom: 1px dashed var(--c-line);
    }
    dd {
      margin: 0;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .total {
      font-size: 1.2rem;
      border-bottom: 0 !important;
      color: var(--c-green);
    }
  `,
})
export class CartPage {
  protected readonly lang = inject(LangService);
  protected readonly cart = inject(CartStore);
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly analytics = inject(Analytics);
  private readonly doc = inject(DOCUMENT);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly tipPresets = [0, 5, 10, 15] as const;
  protected readonly quote = signal<QuoteResponse | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly promoInput = signal(this.cart.state().promoCode);
  protected readonly voucherInput = signal(this.cart.state().voucherCode);
  protected readonly tipKind = computed(() => this.cart.state().tip.kind);
  protected readonly tipValue = computed(() => this.cart.state().tip.value);
  protected readonly lineProblems = computed(() =>
    (this.quote()?.issues ?? []).flatMap((i) => (i.lineIndex !== undefined ? [i.lineIndex] : [])),
  );
  protected readonly codeIssues = computed(() =>
    (this.quote()?.issues ?? []).filter(
      (i) => i.code.startsWith('PROMO') || i.code.startsWith('VOUCHER'),
    ),
  );
  protected readonly blockingIssues = computed(() =>
    (this.quote()?.issues ?? []).filter((i) => i.blocking),
  );
  private idempotencyKey: string | null = null;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[\d\s-]{9,20}$/)]],
    email: ['', [Validators.required, Validators.email]],
    street: [''],
    flat: [''],
    city: ['Warszawa'],
    instructions: [''],
    notes: [''],
    invoice: [false],
    nip: ['', nipValidator],
    companyName: [''],
    companyAddress: [''],
    terms: [false, Validators.requiredTrue],
  });

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      this.lang.lang();
      seo.set({ title: this.lang.t('cart.title'), noindex: true });
    });
    // Live quote with a 300 ms debounce (spec §6.6).
    let timer: ReturnType<typeof setTimeout> | undefined;
    let seq = 0;
    effect(() => {
      const req = this.cart.toQuote(this.lang.lang());
      clearTimeout(timer);
      this.idempotencyKey = null; // any change = a new order attempt
      timer = setTimeout(async () => {
        const mine = ++seq;
        this.loading.set(true);
        try {
          const q = await this.api.quote(req);
          if (mine !== seq) return;
          this.quote.set(q);
          // Items removed from the menu are dropped from the cart with a notice.
          const gone = q.issues
            .filter((i) => i.code === 'ITEM_NOT_FOUND' && i.lineIndex !== undefined)
            .map((i) => i.lineIndex!);
          this.cart.removeLines(gone);
        } catch {
          if (mine === seq) this.quote.set(null);
        } finally {
          if (mine === seq) this.loading.set(false);
        }
      }, 300);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
    effect(() => {
      const delivery = this.cart.state().type === 'delivery';
      const street = this.form.controls.street;
      street.setValidators(delivery ? [Validators.required, Validators.minLength(3)] : []);
      street.updateValueAndValidity({ emitEvent: false });
    });
  }

  protected bad(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected when(iso: string): string {
    return new Intl.DateTimeFormat(this.lang.lang() === 'pl' ? 'pl-PL' : 'en-GB', {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }

  protected setPromo(code: string): void {
    this.promoInput.set(code);
    this.cart.patch({ promoCode: code.trim().toUpperCase() });
  }
  protected setVoucher(code: string): void {
    this.voucherInput.set(code);
    this.cart.patch({ voucherCode: code.trim().toUpperCase() });
  }
  protected setTipPercent(value: 0 | 5 | 10 | 15): void {
    this.cart.patch({ tip: { kind: 'percent', value } });
  }
  protected setTipAmount(value: number): void {
    const v = Math.max(0, Math.min(20000, Math.round(Number.isFinite(value) ? value : 0)));
    this.cart.patch({ tip: { kind: 'amount', value: v } });
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.doc.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const q = this.quote();
    if (!q?.canOrder) return;
    const v = this.form.getRawValue();
    const s = this.cart.state();
    this.busy.set(true);
    this.submitError.set(null);
    this.idempotencyKey ??= crypto.randomUUID();
    this.analytics.track('begin_checkout', { value: q.pricing.amountToPay });
    try {
      const res = await this.api.createOrder(
        {
          ...this.cart.toQuote(this.lang.lang()),
          customer: { name: v.name, phone: v.phone, email: v.email },
          ...(s.type === 'delivery'
            ? {
                address: {
                  street: v.street,
                  flat: v.flat || undefined,
                  postcode: s.postcode,
                  city: v.city,
                  instructions: v.instructions || undefined,
                },
              }
            : {}),
          notes: v.notes,
          ...(v.invoice
            ? { invoice: { nip: v.nip, companyName: v.companyName, address: v.companyAddress } }
            : {}),
          consents: { terms: true },
        },
        this.idempotencyKey,
      );
      this.cart.clear();
      if (res.checkoutUrl) {
        this.doc.location.href = res.checkoutUrl;
      } else {
        this.analytics.track('purchase_order', { value: 0 });
        await this.router.navigateByUrl(this.lang.link(`/zamow/status/${res.publicId}`));
      }
    } catch (err) {
      this.submitError.set(toApiError(err).message);
      this.busy.set(false);
    }
  }
}
