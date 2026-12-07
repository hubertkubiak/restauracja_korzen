import { Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { MenuItem } from '@korzen/contracts';
import { DishArt, Icon, type IconName, MoneyPipe } from '@korzen/ui';
import { LangService } from '../core/i18n/i18n';

const TAG_ICONS: Partial<Record<string, IconName>> = {
  gluten_free: 'wheatOff',
  spicy: 'flame',
  contains_nuts: 'nut',
  new: 'sparkles',
  seasonal: 'sprout',
  soy_free: 'leaf',
};

/** Menu item card: name, description, price, portion, labelled tags and expandable allergens. */
@Component({
  selector: 'k-dish-card',
  imports: [TranslocoPipe, MoneyPipe, DishArt, Icon],
  template: `
    <article
      class="dish"
      [class.list]="variant() === 'list'"
      [class.unavailable]="unavailable()"
      [attr.aria-labelledby]="'dish-' + item().id"
    >
      @if (showArt()) {
        <k-dish-art class="art" [name]="item().name.pl" />
      }
      <div class="body">
        <div class="head">
          <h3 [id]="'dish-' + item().id">{{ item().name[lang.lang()] }}</h3>
          <span class="leader" aria-hidden="true"></span>
          <span class="price">{{ item().price | money: lang.lang() }}</span>
        </div>
        <p class="desc">{{ item().description[lang.lang()] }}</p>
        <p class="meta">
          <span class="portion">{{ item().portion }}</span>
          @for (tag of item().tags; track tag) {
            <span class="badge"
              ><k-icon [name]="tagIcon(tag)" [size]="14" />{{ 'tags.' + tag | transloco }}</span
            >
          }
          @if (unavailable()) {
            <span class="badge badge--warn">{{ 'menu.unavailable' | transloco }}</span>
          }
          @if (item().channel === 'dine_in') {
            <span class="badge badge--warn">{{ 'menu.dineIn' | transloco }}</span>
          }
        </p>
        <details class="allergens">
          <summary>{{ 'menu.allergens' | transloco }}</summary>
          @if (item().allergens.length) {
            <p>
              @for (a of item().allergens; track a; let last = $last) {
                {{ 'allergens.' + a | transloco }}{{ last ? '' : ', ' }}
              }
            </p>
          } @else {
            <p>{{ 'menu.noAllergens' | transloco }}</p>
          }
        </details>
        @if (addable()) {
          <button
            type="button"
            class="btn btn--sm add"
            [disabled]="unavailable()"
            (click)="add.emit(item())"
            [attr.aria-label]="'menu.addNamed' | transloco: { name: item().name[lang.lang()] }"
          >
            <k-icon name="plus" [size]="16" />{{ 'menu.add' | transloco }}
          </button>
        }
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .dish {
      display: flex;
      flex-direction: column;
      background: var(--c-paper);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow);
      overflow: hidden;
      height: 100%;
      transition:
        transform 0.3s ease,
        box-shadow 0.3s ease;
    }
    .dish:not(.list):hover {
      transform: translateY(-4px);
      box-shadow: var(--shadow-lg);
    }
    .dish:not(.list):hover .art {
      transform: scale(1.04);
    }
    /* Editorial "menu card" variant: name · dotted leader · price */
    .dish.list {
      background: transparent;
      box-shadow: none;
      border-radius: 0;
      border-bottom: 1px solid var(--c-line);
      overflow: visible;
    }
    .dish.list .body {
      padding: 18px 0 20px;
    }
    .dish.list h3 {
      font-size: 1.3rem;
    }
    .dish.list .leader {
      flex: 1;
      min-width: 24px;
      border-bottom: 2px dotted #b9ad95;
      transform: translateY(-5px);
    }
    .dish.list .price {
      font-size: 1.1rem;
      color: var(--c-green);
    }
    /* Unavailable: visually muted without lowering text contrast (WCAG AA). */
    .dish.unavailable:not(.list) {
      background: #f1ede4;
      box-shadow: none;
      border: 2px dashed var(--c-line);
    }
    .dish.unavailable h3 {
      text-decoration: line-through;
      text-decoration-thickness: 1px;
    }
    .art {
      aspect-ratio: 4 / 3;
      transition: transform 0.5s ease;
    }
    :host(.feature) .art {
      aspect-ratio: auto;
      flex: 1;
      min-height: 280px;
    }
    :host(.feature) h3 {
      font-size: 1.6rem;
    }
    :host(.feature) .body {
      flex: none;
    }
    .body {
      padding: 16px 18px 18px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }
    .head {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      align-items: baseline;
    }
    .leader {
      display: none;
    }
    .dish.list .leader {
      display: block;
    }
    h3 {
      font-size: 1.12rem;
      margin: 0;
    }
    .desc {
      margin: 0;
      color: var(--c-ink-muted);
      font-size: 0.95rem;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      margin: 4px 0 0;
    }
    .portion {
      font-size: 0.85rem;
      color: var(--c-ink-muted);
      margin-right: 4px;
    }
    .allergens summary {
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--c-green);
      padding: 4px 0;
    }
    .allergens p {
      font-size: 0.88rem;
      margin: 4px 0 0;
    }
    .add {
      align-self: flex-start;
      margin-top: auto;
    }
  `,
})
export class DishCard {
  protected readonly lang = inject(LangService);
  readonly item = input.required<MenuItem>();
  readonly addable = input(false);
  readonly showArt = input(true);
  /** `card` (with art) or `list` — typographic menu-card row. */
  readonly variant = input<'card' | 'list'>('card');
  readonly add = output<MenuItem>();
  protected readonly unavailable = computed(() => this.item().status === 'unavailable');
  protected tagIcon(tag: string): IconName {
    return TAG_ICONS[tag] ?? 'leaf';
  }
}
