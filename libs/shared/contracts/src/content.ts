import { z } from 'zod';
import {
  AllergenSchema,
  ChannelSchema,
  LocalDateSchema,
  LocalTimeSchema,
  LocalizedSchema,
  MenuTagSchema,
  NonNegativeGroszeSchema,
  GroszeSchema,
} from './common';

export const OptionSchema = z.object({
  id: z.string(),
  name: LocalizedSchema,
  priceDelta: GroszeSchema,
});
export type MenuOption = z.infer<typeof OptionSchema>;

export const OptionGroupSchema = z.object({
  id: z.string(),
  name: LocalizedSchema,
  type: z.enum(['single', 'multiple']),
  required: z.boolean(),
  min: z.number().int().nonnegative(),
  max: z.number().int().positive(),
  options: z.array(OptionSchema).min(1),
});
export type OptionGroup = z.infer<typeof OptionGroupSchema>;

export const ImageSchema = z.object({ url: z.string(), alt: LocalizedSchema });
export type Image = z.infer<typeof ImageSchema>;

export const ItemStatusSchema = z.enum(['visible', 'hidden', 'unavailable']);
export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const MenuItemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: z.string(),
  name: LocalizedSchema,
  description: LocalizedSchema,
  price: NonNegativeGroszeSchema,
  /** e.g. "320 g", "6 szt.", "300 ml" */
  portion: z.string(),
  image: ImageSchema.nullable(),
  tags: z.array(MenuTagSchema),
  allergens: z.array(AllergenSchema),
  status: ItemStatusSchema,
  channel: ChannelSchema,
  featured: z.boolean().default(false),
  optionGroups: z.array(OptionGroupSchema),
});
export type MenuItem = z.infer<typeof MenuItemSchema>;

export const TimeWindowSchema = z.object({
  days: z.array(z.number().int().min(1).max(7)),
  from: LocalTimeSchema,
  to: LocalTimeSchema,
});
export type TimeWindowDto = z.infer<typeof TimeWindowSchema>;

export const MenuCategorySchema = z.object({
  slug: z.string(),
  name: LocalizedSchema,
  order: z.number().int(),
  visible: z.boolean(),
  channel: ChannelSchema,
  /** Empty = always available. */
  availability: z.array(TimeWindowSchema),
  /** Hot dishes → packaging fee applies. */
  hot: z.boolean(),
});
export type MenuCategory = z.infer<typeof MenuCategorySchema>;

export const DailyLunchSchema = z.object({
  date: LocalDateSchema,
  soup: LocalizedSchema,
  main: LocalizedSchema,
  price: NonNegativeGroszeSchema,
  availableOnline: z.boolean(),
  portionsLimit: z.number().int().nonnegative(),
});
export type DailyLunch = z.infer<typeof DailyLunchSchema>;

export const MenuSchema = z.object({
  categories: z.array(MenuCategorySchema),
  items: z.array(MenuItemSchema),
  lunches: z.array(DailyLunchSchema),
});
export type Menu = z.infer<typeof MenuSchema>;

export const WeeklyHoursSchema = z.object({
  day: z.number().int().min(1).max(7),
  open: LocalTimeSchema,
  close: LocalTimeSchema,
  kitchenClose: LocalTimeSchema.optional(),
  onlineOrdersClose: LocalTimeSchema.optional(),
});

export const HoursExceptionSchema = z.object({
  date: LocalDateSchema,
  closed: z.boolean(),
  open: LocalTimeSchema.optional(),
  close: LocalTimeSchema.optional(),
  note: LocalizedSchema.optional(),
});

export const OpeningHoursSchema = z.object({
  weekly: z.array(WeeklyHoursSchema),
  exceptions: z.array(HoursExceptionSchema),
});
export type OpeningHoursDto = z.infer<typeof OpeningHoursSchema>;

export const DeliveryZoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  prefixes: z.array(z.string()),
  minOrder: NonNegativeGroszeSchema,
  fee: NonNegativeGroszeSchema,
  freeFrom: NonNegativeGroszeSchema,
});
export type DeliveryZone = z.infer<typeof DeliveryZoneSchema>;

export const OrderingSettingsSchema = z.object({
  asapPickupMin: z.number().int().positive(),
  asapDeliveryMin: z.number().int().positive(),
  maxOrdersPerSlot: z.number().int().positive(),
  packaging: z.object({
    perItem: NonNegativeGroszeSchema,
    max: NonNegativeGroszeSchema,
  }),
  tipPresets: z.array(z.number().int().min(0).max(100)),
  deliveryZones: z.array(DeliveryZoneSchema),
});
export type OrderingSettings = z.infer<typeof OrderingSettingsSchema>;

