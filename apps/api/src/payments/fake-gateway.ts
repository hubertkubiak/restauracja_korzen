import Stripe from 'stripe';
import { randomId } from '../lib/random';
import type { CheckoutRequest, CheckoutSession, GatewayEvent, PaymentGateway } from './gateway';

export interface FakeSession {
  id: string;
  request: CheckoutRequest;
  paymentIntentId: string;
  state: 'open' | 'completed' | 'failed' | 'expired';
}

/**
 * STRIPE_FAKE mode (spec §15): instead of Stripe Checkout the user lands on the local
 * `/__fake-checkout` page, which calls back to the API. The API then emits Stripe-shaped events
 * signed with the webhook secret and feeds them through the real webhook handler.
 */
export class FakeGateway implements PaymentGateway {
  readonly fake = true;
  private readonly sessions = new Map<string, FakeSession>();
  // The Stripe SDK is used only for its offline signing/verification helpers.
  private readonly stripe = new Stripe('sk_test_fake_offline_only');
  /** Called with signed payloads; wired to the webhook processor by the app. */
  deliver: (raw: string, signature: string) => Promise<void> = async () => undefined;

  constructor(
    private readonly webUrl: string,
    private readonly webhookSecret: string,
  ) {}

  async createCheckout(req: CheckoutRequest): Promise<CheckoutSession> {
    const id = `cs_fake_${randomId(12)}`;
    this.sessions.set(id, {
      id,
      request: req,
      paymentIntentId: `pi_fake_${randomId(12)}`,
      state: 'open',
    });
    // Relative URL: the fake page is served by the same web origin that proxies the API.
    void this.webUrl;
    return { sessionId: id, url: `/__fake-checkout?session=${encodeURIComponent(id)}` };
  }

  getSession(id: string): FakeSession | undefined {
    return this.sessions.get(id);
  }

  async refund(input: { paymentIntentId: string; amount: number; idempotencyKey: string }) {
    const refundId = `re_fake_${randomId(10)}`;
    // Stripe confirms refunds asynchronously with charge.refunded.
    setTimeout(() => {
      void this.emit('charge.refunded', {
        id: `ch_fake_${randomId(8)}`,
        object: 'charge',
        payment_intent: input.paymentIntentId,
        amount_refunded: input.amount,
      });
    }, 50);
    return { refundId };
  }

  /** Simulates the customer finishing (or failing) payment on the hosted page. */
  async complete(sessionId: string, outcome: 'success' | 'failure'): Promise<string> {
    const s = this.sessions.get(sessionId);
    if (!s) throw new Error('Unknown fake session');
    if (s.state !== 'open')
      return outcome === 'success' ? s.request.successUrl : s.request.cancelUrl;
    const object = {
      id: s.id,
      object: 'checkout.session',
      amount_total: s.request.amount,
      payment_intent: s.paymentIntentId,
      metadata: { kind: s.request.kind, id: s.request.id },
    };
    if (outcome === 'success') {
      s.state = 'completed';
      await this.emit('checkout.session.completed', { ...object, payment_status: 'paid' });
      return s.request.successUrl;
    }
    s.state = 'failed';
    await this.emit('checkout.session.async_payment_failed', {
      ...object,
      payment_status: 'unpaid',
    });
    return s.request.successUrl;
  }

  private async emit(type: string, object: Record<string, unknown>): Promise<void> {
    const payload = JSON.stringify({
      id: `evt_fake_${randomId(12)}`,
      object: 'event',
      type,
      data: { object },
    });
    const signature = this.stripe.webhooks.generateTestHeaderString({
      payload,
      secret: this.webhookSecret,
    });
    await this.deliver(payload, signature);
  }

  constructEvent(rawBody: Buffer | string, signature: string): GatewayEvent {
    return this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      this.webhookSecret,
    ) as unknown as GatewayEvent;
  }
}
