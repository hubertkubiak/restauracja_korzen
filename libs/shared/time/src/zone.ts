import { TZDate } from '@date-fns/tz';

/** All business logic about hours and slots happens in this zone. Storage is UTC. */
export const RESTAURANT_TZ = 'Europe/Warsaw';

/** Local calendar date in the restaurant zone, `YYYY-MM-DD`. */
export type LocalDate = string;
/** Local wall-clock time, `HH:mm` (24h). */
export type LocalTime = string;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseLocalDate(date: LocalDate): { year: number; month: number; day: number } {
  const m = DATE_RE.exec(date);
  if (!m) throw new RangeError(`Invalid local date: ${date}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

/** Minutes since local midnight. */
export function parseLocalTime(time: LocalTime): number {
  const m = TIME_RE.exec(time);
  if (!m) throw new RangeError(`Invalid local time: ${time}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function formatMinutes(minutes: number): LocalTime {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** View an instant in the restaurant zone. */
export function toZoned(instant: Date | number): TZDate {
  return TZDate.tz(RESTAURANT_TZ, typeof instant === 'number' ? instant : instant.getTime());
}

export function localDateOf(instant: Date | number): LocalDate {
  const z = toZoned(instant);
  return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`;
}

export function localTimeOf(instant: Date | number): LocalTime {
  const z = toZoned(instant);
  return `${pad(z.getHours())}:${pad(z.getMinutes())}`;
}

/** Minutes since local midnight for an instant, in the restaurant zone. */
export function localMinutesOf(instant: Date | number): number {
  const z = toZoned(instant);
  return z.getHours() * 60 + z.getMinutes();
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: LocalDate): number {
  const { year, month, day } = parseLocalDate(date);
  const js = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return js === 0 ? 7 : js;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const { year, month, day } = parseLocalDate(date);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * Converts a local wall-clock time (minutes may exceed 1440 to express "after midnight")
 * on a given local date to a UTC instant. Non-existent times (spring DST gap) are moved
 * forward; ambiguous times (autumn) resolve to the first occurrence.
 */
export function zonedToUtc(date: LocalDate, minutes: number | LocalTime): Date {
  const mins = typeof minutes === 'string' ? parseLocalTime(minutes) : minutes;
  const extraDays = Math.floor(mins / 1440);
  const { year, month, day } = parseLocalDate(addDays(date, extraDays));
  const rest = mins - extraDays * 1440;
  const tz = new TZDate(year, month - 1, day, Math.floor(rest / 60), rest % 60, RESTAURANT_TZ);
  return new Date(tz.getTime());
}
