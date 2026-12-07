import { z } from 'zod';

export const LOCALES = ['pl', 'en'] as const;
export const LocaleSchema = z.enum(LOCALES);
export type Locale = z.infer<typeof LocaleSchema>;

export const LocalizedSchema = z.object({ pl: z.string(), en: z.string() });
export type Localized = z.infer<typeof LocalizedSchema>;

/** Integer amount in grosze. */
export const GroszeSchema = z.number().int().safe();
export const NonNegativeGroszeSchema = GroszeSchema.nonnegative();

/** 14 allergens regulated by EU 1169/2011. */
export const ALLERGENS = [
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soy',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs',
] as const;
export const AllergenSchema = z.enum(ALLERGENS);
export type Allergen = z.infer<typeof AllergenSchema>;

export const MENU_TAGS = [
  'gluten_free',
  'spicy',
  'contains_nuts',
  'new',
  'seasonal',
  'soy_free',
] as const;
export const MenuTagSchema = z.enum(MENU_TAGS);
export type MenuTag = z.infer<typeof MenuTagSchema>;

export const ChannelSchema = z.enum(['dine_in', 'online', 'both']);
export type Channel = z.infer<typeof ChannelSchema>;

export const LocalDateSchema = z.iso.date();
export const LocalTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:mm');

// ---------- Validators shared by API and web ----------

export const POSTCODE_RE = /^\d{2}-\d{3}$/;

export function isValidPostcode(value: string): boolean {
  return POSTCODE_RE.test(value.trim());
}

const NIP_WEIGHTS = [6, 5, 7, 2, 3, 4, 5, 6, 7] as const;

/** Polish NIP (tax id) checksum validation. Accepts dashes/spaces and optional "PL" prefix. */
export function isValidNip(value: string): boolean {
  const digits = value.replace(/^PL/i, '').replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(digits)) return false;
  const nums = digits.split('').map(Number);
  const checksum = NIP_WEIGHTS.reduce((acc, w, i) => acc + w * (nums[i] ?? 0), 0) % 11;
  if (checksum === 10) return false;
  return checksum === nums[9];
}

export function normalizeNip(value: string): string {
  return value.replace(/^PL/i, '').replace(/[\s-]/g, '');
}

export const PhoneSchema = z
  .string()
  .trim()
  .min(9)
  .max(20)
  .regex(/^\+?[\d\s-]{9,20}$/, 'Nieprawidłowy numer telefonu');

export const PostcodeSchema = z.string().trim().regex(POSTCODE_RE, 'Format NN-NNN');

export const NipSchema = z.string().trim().refine(isValidNip, { error: 'Nieprawidłowy NIP' });

export const EmailSchema = z.email().max(160);
export const NameSchema = z.string().trim().min(2).max(80);
export const NotesSchema = z.string().trim().max(500);

/** Cloudflare Turnstile token (empty allowed when Turnstile is disabled server-side). */
export const TurnstileSchema = z.string().max(4096).optional();
