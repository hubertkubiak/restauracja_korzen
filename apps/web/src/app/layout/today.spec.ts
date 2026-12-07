import type { OpeningHoursDto } from '@korzen/contracts';
import { todayText } from './today';

const hours: OpeningHoursDto = {
  weekly: [1, 2, 3, 4]
    .map((day) => ({ day, open: '12:00', close: '22:00' }))
    .concat([
      { day: 5, open: '12:00', close: '23:00' },
      { day: 6, open: '12:00', close: '23:00' },
      { day: 7, open: '10:00', close: '21:00' },
    ]),
  exceptions: [{ date: '2026-12-24', closed: true, note: { pl: 'Wigilia', en: 'Christmas Eve' } }],
};

describe('todayText', () => {
  it('shows open hours and kitchen closing', () => {
    const t = todayText(hours, new Date('2026-12-07T12:00:00Z'), 'pl');
    expect(t).toEqual({
      key: 'today.open',
      params: { open: '12:00', close: '22:00', kitchen: '21:30' },
      note: null,
      open: true,
    });
  });
  it('shows closed with tomorrow opening', () => {
    expect(todayText(hours, new Date('2026-12-07T22:00:00Z'), 'pl').key).toBe(
      'today.closedTomorrow',
    );
  });
  it('uses CMS exceptions (holiday note)', () => {
    const t = todayText(hours, new Date('2026-12-24T12:00:00Z'), 'en');
    expect(t.note).toBe('Christmas Eve');
    expect(t.open).toBe(false);
  });
});
