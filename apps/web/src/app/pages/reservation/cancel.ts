import { Component, effect, inject, input, resource, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Api, toApiError } from '../../core/api';
import { LangService } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';

@Component({
  selector: 'k-cancel-reservation',
  imports: [TranslocoPipe],
  template: `
    <div class="container page">
      <h1>{{ 'reservation.cancelTitle' | transloco }}</h1>
      @if (r.value(); as res) {
        <div class="card">
          <p>
            {{
              'reservation.cancelInfo' | transloco: { when: when(res.startsAt), guests: res.guests }
            }}
          </p>
          <p>
            Status:
            <strong>{{
              'reservation.status.' + (cancelled() ? 'cancelled' : res.status) | transloco
            }}</strong>
          </p>
          @if (cancelled()) {
            <p class="alert" role="status">{{ 'reservation.cancelled' | transloco }}</p>
          } @else if (res.cancellable) {
            <button type="button" class="btn" (click)="cancel()">
              {{ 'reservation.cancelConfirm' | transloco }}
            </button>
          } @else {
            <p class="alert alert--warn">{{ 'reservation.notCancellable' | transloco }}</p>
          }
          @if (error()) {
            <p class="alert alert--error" role="alert">{{ error() }}</p>
          }
        </div>
      } @else if (r.error()) {
        <p class="alert alert--error">{{ 'reservation.notFound' | transloco }}</p>
      }
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
      max-width: 640px;
    }
  `,
})
export class CancelReservationPage {
  protected readonly lang = inject(LangService);
  private readonly api = inject(Api);
  readonly token = input.required<string>();
  protected readonly cancelled = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly r = resource({
    params: () => this.token(),
    loader: ({ params }) => this.api.reservationByToken(params),
  });

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      this.lang.lang();
      seo.set({ title: this.lang.t('reservation.cancelTitle'), noindex: true });
    });
  }

  protected when(iso: string): string {
    return new Intl.DateTimeFormat(this.lang.lang() === 'pl' ? 'pl-PL' : 'en-GB', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }

  protected async cancel(): Promise<void> {
    try {
      await this.api.cancelReservation(this.token());
      this.cancelled.set(true);
    } catch (err) {
      this.error.set(toApiError(err).message);
    }
  }
}
