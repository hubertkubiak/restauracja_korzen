import { TestBed } from '@angular/core/testing';
import { CART_VERSION, CartStore, restoreCart } from './cart';

describe('restoreCart', () => {
  it('discards carts with an old schema version', () => {
    expect(restoreCart(JSON.stringify({ v: 1, lines: [] }))).toEqual({
      state: null,
      discarded: true,
    });
    expect(restoreCart('{broken')).toEqual({ state: null, discarded: true });
    expect(restoreCart(null)).toEqual({ state: null, discarded: false });
  });
  it('restores the current version', () => {
    const r = restoreCart(JSON.stringify({ v: CART_VERSION, lines: [], type: 'delivery' }));
    expect(r.state?.type).toBe('delivery');
  });
});

describe('CartStore', () => {
  beforeEach(() => localStorage.clear());

  it('merges identical lines, counts items and builds the quote request', () => {
    const cart = TestBed.inject(CartStore);
    const line = {
      menuItemId: 'zurek',
      name: 'Żurek',
      unitPrice: 2400,
      quantity: 1,
      options: [],
      optionLabels: [],
      notes: '',
    };
    cart.add(line);
    cart.add(line);
    cart.add({ ...line, notes: 'bez cebuli' });
    expect(cart.lines()).toHaveLength(2);
    expect(cart.count()).toBe(3);
    expect(cart.estimate()).toBe(7200);
    cart.patch({
      type: 'delivery',
      postcode: '02-512',
      tip: { kind: 'percent', value: 10 },
      promoCode: 'WITAJ10',
    });
    expect(cart.toQuote('pl')).toMatchObject({
      type: 'delivery',
      postcode: '02-512',
      promoCode: 'WITAJ10',
      tip: { kind: 'percent', value: 10 },
      lines: [
        { menuItemId: 'zurek', quantity: 2 },
        { menuItemId: 'zurek', quantity: 1, notes: 'bez cebuli' },
      ],
    });
  });

  it('removes a line when quantity drops to zero and caps at 20', () => {
    const cart = TestBed.inject(CartStore);
    cart.add({
      menuItemId: 'x',
      name: 'X',
      unitPrice: 100,
      quantity: 1,
      options: [],
      optionLabels: [],
      notes: '',
    });
    const key = cart.lines()[0]!.key;
    cart.setQuantity(key, 99);
    expect(cart.lines()[0]!.quantity).toBe(20);
    cart.setQuantity(key, 0);
    expect(cart.lines()).toHaveLength(0);
  });
});
