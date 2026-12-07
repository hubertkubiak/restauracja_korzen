import { Component, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon, MoneyPipe } from '@korzen/ui';
import { CartStore } from '../core/cart';
import { LangService } from '../core/i18n/i18n';

@Component({
  selector: 'k-cart-lines',
  imports: [TranslocoPipe, MoneyPipe, Icon],
  template: `
    <ul class="lines">
      @for (l of cart.lines(); track l.key; let i = $index) {
        <li [class.problem]="problems().includes(i)">
          <div class="info">
            <strong>{{ l.name }}</strong>
            @if (l.optionLabels.length) {
              <span class="muted small">{{ l.optionLabels.join(', ') }}</span>
            }
            @if (l.notes) {
              <span class="small note">„{{ l.notes }}”</span>
            }
          </div>
          <div
            class="qty"
            role="group"
            [attr.aria-label]="('order.quantity' | transloco) + ': ' + l.name"
          >
            <button
              type="button"
              (click)="cart.setQuantity(l.key, l.quantity - 1)"
              [attr.aria-label]="
                l.quantity === 1 ? ('order.remove' | transloco) : ('order.decrease' | transloco)
              "
            >
              <k-icon [name]="l.quantity === 1 ? 'trash' : 'minus'" [size]="16" />
            </button>
            <span>{{ l.quantity }}</span>
            <button
              type="button"
              (click)="cart.setQuantity(l.key, l.quantity + 1)"
              [attr.aria-label]="'order.increase' | transloco"
            >
              <k-icon name="plus" [size]="16" />
            </button>
          </div>
          <span class="price">{{ l.unitPrice * l.quantity | money: lang.lang() }}</span>
        </li>
      } @empty {
        <li class="empty muted">{{ 'order.cartEmpty' | transloco }}</li>
      }
    </ul>
  `,
  styles: `
    .lines {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    li {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 10px;
      align-items: center;
      padding: 10px 0;
      border-bottom: 1px solid var(--c-line);
    }
    li.problem {
      background: #fbeeee;
      border-radius: 8px;
      padding-left: 8px;
    }
    li.empty {
      display: block;
    }
    .info {
      display: flex;
      flex-direction: column;
    }
    .small {
      font-size: 0.85rem;
    }
    .note {
      color: var(--c-terracotta-700);
    }
    .qty {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .qty button {
      min-width: 32px;
      min-height: 32px;
      border-radius: 999px;
      border: 1.5px solid var(--c-line);
      background: var(--c-paper);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--c-green);
    }
  `,
})
export class CartLines {
  protected readonly cart = inject(CartStore);
  protected readonly lang = inject(LangService);
  readonly problems = input<number[]>([]);
}
