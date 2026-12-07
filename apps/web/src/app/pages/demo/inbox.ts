import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, inject, signal } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { TranslocoPipe } from '@jsverse/transloco';
import type { DemoMessage } from '@korzen/contracts';
import { Icon } from '@korzen/ui';
import { Api } from '../../core/api';
import { Seo } from '../../core/seo';

/**
 * /demo/skrzynka — e-mails and SMS sent during this browser session (cookie demo_sid).
 * E-mail HTML is shown in a sandboxed iframe (no scripts, no same-origin access).
 */
@Component({
  selector: 'k-inbox',
  imports: [TranslocoPipe, Icon],
  template: `
    <div class="container page">
      <h1>{{ 'demo.inbox' | transloco }}</h1>
      <p class="lead">
        Wiadomości wysłane w tej sesji przeglądarki — w trybie demo nic nie wychodzi na zewnątrz.
        Odświeża się automatycznie.
      </p>
      <div class="layout">
        <ul class="list" aria-label="Wiadomości">
          @for (m of messages(); track m.id) {
            <li>
              <button type="button" [class.active]="selected()?.id === m.id" (click)="select(m)">
                <k-icon [name]="m.channel === 'sms' ? 'message' : 'mail'" [size]="18" />
                <span class="meta">
                  <strong>{{ m.subject ?? 'SMS' }}</strong>
                  <span class="muted">{{ m.to }} · {{ time(m.createdAt) }}</span>
                </span>
              </button>
            </li>
          } @empty {
            <li class="muted empty">
              Brak wiadomości. Złóż zamówienie, rezerwację albo kup voucher.
            </li>
          }
        </ul>
        <section class="viewer card" aria-live="polite">
          @if (selected(); as m) {
            <h2>{{ m.subject ?? 'SMS do ' + m.to }}</h2>
            <p class="muted">Do: {{ m.to }}</p>
            @if (m.attachmentName) {
              <p>
                <a
                  class="btn btn--sm btn--green"
                  [href]="'/api/v1/demo/outbox/' + m.id + '/attachment'"
                  target="_blank"
                  rel="noopener"
                  ><k-icon name="gift" [size]="16" /> {{ m.attachmentName }}</a
                >
              </p>
            }
            @if (m.bodyHtml) {
              <iframe sandbox="" title="Treść e-maila" [srcdoc]="html()"></iframe>
            } @else {
              <pre class="sms">{{ m.bodyText }}</pre>
            }
          } @else {
            <p class="muted">Wybierz wiadomość.</p>
          }
        </section>
      </div>
    </div>
  `,
  styles: `
    .page {
      padding-top: 32px;
    }
    .layout {
      display: grid;
      gap: 16px;
      grid-template-columns: 1fr;
    }
    @media (min-width: 900px) {
      .layout {
        grid-template-columns: 340px 1fr;
      }
    }
    .list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .list button {
      width: 100%;
      text-align: left;
      display: flex;
      gap: 10px;
      align-items: flex-start;
      padding: 12px;
      border-radius: var(--radius);
      border: 1.5px solid var(--c-line);
      background: var(--c-paper);
      cursor: pointer;
      font: inherit;
      color: inherit;
    }
    .list button.active {
      border-color: var(--c-green);
      background: var(--c-green-100);
    }
    .meta {
      display: flex;
      flex-direction: column;
      font-size: 0.9rem;
    }
    iframe {
      width: 100%;
      min-height: 560px;
      border: 1px solid var(--c-line);
      border-radius: var(--radius);
      background: #fff;
    }
    .sms {
      white-space: pre-wrap;
      background: var(--c-green-100);
      padding: 16px;
      border-radius: 16px;
      font-family: inherit;
      max-width: 420px;
    }
    .empty {
      padding: 12px;
    }
  `,
})
export class InboxPage {
  private readonly api = inject(Api);
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly messages = signal<DemoMessage[]>([]);
  protected readonly selected = signal<DemoMessage | null>(null);
  protected readonly html = signal<SafeHtml>('');

  constructor() {
    inject(Seo).set({ title: 'Skrzynka demo', noindex: true });
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    void this.load();
    const t = setInterval(() => void this.load(), 5000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  private async load(): Promise<void> {
    try {
      const list = await this.api.outbox();
      this.messages.set(list);
      if (!this.selected() && list[0]) this.select(list[0]);
    } catch {
      // demo inbox unavailable (DEMO_MODE=false)
    }
  }

  protected select(m: DemoMessage): void {
    this.selected.set(m);
    // The iframe is sandboxed without scripts; e-mail HTML is generated (and escaped) by our API.
    this.html.set(this.sanitizer.bypassSecurityTrustHtml(m.bodyHtml ?? ''));
  }

  protected time(iso: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'Europe/Warsaw',
    }).format(new Date(iso));
  }
}
