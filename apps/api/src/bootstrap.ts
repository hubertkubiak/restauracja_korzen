import type { Config } from './config';
import type { AppContext, Clock } from './context';
import { createDb } from './db';
import type { Logger } from './logger';
import { ContentService } from './content/content-service';
import { SeedContentSource } from './content/seed-source';
import { StrapiContentSource } from './content/strapi-source';
import { EventBus } from './realtime/event-bus';
import { Notifier } from './notifications/notifier';
import {
  DemoOutboxTransport,
  type MailTransport,
  MultiTransport,
  NullSmsSender,
  SmtpTransport,
} from './notifications/transport';
import { FakeGateway } from './payments/fake-gateway';
import { StripeGateway } from './payments/stripe-gateway';

/** Builds the dependency container from configuration. */
export function buildContext(
  config: Config,
  log: Logger,
  clock: Clock = () => new Date(),
): AppContext {
  const db = createDb(config.DATABASE_URL);
  const source = config.STRAPI_READ_TOKEN
    ? new StrapiContentSource(
        config.STRAPI_URL,
        config.STRAPI_READ_TOKEN,
        config.STRAPI_AVAILABILITY_TOKEN,
      )
    : new SeedContentSource(clock);
  const content = new ContentService(source, log);

  const outbox = new DemoOutboxTransport(db);
  const smtp = new SmtpTransport(config.SMTP_URL, config.MAIL_FROM);
  let mail: MailTransport;
  if (config.DEMO_MODE) {
    // Demo: nothing leaves the system. Mailpit (local SMTP sink) may additionally receive copies.
    mail = config.MAIL_TRANSPORT === 'smtp' ? new MultiTransport([outbox, smtp]) : outbox;
  } else {
    mail = config.MAIL_TRANSPORT === 'demo-outbox' ? outbox : smtp;
  }
  const sms = config.DEMO_MODE ? outbox : new NullSmsSender();
  const notifier = new Notifier(mail, sms, log);

  const payments = config.STRIPE_FAKE
    ? new FakeGateway(config.PUBLIC_WEB_URL, config.STRIPE_WEBHOOK_SECRET || 'whsec_fake_local')
    : new StripeGateway(config.STRIPE_SECRET_KEY, config.STRIPE_WEBHOOK_SECRET);

  return { config, db, log, content, bus: new EventBus(), notifier, payments, clock };
}
