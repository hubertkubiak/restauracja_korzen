import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  type ElementRef,
  PLATFORM_ID,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { AdminVoucher } from '@korzen/contracts';
import { Icon, MoneyPipe, ToastService } from '@korzen/ui';
import { Api, toApiError } from '../core/api';
import { PanelAuth } from './auth';

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike;

const TX: Record<string, string> = {
  purchase: 'zakup',
  hold: 'blokada',
  release: 'zwolnienie',
  capture: 'rozliczenie',
  redeem: 'realizacja',
  adjust: 'korekta',
  expire: 'wygaśnięcie',
};

/** On-site voucher redemption: QR scan (BarcodeDetector) with manual code fallback, history, corrections. */
@Component({
  selector: 'k-panel-vouchers',
  imports: [MoneyPipe, Icon],
  template: `
    <h1>Vouchery</h1>
    <div class="grid">
      <section class="card">
        <h2>Realizacja na miejscu</h2>
        <form (submit)="$event.preventDefault(); lookup(code())">
          <div class="field">
            <label for="v-code">Kod vouchera</label>
            <div class="row">
              <input
                id="v-code"
                [value]="code()"
                (input)="code.set($any($event.target).value)"
                placeholder="KORZ-XXXX-XXXX"
                autocomplete="off"
              />
              <button class="btn btn--green" type="submit">Sprawdź</button>
            </div>
          </div>
        </form>
        @if (scanSupported) {
          <button
            type="button"
            class="btn btn--ghost btn--sm"
            (click)="scanning() ? stopScan() : startScan()"
          >
            <k-icon name="qr" [size]="16" />{{
              scanning() ? 'Zatrzymaj kamerę' : 'Skanuj QR kamerą'
            }}
          </button>
          <video
            #video
            [hidden]="!scanning()"
            playsinline
            muted
            aria-label="Podgląd kamery"
          ></video>
        } @else {
          <p class="muted small">
            Ta przeglądarka nie obsługuje skanowania (BarcodeDetector) — wpisz kod ręcznie.
          </p>
        }
        @if (voucher(); as v) {
          <div class="found" aria-live="polite">
            <p>
              Voucher …{{ v.last4 }} · <strong>{{ v.status }}</strong> · ważny do
              {{ v.expiresAt.slice(0, 10) }}
            </p>
            <p class="balance">{{ v.balance | money }}</p>
            <form class="row" (submit)="$event.preventDefault(); redeem()">
              <label class="visually-hidden" for="r-amount">Kwota do realizacji (zł)</label>
              <input
                id="r-amount"
                type="number"
                min="0.01"
                step="0.01"
                [value]="amountZl()"
                (input)="amountZl.set(+$any($event.target).value)"
              />
              <button class="btn" type="submit" [disabled]="amountZl() <= 0">Zrealizuj</button>
            </form>
          </div>
        }
      </section>

      <section class="card">
        <h2>Wyszukiwanie</h2>
        <form class="row" (submit)="$event.preventDefault(); search()">
          <label class="visually-hidden" for="q">Ostatnie 4 znaki kodu lub e-mail</label>
          <input
            id="q"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
            placeholder="ostatnie 4 znaki lub e-mail"
          />
          <button class="btn btn--sm btn--green" type="submit">
            <k-icon name="search" [size]="16" />Szukaj
          </button>
        </form>
        <ul class="results">
          @for (v of results(); track v.id) {
            <li>
              <button type="button" (click)="open(v.id)">
                …{{ v.last4 }} · {{ v.balance | money }} / {{ v.initialAmount | money }} ·
                {{ v.buyerEmail }}
              </button>
            </li>
          }
        </ul>
      </section>
    </div>

    @if (voucher()?.transactions; as txs) {
      <section class="card history">
        <h2>Historia transakcji</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Typ</th>
              <th scope="col">Kwota</th>
              <th scope="col">Kto</th>
              <th scope="col">Powód</th>
            </tr>
          </thead>
          <tbody>
            @for (t of txs; track t.id) {
              <tr>
                <td>{{ t.createdAt.slice(0, 16).replace('T', ' ') }}</td>
                <td>{{ tx[t.type] }}</td>
                <td class="price">{{ t.amount | money }}</td>
                <td>{{ t.actor }}</td>
                <td>{{ t.reason ?? '' }}</td>
              </tr>
            }
          </tbody>
        </table>
        @if (auth.can('manager')) {
          <form class="row adjust" (submit)="$event.preventDefault(); adjust()">
            <label for="adj">Korekta (zł, ±)</label>
            <input
              id="adj"
              type="number"
              step="0.01"
              [value]="adjZl()"
              (input)="adjZl.set(+$any($event.target).value)"
            />
            <label for="adj-r">Powód</label>
            <input
              id="adj-r"
              [value]="adjReason()"
              (input)="adjReason.set($any($event.target).value)"
            />
            <button
              class="btn btn--sm"
              type="submit"
              [disabled]="!adjZl() || adjReason().trim().length < 3"
            >
              Zapisz korektę
            </button>
          </form>
        }
      </section>
    }
  `,
  styles: `
    .grid {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    }
    .row {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .row input {
      min-height: 44px;
      padding: 6px 10px;
      border-radius: 8px;
      border: 1.5px solid #8a8272;
    }
    video {
      width: 100%;
      max-width: 360px;
      border-radius: 12px;
      margin-top: 8px;
    }
    .balance {
      font-size: 2rem;
      font-family: var(--font-serif);
      color: var(--c-green);
      margin: 4px 0;
    }
    .found {
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1px solid var(--c-line);
    }
    .results {
      list-style: none;
      padding: 0;
    }
    .results button {
      background: none;
      border: 0;
      padding: 8px 0;
      cursor: pointer;
      color: var(--c-terracotta-700);
      text-decoration: underline;
      font: inherit;
      text-align: left;
    }
    .history {
      margin-top: 16px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: left;
      padding: 6px;
      border-bottom: 1px solid var(--c-line);
    }
    .adjust {
      margin-top: 12px;
    }
    .small {
      font-size: 0.85rem;
    }
  `,
})
export class PanelVouchers {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(PanelAuth);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  protected readonly tx = TX;
  protected readonly code = signal('');
  protected readonly query = signal('');
  protected readonly voucher = signal<AdminVoucher | null>(null);
  protected readonly results = signal<AdminVoucher[]>([]);
  protected readonly amountZl = signal(0);
  protected readonly adjZl = signal(0);
  protected readonly adjReason = signal('');
  protected readonly scanning = signal(false);
  protected readonly scanSupported =
    isPlatformBrowser(inject(PLATFORM_ID)) &&
    'BarcodeDetector' in globalThis &&
    !!navigator.mediaDevices;
  private stream: MediaStream | null = null;
  private scanTimer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopScan());
  }

  protected async lookup(code: string): Promise<void> {
    try {
      const v = await this.api.lookupVoucher(code.trim());
      this.voucher.set(v);
      this.code.set(code.trim().toUpperCase());
      this.amountZl.set(Math.min(v.balance, 10000) / 100);
    } catch (err) {
      this.voucher.set(null);
      this.toast.show(
        toApiError(err).status === 404 ? 'Nie znaleziono vouchera' : toApiError(err).message,
        'error',
      );
    }
  }

  protected async redeem(): Promise<void> {
    try {
      const { balance } = await this.api.redeemVoucher(
        this.code(),
        Math.round(this.amountZl() * 100),
      );
      this.toast.show(`Zrealizowano. Pozostało ${(balance / 100).toFixed(2)} zł`, 'success');
      await this.lookup(this.code());
    } catch (err) {
      this.toast.show(toApiError(err).message, 'error');
    }
  }

  protected async search(): Promise<void> {
    this.results.set(await this.api.adminVouchers(this.query()));
  }

  protected async open(id: string): Promise<void> {
    this.voucher.set(await this.api.adminVoucher(id));
  }

  protected async adjust(): Promise<void> {
    const v = this.voucher();
    if (!v) return;
    try {
      await this.api.adjustVoucher(v.id, Math.round(this.adjZl() * 100), this.adjReason());
      this.toast.show('Korekta zapisana', 'success');
      this.adjZl.set(0);
      this.adjReason.set('');
      await this.open(v.id);
    } catch (err) {
      this.toast.show(toApiError(err).message, 'error');
    }
  }

  protected async startScan(): Promise<void> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      this.scanning.set(true);
      const el = this.video()!.nativeElement;
      el.srcObject = this.stream;
      await el.play();
      const Detector = (globalThis as unknown as { BarcodeDetector: BarcodeDetectorCtor })
        .BarcodeDetector;
      const detector = new Detector({ formats: ['qr_code'] });
      this.scanTimer = setInterval(async () => {
        const codes = await detector.detect(el).catch(() => []);
        const found = codes[0]?.rawValue;
        if (found) {
          this.stopScan();
          this.code.set(found);
          await this.lookup(found);
        }
      }, 400);
    } catch {
      this.toast.show('Brak dostępu do kamery — wpisz kod ręcznie', 'error');
      this.stopScan();
    }
  }

  protected stopScan(): void {
    clearInterval(this.scanTimer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.scanning.set(false);
  }
}
