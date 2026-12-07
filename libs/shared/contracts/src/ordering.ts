import { z } from 'zod';
import {
  EmailSchema,
  GroszeSchema,
  LocaleSchema,
  NameSchema,
  NipSchema,
  NonNegativeGroszeSchema,
  PhoneSchema,
  PostcodeSchema,
} from './common';

export const ORDER_STATUSES = [
  'pending_payment',
  'paid',
  'accepted',
  'in_preparation',
  'ready',
  'out_for_delivery',
  'completed',
  'expired',
  'payment_failed',
  'rejected',
  'cancelled',
] as const;
export const OrderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const OrderTypeSchema = z.enum(['pickup', 'delivery']);
export type OrderType = z.infer<typeof OrderTypeSchema>;

export const CartLineSchema = z.object({
  menuItemId: z.string().min(1).max(64),
  quantity: z.number().int().min(1).max(20),
  options: z
    .array(
      z.object({
        groupId: z.string().max(64),
        optionIds: z.array(z.string().max(64)).max(20),
      }),
    )
    .max(10)
    .default([]),
  notes: z.string().trim().max(140).default(''),
});
export type CartLine = z.infer<typeof CartLineSchema>;

export const TipChoiceSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('percent'),
    value: z.union([z.literal(0), z.literal(5), z.literal(10), z.literal(15)]),
  }),
  z.object({ kind: z.literal('amount'), value: NonNegativeGroszeSchema.max(20000) }),
]);
export type TipChoice = z.infer<typeof TipChoiceSchema>;

/** `asap` or an ISO instant of the chosen 15-min slot. */
export const ScheduleSchema = z.union([z.literal('asap'), z.iso.datetime()]);

export const QuoteRequestSchema = z.object({
  type: OrderTypeSchema,
  postcode: PostcodeSchema.optional(),
  scheduledFor: ScheduleSchema,
  lines: z.array(CartLineSchema).max(50),
  promoCode: z.string().trim().toUpperCase().max(32).optional(),
  voucherCode: z.string().trim().toUpperCase().max(32).optional(),
  tip: TipChoiceSchema.default({ kind: 'percent', value: 0 }),
  cutlery: z.boolean().default(false),
  locale: LocaleSchema.default('pl'),
});
export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;
export type QuoteRequestInput = z.input<typeof QuoteRequestSchema>;

export const QuoteIssueSchema = z.object({
  code: z.string(),
  message: z.string(),
  lineIndex: z.number().int().optional(),
  /** blocking issues prevent placing the order */
  blocking: z.boolean(),
});
export type QuoteIssue = z.infer<typeof QuoteIssueSchema>;

export const PricedOptionSchema = z.object({
  groupId: z.string(),
  optionId: z.string(),
  name: z.string(),
  priceDelta: GroszeSchema,
});
export type PricedOption = z.infer<typeof PricedOptionSchema>;

export const QuoteLineSchema = z.object({
  menuItemId: z.string(),
  name: z.string(),
  unitPrice: NonNegativeGroszeSchema,
  quantity: z.number().int(),
  options: z.array(PricedOptionSchema),
  notes: z.string(),
  lineTotal: NonNegativeGroszeSchema,
});
export type QuoteLine = z.infer<typeof QuoteLineSchema>;

export const PricingBreakdownSchema = z.object({
  itemsSubtotal: NonNegativeGroszeSchema,
  promoDiscount: NonNegativeGroszeSchema,
  itemsAfterPromo: NonNegativeGroszeSchema,
  packagingFee: NonNegativeGroszeSchema,
  deliveryFee: NonNegativeGroszeSchema,
  tip: NonNegativeGroszeSchema,
  totalBeforeVoucher: NonNegativeGroszeSchema,
  voucherAmount: NonNegativeGroszeSchema,
  amountToPay: NonNegativeGroszeSchema,
});
export type PricingBreakdown = z.infer<typeof PricingBreakdownSchema>;

