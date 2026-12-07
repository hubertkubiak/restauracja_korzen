import { Component, inject, resource } from '@angular/core';
import type { AdminInquiry } from '@korzen/contracts';
import { MoneyPipe, ToastService } from '@korzen/ui';
import { Api } from '../core/api';

const KIND: Record<string, string> = {
  company: 'firmowe',
  private: 'prywatne',
  catering: 'catering',
  tasting_dinner: 'kolacja degustacyjna',
};

@Component({
  selector: 'k-panel-inquiries',
  imports: [MoneyPipe],
  template: `
    <h1>Zapytania o wydarzenia</h1>
    <div class="list">
      @for (i of list.value() ?? []; track i.id) {
        <article class="card">
          <header>
            <h2>{{ i.name }} · {{ kind[i.kind] ?? i.kind }} · {{ i.guests }} os. · {{ i.date }}</h2>
            <label>
              <span class="visually-hidden">Status zapytania</span>
              <select [value]="i.status" (change)="setStatus(i, $any($event.target).value)">
                <option value="new">nowe</option>
                <option value="in_contact">w kontakcie</option>
                <option value="closed">zamknięte</option>
              </select>
            </label>
          </header>
          <p>{{ i.message }}</p>
          <p class="muted">
            <a [href]="'mailto:' + i.email">{{ i.email }}</a> ·
            <a [href]="'tel:' + i.phone">{{ i.phone }}</a>
            @if (i.budget) {
              · budżet {{ i.budget | money }}
            }
            @if (i.eventSlug) {
              · wydarzenie: {{ i.eventSlug }}
            }
          </p>
        </article>
      } @empty {
        <p class="muted">Brak zapytań.</p>
      }
    </div>
  `,
  styles: `
    .list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    header {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
    }
    h2 {
      font-size: 1.1rem;
      margin: 0;
      font-family: var(--font-sans);
    }
    select {
      min-height: 40px;
      border-radius: 8px;
    }
  `,
})
export class PanelInquiries {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly kind = KIND;
  protected readonly list = resource({ loader: () => this.api.inquiries() });

  protected async setStatus(i: AdminInquiry, status: string): Promise<void> {
    await this.api.patchInquiry(i.id, status);
    this.toast.show('Zapisano status', 'success');
  }
}
