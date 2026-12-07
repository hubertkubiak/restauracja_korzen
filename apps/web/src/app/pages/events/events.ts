import { Component, effect, inject, resource, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import type { InquiryKind } from '@korzen/contracts';
import { Icon, MoneyPipe } from '@korzen/ui';
import { Analytics } from '../../core/analytics';
import { Api, toApiError } from '../../core/api';
import { ContentStore } from '../../core/content';
import { LangService } from '../../core/i18n/i18n';
import { eventLd } from '../../core/json-ld';
import { Seo } from '../../core/seo';
import { Turnstile } from '../../components/turnstile';

@Component({
  selector: 'k-events-page',
  imports: [ReactiveFormsModule, TranslocoPipe, MoneyPipe, Icon, Turnstile],
  template: `
    <div class="container page">
      <h1>{{ 'events.title' | transloco }}</h1>
      <p class="lead">{{ 'events.lead' | transloco }}</p>

      <h2>{{ 'events.upcoming' | transloco }}</h2>
      <div class="events">
        @for (e of events.value() ?? []; track e.slug) {
          <article class="card event">
            <p class="eyebrow">{{ dateLabel(e.date) }}</p>
            <h3>{{ e.title[lang.lang()] }}</h3>
            <p>{{ e.description[lang.lang()] }}</p>
            <p class="meta">
              <span class="price">{{ e.price | money: lang.lang() }}</span>
              {{ 'events.perPerson' | transloco }} ·
              {{ 'events.seats' | transloco: { seats: e.seats } }}
            </p>
            <button type="button" class="btn btn--sm btn--green" (click)="ask(e.slug)">
              {{ 'events.ask' | transloco }}
            </button>
          </article>
        } @empty {
          <p class="muted">{{ 'events.noEvents' | transloco }}</p>
        }
      </div>

      <section class="card form-card" id="zapytanie" aria-labelledby="inq-h">
        <h2 id="inq-h" tabindex="-1">{{ 'events.inquiry' | transloco }}</h2>
        @if (sent()) {
          <p class="alert" role="status"><k-icon name="check" /> {{ 'events.sent' | transloco }}</p>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="grid-2">
              <div class="field">
                <label for="kind">{{ 'events.kind' | transloco }}</label>
                <select id="kind" formControlName="kind">
                  @for (k of kinds; track k) {
                    <option [value]="k">{{ 'events.kinds.' + k | transloco }}</option>
                  }
                </select>
              </div>
              <div class="field">
                <label for="date">{{ 'events.date' | transloco }}</label>
                <input
                  id="date"
                  type="date"
                  formControlName="date"
                  [attr.aria-invalid]="invalid('date')"
                  aria-describedby="date-err"
                />
                @if (invalid('date')) {
                  <span class="error" id="date-err">{{ 'common.required' | transloco }}</span>
                }
              </div>
              <div class="field">
                <label for="guests">{{ 'events.guests' | transloco }}</label>
                <input id="guests" type="number" min="1" max="200" formControlName="guests" />
              </div>
              <div class="field">
                <label for="budget">{{ 'events.budget' | transloco }}</label>
                <input id="budget" type="number" min="0" formControlName="budget" />
              </div>
            </div>
            <div class="field">
              <label for="message">{{ 'events.message' | transloco }}</label>
              <textarea
                id="message"
                rows="4"
                formControlName="message"
                maxlength="2000"
                [attr.aria-invalid]="invalid('message')"
                aria-describedby="msg-err"
              ></textarea>
              @if (invalid('message')) {
                <span class="error" id="msg-err"
                  >{{ 'common.required' | transloco }} (min. 10)</span
                >
              }
            </div>
            <div class="grid-2">
              <div class="field">
                <label for="name">{{ 'reservation.name' | transloco }}</label>
                <input
                  id="name"
                  autocomplete="name"
                  formControlName="name"
                  [attr.aria-invalid]="invalid('name')"
                  aria-describedby="name-err"
                />
                @if (invalid('name')) {
                  <span class="error" id="name-err">{{ 'common.required' | transloco }}</span>
                }
              </div>
              <div class="field">
                <label for="phone">{{ 'reservation.phone' | transloco }}</label>
                <input
                  id="phone"
                  type="tel"
                  autocomplete="tel"
                  formControlName="phone"
                  [attr.aria-invalid]="invalid('phone')"
                  aria-describedby="phone-err"
                />
                @if (invalid('phone')) {
                  <span class="error" id="phone-err">{{ 'common.invalidPhone' | transloco }}</span>
                }
              </div>
            </div>
            <div class="field">
              <label for="email">{{ 'reservation.email' | transloco }}</label>
              <input
                id="email"
                type="email"
                autocomplete="email"
                formControlName="email"
                [attr.aria-invalid]="invalid('email')"
                aria-describedby="email-err"
              />
              @if (invalid('email')) {
                <span class="error" id="email-err">{{ 'common.invalidEmail' | transloco }}</span>
              }
            </div>
            <k-turnstile [siteKey]="siteKey()" [lang]="lang.lang()" (token)="token = $event" />
            @if (error()) {
              <p class="alert alert--error" role="alert">{{ error() }}</p>
            }
            <button class="btn" type="submit" [disabled]="busy()">
              {{ 'common.send' | transloco }}
            </button>
          </form>
        }
      </section>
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
    .events {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      margin-bottom: 40px;
    }
    .event {
      display: flex;
      flex-direction: column;
    }
    .event button {
      align-self: flex-start;
      margin-top: auto;
    }
    .meta {
      color: var(--c-ink-muted);
    }
    .form-card {
      max-width: 760px;
    }
  `,
})
export class EventsPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);
  private readonly content = inject(ContentStore);
  private readonly analytics = inject(Analytics);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly events = resource({ loader: () => this.api.events() });
  protected readonly kinds: InquiryKind[] = ['tasting_dinner', 'company', 'private', 'catering'];
  protected readonly sent = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly siteKey = signal<string | null>(null);
  protected token = '';
  private eventSlug: string | undefined;

  protected readonly form = this.fb.group({
    kind: ['company' as InquiryKind],
    date: ['', Validators.required],
    guests: [10, [Validators.required, Validators.min(1), Validators.max(200)]],
    budget: [null as number | null],
    message: ['', [Validators.required, Validators.minLength(10)]],
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[\d\s-]{9,20}$/)]],
    email: ['', [Validators.required, Validators.email]],
  });

  constructor() {
    void this.content
      .settings()
      .then((s) => this.siteKey.set(s.turnstileSiteKey))
      .catch(() => undefined);
    effect(() => {
      const biz = this.content.business();
      const lang = this.lang.lang();
      this.seo.set({
        title: this.lang.t('events.title'),
        description: this.lang.t('events.lead'),
        jsonLd: biz ? (this.events.value() ?? []).map((e) => eventLd(e, biz, lang)) : [],
      });
    });
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected ask(slug: string): void {
    this.eventSlug = slug;
    this.form.patchValue({ kind: 'tasting_dinner' });
    const h = document.getElementById('inq-h');
    h?.scrollIntoView({ behavior: 'smooth' });
    h?.focus({ preventScroll: true });
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    try {
      await this.api.inquiry({
        ...v,
        guests: Number(v.guests),
        budget: v.budget ? Math.round(Number(v.budget)) * 100 : undefined,
        eventSlug: this.eventSlug,
        turnstileToken: this.token || undefined,
      });
      this.analytics.track('event_inquiry_submit');
      this.sent.set(true);
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected dateLabel(iso: string): string {
    return new Intl.DateTimeFormat(this.lang.lang() === 'pl' ? 'pl-PL' : 'en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }
}
