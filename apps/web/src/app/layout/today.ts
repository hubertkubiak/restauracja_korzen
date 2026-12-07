import type { Localized, OpeningHoursDto } from '@korzen/contracts';
import { formatMinutes, localDateOf, todayStatus } from '@korzen/time';

export interface TodayText {
  key: string;
  params: Record<string, string>;
  note: string | null;
  open: boolean;
}

/** Text for the "today" bar (uses CMS exceptions — holidays, shorter hours). */
export function todayText(hours: OpeningHoursDto, now: Date, lang: 'pl' | 'en'): TodayText {
  const s = todayStatus<Localized>(hours, now);
  if (s.state === 'open') {
    return {
      key: 'today.open',
      params: {
        open: formatMinutes(s.schedule.open),
        close: formatMinutes(s.schedule.close),
        kitchen: formatMinutes(s.schedule.kitchenClose),
      },
      note: s.schedule.note?.[lang] ?? null,
      open: true,
    };
  }
  if (s.state === 'before_open') {
    return {
      key: 'today.before',
      params: { open: formatMinutes(s.schedule.open), close: formatMinutes(s.schedule.close) },
      note: s.schedule.note?.[lang] ?? null,
      open: false,
    };
  }
  if (!s.next)
    return { key: 'today.closed', params: {}, note: s.note?.[lang] ?? null, open: false };
  const [, m, d] = s.next.date.split('-');
  return {
    key: s.nextInDays === 1 ? 'today.closedTomorrow' : 'today.closedOn',
    params: { open: formatMinutes(s.next.open), date: `${d}.${m}` },
    note: s.note?.[lang] ?? null,
    open: false,
  };
}

export { localDateOf };
