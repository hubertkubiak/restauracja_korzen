import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import type { AdminOrder } from '@korzen/contracts';
import { Icon, MoneyPipe, ToastService } from '@korzen/ui';
import { Api, toApiError } from '../../core/api';
import { type CardAction, OrderCard } from './order-card';
import { Chime } from './sound';

const COLUMNS = [
  { title: 'Nowe', statuses: ['paid'] },
  { title: 'W przygotowaniu', statuses: ['accepted', 'in_preparation'] },
  { title: 'Gotowe / W drodze', statuses: ['ready', 'out_for_delivery'] },
] as const;

/** Kitchen board for a landscape tablet: live via SSE with auto-reconnect, sound for new orders. */
@Component({
  selector: 'k-kitchen-board',
  imports: [OrderCard, Icon, MoneyPipe],
  template: `
    <div class="toolbar no-print">
      <span class="conn" [class.live]="live()" role="status"
        ><span class="dot" aria-hidden="true"></span>{{ live() ? 'Na żywo' : 'Łączenie…' }}</span
      >
      <label class="switch">
        <input
          type="checkbox"
          role="switch"
          [checked]="orderingOpen()"
          (change)="toggleOrdering($any($event.target).checked)"
        />
        Przyjmujemy zamówienia online
      </label>
      <button
        type="button"
        class="btn btn--sm"
        [class.btn--ghost]="soundOn()"
        (click)="enableSound()"
      >
        <k-icon name="volume" [size]="16" />{{ soundOn() ? 'Dźwięk włączony' : 'Włącz dźwięk' }}
      </button>
      <button
        type="button"
        class="btn btn--sm btn--ghost"
        [attr.aria-expanded]="showMenu()"
        (click)="toggleMenu()"
      >
        Dostępność dań
      </button>
    </div>

    @if (showMenu()) {
      <section class="card availability no-print" aria-label="Dostępność pozycji">
        <ul>
          @for (i of menuItems(); track i.id) {
            <li>
              <label class="check">
                <input
                  type="checkbox"
                  role="switch"
                  [checked]="i.status !== 'unavailable'"
                  (change)="setAvailability(i.id, $any($event.target).checked)"
                />
                {{ i.name }}
              </label>
            </li>
          }
        </ul>
      </section>
    }

    <div class="board no-print">
      @for (col of columns; track col.title) {
        <section class="col" [attr.aria-label]="col.title">
          <h2>
            {{ col.title }} <span class="count">{{ ordersIn(col.statuses).length }}</span>
          </h2>
          @for (o of ordersIn(col.statuses); track o.id) {
            <k-order-card [order]="o" [now]="now()" (act)="handle(o, $event)" />
          } @empty {
            <p class="muted empty">Brak zamówień</p>
          }
        </section>
      }
    </div>

    @if (printing(); as p) {
      <!-- 80 mm kitchen ticket, visible only when printing -->
      <div class="ticket">
        <p class="t-big">{{ p.number }}</p>
        <p>
          {{ p.type === 'pickup' ? 'ODBIÓR' : 'DOWÓZ' }} ·
          {{ p.isAsap ? 'ASAP' : time(p.scheduledFor!) }}
        </p>
        <hr />
        @for (l of p.lines; track $index) {
          <p>
            <strong>{{ l.quantity }}× {{ l.name }}</strong>
          </p>
          @for (op of l.options; track $index) {
            <p>+ {{ op.name }}</p>
          }
          @if (l.notes) {
            <p>!! {{ l.notes }}</p>
          }
        }
        @if (p.notes) {
          <hr />
          <p>UWAGI: {{ p.notes }}</p>
        }
        <hr />
        <p>{{ p.customerName }} · {{ p.phone }}</p>
        @if (p.address; as a) {
          <p>{{ a.street }}{{ a.flat ? '/' + a.flat : '' }}, {{ a.postcode }}</p>
        }
        <p>Razem: {{ p.pricing.totalBeforeVoucher | money }}{{ p.cutlery ? ' · SZTUĆCE' : '' }}</p>
      </div>
    }
  `,
  styles: `
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      margin-bottom: 12px;
    }
    .conn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
    }
    .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: #b0a58f;
    }
    .conn.live .dot {
      background: var(--c-success);
    }
    .switch {
      display: inline-flex;
      gap: 8px;
      align-items: center;
      font-weight: 600;
      background: var(--c-paper);
      padding: 8px 12px;
      border-radius: 10px;
    }
    .switch input {
      width: 22px;
      height: 22px;
      accent-color: var(--c-green);
    }
    .board {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(3, minmax(300px, 1fr));
      align-items: start;
      overflow-x: auto;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: rgb(255 255 255 / 40%);
      padding: 8px;
      border-radius: 14px;
      min-height: 60vh;
    }
    h2 {
      font-family: var(--font-sans);
      font-size: 1.1rem;
      margin: 4px;
      display: flex;
      justify-content: space-between;
    }
    .count {
      background: var(--c-green);
      color: #fff;
      border-radius: 999px;
      padding: 0 10px;
    }
    .empty {
      margin: 8px;
    }
    .availability ul {
      list-style: none;
      padding: 0;
      columns: 3 220px;
    }
    .ticket {
      display: none;
    }
    @media print {
      @page {
        size: 80mm auto;
        margin: 4mm;
      }
      .ticket {
        display: block;
        width: 72mm;
        font-family: 'Courier New', monospace;
        font-size: 12px;
        color: #000;
      }
      .ticket p {
        margin: 0 0 2px;
        white-space: pre-wrap;
      }
      .t-big {
        font-size: 22px;
        font-weight: 700;
      }
    }
  `,
})
export class KitchenBoard {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly columns = COLUMNS;
  protected readonly orders = signal<AdminOrder[]>([]);
  protected readonly live = signal(false);
  protected readonly orderingOpen = signal(true);
  protected readonly soundOn = signal(false);
  protected readonly showMenu = signal(false);
  protected readonly menuItems = signal<{ id: string; name: string; status: string }[]>([]);
  protected readonly printing = signal<AdminOrder | null>(null);
  protected readonly now = signal(Date.now());
  private readonly chime = new Chime();
  private readonly byStatus = computed(() => this.orders());

