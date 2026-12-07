import type { Logger } from '../logger';
import type { MailTransport, OutgoingEmail, OutgoingSms, SmsSender } from './transport';

/**
 * Single entry point for outgoing messages. Failures are logged, never thrown — a broken mail
 * server must not roll back a paid order.
 */
export class Notifier {
  constructor(
    private readonly mail: MailTransport,
    private readonly sms: SmsSender,
    private readonly log: Logger,
  ) {}

  async email(m: OutgoingEmail): Promise<void> {
    try {
      await this.mail.sendEmail(m);
    } catch (err) {
      this.log.error({ err, to: m.to, subject: m.subject }, 'E-mail delivery failed');
    }
  }

  async text(m: OutgoingSms): Promise<void> {
    try {
      await this.sms.sendSms(m);
    } catch (err) {
      this.log.error({ err, to: m.to }, 'SMS delivery failed');
    }
  }
}
