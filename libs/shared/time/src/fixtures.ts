import { type OpeningHours } from './opening-hours';

/** Korzeń opening hours (spec §1) — used by tests. */
export const KORZEN_HOURS: OpeningHours = {
  weekly: [
    { day: 1, open: '12:00', close: '22:00' },
    { day: 2, open: '12:00', close: '22:00' },
    { day: 3, open: '12:00', close: '22:00' },
    { day: 4, open: '12:00', close: '22:00' },
    { day: 5, open: '12:00', close: '23:00' },
    { day: 6, open: '12:00', close: '23:00' },
    { day: 7, open: '10:00', close: '21:00' },
  ],
  exceptions: [
    { date: '2026-12-24', closed: true, note: 'Wigilia' },
    { date: '2026-12-31', closed: false, open: '12:00', close: '02:00', note: 'Sylwester' },
  ],
};
