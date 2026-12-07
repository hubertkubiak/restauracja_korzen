import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import type { VoucherSettings } from '@korzen/contracts';
import { Icon, MoneyPipe } from '@korzen/ui';
import { Analytics } from '../../core/analytics';
import { Api, toApiError } from '../../core/api';
import { ContentStore } from '../../core/content';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { Turnstile } from '../../components/turnstile';

@Component({
  selector: 'k-vouchers-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoPipe, MoneyPipe, Icon, Turnstile],
  template: `
    <div class="container page">
      <h1>{{ 'vouchers.title' | transloco }}</h1>
      <p class="lead">{{ 'vouchers.lead' | transloco }}</p>
      @if (status() === 'dziekujemy') {
        <p class="alert" role="status">
          <k-icon name="check" /> {{ 'vouchers.thanks' | transloco }}
          <a [routerLink]="lang.link('/demo/skrzynka')">{{ 'demo.inbox' | transloco }}</a>
        </p>
      } @else if (status() === 'anulowano') {
        <p class="alert alert--warn" role="status">{{ 'vouchers.cancelled' | transloco }}</p>
      }
      @if (settings(); as s) {
        <form class="layout" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="card">
            <fieldset>
              <legend>{{ 'vouchers.amount' | transloco }}</legend>
              <div class="chips" role="radiogroup">
                @for (a of s.presetAmounts; track a) {
                  <button
                    type="button"
                    role="radio"
                    class="chip"
                    [attr.aria-checked]="!custom() && amount() === a"
                    (click)="pick(a)"
                  >
                    {{ a | money: lang.lang() }}
                  </button>
                }
                <button
                  type="button"
                  role="radio"
                  class="chip"
                  [attr.aria-checked]="custom()"
                  (click)="custom.set(true)"
                >
                  {{ 'vouchers.custom' | transloco }}
                </button>
              </div>
              @if (custom()) {
                <div class="field custom">
                  <label for="custom-amount">{{ 'vouchers.customLabel' | transloco }}</label>
                  <input
                    id="custom-amount"
                    type="number"
                    min="50"
                    max="1000"
                    step="1"
                    formControlName="customZl"
                    [attr.aria-invalid]="bad('customZl')"
                    aria-describedby="custom-e"
                  />
                  @if (bad('customZl')) {
                    <span class="error" id="custom-e">50–1000 zł</span>
                  }
                </div>
              }
            </fieldset>
            <fieldset>
              <legend>{{ 'vouchers.template' | transloco }}</legend>
              <div class="templates" role="radiogroup">
                @for (t of s.templates; track t.id) {
                  <label
                    class="tpl"
                    [style.background]="t.colors.background"
                    [style.color]="t.colors.foreground"
                    [class.is-active]="form.controls.templateId.value === t.id"
                  >
                    <input type="radio" formControlName="templateId" [value]="t.id" />
                    {{ t.name[lang.lang()] }}
                  </label>
                }
              </div>
            </fieldset>
            <h2>{{ 'vouchers.buyer' | transloco }}</h2>
            <div class="grid-2">
              <div class="field">
                <label for="b-name">{{ 'vouchers.buyerName' | transloco }}</label>
                <input
                  id="b-name"
                  formControlName="buyerName"
                  autocomplete="name"
                  [attr.aria-invalid]="bad('buyerName')"
                  aria-describedby="bn-e"
                />
                @if (bad('buyerName')) {
                  <span class="error" id="bn-e">{{ 'common.required' | transloco }}</span>
                }
              </div>
              <div class="field">
                <label for="b-email">{{ 'vouchers.buyerEmail' | transloco }}</label>
                <input
                  id="b-email"
                  type="email"
                  formControlName="buyerEmail"
                  autocomplete="email"
                  [attr.aria-invalid]="bad('buyerEmail')"
                  aria-describedby="be-e"
                />
                @if (bad('buyerEmail')) {
                  <span class="error" id="be-e">{{ 'common.invalidEmail' | transloco }}</span>
                }
              </div>
            </div>
            <h2>{{ 'vouchers.recipient' | transloco }}</h2>
            <div class="grid-2">
              <div class="field">
                <label for="r-name">{{ 'vouchers.recipientName' | transloco }}</label>
                <input id="r-name" formControlName="recipientName" />
              </div>
              <div class="field">
                <label for="r-email">{{ 'vouchers.recipientEmail' | transloco }}</label>
                <input
                  id="r-email"
                  type="email"
                  formControlName="recipientEmail"
                  [attr.aria-invalid]="bad('recipientEmail')"
                />
              </div>
            </div>
            <div class="field">
              <label for="dedication">{{ 'vouchers.dedication' | transloco }}</label>
              <textarea
                id="dedication"
                rows="2"
                maxlength="200"
                formControlName="dedication"
              ></textarea>
            </div>
            <label class="check"
              ><input type="checkbox" formControlName="schedule" />
              {{ 'vouchers.schedule' | transloco }}</label
            >
            @if (form.controls.schedule.value) {
              <div class="field">
                <label for="send-at">{{ 'vouchers.sendAt' | transloco }}</label>
                <input
                  id="send-at"
                  type="datetime-local"
                  formControlName="sendAt"
                  [attr.aria-invalid]="bad('sendAt')"
                />
              </div>
            }
            <label class="check">
              <input type="checkbox" formControlName="terms" [attr.aria-invalid]="bad('terms')" />
              <span
                >{{ 'common.terms' | transloco }} (<a
                  [routerLink]="lang.link('/regulamin')"
                  target="_blank"
                  >{{ 'common.termsLink' | transloco }}</a
                >)</span
              >
            </label>
            <k-turnstile [siteKey]="siteKey()" [lang]="lang.lang()" (token)="token = $event" />
            @if (error()) {
              <p class="alert alert--error" role="alert">{{ error() }}</p>
            }
            <button class="btn btn--lg" type="submit" [disabled]="busy()">
              {{ 'vouchers.buy' | transloco: { amount: (finalAmount() | money: lang.lang()) } }}
            </button>
            <p>
              <a [routerLink]="lang.link('/vouchery/sprawdz')">{{
                'vouchers.check' | transloco
              }}</a>
            </p>
          </div>

          <aside aria-labelledby="preview-h">
            <h2 id="preview-h" class="visually-hidden">{{ 'vouchers.preview' | transloco }}</h2>
            <div
              class="preview"
              [style.background]="tpl()?.colors?.background"
              [style.color]="tpl()?.colors?.foreground"
              aria-hidden="true"
            >
              <span class="p-logo">Korzeń</span>
              <span class="p-kind" [style.border-color]="tpl()?.colors?.accent">{{
                'vouchers.title' | transloco
              }}</span>
              <span class="p-amount">{{ finalAmount() | money: lang.lang() }}</span>
              @if (form.controls.recipientName.value) {
                <span>→ {{ form.controls.recipientName.value }}</span>
              }
              @if (form.controls.dedication.value) {
                <span class="p-ded">„{{ form.controls.dedication.value }}”</span>
              }
              <span class="p-qr">QR</span>
            </div>
            <p class="muted small">{{ 'vouchers.validity' | transloco }}</p>
          </aside>
        </form>
      }
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
    }
    .lead {
      font-size: 1.1rem;
      max-width: 70ch;
    }
    .layout {
      display: grid;
      gap: 24px;
      grid-template-columns: 1fr;
      align-items: start;
    }
    @media (min-width: 960px) {
      .layout {
        grid-template-columns: 1fr 380px;
      }
      aside {
        position: sticky;
        top: 92px;
      }
    }
    fieldset {
      border: 0;
      padding: 0;
      margin: 0 0 20px;
    }
    legend {
      font-weight: 700;
      margin-bottom: 8px;
    }
    h2 {
      font-size: 1.2rem;
      margin-top: 12px;
    }
    .custom {
      max-width: 260px;
      margin-top: 12px;
    }
    .templates {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .tpl {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 12px 16px;
      border-radius: var(--radius);
      cursor: pointer;
      border: 3px solid transparent;
      font-weight: 600;
    }
    .tpl.is-active {
      border-color: var(--c-terracotta-700);
    }
    .error {
      color: var(--c-danger);
      font-size: 0.85rem;
    }
    .preview {
      aspect-ratio: 210 / 148;
      border-radius: var(--radius-lg);
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      position: relative;
      box-shadow: var(--shadow-lg);
      overflow: hidden;
    }
    .p-logo {
      font-family: var(--font-serif);
      font-size: 1.6rem;
      font-weight: 600;
    }
    .p-kind {
      border-bottom: 3px solid;
      align-self: flex-start;
      padding-bottom: 2px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      font-weight: 700;
      font-size: 0.8rem;
      margin-top: 12px;
    }
    .p-amount {
      font-family: var(--font-serif);
      font-size: 2.4rem;
      font-weight: 600;
    }
    .p-ded {
      font-style: italic;
      font-size: 0.9rem;
      max-width: 65%;
    }
    .p-qr {
      position: absolute;
      right: 20px;
      bottom: 20px;
      width: 72px;
      height: 72px;
      background: #fff;
      color: #1e1e1c;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
    }
    .small {
      font-size: 0.85rem;
      margin-top: 8px;
    }
  `,
})
export class VouchersPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly content = inject(ContentStore);
  private readonly analytics = inject(Analytics);
  private readonly doc = inject(DOCUMENT);
  private readonly fb = inject(FormBuilder).nonNullable;
  readonly status = input<string>();
  protected readonly settings = signal<VoucherSettings | null>(null);
  protected readonly siteKey = signal<string | null>(null);
  protected readonly amount = signal(15000);
  protected readonly custom = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected token = '';

  protected readonly form = this.fb.group({
    customZl: [100, [Validators.min(50), Validators.max(1000)]],
    templateId: ['uniwersalny'],
    buyerName: ['', [Validators.required, Validators.minLength(2)]],
    buyerEmail: ['', [Validators.required, Validators.email]],
    recipientName: [''],
    recipientEmail: ['', Validators.email],
    dedication: [''],
    schedule: [false],
    sendAt: [''],
    terms: [false, Validators.requiredTrue],
  });
  private readonly formValue = signal(this.form.getRawValue());
  protected readonly finalAmount = computed(() =>
    this.custom() ? Math.round(Number(this.formValue().customZl) || 0) * 100 : this.amount(),
  );
  protected readonly tpl = computed(
    () => this.settings()?.templates.find((t) => t.id === this.formValue().templateId) ?? null,
  );

  constructor() {
    this.form.valueChanges.subscribe(() => this.formValue.set(this.form.getRawValue()));
    void this.content.settings().then((s) => {
      this.settings.set(s.vouchers);
      this.siteKey.set(s.turnstileSiteKey);
    });
    const seo = inject(Seo);
    effect(() => {
      this.lang.lang();
      seo.set({ title: this.lang.t('vouchers.title'), description: this.lang.t('vouchers.lead') });
    });
  }

  protected pick(a: number): void {
    this.custom.set(false);
    this.amount.set(a);
  }

  protected bad(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    const v = this.form.getRawValue();
    if (
      this.form.invalid ||
      (this.custom() && (Number(v.customZl) < 50 || Number(v.customZl) > 1000))
    )
      return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const recipient =
        v.recipientName && v.recipientEmail
          ? { name: v.recipientName, email: v.recipientEmail }
          : undefined;
      const res = await this.api.buyVoucher({
        amount: this.finalAmount(),
        templateId: v.templateId,
        buyer: { name: v.buyerName, email: v.buyerEmail },
        recipient,
        dedication: v.dedication || undefined,
        sendAt: v.schedule && v.sendAt && recipient ? new Date(v.sendAt).toISOString() : undefined,
        locale: this.lang.lang(),
        consents: { terms: true },
        turnstileToken: this.token || undefined,
      });
      this.analytics.track('purchase_voucher', { value: this.finalAmount() });
      this.doc.location.href = res.checkoutUrl;
    } catch (err) {
      this.error.set(toApiError(err).message);
      this.busy.set(false);
    }
  }
}
