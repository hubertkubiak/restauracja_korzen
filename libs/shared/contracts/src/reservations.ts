import { z } from 'zod';
import {
  EmailSchema,
  LocalDateSchema,
  LocaleSchema,
  NameSchema,
  PhoneSchema,
  TurnstileSchema,
} from './common';

export const ReservationStatusSchema = z.enum(['pending', 'confirmed', 'rejected', 'cancelled']);
export type ReservationStatus = z.infer<typeof ReservationStatusSchema>;

export const AvailabilityQuerySchema = z.object({
  date: LocalDateSchema,
  guests: z.coerce.number().int().min(1).max(8),
});

export const AvailabilityResponseSchema = z.object({
  date: LocalDateSchema,
  slots: z.array(z.object({ at: z.string(), available: z.boolean() })),
});
export type AvailabilityResponse = z.infer<typeof AvailabilityResponseSchema>;

export const CreateReservationRequestSchema = z.object({
  startsAt: z.iso.datetime(),
  guests: z.number().int().min(1).max(8),
  name: NameSchema,
  phone: PhoneSchema,
  email: EmailSchema,
  notes: z.string().trim().max(500).default(''),
  locale: LocaleSchema.default('pl'),
  consents: z.object({ terms: z.literal(true) }),
  turnstileToken: TurnstileSchema,
});
export type CreateReservationRequest = z.infer<typeof CreateReservationRequestSchema>;
export type CreateReservationRequestInput = z.input<typeof CreateReservationRequestSchema>;

export const ReservationPublicSchema = z.object({
  id: z.string(),
  startsAt: z.string(),
  guests: z.number(),
  name: z.string(),
  status: ReservationStatusSchema,
});
export type ReservationPublic = z.infer<typeof ReservationPublicSchema>;

export const CancelReservationRequestSchema = z.object({ token: z.string().min(16).max(64) });
