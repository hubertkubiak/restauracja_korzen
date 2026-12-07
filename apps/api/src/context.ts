import type { Config } from './config';
import type { ContentService } from './content/content-service';
import type { Db } from './db';
import type { Logger } from './logger';
import type { EventBus } from './realtime/event-bus';
import type { Notifier } from './notifications/notifier';
import type { PaymentGateway } from './payments/gateway';

export type Clock = () => Date;

/** Explicit dependency container passed to every module — easy to swap in tests. */
export interface AppContext {
  config: Config;
  db: Db;
  log: Logger;
  content: ContentService;
  bus: EventBus;
  notifier: Notifier;
  payments: PaymentGateway;
  clock: Clock;
}
