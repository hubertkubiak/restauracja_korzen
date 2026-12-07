import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { QuoteRequestInput, TipChoice } from '@korzen/contracts';

/** Bump when the stored shape changes — old carts are discarded with a message (spec §6.6). */
export const CART_VERSION = 2;
const KEY = 'korzen.cart';

export interface CartLineState {
  key: string;
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  options: { groupId: string; optionIds: string[] }[];
  optionLabels: string[];
  notes: string;
}

export interface CartState {
  v: typeof CART_VERSION;
  type: 'pickup' | 'delivery';
  postcode: string;
  scheduledFor: string; // 'asap' | ISO
  lines: CartLineState[];
  promoCode: string;
  voucherCode: string;
  tip: TipChoice;
  cutlery: boolean;
}

export const emptyCart = (): CartState => ({
  v: CART_VERSION,
  type: 'pickup',
  postcode: '',
  scheduledFor: 'asap',
  lines: [],
  promoCode: '',
  voucherCode: '',
  tip: { kind: 'percent', value: 0 },
  cutlery: false,
});

/** Parses persisted JSON; returns null when missing or incompatible. */
export function restoreCart(raw: string | null): { state: CartState | null; discarded: boolean } {
  if (!raw) return { state: null, discarded: false };
  try {
    const parsed = JSON.parse(raw) as Partial<CartState>;
    if (parsed.v !== CART_VERSION || !Array.isArray(parsed.lines))
      return { state: null, discarded: true };
    return { state: { ...emptyCart(), ...parsed } as CartState, discarded: false };
  } catch {
    return { state: null, discarded: true };
  }
}

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly state = signal<CartState>(emptyCart());
  /** set when a stored cart was discarded or changed by validation */
  readonly notice = signal<string | null>(null);

  readonly lines = computed(() => this.state().lines);
  readonly count = computed(() => this.state().lines.reduce((a, l) => a + l.quantity, 0));
  readonly estimate = computed(() =>
    this.state().lines.reduce((a, l) => a + l.unitPrice * l.quantity, 0),
  );

  constructor() {
    if (this.browser) {
      const { state, discarded } = restoreCart(localStorage.getItem(KEY));
      if (state) this.state.set(state);
      if (discarded) this.notice.set('changed');
      effect(() => localStorage.setItem(KEY, JSON.stringify(this.state())));
    }
  }

  patch(p: Partial<CartState>): void {
    this.state.update((s) => ({ ...s, ...p }));
  }

  add(line: Omit<CartLineState, 'key'>): void {
    this.state.update((s) => {
      const same = s.lines.find(
        (l) =>
          l.menuItemId === line.menuItemId &&
          JSON.stringify(l.options) === JSON.stringify(line.options) &&
          l.notes === line.notes,
      );
      if (same) {
        return {
          ...s,
          lines: s.lines.map((l) =>
            l === same ? { ...l, quantity: Math.min(20, l.quantity + line.quantity) } : l,
          ),
        };
      }
      return {
        ...s,
        lines: [
          ...s.lines,
          { ...line, key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` },
        ],
      };
    });
  }

  setQuantity(key: string, quantity: number): void {
    this.state.update((s) => ({
      ...s,
      lines:
        quantity <= 0
          ? s.lines.filter((l) => l.key !== key)
          : s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, quantity) } : l)),
    }));
  }

  removeLines(indexes: number[]): void {
    if (indexes.length === 0) return;
    this.state.update((s) => ({ ...s, lines: s.lines.filter((_, i) => !indexes.includes(i)) }));
    this.notice.set('changed');
  }

  clear(): void {
    this.state.set({ ...emptyCart(), type: this.state().type, postcode: this.state().postcode });
  }

  toQuote(lang: 'pl' | 'en'): QuoteRequestInput {
    const s = this.state();
    return {
      type: s.type,
      ...(s.type === 'delivery' && s.postcode ? { postcode: s.postcode } : {}),
      scheduledFor: s.scheduledFor,
      lines: s.lines.map((l) => ({
        menuItemId: l.menuItemId,
        quantity: l.quantity,
        options: l.options,
        notes: l.notes,
      })),
      ...(s.promoCode ? { promoCode: s.promoCode } : {}),
      ...(s.voucherCode ? { voucherCode: s.voucherCode } : {}),
      tip: s.tip,
      cutlery: s.cutlery,
      locale: lang,
    };
  }
}
