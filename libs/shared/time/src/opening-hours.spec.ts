import { describe, expect, it } from 'vitest';
import { KORZEN_HOURS } from './fixtures';
import {
  type OpeningHours,
  getDaySchedule,
  isAcceptingOnlineOrdersAt,
  isOpenAt,
  todayStatus,
} from './opening-hours';

const at = (iso: string) => new Date(iso);

describe('getDaySchedule', () => {
  it('derives kitchen and online close from the closing time', () => {
    const s = getDaySchedule(KORZEN_HOURS, '2026-12-07');
    expect(s).toMatchObject({
      open: 720,
      close: 1320,
      kitchenClose: 1290,
      onlineOrdersClose: 1260,
    });
  });

  it('uses Sunday brunch hours', () => {
    expect(getDaySchedule(KORZEN_HOURS, '2026-12-13')?.open).toBe(600);
  });

  it('applies closed exceptions', () => {
    expect(getDaySchedule(KORZEN_HOURS, '2026-12-24')).toBeNull();
  });

  it('applies exceptions with custom hours past midnight', () => {
    const s = getDaySchedule(KORZEN_HOURS, '2026-12-31');
    expect(s).toMatchObject({ open: 720, close: 1560, note: 'Sylwester' });
  });

  it('respects explicit kitchen/online closing times', () => {
    const hours: OpeningHours = {
      weekly: [
        {
          day: 1,
          open: '18:00',
          close: '02:00',
          kitchenClose: '01:00',
          onlineOrdersClose: '00:30',
        },
      ],
      exceptions: [{ date: '2026-12-14', closed: false, note: 'only note' }],
    };
    expect(getDaySchedule(hours, '2026-12-07')).toMatchObject({
      open: 1080,
      close: 1560,
      kitchenClose: 1500,
      onlineOrdersClose: 1470,
    });
    // exception without its own hours falls back to weekly hours
    expect(getDaySchedule(hours, '2026-12-14')?.note).toBe('only note');
    // exception without hours on a day without weekly hours → closed
    expect(getDaySchedule(hours, '2026-12-08')).toBeNull();
    expect(
      getDaySchedule(
        { weekly: [], exceptions: [{ date: '2026-12-08', closed: false }] },
        '2026-12-08',
      ),
    ).toBeNull();
  });
});

describe('isOpenAt / online orders', () => {
  it('is open during hours (winter, UTC+1)', () => {
    expect(isOpenAt(KORZEN_HOURS, at('2026-12-07T11:00:00Z'))).toBe(true); // 12:00
    expect(isOpenAt(KORZEN_HOURS, at('2026-12-07T10:59:00Z'))).toBe(false); // 11:59
    expect(isOpenAt(KORZEN_HOURS, at('2026-12-07T20:59:00Z'))).toBe(true); // 21:59
    expect(isOpenAt(KORZEN_HOURS, at('2026-12-07T21:00:00Z'))).toBe(false); // 22:00
  });

  it('is open after midnight when the previous day closes late', () => {
    expect(isOpenAt(KORZEN_HOURS, at('2027-01-01T00:30:00Z'))).toBe(true); // 01:30 on Jan 1
    expect(isOpenAt(KORZEN_HOURS, at('2027-01-01T01:00:00Z'))).toBe(false); // 02:00
  });

  it('stops accepting online orders one hour before closing', () => {
    expect(isAcceptingOnlineOrdersAt(KORZEN_HOURS, at('2026-12-07T19:59:00Z'))).toBe(true);
    expect(isAcceptingOnlineOrdersAt(KORZEN_HOURS, at('2026-12-07T20:00:00Z'))).toBe(false);
    expect(isAcceptingOnlineOrdersAt(KORZEN_HOURS, at('2026-12-07T05:00:00Z'))).toBe(false);
  });

  it('uses summer offset after the March DST change', () => {
    // 2026-03-29 is a Sunday: 10:00–21:00 local = 08:00–19:00 UTC
    expect(isOpenAt(KORZEN_HOURS, at('2026-03-29T08:00:00Z'))).toBe(true);
    expect(isOpenAt(KORZEN_HOURS, at('2026-03-29T07:59:00Z'))).toBe(false);
    expect(isOpenAt(KORZEN_HOURS, at('2026-03-29T18:59:00Z'))).toBe(true);
  });

  it('uses winter offset after the October DST change', () => {
    // 2026-10-25 is a Sunday: 10:00–21:00 local = 09:00–20:00 UTC
    expect(isOpenAt(KORZEN_HOURS, at('2026-10-25T08:59:00Z'))).toBe(false);
    expect(isOpenAt(KORZEN_HOURS, at('2026-10-25T09:00:00Z'))).toBe(true);
    expect(isOpenAt(KORZEN_HOURS, at('2026-10-25T19:59:00Z'))).toBe(true);
    expect(isOpenAt(KORZEN_HOURS, at('2026-10-25T20:00:00Z'))).toBe(false);
  });
});

describe('todayStatus', () => {
  it('reports open', () => {
    const s = todayStatus(KORZEN_HOURS, at('2026-12-07T12:00:00Z'));
    expect(s.state).toBe('open');
  });

  it('reports before opening', () => {
    const s = todayStatus(KORZEN_HOURS, at('2026-12-07T08:00:00Z'));
    expect(s.state).toBe('before_open');
  });

  it('reports closed with next opening tomorrow', () => {
    const s = todayStatus(KORZEN_HOURS, at('2026-12-07T22:00:00Z'));
    expect(s).toMatchObject({ state: 'closed', nextInDays: 1 });
    if (s.state === 'closed') expect(s.next?.date).toBe('2026-12-08');
  });

  it('reports closed holiday with note', () => {
    const s = todayStatus(KORZEN_HOURS, at('2026-12-24T12:00:00Z'));
    expect(s).toMatchObject({ state: 'closed', note: 'Wigilia', nextInDays: 1 });
  });

  it('handles a schedule with no opening at all', () => {
    const s = todayStatus({ weekly: [], exceptions: [] }, at('2026-12-07T12:00:00Z'));
    expect(s).toEqual({ state: 'closed', next: null, nextInDays: null, note: undefined });
  });
});
