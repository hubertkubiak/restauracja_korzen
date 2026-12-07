/** Alphabet without ambiguous characters (no I, L, O, 0, 1). */
export const VOUCHER_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const VOUCHER_PREFIX = 'KORZ';

/** `randomInt(max)` must return a uniformly distributed integer in [0, max) — use crypto.randomInt. */
export type RandomInt = (max: number) => number;

export function generateVoucherCode(randomInt: RandomInt): string {
  const block = () =>
    Array.from({ length: 4 }, () => {
      const i = randomInt(VOUCHER_ALPHABET.length);
      if (!Number.isInteger(i) || i < 0 || i >= VOUCHER_ALPHABET.length) {
        throw new RangeError('randomInt returned a value out of range');
      }
      return VOUCHER_ALPHABET[i];
    }).join('');
  return `${VOUCHER_PREFIX}-${block()}-${block()}`;
}

/** Normalizes user input: uppercase, trims, removes spaces, re-inserts dashes. */
export function normalizeVoucherCode(input: string): string {
  const raw = input.toUpperCase().replace(/[\s-]/g, '');
  if (raw.length === 12 && raw.startsWith(VOUCHER_PREFIX)) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
  }
  return input.trim().toUpperCase();
}

export function voucherLast4(code: string): string {
  return code.slice(-4);
}
