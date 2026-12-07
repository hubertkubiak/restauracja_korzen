import type { ContentBundle } from '../content-source';
import { addDays, isoWeekday, localDateOf, zonedToUtc } from '@korzen/time';
import type { DailyLunch, RestaurantEvent } from '@korzen/contracts';
import { CATEGORIES, LUNCH_ROTATION, MENU_ITEMS } from './menu';
import {
  BUSINESS,
  ORDERING,
  PAGES,
  RESERVATIONS,
  SUPPLIERS,
  VOUCHERS,
  holidayBanner,
  openingHours,
} from './site';

/** Weekday lunches for the next 21 days. */
export function seedLunches(now: Date): DailyLunch[] {
  const today = localDateOf(now);
  const result: DailyLunch[] = [];
  for (let i = -1; i < 21; i++) {
    const date = addDays(today, i);
    const wd = isoWeekday(date);
    if (wd > 5) continue;
    const r = LUNCH_ROTATION[wd - 1]!;
    result.push({
      date,
      soup: { pl: r.soup[0], en: r.soup[1] },
      main: { pl: r.main[0], en: r.main[1] },
      price: 3900,
      availableOnline: true,
      portionsLimit: 40,
    });
  }
  return result;
}

/** Three upcoming tasting dinners: first Friday of each of the next three months, 19:00. */
export function seedEvents(now: Date): RestaurantEvent[] {
  const defs = [
    {
      slug: 'kolacja-fermentacyjna',
      title: ['Kolacja fermentacyjna — 7 dań', 'Fermentation dinner — 7 courses'],
      description: [
        'Siedem dań zbudowanych wokół naszej piwniczki: kimchi, miso z grochu, garum z grzybów, kombucha jako aperitif. Z parowaniem win naturalnych (dodatkowo 120 zł).',
        'Seven courses built around our cellar: kimchi, pea miso, mushroom garum and kombucha as an aperitif. Natural wine pairing available (+120 zł).',
      ],
      price: 18900,
    },
    {
      slug: 'dzikie-rosliny-mazowsza',
      title: ['Dzikie rośliny Mazowsza — 6 dań', 'Wild plants of Mazovia — 6 courses'],
      description: [
        'Kolacja z zebranymi przez nas dzikimi roślinami: pokrzywa, czosnek niedźwiedzi, podagrycznik. Opowiada nasza szefowa kuchni.',
        'A dinner of foraged wild plants: nettle, wild garlic, ground elder — told by our head chef.',
      ],
      price: 17900,
    },
    {
      slug: 'zakwas-i-ogien',
      title: ['Zakwas i ogień — kolacja z piekarnią', 'Sourdough & fire — bakery dinner'],
      description: [
        'Wieczór przy piecu: pieczywo prosto z pieca, warzywa z żaru i masła roślinne w pięciu odsłonach.',
        'An evening by the oven: bread straight from the fire, ember-roasted vegetables and five plant butters.',
      ],
      price: 16900,
    },
  ];
  const today = localDateOf(now);
  const [y, m] = today.split('-').map(Number) as [number, number];
  return defs.map((d, i) => {
    const month = m + i + 1;
    const first = `${y + Math.floor((month - 1) / 12)}-${String(((month - 1) % 12) + 1).padStart(2, '0')}-01`;
    let date = first;
    while (isoWeekday(date) !== 5) date = addDays(date, 1);
    return {
      slug: d.slug,
      title: { pl: d.title[0], en: d.title[1] },
      description: { pl: d.description[0], en: d.description[1] },
      date: zonedToUtc(date, '19:00').toISOString(),
      image: null,
      price: d.price,
      seats: 24,
      status: 'upcoming' as const,
    };
  });
}

export function seedContent(now: Date): ContentBundle {
  return {
    menu: { categories: CATEGORIES, items: MENU_ITEMS, lunches: seedLunches(now) },
    hours: openingHours(now),
    ordering: ORDERING,
    reservations: RESERVATIONS,
    vouchers: VOUCHERS,
    events: seedEvents(now),
    pages: PAGES,
    banner: holidayBanner(now),
    business: BUSINESS,
    suppliers: SUPPLIERS,
  };
}
