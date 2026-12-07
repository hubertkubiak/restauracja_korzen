import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatMinutes,
  isoWeekday,
  localDateOf,
  localTimeOf,
  parseLocalDate,
  parseLocalTime,
  zonedToUtc,
} from './zone';

describe('zone helpers', () => {
  it('parses and formats', () => {
    expect(parseLocalTime('21:30')).toBe(1290);
    expect(formatMinutes(1290)).toBe('21:30');
    expect(formatMinutes(1500)).toBe('01:00');
    expect(() => parseLocalTime('24:00')).toThrow(RangeError);
    expect(() => parseLocalDate('2026-1-1')).toThrow(RangeError);
  });

  it('computes ISO weekdays and adds days across months/years', () => {
    expect(isoWeekday('2026-12-07')).toBe(1);
    expect(isoWeekday('2026-12-13')).toBe(7);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('converts local time to UTC in winter and summer', () => {
    expect(zonedToUtc('2026-01-15', '12:00').toISOString()).toBe('2026-01-15T11:00:00.000Z');
    expect(zonedToUtc('2026-07-15', '12:00').toISOString()).toBe('2026-07-15T10:00:00.000Z');
  });

  it('handles minutes past midnight', () => {
    expect(zonedToUtc('2026-12-31', 1440 + 120).toISOString()).toBe('2027-01-01T01:00:00.000Z');
  });

  it('handles spring DST change (2026-03-29): 02:30 does not exist', () => {
    expect(zonedToUtc('2026-03-29', '01:30').toISOString()).toBe('2026-03-29T00:30:00.000Z');
    expect(zonedToUtc('2026-03-29', '02:30').toISOString()).toBe('2026-03-29T01:30:00.000Z');
    expect(zonedToUtc('2026-03-29', '03:00').toISOString()).toBe('2026-03-29T01:00:00.000Z');
    expect(zonedToUtc('2026-03-29', '12:00').toISOString()).toBe('2026-03-29T10:00:00.000Z');
  });

  it('handles autumn DST change (2026-10-25): 02:30 is ambiguous → first occurrence', () => {
    expect(zonedToUtc('2026-10-25', '02:30').toISOString()).toBe('2026-10-25T00:30:00.000Z');
    expect(zonedToUtc('2026-10-25', '12:00').toISOString()).toBe('2026-10-25T11:00:00.000Z');
  });

  it('reads local date/time of an instant around midnight', () => {
    const instant = new Date('2026-12-07T23:30:00Z'); // 00:30 next day in Warsaw
    expect(localDateOf(instant)).toBe('2026-12-08');
    expect(localTimeOf(instant)).toBe('00:30');
  });
});
