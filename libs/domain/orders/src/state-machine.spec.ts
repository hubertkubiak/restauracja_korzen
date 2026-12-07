import { describe, expect, it } from 'vitest';
import {
  type OrderStatus,
  InvalidTransitionError,
  allowedTransitions,
  assertTransition,
  canTransition,
  isTerminal,
  nextStatus,
  requiresRefund,
} from './state-machine';
import { isOrderSlotAvailable, orderNumber } from './slot-capacity';

describe('order state machine', () => {
  it('walks the pickup happy path', () => {
    const path: OrderStatus[] = [
      'pending_payment',
      'paid',
      'accepted',
      'in_preparation',
      'ready',
      'completed',
    ];
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i]!, path[i + 1]!, 'pickup')).toBe(true);
    }
  });

  it('walks the delivery happy path', () => {
    const path: OrderStatus[] = [
      'paid',
      'accepted',
      'in_preparation',
      'out_for_delivery',
      'completed',
    ];
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i]!, path[i + 1]!, 'delivery')).toBe(true);
    }
  });

  it('enforces order-type specific transitions', () => {
    expect(canTransition('in_preparation', 'out_for_delivery', 'pickup')).toBe(false);
    expect(canTransition('in_preparation', 'ready', 'delivery')).toBe(false);
    expect(canTransition('ready', 'completed', 'delivery')).toBe(false);
  });

  it('rejects skipping states and leaving terminal states', () => {
    expect(canTransition('paid', 'completed', 'pickup')).toBe(false);
    expect(canTransition('pending_payment', 'accepted', 'pickup')).toBe(false);
    expect(canTransition('completed', 'cancelled', 'pickup')).toBe(false);
    expect(canTransition('expired', 'paid', 'pickup')).toBe(false);
    expect(() => assertTransition('cancelled', 'paid', 'pickup')).toThrow(InvalidTransitionError);
    expect(() => assertTransition('paid', 'accepted', 'pickup')).not.toThrow();
  });

  it('lists allowed transitions', () => {
    expect(allowedTransitions('paid', 'pickup')).toEqual(['accepted', 'rejected', 'cancelled']);
    expect(allowedTransitions('in_preparation', 'delivery')).toEqual([
      'out_for_delivery',
      'cancelled',
    ]);
  });

  it('computes the next happy-path step', () => {
    expect(nextStatus('paid', 'pickup')).toBe('accepted');
    expect(nextStatus('accepted', 'pickup')).toBe('in_preparation');
    expect(nextStatus('in_preparation', 'pickup')).toBe('ready');
    expect(nextStatus('in_preparation', 'delivery')).toBe('out_for_delivery');
    expect(nextStatus('ready', 'pickup')).toBe('completed');
    expect(nextStatus('out_for_delivery', 'delivery')).toBe('completed');
    expect(nextStatus('completed', 'delivery')).toBeNull();
    expect(nextStatus('pending_payment', 'delivery')).toBeNull();
  });

  it('requires refunds when paid orders are rejected or cancelled', () => {
    expect(requiresRefund('paid', 'rejected')).toBe(true);
    expect(requiresRefund('in_preparation', 'cancelled')).toBe(true);
    expect(requiresRefund('pending_payment', 'cancelled')).toBe(false);
    expect(requiresRefund('paid', 'accepted')).toBe(false);
  });

  it('knows terminal states', () => {
    expect(isTerminal('completed')).toBe(true);
    expect(isTerminal('paid')).toBe(false);
  });
});

describe('slot capacity & numbering', () => {
  it('allows up to max orders per slot', () => {
    expect(isOrderSlotAvailable(5, 6)).toBe(true);
    expect(isOrderSlotAvailable(6, 6)).toBe(false);
  });
  it('formats order numbers', () => {
    expect(orderNumber(42)).toBe('K-0042');
  });
});
