import { z } from 'zod';
import { EmailSchema, LocalDateSchema, NameSchema, PhoneSchema, TurnstileSchema } from './common';

export const InquiryKindSchema = z.enum(['company', 'private', 'catering', 'tasting_dinner']);
export type InquiryKind = z.infer<typeof InquiryKindSchema>;

export const InquiryStatusSchema = z.enum(['new', 'in_contact', 'closed']);
export type InquiryStatus = z.infer<typeof InquiryStatusSchema>;

export const EventInquiryRequestSchema = z.object({
  kind: InquiryKindSchema,
  date: LocalDateSchema,
  guests: z.number().int().min(1).max(200),
  budget: z.number().int().nonnegative().max(100_000_000).optional(),
  message: z.string().trim().min(10).max(2000),
  name: NameSchema,
  email: EmailSchema,
  phone: PhoneSchema,
  eventSlug: z.string().max(80).optional(),
  turnstileToken: TurnstileSchema,
});
export type EventInquiryRequest = z.infer<typeof EventInquiryRequestSchema>;
export type EventInquiryRequestInput = z.input<typeof EventInquiryRequestSchema>;
