/**
 * Money is always represented as an integer number of grosze (1/100 PLN).
 * No floating point arithmetic is allowed in calculations.
 */
export type Grosze = number;

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

export function assertGrosze(value: number, label = 'amount'): asserts value is Grosze {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} must be a safe integer number of grosze, got ${value}`);
  }
}

export function sum(values: readonly Grosze[]): Grosze {
  let total = 0;
  for (const v of values) {
    assertGrosze(v);
    total += v;
  }
  return total;
}

export function multiply(amount: Grosze, quantity: number): Grosze {
  assertGrosze(amount);
  if (!Number.isSafeInteger(quantity)) throw new MoneyError(`quantity must be an integer`);
  return amount * quantity;
}

/**
 * Integer division rounded half-up (away from zero for the .5 case on non-negative numbers).
 * For negative numerators the result is symmetric: -roundHalfUp(-n, d).
 */
export function divideHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new MoneyError('divideHalfUp expects integers and a positive denominator');
  }
  if (numerator < 0) return -divideHalfUp(-numerator, denominator);
  return Math.floor((numerator * 2 + denominator) / (denominator * 2));
}

/** `percent`% of `amount`, rounded half-up to whole grosze. Percent must be an integer 0–100. */
export function percentOf(amount: Grosze, percent: number): Grosze {
  assertGrosze(amount);
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new MoneyError(`percent must be an integer between 0 and 100, got ${percent}`);
  }
  return divideHalfUp(amount * percent, 100);
}

export function clamp(amount: Grosze, min: Grosze, max: Grosze): Grosze {
  return Math.min(Math.max(amount, min), max);
}

/** Whole złoty → grosze. */
export function zl(value: number): Grosze {
  if (!Number.isSafeInteger(value)) throw new MoneyError('zl() accepts whole złoty only');
  return value * 100;
}

const formatters = new Map<string, Intl.NumberFormat>();

/** View-layer formatting only. */
export function formatMoney(amount: Grosze, locale: 'pl' | 'en' = 'pl'): string {
  assertGrosze(amount);
  const key = locale;
  let fmt = formatters.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale === 'pl' ? 'pl-PL' : 'en-GB', {
      style: 'currency',
      currency: 'PLN',
    });
    formatters.set(key, fmt);
  }
  // Intl works on numbers; division happens only for display.
  return fmt.format(amount / 100);
}
