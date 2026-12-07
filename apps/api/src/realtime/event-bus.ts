import { EventEmitter } from 'node:events';
import type { OrderStatus } from '@korzen/contracts';

export interface OrderChangedEvent {
  orderId: string;
  publicId: string;
  status: OrderStatus;
  etaAt: string | null;
  at: string;
  /** true for a brand-new paid order (kitchen plays a sound) */
  isNew: boolean;
}

/** In-process pub/sub (single API instance — see docs/decisions.md). */
export class EventBus {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  publishOrder(event: OrderChangedEvent): void {
    this.emitter.emit('order', event);
  }

  onOrder(listener: (e: OrderChangedEvent) => void): () => void {
    this.emitter.on('order', listener);
    return () => this.emitter.off('order', listener);
  }
}
