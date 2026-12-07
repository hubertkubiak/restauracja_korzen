import { Component, computed, inject, input, output, signal } from '@angular/core';
import type { AdminOrder } from '@korzen/contracts';
import { nextStatus } from '@korzen/orders';
import { Icon, MoneyPipe } from '@korzen/ui';
import { PanelAuth } from '../auth';

export type CardAction =
  | { kind: 'accept'; eta: number }
  | { kind: 'next' }
  | { kind: 'reject'; reason: string }
  | { kind: 'cancel'; reason: string }
  | { kind: 'refund'; amount: number; reason: string }
  | { kind: 'pos'; value: boolean }
  | { kind: 'print' };

const NEXT_LABEL: Record<string, string> = {
  in_preparation: 'Zacznij przygotowanie',
  ready: 'Gotowe do odbioru',
  out_for_delivery: 'Wydaj kurierowi',
  completed: 'Zakończ',
};

@Component({
  selector: 'k-order-card',
  imports: [MoneyPipe, Icon],
  template: `
    @let o = order();
    <article class="card" [class.new]="o.status === 'paid'" [attr.aria-labelledby]="'o-' + o.id">
      <header>
        <h3 [id]="'o-' + o.id">{{ o.number }}</h3>
        <span class="badge" [class.badge--warn]="o.type === 'delivery'"
          ><k-icon [name]="o.type === 'pickup' ? 'bag' : 'bike'" [size]="14" />{{
            o.type === 'pickup' ? 'Odbiór' : 'Dowóz'
          }}</span
        >
        <span
          class="timer"
          [class.late]="minutes() >= 5 && o.status === 'paid'"
          title="Czas od opłacenia"
          >{{ minutes() }} min</span
        >
      </header>
      <p class="when">
        @if (o.isAsap) {
          Jak najszybciej
        } @else {
          Na {{ time(o.scheduledFor!) }}
        }
        @if (o.etaAt) {
          · ETA {{ time(o.etaAt) }}
        }
      </p>
      <ul class="lines">
        @for (l of o.lines; track $index) {
          <li>
            <strong>{{ l.quantity }}×</strong> {{ l.name }}
            @if (l.options.length) {
              <span class="opts">{{ optionNames(l.options) }}</span>
            }
            @if (l.notes) {
              <span class="note">⚠ {{ l.notes }}</span>
            }
          </li>
        }
      </ul>
      @if (o.notes) {
        <p class="note block">Uwagi: {{ o.notes }}</p>
      }
      <dl class="meta">
        <div>
          <dt>Gość</dt>
          <dd>
            {{ o.customerName }}, <a [href]="'tel:' + o.phone">{{ o.phone }}</a>
          </dd>
        </div>
        @if (o.address; as a) {
          <div>
            <dt>Adres</dt>
            <dd>
              <a
                [href]="mapUrl(a.street + ', ' + a.postcode + ' ' + a.city)"
                target="_blank"
                rel="noopener"
                >{{ a.street }}{{ a.flat ? '/' + a.flat : '' }}, {{ a.postcode }}</a
              >{{ a.instructions ? ' — ' + a.instructions : '' }}
            </dd>
          </div>
        }
        <div>
          <dt>Razem</dt>
          <dd>
            {{ o.pricing.totalBeforeVoucher | money }}
            @if (o.pricing.tip) {
              · napiwek {{ o.pricing.tip | money }}
            }
            @if (o.invoice) {
              · <strong>FAKTURA</strong>
            }
            @if (o.cutlery) {
              · sztućce
            }
          </dd>
        </div>
        @if (o.refundedAmount) {
          <div>
            <dt>Zwrot</dt>
            <dd>{{ o.refundedAmount | money }}</dd>
          </div>
        }
      </dl>
      <label class="check pos"
        ><input
          type="checkbox"
          [checked]="o.posRegistered"
          (change)="act.emit({ kind: 'pos', value: $any($event.target).checked })"
        />
        Nabite na kasę</label
      >

      <div class="actions">
        @if (o.status === 'paid') {
          <div class="eta" role="group" aria-label="Akceptuj z czasem realizacji">
            @for (m of [15, 30, 45, 60]; track m) {
              <button
                type="button"
                class="btn btn--lg btn--green"
                (click)="act.emit({ kind: 'accept', eta: m })"
              >
                Akceptuj {{ m }}′
              </button>
            }
          </div>
        } @else if (next(); as n) {
          <button
            type="button"
            class="btn btn--lg btn--green btn--block"
            (click)="act.emit({ kind: 'next' })"
          >
            {{ nextLabel[n] }}
          </button>
        }
        <div class="secondary">
          <button
            type="button"
            class="btn btn--sm btn--ghost"
            (click)="act.emit({ kind: 'print' })"
          >
            <k-icon name="printer" [size]="16" />Bon
          </button>
          @if (o.status === 'paid') {
            <button type="button" class="btn btn--sm btn--ghost" (click)="mode.set('reject')">
              Odrzuć
            </button>
          }
          @if (auth.can('manager')) {
            <button type="button" class="btn btn--sm btn--ghost" (click)="mode.set('cancel')">
              Anuluj
            </button>
            <button type="button" class="btn btn--sm btn--ghost" (click)="mode.set('refund')">
              Zwrot częściowy
            </button>
          }
        </div>
        @if (mode(); as m) {
          <form class="reason" (submit)="$event.preventDefault(); confirm()">
            @if (m === 'refund') {
              <label [for]="'amt-' + o.id">Kwota zwrotu (zł)</label>
              <input
                [id]="'amt-' + o.id"
                type="number"
                min="1"
                step="0.01"
                [value]="refundZl()"
                (input)="refundZl.set(+$any($event.target).value)"
              />
            }
            <label [for]="'rsn-' + o.id"
              >Powód ({{
                m === 'reject' ? 'odrzucenia' : m === 'cancel' ? 'anulowania' : 'zwrotu'
              }})</label
            >
            <input
              [id]="'rsn-' + o.id"
              [value]="reason()"
              (input)="reason.set($any($event.target).value)"
              required
              minlength="3"
            />
            <div class="row">
              <button type="submit" class="btn btn--sm" [disabled]="reason().trim().length < 3">
                Potwierdź
              </button>
              <button type="button" class="btn btn--sm btn--ghost" (click)="mode.set(null)">
                Wróć
              </button>
            </div>
          </form>
        }
      </div>
    </article>
  `,
  styles: `
    .card {
      padding: 16px;
      border-left: 6px solid var(--c-line);
    }
    .card.new {
      border-left-color: var(--c-terracotta-700);
      animation: pulse 1.6s ease-in-out infinite;
    }
    @keyframes pulse {
      0%,
      100% {
        box-shadow: var(--shadow);
      }
      50% {
        box-shadow: 0 0 0 6px rgb(156 72 36 / 25%);
      }
    }
    header {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    h3 {
      margin: 0;
      font-family: var(--font-sans);
      font-size: 1.3rem;
    }
    .timer {
      margin-left: auto;
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      color: var(--c-ink-muted);
    }
    .timer.late {
      color: var(--c-danger);
    }
    .when {
      margin: 4px 0 8px;
      font-weight: 600;
      color: var(--c-green);
    }
    .lines {
      list-style: none;
      padding: 0;
      margin: 0 0 8px;
      font-size: 1.05rem;
    }
    .lines li {
      padding: 4px 0;
      border-bottom: 1px dashed var(--c-line);
    }
    .opts {
      display: block;
      font-size: 0.9rem;
      color: var(--c-ink-muted);
    }
    .note {
      display: block;
      background: var(--c-warning-bg);
      color: #5c3f00;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 6px;
      margin-top: 2px;
    }
    .note.block {
      margin: 8px 0;
    }
    .meta {
      font-size: 0.9rem;
      margin: 8px 0;
    }
    .meta div {
      display: flex;
      gap: 6px;
    }
    dt {
      color: var(--c-ink-muted);
      min-width: 56px;
    }
    dd {
      margin: 0;
    }
    .pos {
      font-size: 0.9rem;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .eta {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .secondary {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .reason {
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: var(--c-cream);
      padding: 10px;
      border-radius: 10px;
    }
    .reason input {
      min-height: 40px;
      padding: 6px 10px;
      border-radius: 8px;
      border: 1.5px solid #8a8272;
    }
    .row {
      display: flex;
      gap: 8px;
    }
  `,
})
export class OrderCard {
  protected readonly auth = inject(PanelAuth);
  readonly order = input.required<AdminOrder>();
  readonly now = input.required<number>();
  readonly act = output<CardAction>();
  protected readonly mode = signal<'reject' | 'cancel' | 'refund' | null>(null);
  protected readonly reason = signal('');
  protected readonly refundZl = signal(0);
  protected readonly nextLabel = NEXT_LABEL;
  protected readonly next = computed(() => nextStatus(this.order().status, this.order().type));
  protected readonly minutes = computed(() => {
    const paid = this.order().paidAt;
    return paid ? Math.max(0, Math.floor((this.now() - Date.parse(paid)) / 60_000)) : 0;
  });

  protected confirm(): void {
    const m = this.mode();
    const reason = this.reason().trim();
    if (!m || reason.length < 3) return;
    if (m === 'refund')
      this.act.emit({ kind: 'refund', amount: Math.round(this.refundZl() * 100), reason });
    else this.act.emit({ kind: m, reason });
    this.mode.set(null);
    this.reason.set('');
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
  protected mapUrl(q: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }
}
