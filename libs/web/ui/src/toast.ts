import { Component, Injectable, inject, signal } from '@angular/core';
import { Icon } from './icon';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'error';
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;

  show(text: string, kind: Toast['kind'] = 'info', ms = 4500): void {
    const id = ++this.seq;
    this.toasts.update((t) => [...t, { id, text, kind }]);
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number): void {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}

/** Polite live region announcing toasts to screen readers. */
@Component({
  selector: 'k-toasts',
  imports: [Icon],
  template: `<div class="toasts" role="status" aria-live="polite">
    @for (t of service.toasts(); track t.id) {
      <div class="toast" [class]="'toast toast--' + t.kind">
        <span>{{ t.text }}</span>
        <button
          type="button"
          class="close"
          (click)="service.dismiss(t.id)"
          aria-label="Zamknij powiadomienie"
        >
          <k-icon name="x" [size]="16" />
        </button>
      </div>
    }
  </div>`,
  styles: `
    .toasts {
      position: fixed;
      z-index: 1100;
      right: 16px;
      bottom: 88px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: min(420px, calc(100vw - 32px));
    }
    .toast {
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--c-green);
      color: #fff;
      box-shadow: var(--shadow-lg);
    }
    .toast--error {
      background: var(--c-danger);
    }
    .toast--success {
      background: var(--c-success);
    }
    .close {
      background: none;
      border: 0;
      color: inherit;
      cursor: pointer;
      padding: 4px;
      min-width: 32px;
      min-height: 32px;
    }
  `,
})
export class Toasts {
  protected readonly service = inject(ToastService);
}
