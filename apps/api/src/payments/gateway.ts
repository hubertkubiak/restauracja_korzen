export interface CheckoutRequest {
  kind: 'order' | 'voucher';
  /** internal id (order.id / voucher.id) stored in Stripe metadata */
  id: string;
  /** single line item description, e.g. "Zamówienie K-0042" */
  description: string;
  amount: number;
  customerEmail: string;
  locale: 'pl' | 'en';
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
}

export interface CheckoutSession {
  sessionId: string;
  url: string;
}

/** The subset of Stripe events the API reacts to. */
export interface GatewayEvent {
  id: string;
  type:
    | 'checkout.session.completed'
    | 'checkout.session.async_payment_succeeded'
    | 'checkout.session.async_payment_failed'
    | 'checkout.session.expired'
    | 'charge.refunded'
    | string;
  data: { object: Record<string, unknown> };
}

export interface PaymentGateway {
  readonly fake: boolean;
  createCheckout(req: CheckoutRequest): Promise<CheckoutSession>;
  refund(input: {
    paymentIntentId: string;
    amount: number;
    idempotencyKey: string;
  }): Promise<{ refundId: string }>;
  /** Verifies the webhook signature and parses the event. Throws on invalid signature. */
  constructEvent(rawBody: Buffer | string, signature: string): GatewayEvent;
}
