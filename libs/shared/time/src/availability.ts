import { type LocalTime, isoWeekday, localDateOf, localMinutesOf, parseLocalTime } from './zone';

/** Time-bound availability (e.g. lunch Mon–Fri 12–16, brunch Sat–Sun 10–15). */
export interface TimeWindow {
  /** ISO weekdays 1..7 */
  days: number[];
  from: LocalTime;
  to: LocalTime;
}

/** True if the instant falls into at least one window (from inclusive, to exclusive). */
export function isWithinWindows(windows: readonly TimeWindow[], instant: Date): boolean {
  if (windows.length === 0) return true;
  const day = isoWeekday(localDateOf(instant));
  const minutes = localMinutesOf(instant);
  return windows.some(
    (w) =>
      w.days.includes(day) && minutes >= parseLocalTime(w.from) && minutes < parseLocalTime(w.to),
  );
}
