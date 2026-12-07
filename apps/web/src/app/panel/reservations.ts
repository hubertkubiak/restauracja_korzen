import { Component, inject, resource, signal } from '@angular/core';
import type { AdminReservation } from '@korzen/contracts';
import { localDateOf } from '@korzen/time';
import { ToastService } from '@korzen/ui';
import { Api, toApiError } from '../core/api';

const STATUS: Record<string, string> = {
  pending: 'oczekuje',
  confirmed: 'potwierdzona',
  rejected: 'odrzucona',
  cancelled: 'anulowana',
};

@Component({
  selector: 'k-panel-reservations',
  template: `
    <div class="head">
      <h1>Rezerwacje</h1>
      <div class="controls">
        <label
          >Od <input type="date" [value]="from()" (change)="from.set($any($event.target).value)"
        /></label>
        <div class="chips">
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="days() === 1"
            (click)="days.set(1)"
          >
            Dzień
          </button>
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="days() === 7"
            (click)="days.set(7)"
          >
            Tydzień
          </button>
        </div>
      </div>
    </div>
    <div class="card">
      <table>
        <thead>
          <tr>
            <th scope="col">Termin</th>
            <th scope="col">Osoby</th>
            <th scope="col">Gość</th>
            <th scope="col">Uwagi</th>
            <th scope="col">Status</th>
            <th scope="col">Akcje</th>
          </tr>
        </thead>
        <tbody>
          @for (r of list.value() ?? []; track r.id) {
            <tr>
              <td>{{ when(r.startsAt) }}</td>
              <td>{{ r.guests }}</td>
              <td>
                {{ r.name }}<br /><a [href]="'tel:' + r.phone">{{ r.phone }}</a>
              </td>
              <td>
                {{ r.notes }}
                <label class="visually-hidden" [for]="'note-' + r.id">Notatka obsługi</label>
                <input
                  class="note"
                  [id]="'note-' + r.id"
                  placeholder="Notatka obsługi"
                  [value]="r.staffNotes"
                  (change)="note(r, $any($event.target).value)"
                />
              </td>
              <td>
                <span class="badge" [class.badge--warn]="r.status === 'pending'">{{
                  status[r.status]
                }}</span>
              </td>
              <td class="actions">
                @if (r.status === 'pending') {
                  <button
                    type="button"
                    class="btn btn--sm btn--green"
                    (click)="set(r, 'confirmed')"
                  >
                    Potwierdź
                  </button>
                  <button type="button" class="btn btn--sm btn--ghost" (click)="set(r, 'rejected')">
                    Odrzuć
                  </button>
                } @else if (r.status === 'confirmed') {
                  <button
                    type="button"
                    class="btn btn--sm btn--ghost"
                    (click)="set(r, 'cancelled')"
                  >
                    Anuluj
                  </button>
                }
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6" class="muted">Brak rezerwacji w wybranym okresie.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .controls {
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .controls input {
      min-height: 40px;
      padding: 4px 8px;
      border-radius: 8px;
      border: 1.5px solid #8a8272;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: left;
      padding: 10px 8px;
      border-bottom: 1px solid var(--c-line);
      vertical-align: top;
    }
    .actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .note {
      display: block;
      margin-top: 4px;
      width: 100%;
      min-height: 34px;
      border: 1px solid var(--c-line);
      border-radius: 6px;
      padding: 4px 8px;
    }
  `,
})
export class PanelReservations {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly status = STATUS;
  protected readonly from = signal(localDateOf(new Date()));
  protected readonly days = signal(1);
  protected readonly list = resource({
    params: () => ({ from: this.from(), days: this.days() }),
    loader: ({ params }) => this.api.adminReservations(params.from, params.days),
  });

  protected when(iso: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }

  protected async set(r: AdminReservation, status: string): Promise<void> {
    try {
      await this.api.patchReservation(r.id, { status });
      this.toast.show('Zapisano — gość dostał e-mail', 'success');
      this.list.reload();
    } catch (err) {
      this.toast.show(toApiError(err).message, 'error');
    }
  }

  protected async note(r: AdminReservation, staffNotes: string): Promise<void> {
    await this.api.patchReservation(r.id, { staffNotes });
    this.toast.show('Notatka zapisana', 'success');
  }
}
