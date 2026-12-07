import { Component, inject, resource, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { PromoCode } from '@korzen/contracts';
import { MoneyPipe, ToastService } from '@korzen/ui';
import { Api, toApiError } from '../core/api';

@Component({
  selector: 'k-panel-promo',
  imports: [FormsModule, MoneyPipe],
  template: `
    <h1>Kody promocyjne</h1>
    <form class="card form" (ngSubmit)="create()">
      <div class="field">
        <label for="p-code">Kod</label><input id="p-code" name="code" [(ngModel)]="code" required />
      </div>
      <div class="field">
        <label for="p-kind">Typ</label>
        <select id="p-kind" name="kind" [(ngModel)]="kind">
          <option value="percent">%</option>
          <option value="amount">kwota (zł)</option>
        </select>
      </div>
      <div class="field">
        <label for="p-value">Wartość</label
        ><input id="p-value" name="value" type="number" min="1" [(ngModel)]="value" />
      </div>
      <div class="field">
        <label for="p-min">Min. koszyk (zł)</label
        ><input id="p-min" name="min" type="number" min="0" [(ngModel)]="minOrder" />
      </div>
      <div class="field">
        <label for="p-from">Od</label
        ><input id="p-from" name="from" type="date" [(ngModel)]="validFrom" />
      </div>
      <div class="field">
        <label for="p-to">Do</label><input id="p-to" name="to" type="date" [(ngModel)]="validTo" />
      </div>
      <div class="field">
        <label for="p-max">Limit użyć</label
        ><input id="p-max" name="max" type="number" min="1" [(ngModel)]="maxUses" />
      </div>
      <button class="btn" type="submit">Dodaj kod</button>
    </form>
    <div class="card">
      <table>
        <thead>
          <tr>
            <th scope="col">Kod</th>
            <th scope="col">Rabat</th>
            <th scope="col">Min.</th>
            <th scope="col">Ważny</th>
            <th scope="col">Użycia</th>
            <th scope="col">Aktywny</th>
            <th scope="col"><span class="visually-hidden">Akcje</span></th>
          </tr>
        </thead>
        <tbody>
          @for (p of list.value() ?? []; track p.id) {
            <tr>
              <td>
                <code>{{ p.code }}</code>
              </td>
              <td>{{ p.kind === 'percent' ? p.value + '%' : (p.value | money) }}</td>
              <td>{{ p.minOrder | money }}</td>
              <td>{{ p.validFrom.slice(0, 10) }} – {{ p.validTo.slice(0, 10) }}</td>
              <td>{{ p.usedCount }}{{ p.maxUses ? ' / ' + p.maxUses : '' }}</td>
              <td>{{ p.active ? 'tak' : 'nie' }}</td>
              <td>
                <button type="button" class="btn btn--sm btn--ghost" (click)="remove(p)">
                  Usuń
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .form {
      display: grid;
      gap: 8px 16px;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      align-items: end;
      margin-bottom: 16px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: left;
      padding: 8px;
      border-bottom: 1px solid var(--c-line);
    }
  `,
})
export class PanelPromo {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly list = resource({ loader: () => this.api.promoCodes() });
  protected code = '';
  protected kind: 'percent' | 'amount' = 'percent';
  protected value = 10;
  protected minOrder = 0;
  protected validFrom = new Date().toISOString().slice(0, 10);
  protected validTo = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  protected maxUses: number | null = null;
  protected readonly busy = signal(false);

  protected async create(): Promise<void> {
    try {
      await this.api.createPromo({
        code: this.code,
        kind: this.kind,
        value: this.kind === 'amount' ? Math.round(this.value * 100) : this.value,
        minOrder: Math.round(this.minOrder * 100),
        validFrom: new Date(this.validFrom).toISOString(),
        validTo: new Date(`${this.validTo}T23:59:59`).toISOString(),
        maxUses: this.maxUses || null,
        active: true,
      });
      this.toast.show('Dodano kod', 'success');
      this.code = '';
      this.list.reload();
    } catch (err) {
      this.toast.show(toApiError(err).message, 'error');
    }
  }

  protected async remove(p: PromoCode): Promise<void> {
    const r = await this.api.deletePromo(p.id);
    this.toast.show(r.ok ? 'Usunięto (lub dezaktywowano, jeśli był użyty)' : 'Błąd', 'info');
    this.list.reload();
  }
}
