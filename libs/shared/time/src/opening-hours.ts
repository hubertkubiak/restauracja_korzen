import {
  type LocalDate,
  type LocalTime,
  addDays,
  isoWeekday,
  localDateOf,
  parseLocalTime,
  zonedToUtc,
} from './zone';

export interface WeeklyHours {
  /** ISO weekday 1 (Mon) … 7 (Sun). */
  day: number;
  open: LocalTime;
  close: LocalTime;
  kitchenClose?: LocalTime;
  onlineOrdersClose?: LocalTime;
}

export interface HoursException<N = string> {
  date: LocalDate;
  closed: boolean;
  open?: LocalTime;
  close?: LocalTime;
  note?: N;
}

/** `N` is the type of exception notes (plain string or a localized object). */
export interface OpeningHours<N = string> {
  weekly: WeeklyHours[];
  exceptions: HoursException<N>[];
}

/** Effective schedule of one local day, as minutes since that day's midnight (close may be > 1440). */
export interface DaySchedule<N = string> {
  date: LocalDate;
  open: number;
  close: number;
  kitchenClose: number;
  onlineOrdersClose: number;
  note?: N;
}

/** Defaults from the restaurant rules: kitchen closes 30 min, online orders 60 min before closing. */
export const KITCHEN_CLOSE_OFFSET_MIN = 30;
export const ONLINE_ORDERS_CLOSE_OFFSET_MIN = 60;

function toCloseMinutes(open: number, close: LocalTime): number {
  const c = parseLocalTime(close);
  // A closing time at or before opening means "after midnight".
  return c <= open ? c + 1440 : c;
}

function relativeTo(open: number, time: LocalTime | undefined, fallback: number): number {
  if (!time) return fallback;
  const t = parseLocalTime(time);
  return t < open ? t + 1440 : t;
}

export function getDaySchedule<N>(hours: OpeningHours<N>, date: LocalDate): DaySchedule<N> | null {
  const exception = hours.exceptions.find((e) => e.date === date);
  const weekly = hours.weekly.find((w) => w.day === isoWeekday(date));
  if (exception) {
    if (exception.closed) return null;
    const base = weekly ?? null;
    const openStr = exception.open ?? base?.open;
    const closeStr = exception.close ?? base?.close;
    if (!openStr || !closeStr) return null;
    const open = parseLocalTime(openStr);
    const close = toCloseMinutes(open, closeStr);
    return {
      date,
      open,
      close,
      kitchenClose: close - KITCHEN_CLOSE_OFFSET_MIN,
      onlineOrdersClose: close - ONLINE_ORDERS_CLOSE_OFFSET_MIN,
      note: exception.note,
    };
  }
  if (!weekly) return null;
  const open = parseLocalTime(weekly.open);
  const close = toCloseMinutes(open, weekly.close);
  return {
    date,
    open,
    close,
    kitchenClose: relativeTo(open, weekly.kitchenClose, close - KITCHEN_CLOSE_OFFSET_MIN),
    onlineOrdersClose: relativeTo(
      open,
      weekly.onlineOrdersClose,
      close - ONLINE_ORDERS_CLOSE_OFFSET_MIN,
    ),
  };
}

export interface ScheduleWindow {
  start: Date;
  end: Date;
}

export function scheduleWindow<N>(
  schedule: DaySchedule<N>,
  until: number = schedule.close,
): ScheduleWindow {
  return { start: zonedToUtc(schedule.date, schedule.open), end: zonedToUtc(schedule.date, until) };
}

/**
 * Finds the schedule whose opening window contains the instant. Checks the previous day too,
 * so that "open until 01:00" works after midnight.
 */
export function scheduleAt<N>(hours: OpeningHours<N>, instant: Date): DaySchedule<N> | null {
  const today = localDateOf(instant);
  for (const date of [addDays(today, -1), today]) {
    const s = getDaySchedule(hours, date);
    if (!s) continue;
    const w = scheduleWindow(s);
    if (instant >= w.start && instant < w.end) return s;
  }
  return null;
}

export function isOpenAt<N>(hours: OpeningHours<N>, instant: Date): boolean {
  return scheduleAt(hours, instant) !== null;
}

export function isAcceptingOnlineOrdersAt<N>(hours: OpeningHours<N>, instant: Date): boolean {
  const s = scheduleAt(hours, instant);
  if (!s) return false;
  return instant < zonedToUtc(s.date, s.onlineOrdersClose);
}

export type TodayStatus<N = string> =
  | { state: 'open'; schedule: DaySchedule<N> }
  | { state: 'before_open'; schedule: DaySchedule<N> }
  | { state: 'closed'; next: DaySchedule<N> | null; nextInDays: number | null; note?: N };

/** Data for the "today" bar on the home page. Looks up to 14 days ahead for the next opening. */
export function todayStatus<N>(hours: OpeningHours<N>, now: Date): TodayStatus<N> {
  const current = scheduleAt(hours, now);
  if (current) return { state: 'open', schedule: current };
  const today = localDateOf(now);
  const todaySchedule = getDaySchedule(hours, today);
  if (todaySchedule && now < zonedToUtc(today, todaySchedule.open)) {
    return { state: 'before_open', schedule: todaySchedule };
  }
  const note = hours.exceptions.find((e) => e.date === today)?.note;
  for (let i = 1; i <= 14; i++) {
    const s = getDaySchedule(hours, addDays(today, i));
    if (s) return { state: 'closed', next: s, nextInDays: i, note };
  }
  return { state: 'closed', next: null, nextInDays: null, note };
}
