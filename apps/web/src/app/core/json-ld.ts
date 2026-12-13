import type { BusinessContent, Menu, RestaurantEvent } from '@korzen/contracts';
import { SITE_URL } from './seo';

const DAY = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const zl = (g: number) => (g / 100).toFixed(2);

/** schema.org Restaurant generated from business-info + opening hours (single source of truth). */
export function restaurantLd(c: BusinessContent): object {
  const b = c.business;
  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${SITE_URL}/#restaurant`,
    name: b.name,
    url: SITE_URL,
    telephone: b.phone,
    email: b.email,
    servesCuisine: ['Vegan', 'Polish'],
    acceptsReservations: true,
    hasMenu: `${SITE_URL}/menu`,
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: b.address.street,
      postalCode: b.address.postcode,
      addressLocality: b.address.city,
      addressCountry: 'PL',
    },
    geo: { '@type': 'GeoCoordinates', latitude: b.geo.lat, longitude: b.geo.lng },
    openingHoursSpecification: c.hours.weekly.map((w) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: `https://schema.org/${DAY[w.day]}`,
      opens: w.open,
      closes: w.close,
    })),
    sameAs: b.socials.map((s) => s.url),
  };
}

export function menuLd(menu: Menu, lang: 'pl' | 'en'): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    name: lang === 'pl' ? 'Menu Korzeń' : 'Korzeń menu',
    url: `${SITE_URL}${lang === 'en' ? '/en' : ''}/menu`,
    inLanguage: lang,
    hasMenuSection: menu.categories.map((c) => ({
      '@type': 'MenuSection',
      name: c.name[lang],
      hasMenuItem: menu.items
        .filter((i) => i.category === c.slug)
        .map((i) => ({
          '@type': 'MenuItem',
          name: i.name[lang],
          description: i.description[lang],
          suitableForDiet: 'https://schema.org/VeganDiet',
          offers: { '@type': 'Offer', price: zl(i.price), priceCurrency: 'PLN' },
        })),
    })),
  };
}

export function eventLd(e: RestaurantEvent, c: BusinessContent, lang: 'pl' | 'en'): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.title[lang],
    description: e.description[lang],
    startDate: e.date,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: c.business.name,
      address: {
        '@type': 'PostalAddress',
        streetAddress: c.business.address.street,
        postalCode: c.business.address.postcode,
        addressLocality: c.business.address.city,
        addressCountry: 'PL',
      },
    },
    offers: {
      '@type': 'Offer',
      price: zl(e.price),
      priceCurrency: 'PLN',
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}${lang === 'en' ? '/en' : ''}/wydarzenia`,
    },
    organizer: { '@type': 'Organization', name: c.business.name, url: SITE_URL },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path}`,
    })),
  };
}
