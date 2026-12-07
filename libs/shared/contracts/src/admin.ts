import { z } from 'zod';
import { EmailSchema, GroszeSchema, NonNegativeGroszeSchema } from './common';
import { InquiryStatusSchema } from './events';
import {
  OrderStatusSchema,
  OrderTypeSchema,
  PricingBreakdownSchema,
  QuoteLineSchema,
} from './ordering';
import { ReservationStatusSchema } from './reservations';
import { VoucherStatusSchema } from './vouchers';

export const STAFF_ROLES = ['owner', 'manager', 'kitchen', 'floor'] as const;
export const StaffRoleSchema = z.enum(STAFF_ROLES);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1).max(200),
});

export const StaffMeSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: StaffRoleSchema,
  demo: z.boolean(),
  csrfToken: z.string(),
});
export type StaffMe = z.infer<typeof StaffMeSchema>;

export const AdminOrderSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  number: z.string(),
  type: OrderTypeSchema,
  status: OrderStatusSchema,
  isAsap: z.boolean(),
  scheduledFor: z.string().nullable(),
  etaAt: z.string().nullable(),
  customerName: z.string(),
  phone: z.string(),
  email: z.string(),
  address: z
    .object({
      street: z.string(),
      flat: z.string().optional(),
      postcode: z.string(),
      city: z.string(),
      instructions: z.string().optional(),
    })
    .nullable(),
  notes: z.string(),
  cutlery: z.boolean(),
  invoice: z.boolean(),
  lines: z.array(QuoteLineSchema),
  pricing: PricingBreakdownSchema,
  refundedAmount: z.number(),
  posRegistered: z.boolean(),
  paidAt: z.string().nullable(),
  createdAt: z.string(),
});
export type AdminOrder = z.infer<typeof AdminOrderSchema>;

export const UpdateOrderStatusSchema = z.object({
  to: OrderStatusSchema,
  etaMinutes: z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60)]).optional(),
  reason: z.string().trim().max(300).optional(),
});

export const RefundRequestSchema = z.object({
  amount: NonNegativeGroszeSchema.optional(),
  reason: z.string().trim().min(3).max(300),
});

export const OrderingToggleSchema = z.object({ open: z.boolean() });

export const MenuAvailabilityPatchSchema = z.object({
  itemId: z.string(),
  status: z.enum(['visible', 'unavailable']),
});

export const AdminReservationSchema = z.object({
  id: z.string(),
  startsAt: z.string(),
  guests: z.number(),
  name: z.string(),
  phone: z.string(),
  email: z.string(),
  notes: z.string(),
  staffNotes: z.string(),
  status: ReservationStatusSchema,
  createdAt: z.string(),
});
export type AdminReservation = z.infer<typeof AdminReservationSchema>;

export const ReservationPatchSchema = z.object({
  status: z.enum(['confirmed', 'rejected', 'cancelled']).optional(),
  staffNotes: z.string().trim().max(1000).optional(),
});

export const VoucherTransactionTypeSchema = z.enum([
  'purchase',
  'hold',
  'release',
  'capture',
  'redeem',
  'adjust',
  'expire',
]);
export type VoucherTransactionType = z.infer<typeof VoucherTransactionTypeSchema>;

export const AdminVoucherSchema = z.object({
  id: z.string(),
  last4: z.string(),
  initialAmount: z.number(),
  balance: z.number(),
  status: VoucherStatusSchema,
  expiresAt: z.string(),
  buyerName: z.string(),
  buyerEmail: z.string(),
  recipientName: z.string().nullable(),
  recipientEmail: z.string().nullable(),
  createdAt: z.string(),
  transactions: z
    .array(
      z.object({
        id: z.string(),
        type: VoucherTransactionTypeSchema,
        amount: z.number(),
        orderId: z.string().nullable(),
        actor: z.string(),
        reason: z.string().nullable(),
        createdAt: z.string(),
      }),
    )
    .optional(),
});
export type AdminVoucher = z.infer<typeof AdminVoucherSchema>;

export const VoucherRedeemSchema = z.object({
  code: z.string().trim().toUpperCase().max(32),
  amount: NonNegativeGroszeSchema.min(1),
});

export const VoucherAdjustSchema = z.object({
  amount: GroszeSchema.refine((v) => v !== 0, { error: 'Kwota nie może być zerem' }),
  reason: z.string().trim().min(3).max(300),
});

export const PromoKindSchema = z.enum(['percent', 'amount']);
export const PromoCodeInputSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3,32}$/),
  kind: PromoKindSchema,
  value: z.number().int().positive(),
  minOrder: NonNegativeGroszeSchema.default(0),
  validFrom: z.iso.datetime(),
  validTo: z.iso.datetime(),
  maxUses: z.number().int().positive().nullable().default(null),
  active: z.boolean().default(true),
});
export type PromoCodeInput = z.infer<typeof PromoCodeInputSchema>;

export const PromoCodeSchema = PromoCodeInputSchema.extend({
  id: z.string(),
  usedCount: z.number().int(),
});
export type PromoCode = z.infer<typeof PromoCodeSchema>;

export const AdminInquirySchema = z.object({
  id: z.string(),
  kind: z.string(),
  date: z.string(),
  guests: z.number(),
  budget: z.number().nullable(),
  message: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  status: InquiryStatusSchema,
  eventSlug: z.string().nullable(),
  createdAt: z.string(),
});
export type AdminInquiry = z.infer<typeof AdminInquirySchema>;

export const InquiryPatchSchema = z.object({ status: InquiryStatusSchema });

export const ReportQuerySchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  groupBy: z.enum(['day', 'week', 'month']).default('day'),
});

export const ReportSummarySchema = z.object({
  from: z.string(),
  to: z.string(),
  orders: z.object({
    count: z.number(),
    value: z.number(),
    averageBasket: z.number(),
    pickup: z.number(),
    delivery: z.number(),
    tips: z.number(),
  }),
  series: z.array(z.object({ period: z.string(), count: z.number(), value: z.number() })),
  topItems: z.array(z.object({ name: z.string(), quantity: z.number(), value: z.number() })),
  vouchers: z.object({
    soldCount: z.number(),
    soldValue: z.number(),
    redeemedValue: z.number(),
    openBalance: z.number(),
  }),
});
export type ReportSummary = z.infer<typeof ReportSummarySchema>;
