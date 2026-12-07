import Stripe from 'stripe';
import type { CheckoutRequest, CheckoutSession, GatewayEvent, PaymentGateway } from './gateway';

export class StripeGateway implements PaymentGateway {
  readonly fake = false;
  private readonly stripe: Stripe;

  constructor(
    secretKey: string,
    private readonly webhookSecret: string,
  ) {
    this.stripe = new Stripe(secretKey);
  }

  async createCheckout(req: CheckoutRequest): Promise<CheckoutSession> {
    const session = await this.stripe.checkout.sessions.create(
      {
        mode: 'payment',
        allowed_payment_method_types: ['card', 'blik', 'p24'],
        // One line with the server-side amount; order details live in our system (spec §11).
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'pln',
              unit_amount: req.amount,
              product_data: { name: req.description },
            },
          },
        ],
        customer_email: req.customerEmail,
        locale: req.locale,
        expires_at: Math.floor(req.expiresAt.getTime() / 1000),
        metadata: { kind: req.kind, id: req.id },
        payment_intent_data: { metadata: { kind: req.kind, id: req.id } },
        success_url: req.successUrl,
        cancel_url: req.cancelUrl,
      },
      { idempotencyKey: `checkout-${req.kind}-${req.id}` },
    );
    if (!session.url) throw new Error('Stripe did not return a checkout URL');
    return { sessionId: session.id, url: session.url };
  }

  async refund(input: { paymentIntentId: string; amount: number; idempotencyKey: string }) {
    const refund = await this.stripe.refunds.create(
      { payment_intent: input.paymentIntentId, amount: input.amount },
      { idempotencyKey: input.idempotencyKey },
    );
    return { refundId: refund.id };
  }

  constructEvent(rawBody: Buffer | string, signature: string): GatewayEvent {
    const event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    return event as unknown as GatewayEvent;
  }
}
