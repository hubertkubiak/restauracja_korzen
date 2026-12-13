import type { BusinessContent, RestaurantEvent } from '@korzen/contracts';
import { eventLd } from './json-ld';
import { SITE_URL } from './seo';

describe('eventLd', () => {
  const event = {
    title: { pl: 'Kolacja', en: 'Dinner' },
    description: { pl: 'Opis', en: 'Description' },
    date: '2026-03-01T18:00:00.000Z',
    price: 19900,
  } as RestaurantEvent;
  const content = {
    business: { name: 'Korzeń', address: { street: 'x', postcode: '02-512', city: 'Warszawa' } },
  } as BusinessContent;

  it.each([
    ['pl', '/wydarzenia'],
    ['en', '/en/wydarzenia'],
  ] as const)('links the offer to the %s events page', (lang, path) => {
    expect(eventLd(event, content, lang)).toMatchObject({ offers: { url: `${SITE_URL}${path}` } });
  });
});
