import { describe, expect, it } from 'vitest';
import { KORZEN_HOURS } from './fixtures';
import { generateSlots, orderSlots, reservationSlots } from './slots';
import { localTimeOf } from './zone';
import { isWithinWindows } from './availability';

const times = (slots: Date[]) => slots.map(localTimeOf);

describe('slots', () => {
  it('generates reservation slots every 15 min, last 90 min before closing', () => {
    const slots = reservationSlots(KORZEN_HOURS, '2026-12-08', new Date('2026-12-01T00:00:00Z'));
    const t = times(slots);
    expect(t[0]).toBe('12:00');
    expect(t.at(-1)).toBe('20:30');
    expect(slots).toHaveLength(35);
  });

  it('skips past reservation slots and closed days', () => {
    const slots = reservationSlots(KORZEN_HOURS, '2026-12-08', new Date('2026-12-08T18:00:00Z'));
    expect(times(slots)[0]).toBe('19:15');
    expect(reservationSlots(KORZEN_HOURS, '2026-12-24', new Date('2026-12-01T00:00:00Z'))).toEqual(
      [],
    );
  });

  it('generates order slots with lead time until online orders close', () => {
    const now = new Date('2026-12-07T13:05:00Z'); // 14:05 local
    const t = times(orderSlots(KORZEN_HOURS, '2026-12-07', now, 30));
    expect(t[0]).toBe('14:45');
    expect(t.at(-1)).toBe('21:00');
    expect(orderSlots(KORZEN_HOURS, '2026-12-24', now, 30)).toEqual([]);
  });

  it('keeps 15-min spacing in real time across DST changes', () => {
    const spring = generateSlots('2026-03-29', 60, 240);
    expect(spring.map((d) => d.toISOString())).toEqual([
      '2026-03-29T00:00:00.000Z', // 01:00 CET
      '2026-03-29T00:15:00.000Z',
      '2026-03-29T00:30:00.000Z',
      '2026-03-29T00:45:00.000Z',
      '2026-03-29T01:00:00.000Z', // 02:00 → 03:00 CEST (gap collapses 02:xx)
      '2026-03-29T01:15:00.000Z',
      '2026-03-29T01:30:00.000Z',
      '2026-03-29T01:45:00.000Z',
      '2026-03-29T02:00:00.000Z', // 04:00 CEST
    ]);
    const autumn = generateSlots('2026-10-25', 120, 180, 30);
    expect(autumn.map((d) => d.toISOString())).toEqual([
      '2026-10-25T00:00:00.000Z',
      '2026-10-25T00:30:00.000Z',
      '2026-10-25T02:00:00.000Z',
    ]);
  });
});

describe('isWithinWindows', () => {
  const lunch = [{ days: [1, 2, 3, 4, 5], from: '12:00', to: '16:00' }];
  it('matches weekday lunch hours', () => {
    expect(isWithinWindows(lunch, new Date('2026-12-07T11:00:00Z'))).toBe(true);
    expect(isWithinWindows(lunch, new Date('2026-12-07T15:00:00Z'))).toBe(false); // 16:00
    expect(isWithinWindows(lunch, new Date('2026-12-12T11:00:00Z'))).toBe(false); // Saturday
  });
  it('treats empty windows as always available', () => {
    expect(isWithinWindows([], new Date())).toBe(true);
  });
});