  constructor() {
    void this.refresh();
    void this.api.ordering().then((r) => this.orderingOpen.set(r.open));
    const es = new EventSource('/api/v1/admin/orders/stream');
    es.addEventListener('hello', () => {
      this.live.set(true);
      void this.refresh(); // resync after every (re)connect
    });
    es.onerror = () => this.live.set(false);
    es.addEventListener('order', (ev) => {
      const { order, isNew } = JSON.parse((ev as MessageEvent<string>).data) as {
        order: AdminOrder;
        isNew: boolean;
      };
      this.upsert(order);
      if (isNew) {
        this.chime.play();
        this.toast.show(`Nowe zamówienie ${order.number}`, 'info');
      }
    });
    const tick = setInterval(() => this.now.set(Date.now()), 15_000);
    inject(DestroyRef).onDestroy(() => {
      es.close();
      clearInterval(tick);
    });
  }

  protected ordersIn(statuses: readonly string[]): AdminOrder[] {
    return this.byStatus().filter((o) => statuses.includes(o.status));
  }

  private async refresh(): Promise<void> {
    try {
      this.orders.set(await this.api.adminOrders());
    } catch (err) {
      this.toast.show(toApiError(err).message, 'error');
    }
  }

  private upsert(order: AdminOrder): void {
    this.orders.update((list) => {
      const i = list.findIndex((o) => o.id === order.id);
      return i === -1 ? [...list, order] : list.map((o) => (o.id === order.id ? order : o));
    });
  }

  protected enableSound(): void {
    this.chime.enable();
    this.soundOn.set(true);
  }

  protected async toggleOrdering(open: boolean): Promise<void> {
    const r = await this.api.setOrdering(open);
    this.orderingOpen.set(r.open);
    this.toast.show(r.open ? 'Przyjmujemy zamówienia' : 'Wstrzymano zamówienia online', 'info');
  }

  protected async toggleMenu(): Promise<void> {
    this.showMenu.update((v) => !v);
    if (this.showMenu()) this.menuItems.set(await this.api.availabilityList());
  }

  protected async setAvailability(id: string, available: boolean): Promise<void> {
    await this.api.setAvailability(id, available ? 'visible' : 'unavailable');
    this.menuItems.update((l) =>
      l.map((i) => (i.id === id ? { ...i, status: available ? 'visible' : 'unavailable' } : i)),
    );
  }

  protected async handle(o: AdminOrder, a: CardAction): Promise<void> {
    try {
      switch (a.kind) {
        case 'accept':
          this.upsert(await this.api.setOrderStatus(o.id, { to: 'accepted', etaMinutes: a.eta }));
          break;
        case 'next': {
          const to = {
            accepted: 'in_preparation',
            in_preparation: o.type === 'pickup' ? 'ready' : 'out_for_delivery',
            ready: 'completed',
            out_for_delivery: 'completed',
          }[o.status as string];
          if (to) this.upsert(await this.api.setOrderStatus(o.id, { to }));
          break;
        }
        case 'reject':
          this.upsert(await this.api.setOrderStatus(o.id, { to: 'rejected', reason: a.reason }));
          this.toast.show('Odrzucono — zwrot zlecony automatycznie', 'info');
          break;
        case 'cancel':
          this.upsert(await this.api.setOrderStatus(o.id, { to: 'cancelled', reason: a.reason }));
          this.toast.show('Anulowano — zwrot zlecony automatycznie', 'info');
          break;
        case 'refund':
          await this.api.refund(o.id, { amount: a.amount || undefined, reason: a.reason });
          this.toast.show('Zwrot zlecony', 'success');
          break;
        case 'pos':
          this.upsert(await this.api.setPos(o.id, a.value));
          break;
        case 'print':
          this.printing.set(o);
          setTimeout(() => window.print(), 50);
          break;
      }
    } catch (err) {
      this.toast.show(toApiError(err).message, 'error');
      void this.refresh();
    }
  }

  protected time(iso: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }
}
