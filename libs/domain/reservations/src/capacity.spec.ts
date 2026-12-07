import { describe, expect, it } from 'vitest';
import { type CapacityRules, type ExistingBooking, canBook, canCancel } from './capacity';

const rules: CapacityRules = {
  slotCapacity: 16,
  windowCapacity: 40,
  windowMinutes: 120,
  maxPartySize: 8,
};
const t = (hhmm: string) => new Date(`2026-12-08T${hhmm}:00Z`);
const b = (hhmm: string, guests: number): ExistingBooking => ({ startsAt: t(hhmm), guests });

describe('reservation capacity', () => {
  it('accepts a booking in an empty restaurant', () => {
    expect(canBook(t('18:00'), 4, [], rules)).toBe(true);
  });

  it('validates party size', () => {
    expect(canBook(t('18:00'), 0, [], rules)).toBe(false);
    expect(canBook(t('18:00'), 9, [], rules)).toBe(false);
    expect(canBook(t('18:00'), 8, [], rules)).toBe(true);
  });

  it('limits guests starting in the same 15-min slot to 16', () => {
    const existing = [b('18:00', 8), b('18:00', 6)];
    expect(canBook(t('18:00'), 2, existing, rules)).toBe(true);
    expect(canBook(t('18:00'), 3, existing, rules)).toBe(false);
    expect(canBook(t('18:15'), 8, existing, rules)).toBe(true);
  });

  it('limits guests seated in a 2 h window to 40', () => {
    const existing = [b('17:00', 8), b('17:15', 8), b('17:30', 8), b('17:45', 8), b('18:00', 6)];
    // at 18:00 seated: 38
    expect(canBook(t('18:30'), 2, existing, rules)).toBe(true);
    expect(canBook(t('18:30'), 3, existing, rules)).toBe(false);
    // at 19:00 the 17:00 party leaves → 30 seated
    expect(canBook(t('19:00'), 8, existing, rules)).toBe(true);
  });

  it('checks later bookings inside the new window', () => {
    const existing = [b('19:00', 8), b('19:15', 8), b('19:30', 8), b('19:45', 8), b('20:00', 6)];
    expect(canBook(t('18:30'), 3, existing, rules)).toBe(false); // at 20:00 seated would be 41
    expect(canBook(t('17:45'), 8, existing, rules)).toBe(true); // leaves at 19:45
  });

  it('respects blocked ranges', () => {
    const blocked = [{ from: t('19:00'), to: t('22:00') }];
    expect(canBook(t('17:15'), 2, [], rules, blocked)).toBe(false); // would overlap 19:00
    expect(canBook(t('16:45'), 2, [], rules, blocked)).toBe(true);
  });
});

describe('cancellation', () => {
  it('is possible until the start for active reservations', () => {
    expect(canCancel(t('18:00'), t('17:59'), 'confirmed')).toBe(true);
    expect(canCancel(t('18:00'), t('18:00'), 'pending')).toBe(false);
    expect(canCancel(t('18:00'), t('12:00'), 'cancelled')).toBe(false);
  });
});
