import { Component, computed, inject, resource, signal } from '@angular/core';
import { addDays, localDateOf } from '@korzen/time';
import { Icon, MoneyPipe } from '@korzen/ui';
import { Api } from '../core/api';

/** Sales report with a hand-made SVG bar chart (no chart library) and CSV export. */
@Component({
  selector: 'k-panel-reports',
  imports: [MoneyPipe, Icon],
  template: `
    <div class="head">
      <h1>Raporty</h1>
      <div class="controls">
        <label
          >Od <input type="date" [value]="from()" (change)="from.set($any($event.target).value)"
        /></label>
        <label
          >Do <input type="date" [value]="to()" (change)="to.set($any($event.target).value)"
        /></label>
        <div class="chips">
          @for (g of groups; track g.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="groupBy() === g.id"
              (click)="groupBy.set(g.id)"
            >
              {{ g.label }}
            </button>
          }
        </div>
        <a class="btn btn--sm btn--green" [href]="csvUrl()" download
          ><k-icon name="external" [size]="16" />Eksport CSV</a
        >
      </div>
    </div>
    @if (report.value(); as r) {
      <div class="tiles">
        <div class="card tile">
          <span>Zamówienia</span><strong>{{ r.orders.count }}</strong>
        </div>
        <div class="card tile">
          <span>Wartość</span><strong>{{ r.orders.value | money }}</strong>
        </div>
        <div class="card tile">
          <span>Średni koszyk</span><strong>{{ r.orders.averageBasket | money }}</strong>
        </div>
        <div class="card tile">
          <span>Odbiór / dowóz</span
          ><strong>{{ r.orders.pickup }} / {{ r.orders.delivery }}</strong>
        </div>
        <div class="card tile">
          <span>Napiwki</span><strong>{{ r.orders.tips | money }}</strong>
        </div>
      </div>
      <section class="card">
        <h2>Wartość zamówień</h2>
        <svg
          [attr.viewBox]="'0 0 ' + chartW + ' 220'"
          class="chart"
          role="img"
          [attr.aria-label]="'Wykres słupkowy wartości zamówień w ' + r.series.length + ' okresach'"
        >
          @for (b of bars(); track b.period) {
            <g>
              <rect
                [attr.x]="b.x"
                [attr.y]="b.y"
                [attr.width]="b.w"
                [attr.height]="b.h"
                rx="4"
                fill="#1F3B2D"
              >
                <title>{{ b.period }}: {{ b.value | money }} ({{ b.count }})</title>
              </rect>
              <text
                [attr.x]="b.x + b.w / 2"
                y="214"
                text-anchor="middle"
                font-size="10"
                fill="#55534e"
              >
                {{ b.label }}
              </text>
            </g>
          }
        </svg>
        <table class="visually-hidden">
          <caption>
            Dane wykresu
          </caption>
          <tbody>
            @for (s of r.series; track s.period) {
              <tr>
                <th scope="row">{{ s.period }}</th>
                <td>{{ s.value | money }}</td>
                <td>{{ s.count }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>
      <div class="grid">
        <section class="card">
          <h2>Top 10 pozycji</h2>
          <ol>
            @for (t of r.topItems; track t.name) {
              <li>{{ t.name }} — {{ t.quantity }} szt. ({{ t.value | money }})</li>
            }
          </ol>
        </section>
        <section class="card">
          <h2>Vouchery</h2>
          <dl>
            <div>
              <dt>Sprzedane</dt>
              <dd>{{ r.vouchers.soldCount }} szt. · {{ r.vouchers.soldValue | money }}</dd>
            </div>
            <div>
              <dt>Zrealizowane</dt>
              <dd>{{ r.vouchers.redeemedValue | money }}</dd>
            </div>
            <div>
              <dt>Saldo otwarte</dt>
              <dd>{{ r.vouchers.openBalance | money }}</dd>
            </div>
          </dl>
        </section>
      </div>
    }
  `,
  styles: `
    .head {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
    }
    .controls input {
      min-height: 40px;
      border-radius: 8px;
      border: 1.5px solid #8a8272;
      padding: 4px 8px;
    }
    .tiles {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      margin: 12px 0;
    }
    .tile {
      display: flex;
      flex-direction: column;
      padding: 14px 16px;
    }
    .tile span {
      color: var(--c-ink-muted);
      font-size: 0.85rem;
    }
    .tile strong {
      font-size: 1.4rem;
      color: var(--c-green);
      font-variant-numeric: tabular-nums;
    }
    .chart {
      width: 100%;
      height: auto;
    }
    .grid {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      margin-top: 12px;
    }
    dl div {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      border-bottom: 1px solid var(--c-line);
    }
    dd {
      margin: 0;
      font-weight: 600;
    }
  `,
})
export class PanelReports {
  private readonly api = inject(Api);
  protected readonly groups = [
    { id: 'day', label: 'Dziennie' },
    { id: 'week', label: 'Tygodniowo' },
    { id: 'month', label: 'Miesięcznie' },
  ];
  protected readonly to = signal(localDateOf(new Date()));
  protected readonly from = signal(addDays(localDateOf(new Date()), -13));
  protected readonly groupBy = signal('day');
  protected readonly chartW = 720;
  protected readonly report = resource({
    params: () => ({ from: this.from(), to: this.to(), groupBy: this.groupBy() }),
    loader: ({ params }) => this.api.report(params.from, params.to, params.groupBy),
  });
  protected readonly csvUrl = computed(
    () => `/api/v1/admin/reports/export.csv?from=${this.from()}&to=${this.to()}`,
  );
  protected readonly bars = computed(() => {
    const s = this.report.value()?.series ?? [];
    const max = Math.max(1, ...s.map((x) => x.value));
    const slot = this.chartW / Math.max(1, s.length);
    return s.map((x, i) => {
      const h = Math.round((x.value / max) * 180);
      return {
        ...x,
        x: i * slot + slot * 0.15,
        w: slot * 0.7,
        h,
        y: 196 - h,
        label: x.period.slice(5),
      };
    });
  });
}
