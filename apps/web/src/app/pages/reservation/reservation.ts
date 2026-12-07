import { Component, effect, inject, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { addDays, localDateOf } from '@korzen/time';
import { Icon } from '@korzen/ui';
import { Analytics } from '../../core/analytics';
import { Api, toApiError } from '../../core/api';
import { ContentStore } from '../../core/content';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { Turnstile } from '../../components/turnstile';

@Component({
  selector: 'k-reservation-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoPipe, Icon, Turnstile],
  template: `
    <div class="container page">
      <h1>{{ 'reservation.title' | transloco }}</h1>
      <p class="lead">
        {{ 'reservation.lead' | transloco }}
        <a [routerLink]="lang.link('/wydarzenia')" fragment="zapytanie">{{
          'reservation.bigGroup' | transloco
        }}</a>
      </p>
      @if (done(); as d) {
        <p class="alert" role="status">
          <k-icon name="check" /> {{ 'reservation.success' | transloco: { when: d } }}
        </p>
      } @else {
        <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="grid-2">
            <div class="field">
              <label for="date">{{ 'reservation.date' | transloco }}</label>
              <input
                id="date"
                type="date"
                [min]="today"
                [max]="maxDate"
                [value]="date()"
                (change)="date.set($any($event.target).value)"
              />
            </div>
            <div class="field">
              <label for="guests">{{ 'reservation.guests' | transloco }}</label>
              <select
                id="guests"
                [value]="guests()"
                (change)="guests.set(+$any($event.target).value)"
              >
                @for (n of [1, 2, 3, 4, 5, 6, 7, 8]; track n) {
                  <option [value]="n">{{ n }}</option>
                }
              </select>
            </div>
          </div>
          <fieldset>
            <legend>{{ 'reservation.time' | transloco }}</legend>
            <div class="slots" role="radiogroup" aria-live="polite">
              @for (s of available(); track s.at) {
                <button
                  type="button"
                  role="radio"
                  class="chip"
                  [attr.aria-checked]="slot() === s.at"
                  (click)="slot.set(s.at)"
                >
                  {{ time(s.at) }}
                </button>
              } @empty {
                <p class="muted">
                  {{
                    avail.isLoading()
                      ? ('common.loading' | transloco)
                      : ('reservation.noSlots' | transloco)
                  }}
                </p>
              }
            </div>
            @if (tried() && !slot()) {
              <p class="error" role="alert">{{ 'reservation.chooseTime' | transloco }}</p>
            }
          </fieldset>
          <div class="grid-2">
            <div class="field">
              <label for="r-name">{{ 'reservation.name' | transloco }}</label>
              <input
                id="r-name"
                formControlName="name"
                autocomplete="name"
                [attr.aria-invalid]="bad('name')"
                aria-describedby="rn-e"
              />
              @if (bad('name')) {
                <span class="error" id="rn-e">{{ 'common.required' | transloco }}</span>
              }
            </div>
            <div class="field">
              <label for="r-phone">{{ 'reservation.phone' | transloco }}</label>
              <input
                id="r-phone"
                type="tel"
                formControlName="phone"
                autocomplete="tel"
                [attr.aria-invalid]="bad('phone')"
                aria-describedby="rp-e"
              />
              @if (bad('phone')) {
                <span class="error" id="rp-e">{{ 'common.invalidPhone' | transloco }}</span>
              }
            </div>
          </div>
          <div class="field">
            <label for="r-email">{{ 'reservation.email' | transloco }}</label>
            <input
              id="r-email"
              type="email"
              formControlName="email"
              autocomplete="email"
              [attr.aria-invalid]="bad('email')"
              aria-describedby="re-e"
            />
            @if (bad('email')) {
              <span class="error" id="re-e">{{ 'common.invalidEmail' | transloco }}</span>
            }
          </div>
          <div class="field">
            <label for="r-notes">{{ 'reservation.notes' | transloco }}</label>
            <textarea id="r-notes" rows="2" maxlength="500" formControlName="notes"></textarea>
          </div>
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
            {{ 'reservation.submit' | transloco }}
          </button>
        </form>
      }
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
      max-width: 820px;
    }
    .lead {
      font-size: 1.1rem;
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
    .slots {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .slots .chip {
      min-width: 76px;
      justify-content: center;
      font-variant-numeric: tabular-nums;
    }
    .error {
      color: var(--c-danger);
      font-size: 0.9rem;
    }
  `,
})
export class ReservationPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly analytics = inject(Analytics);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly today = localDateOf(new Date());
  protected readonly maxDate = addDays(this.today, 30);
  protected readonly date = signal(this.today);
  protected readonly guests = signal(2);
  protected readonly slot = signal<string | null>(null);
  protected readonly tried = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal<string | null>(null);
  protected readonly siteKey = signal<string | null>(null);
  protected token = '';
  protected readonly avail = resource({
    params: () => ({ date: this.date(), guests: this.guests() }),
    loader: ({ params }) => this.api.availability(params.date, params.guests),
  });
  protected available() {
    return (this.avail.value()?.slots ?? []).filter((s) => s.available);
  }

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[\d\s-]{9,20}$/)]],
    email: ['', [Validators.required, Validators.email]],
    notes: [''],
    terms: [false, Validators.requiredTrue],
  });

  constructor() {
    void inject(ContentStore)
      .settings()
      .then((s) => this.siteKey.set(s.turnstileSiteKey));
    const seo = inject(Seo);
    effect(() => {
      this.lang.lang();
      seo.set({
        title: this.lang.t('reservation.title'),
        description: this.lang.t('reservation.lead'),
      });
    });
    effect(() => {
      this.date();
      this.guests();
      this.slot.set(null);
    });
  }

  protected time(iso: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }

  protected bad(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected async submit(): Promise<void> {
    this.tried.set(true);
    this.form.markAllAsTouched();
    const slot = this.slot();
    if (this.form.invalid || !slot) return;
    this.busy.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    try {
      await this.api.reserve({
        startsAt: slot,
        guests: this.guests(),
        name: v.name,
        phone: v.phone,
        email: v.email,
        notes: v.notes,
        locale: this.lang.lang(),
        consents: { terms: true },
        turnstileToken: this.token || undefined,
      });
      this.analytics.track('reservation_submit', { guests: this.guests() });
      this.done.set(`${this.date()} ${this.time(slot)}`);
    } catch (err) {
      this.error.set(toApiError(err).message);
      this.avail.reload();
    } finally {
      this.busy.set(false);
    }
  }
}
