import { describe, expect, it } from 'vitest';
import {
  MoneyError,
  assertGrosze,
  clamp,
  divideHalfUp,
  formatMoney,
  multiply,
  percentOf,
  sum,
  zl,
} from './money';

describe('money', () => {
  it('sums integer amounts', () => {
    expect(sum([100, 250, 1])).toBe(351);
    expect(sum([])).toBe(0);
  });

  it('rejects non-integer amounts', () => {
    expect(() => sum([1.5])).toThrow(MoneyError);
    expect(() => assertGrosze(Number.NaN)).toThrow(MoneyError);
    expect(() => multiply(100, 1.5)).toThrow(MoneyError);
  });

  it('multiplies by quantity', () => {
    expect(multiply(4400, 3)).toBe(13200);
  });

  it('rounds half-up', () => {
    expect(divideHalfUp(5, 10)).toBe(1);
    expect(divideHalfUp(4, 10)).toBe(0);
    expect(divideHalfUp(15, 10)).toBe(2);
    expect(divideHalfUp(-15, 10)).toBe(-2);
    expect(() => divideHalfUp(1, 0)).toThrow(MoneyError);
  });

  it('computes percentages with half-up rounding', () => {
    expect(percentOf(10000, 10)).toBe(1000);
    expect(percentOf(4250, 5)).toBe(213); // 212.5 -> 213
    expect(percentOf(4249, 5)).toBe(212); // 212.45 -> 212
    expect(percentOf(333, 15)).toBe(50); // 49.95 -> 50
    expect(() => percentOf(100, 101)).toThrow(MoneyError);
    expect(() => percentOf(100, 2.5)).toThrow(MoneyError);
  });

  it('clamps and converts złoty', () => {
    expect(clamp(50, 0, 40)).toBe(40);
    expect(clamp(-5, 0, 40)).toBe(0);
    expect(zl(39)).toBe(3900);
    expect(() => zl(1.2)).toThrow(MoneyError);
  });

  it('formats PLN for the view layer', () => {
    expect(formatMoney(3900).replace(/\s/g, ' ')).toBe('39,00 zł');
    expect(formatMoney(123456, 'en')).toContain('1,234.56');
  });
});
