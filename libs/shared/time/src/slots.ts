import { type OpeningHours, getDaySchedule } from './opening-hours';
import { type LocalDate, zonedToUtc } from './zone';

export const SLOT_MINUTES = 15;

/**
 * Generates slot start instants every `step` minutes for local minutes [from, to] (inclusive).
 * Slots that collapse into the same instant (DST gap) are de-duplicated.
 */
export function generateSlots(
  date: LocalDate,
  from: number,
  to: number,
  step = SLOT_MINUTES,
): Date[] {
  const result: Date[] = [];
  const seen = new Set<number>();
  const first = Math.ceil(from / step) * step;
  for (let m = first; m <= to; m += step) {
    const instant = zonedToUtc(date, m);
    if (seen.has(instant.getTime())) continue;
    seen.add(instant.getTime());
    result.push(instant);
  }
  return result;
}

/** Reservation slots: every 15 min from opening, last one `lastBeforeCloseMin` before closing. */
export function reservationSlots<N>(
  hours: OpeningHours<N>,
  date: LocalDate,
  now: Date,
  lastBeforeCloseMin = 90,
): Date[] {
  const s = getDaySchedule(hours, date);
  if (!s) return [];
  return generateSlots(date, s.open, s.close - lastBeforeCloseMin).filter((d) => d > now);
}

/**
 * Online order slots for a given date: from opening + lead time until online orders close.
 * For today only slots at least `leadMinutes` from now are returned.
 */
export function orderSlots<N>(
  hours: OpeningHours<N>,
  date: LocalDate,
  now: Date,
  leadMinutes: number,
): Date[] {
  const s = getDaySchedule(hours, date);
  if (!s) return [];
  const earliest = now.getTime() + leadMinutes * 60_000;
  return generateSlots(date, s.open + leadMinutes, s.onlineOrdersClose).filter(
    (d) => d.getTime() >= earliest,
  );
}