export const QuoteResponseSchema = z.object({
  lines: z.array(QuoteLineSchema),
  pricing: PricingBreakdownSchema,
  zone: z
    .object({
      id: z.string(),
      name: z.string(),
      minOrder: z.number(),
      fee: z.number(),
      freeFrom: z.number(),
    })
    .nullable(),
  promo: z.object({ code: z.string(), description: z.string() }).nullable(),
  voucher: z.object({ last4: z.string(), balance: z.number(), expiresAt: z.string() }).nullable(),
  issues: z.array(QuoteIssueSchema),
  canOrder: z.boolean(),
});
export type QuoteResponse = z.infer<typeof QuoteResponseSchema>;

export const AddressSchema = z.object({
  street: z.string().trim().min(3).max(120),
  flat: z.string().trim().max(20).optional(),
  postcode: PostcodeSchema,
  city: z.string().trim().min(2).max(60),
  instructions: z.string().trim().max(200).optional(),
});
export type Address = z.infer<typeof AddressSchema>;

export const InvoiceSchema = z.object({
  nip: NipSchema,
  companyName: z.string().trim().min(2).max(160),
  address: z.string().trim().min(5).max(200),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export const CreateOrderRequestSchema = QuoteRequestSchema.extend({
  customer: z.object({ name: NameSchema, phone: PhoneSchema, email: EmailSchema }),
  address: AddressSchema.optional(),
  notes: z.string().trim().max(500).default(''),
  invoice: InvoiceSchema.optional(),
  consents: z.object({ terms: z.literal(true) }),
}).refine((v) => v.type === 'pickup' || v.address !== undefined, {
  error: 'Adres jest wymagany przy dowozie',
  path: ['address'],
});
export type CreateOrderRequest = z.infer<typeof CreateOrderRequestSchema>;
export type CreateOrderRequestInput = z.input<typeof CreateOrderRequestSchema>;

export const CreateOrderResponseSchema = z.object({
  publicId: z.string(),
  checkoutUrl: z.string().nullable(),
});
export type CreateOrderResponse = z.infer<typeof CreateOrderResponseSchema>;

export const PublicOrderSchema = z.object({
  publicId: z.string(),
  type: OrderTypeSchema,
  status: OrderStatusSchema,
  isAsap: z.boolean(),
  scheduledFor: z.string().nullable(),
  etaAt: z.string().nullable(),
  customerName: z.string(),
  lines: z.array(QuoteLineSchema),
  pricing: PricingBreakdownSchema,
  refundedAmount: z.number(),
  createdAt: z.string(),
  paidAt: z.string().nullable(),
  timeline: z.array(z.object({ status: OrderStatusSchema, at: z.string() })),
});
export type PublicOrder = z.infer<typeof PublicOrderSchema>;

export const DeliveryCheckRequestSchema = z.object({ postcode: z.string().trim().max(10) });
export const DeliveryCheckResponseSchema = z.object({
  valid: z.boolean(),
  inZone: z.boolean(),
  zone: z
    .object({
      id: z.string(),
      name: z.string(),
      minOrder: z.number(),
      fee: z.number(),
      freeFrom: z.number(),
    })
    .nullable(),
});
export type DeliveryCheckResponse = z.infer<typeof DeliveryCheckResponseSchema>;

export const OrderingStatusSchema = z.object({
  accepting: z.boolean(),
  /** true when the API accepts orders regardless of hours (demo) */
  alwaysOpen: z.boolean(),
  openNow: z.boolean(),
  reason: z.enum(['paused', 'closed']).nullable(),
  asapPickupMin: z.number(),
  asapDeliveryMin: z.number(),
  slots: z.object({
    today: z.array(z.object({ at: z.string(), available: z.boolean() })),
    tomorrow: z.array(z.object({ at: z.string(), available: z.boolean() })),
  }),
  tipPresets: z.array(z.number()),
});
export type OrderingStatus = z.infer<typeof OrderingStatusSchema>;

/** SSE payload of /orders/:publicId/stream */
export const OrderStatusEventSchema = z.object({
  publicId: z.string(),
  status: OrderStatusSchema,
  etaAt: z.string().nullable(),
  at: z.string(),
});
export type OrderStatusEvent = z.infer<typeof OrderStatusEventSchema>;
