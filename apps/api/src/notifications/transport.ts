import nodemailer from 'nodemailer';
import type { Db } from '../db';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachment?: { filename: string; content: Buffer };
  /** browser session that triggered the message (demo inbox) */
  demoSid?: string | null;
}

export interface OutgoingSms {
  to: string;
  text: string;
  demoSid?: string | null;
}

export interface MailTransport {
  sendEmail(m: OutgoingEmail): Promise<void>;
}

/** Interface for SMS providers. Production would implement SMSAPI (out of scope in v1). */
export interface SmsSender {
  sendSms(m: OutgoingSms): Promise<void>;
}

/** Demo mode: nothing leaves the system, everything lands in demo_outbox (spec §3). */
export class DemoOutboxTransport implements MailTransport, SmsSender {
  constructor(private readonly db: Db) {}

  async sendEmail(m: OutgoingEmail): Promise<void> {
    await this.db.demoOutbox.create({
      data: {
        demoSid: m.demoSid ?? 'system',
        channel: 'email',
        to: m.to,
        subject: m.subject,
        bodyHtml: m.html,
        bodyText: m.text,
        attachment: m.attachment ? new Uint8Array(m.attachment.content) : null,
        attachmentName: m.attachment?.filename ?? null,
      },
    });
  }

  async sendSms(m: OutgoingSms): Promise<void> {
    await this.db.demoOutbox.create({
      data: { demoSid: m.demoSid ?? 'system', channel: 'sms', to: m.to, bodyText: m.text },
    });
  }
}

/** SMTP transport (Mailpit locally). */
export class SmtpTransport implements MailTransport {
  private readonly transporter;

  constructor(
    url: string,
    private readonly from: string,
  ) {
    this.transporter = nodemailer.createTransport(url);
  }

  async sendEmail(m: OutgoingEmail): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: m.to,
      subject: m.subject,
      html: m.html,
      text: m.text,
      attachments: m.attachment
        ? [{ filename: m.attachment.filename, content: m.attachment.content }]
        : [],
    });
  }
}

/** Fans out to several transports (demo: outbox + Mailpit). */
export class MultiTransport implements MailTransport {
  constructor(private readonly transports: MailTransport[]) {}
  async sendEmail(m: OutgoingEmail): Promise<void> {
    await Promise.all(this.transports.map((t) => t.sendEmail(m)));
  }
}

export class NullSmsSender implements SmsSender {
  async sendSms(): Promise<void> {
    // Production SMS provider is intentionally not implemented in v1 (spec §4.1).
  }
}
