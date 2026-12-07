export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'accepted'
  | 'in_preparation'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'expired'
  | 'payment_failed'
  | 'rejected'
  | 'cancelled';

export type OrderType = 'pickup' | 'delivery';

interface Transition {
  from: OrderStatus;
  to: OrderStatus;
  /** limit to an order type; undefined = both */
  only?: OrderType;
}

/**
 * The single table of allowed transitions (spec §6.7).
 *
 *   pending_payment ─► paid ─► accepted ─► in_preparation ─► ready ──────────► completed (pickup)
 *          │            │          │                        └► out_for_delivery ─► completed (delivery)
 *          ▼            ▼          ▼
 *   expired/failed   rejected   cancelled
 */
export const TRANSITIONS: readonly Transition[] = [
  { from: 'pending_payment', to: 'paid' },
  { from: 'pending_payment', to: 'expired' },
  { from: 'pending_payment', to: 'payment_failed' },
  { from: 'paid', to: 'accepted' },
  { from: 'paid', to: 'rejected' },
  { from: 'paid', to: 'cancelled' },
  { from: 'accepted', to: 'in_preparation' },
  { from: 'accepted', to: 'cancelled' },
  { from: 'in_preparation', to: 'ready', only: 'pickup' },
  { from: 'in_preparation', to: 'out_for_delivery', only: 'delivery' },
  { from: 'in_preparation', to: 'cancelled' },
  { from: 'ready', to: 'completed', only: 'pickup' },
  { from: 'ready', to: 'cancelled', only: 'pickup' },
  { from: 'out_for_delivery', to: 'completed', only: 'delivery' },
];

export const TERMINAL_STATUSES: readonly OrderStatus[] = [
  'completed',
  'expired',
  'payment_failed',
  'rejected',
  'cancelled',
];

/** Statuses visible on the kitchen board. */
export const ACTIVE_STATUSES: readonly OrderStatus[] = [
  'paid',
  'accepted',
  'in_preparation',
  'ready',
  'out_for_delivery',
];

export function canTransition(from: OrderStatus, to: OrderStatus, type: OrderType): boolean {
  return TRANSITIONS.some((t) => t.from === from && t.to === to && (!t.only || t.only === type));
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: OrderStatus,
    readonly to: OrderStatus,
  ) {
    super(`Transition ${from} → ${to} is not allowed`);
    this.name = 'InvalidTransitionError';
  }
}

export function assertTransition(from: OrderStatus, to: OrderStatus, type: OrderType): void {
  if (!canTransition(from, to, type)) throw new InvalidTransitionError(from, to);
}

export function allowedTransitions(from: OrderStatus, type: OrderType): OrderStatus[] {
  return TRANSITIONS.filter((t) => t.from === from && (!t.only || t.only === type)).map(
    (t) => t.to,
  );
}

/** The "happy path" next step — used by the "Dalej" button and the demo auto-kitchen. */
export function nextStatus(from: OrderStatus, type: OrderType): OrderStatus | null {
  switch (from) {
    case 'paid':
      return 'accepted';
    case 'accepted':
      return 'in_preparation';
    case 'in_preparation':
      return type === 'pickup' ? 'ready' : 'out_for_delivery';
    case 'ready':
    case 'out_for_delivery':
      return 'completed';
    default:
      return null;
  }
}

/** A paid order that gets rejected/cancelled must be refunded automatically. */
export function requiresRefund(from: OrderStatus, to: OrderStatus): boolean {
  return (to === 'rejected' || to === 'cancelled') && from !== 'pending_payment';
}

export function isTerminal(status: OrderStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}
