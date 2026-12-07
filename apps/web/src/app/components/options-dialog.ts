import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { MenuItem, OptionGroup } from '@korzen/contracts';
import { Icon, MoneyPipe } from '@korzen/ui';
import type { CartLineState } from '../core/cart';
import { LangService } from '../core/i18n/i18n';

export interface OptionsDialogData {
  item: MenuItem;
}

/** Selection state → validation identical to the server rules (required, single/multiple, max). */
export function groupError(group: OptionGroup, selected: string[]): 'required' | 'max' | null {
  const min = group.required ? Math.max(1, group.min) : group.min;
  const max = group.type === 'single' ? 1 : group.max;
  if (selected.length < min) return 'required';
  if (selected.length > max) return 'max';
  return null;
}

/** CDK dialog (focus trap, Esc to close, aria-modal) for options, notes and quantity. */
@Component({
  selector: 'k-options-dialog',
  imports: [TranslocoPipe, MoneyPipe, Icon],
  template: `
    <div class="dialog" role="document">
      <header>
        <h2 id="opt-title">{{ item.name[lang.lang()] }}</h2>
        <button
          type="button"
          class="icon-btn"
          (click)="ref.close()"
          [attr.aria-label]="'common.close' | transloco"
        >
          <k-icon name="x" />
        </button>
      </header>
      <p class="muted">{{ item.description[lang.lang()] }}</p>

      @for (g of item.optionGroups; track g.id) {
        <fieldset class="group" [attr.aria-describedby]="'hint-' + g.id">
          <legend>
            {{ g.name[lang.lang()] }}
            <span class="hint" [id]="'hint-' + g.id">
              {{ g.required ? ('order.requiredGroup' | transloco) + ', ' : ''
              }}{{
                g.type === 'single'
                  ? ('order.choose' | transloco)
                  : ('order.chooseUpTo' | transloco: { max: g.max })
              }}
            </span>
          </legend>
          @for (o of g.options; track o.id) {
            <label class="opt">
              <input
                [type]="g.type === 'single' ? 'radio' : 'checkbox'"
                [name]="'g-' + g.id"
                [checked]="isSelected(g.id, o.id)"
                (change)="toggle(g, o.id)"
              />
              <span>{{ o.name[lang.lang()] }}</span>
              @if (o.priceDelta) {
                <span class="delta">+{{ o.priceDelta | money: lang.lang() }}</span>
              }
            </label>
          }
          @if (touched() && errors()[g.id]; as err) {
            <p class="error" role="alert">
              {{
                err === 'required'
                  ? ('common.required' | transloco)
                  : ('order.chooseUpTo' | transloco: { max: g.max })
              }}
            </p>
          }
        </fieldset>
      }

      <div class="field">
        <label for="opt-notes">{{ 'order.notes' | transloco }}</label>
        <input
          id="opt-notes"
          maxlength="140"
          [value]="notes()"
          (input)="notes.set($any($event.target).value)"
          aria-describedby="opt-notes-hint"
        />
        <span class="hint" id="opt-notes-hint">{{ 'order.notesHint' | transloco }}</span>
      </div>

      <footer>
        <div class="qty" role="group" [attr.aria-label]="'order.quantity' | transloco">
          <button
            type="button"
            class="icon-btn"
            (click)="qty.set(qty() > 1 ? qty() - 1 : 1)"
            [attr.aria-label]="'order.decrease' | transloco"
          >
            <k-icon name="minus" />
          </button>
          <span aria-live="polite">{{ qty() }}</span>
          <button
            type="button"
            class="icon-btn"
            (click)="qty.set(qty() < 20 ? qty() + 1 : 20)"
            [attr.aria-label]="'order.increase' | transloco"
          >
            <k-icon name="plus" />
          </button>
        </div>
        <button type="button" class="btn" (click)="confirm()">
          {{ 'order.add' | transloco }} · {{ total() | money: lang.lang() }}
        </button>
      </footer>
    </div>
  `,
  styles: `
    .dialog {
      background: var(--c-paper);
      border-radius: var(--radius-lg);
      padding: 24px;
      width: min(560px, calc(100vw - 24px));
      max-height: calc(100vh - 48px);
      overflow: auto;
      box-shadow: var(--shadow-lg);
    }
    header {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      align-items: flex-start;
    }
    h2 {
      font-size: 1.4rem;
      margin: 0;
    }
    .icon-btn {
      background: none;
      border: 1.5px solid var(--c-line);
      border-radius: 999px;
      min-width: 40px;
      min-height: 40px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: var(--c-green);
    }
    .group {
      border: 1px solid var(--c-line);
      border-radius: var(--radius);
      padding: 12px 16px;
      margin: 0 0 16px;
    }
    legend {
      font-weight: 700;
      padding: 0 6px;
    }
    .hint {
      font-weight: 400;
      font-size: 0.85rem;
      color: var(--c-ink-muted);
      margin-left: 6px;
    }
    .opt {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 40px;
      cursor: pointer;
    }
    .opt input {
      width: 20px;
      height: 20px;
      accent-color: var(--c-green);
    }
    .delta {
      margin-left: auto;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .error {
      color: var(--c-danger);
      font-size: 0.9rem;
      margin: 4px 0 0;
    }
    footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    .qty {
      display: flex;
      align-items: center;
      gap: 12px;
      font-weight: 700;
      font-size: 1.1rem;
    }
  `,
  host: { '[attr.aria-labelledby]': '"opt-title"' },
})
export class OptionsDialog {
  protected readonly ref = inject<DialogRef<Omit<CartLineState, 'key'>>>(DialogRef);
  protected readonly lang = inject(LangService);
  protected readonly item = inject<OptionsDialogData>(DIALOG_DATA).item;
  protected readonly selected = signal<Record<string, string[]>>(
    Object.fromEntries(
      this.item.optionGroups.map((g) => [
        g.id,
        g.type === 'single' && g.required ? [g.options[0]!.id] : [],
      ]),
    ),
  );
  protected readonly notes = signal('');
  protected readonly qty = signal(1);
  protected readonly touched = signal(false);
  protected readonly errors = computed(() =>
    Object.fromEntries(
      this.item.optionGroups.map((g) => [g.id, groupError(g, this.selected()[g.id] ?? [])]),
    ),
  );
  protected readonly unitPrice = computed(() => {
    let p = this.item.price;
    for (const g of this.item.optionGroups) {
      for (const id of this.selected()[g.id] ?? [])
        p += g.options.find((o) => o.id === id)?.priceDelta ?? 0;
    }
    return p;
  });
  protected readonly total = computed(() => this.unitPrice() * this.qty());

  protected isSelected(groupId: string, optionId: string): boolean {
    return (this.selected()[groupId] ?? []).includes(optionId);
  }

  protected toggle(g: OptionGroup, id: string): void {
    this.selected.update((s) => {
      const cur = s[g.id] ?? [];
      const next =
        g.type === 'single' ? [id] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return { ...s, [g.id]: next };
    });
  }

  protected confirm(): void {
    this.touched.set(true);
    if (Object.values(this.errors()).some(Boolean)) return;
    const lang = this.lang.lang();
    const options = this.item.optionGroups
      .map((g) => ({ groupId: g.id, optionIds: this.selected()[g.id] ?? [] }))
      .filter((o) => o.optionIds.length > 0);
    const labels = this.item.optionGroups.flatMap((g) =>
      (this.selected()[g.id] ?? []).map((id) => g.options.find((o) => o.id === id)!.name[lang]),
    );
    this.ref.close({
      menuItemId: this.item.id,
      name: this.item.name[lang],
      unitPrice: this.unitPrice(),
      quantity: this.qty(),
      options,
      optionLabels: labels,
      notes: this.notes().trim(),
    });
  }
}