export const ReservationSettingsSchema = z.object({
  slotCapacity: z.number().int().positive(),
  windowCapacity: z.number().int().positive(),
  windowMinutes: z.number().int().positive(),
  maxPartySize: z.number().int().positive(),
  daysAhead: z.number().int().positive(),
  blockedRanges: z.array(
    z.object({ from: z.iso.datetime(), to: z.iso.datetime(), note: z.string().optional() }),
  ),
});
export type ReservationSettings = z.infer<typeof ReservationSettingsSchema>;

export const VoucherTemplateSchema = z.object({
  id: z.string(),
  name: LocalizedSchema,
  colors: z.object({ background: z.string(), foreground: z.string(), accent: z.string() }),
});
export type VoucherTemplate = z.infer<typeof VoucherTemplateSchema>;

export const VoucherSettingsSchema = z.object({
  presetAmounts: z.array(NonNegativeGroszeSchema),
  customMin: NonNegativeGroszeSchema,
  customMax: NonNegativeGroszeSchema,
  validityMonths: z.number().int().positive(),
  templates: z.array(VoucherTemplateSchema),
});
export type VoucherSettings = z.infer<typeof VoucherSettingsSchema>;

export const EventSchema = z.object({
  slug: z.string(),
  title: LocalizedSchema,
  date: z.iso.datetime(),
  description: LocalizedSchema,
  image: ImageSchema.nullable(),
  price: NonNegativeGroszeSchema,
  seats: z.number().int().nonnegative(),
  status: z.enum(['upcoming', 'sold_out', 'cancelled', 'past']),
});
export type RestaurantEvent = z.infer<typeof EventSchema>;

export const SeoSchema = z.object({
  metaTitle: LocalizedSchema,
  metaDescription: LocalizedSchema,
  ogImage: z.string().nullable(),
});
export type Seo = z.infer<typeof SeoSchema>;

export const PageBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), heading: LocalizedSchema.optional(), body: LocalizedSchema }),
  z.object({ type: z.literal('image'), image: ImageSchema }),
  z.object({ type: z.literal('gallery'), images: z.array(ImageSchema) }),
  z.object({
    type: z.literal('cta'),
    label: LocalizedSchema,
    href: z.string(),
    text: LocalizedSchema.optional(),
  }),
  z.object({
    type: z.literal('suppliers'),
    items: z.array(z.object({ name: z.string(), place: z.string(), what: LocalizedSchema })),
  }),
]);
export type PageBlock = z.infer<typeof PageBlockSchema>;

export const PageSchema = z.object({
  slug: z.string(),
  title: LocalizedSchema,
  blocks: z.array(PageBlockSchema),
  seo: SeoSchema,
});
export type Page = z.infer<typeof PageSchema>;

export const BannerSchema = z.object({
  text: LocalizedSchema,
  variant: z.enum(['info', 'warning']),
  activeFrom: z.iso.datetime(),
  activeTo: z.iso.datetime(),
});
export type Banner = z.infer<typeof BannerSchema>;

export const BusinessInfoSchema = z.object({
  name: z.string(),
  tagline: LocalizedSchema,
  address: z.object({ street: z.string(), postcode: z.string(), city: z.string() }),
  phone: z.string(),
  email: z.string(),
  nip: z.string(),
  socials: z.array(z.object({ name: z.string(), url: z.string() })),
  geo: z.object({ lat: z.number(), lng: z.number() }),
  priceRange: z.string(),
  seats: z.number().int(),
});
export type BusinessInfo = z.infer<typeof BusinessInfoSchema>;

/** Response of GET /content/home */
export const HomeContentSchema = z.object({
  business: BusinessInfoSchema,
  hours: OpeningHoursSchema,
  banner: BannerSchema.nullable(),
  lunchToday: DailyLunchSchema.nullable(),
  featured: z.array(MenuItemSchema),
  nextEvent: EventSchema.nullable(),
  suppliers: z.array(z.object({ name: z.string(), place: z.string(), what: LocalizedSchema })),
});
export type HomeContent = z.infer<typeof HomeContentSchema>;

/** Response of GET /content/business — single source for footer/contact/schema.org */
export const BusinessContentSchema = z.object({
  business: BusinessInfoSchema,
  hours: OpeningHoursSchema,
  banner: BannerSchema.nullable(),
});
export type BusinessContent = z.infer<typeof BusinessContentSchema>;
