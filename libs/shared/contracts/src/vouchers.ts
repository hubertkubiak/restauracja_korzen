import { z } from 'zod';
import { EmailSchema, LocaleSchema, NameSchema, TurnstileSchema } from './common';

export const VOUCHER_CODE_RE =
  /^KORZ-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}$/;

/** Accepts any case, spaces and missing dashes ("korzabcd2345"); outputs KORZ-XXXX-XXXX. */
export const VoucherCodeSchema = z
  .string()
  .transform((s) =>
    s
      .toUpperCase()
      .replace(/[\s-]/g, '')
      .replace(/^(KORZ)(.{4})(.{4})$/, '$1-$2-$3'),
  )
  .pipe(z.string().regex(VOUCHER_CODE_RE, 'Format KORZ-XXXX-XXXX'));

export const VoucherPurchaseRequestSchema = z.object({
  /** whole złoty converted to grosze by the client */
  amount: z.number().int().positive(),
  templateId: z.string().max(40),
  buyer: z.object({ name: NameSchema, email: EmailSchema }),
  recipient: z.object({ name: NameSchema, email: EmailSchema }).optional(),
  dedication: z.string().trim().max(200).optional(),
  /** ISO instant; null/undefined = send immediately */
  sendAt: z.iso.datetime().optional(),
  locale: LocaleSchema.default('pl'),
  consents: z.object({ terms: z.literal(true) }),
  turnstileToken: TurnstileSchema,
});
export type VoucherPurchaseRequest = z.infer<typeof VoucherPurchaseRequestSchema>;
export type VoucherPurchaseRequestInput = z.input<typeof VoucherPurchaseRequestSchema>;

export const VoucherPurchaseResponseSchema = z.object({
  voucherId: z.string(),
  checkoutUrl: z.string(),
});
export type VoucherPurchaseResponse = z.infer<typeof VoucherPurchaseResponseSchema>;

export const VoucherCheckRequestSchema = z.object({
  code: VoucherCodeSchema,
  turnstileToken: TurnstileSchema,
});

export const VoucherStatusSchema = z.enum(['pending_payment', 'active', 'exhausted', 'expired']);
export type VoucherStatus = z.infer<typeof VoucherStatusSchema>;

export const VoucherCheckResponseSchema = z.object({
  last4: z.string(),
  balance: z.number(),
  initialAmount: z.number(),
  expiresAt: z.string(),
  status: VoucherStatusSchema,
});
export type VoucherCheckResponse = z.infer<typeof VoucherCheckResponseSchema>;
