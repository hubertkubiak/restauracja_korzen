// Exports the built-in demo content (single source: apps/api/src/content/seed) into the shape
// expected by apps/cms/scripts/seed.cjs. Run via `pnpm seed:cms`.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Localized, PageBlock } from '@korzen/contracts';
import { seedContent } from '../src/content/seed';

const c = seedContent(new Date());
const both = <T>(make: (l: 'pl' | 'en') => T) => ({ pl: make('pl'), en: make('en') });
const loc = (v: Localized | undefined, l: 'pl' | 'en') => v?.[l] ?? '';

const block = (b: PageBlock, l: 'pl' | 'en') => {
  switch (b.type) {
    case 'text':
      return { __component: 'blocks.text', heading: loc(b.heading, l), body: b.body[l] };
    case 'cta':
      return { __component: 'blocks.cta', label: b.label[l], href: b.href, text: loc(b.text, l) };
    case 'suppliers':
      return {
        __component: 'blocks.suppliers',
        items: b.items.map((s) => ({ name: s.name, place: s.place, what: s.what[l] })),
      };
    default:
      return null;
  }
};

const out = {
  categories: c.menu.categories.map((cat) =>
    both((l) => ({
      name: cat.name[l],
      slug: cat.slug,
      order: cat.order,
      visible: cat.visible,
      channel: cat.channel,
      hot: cat.hot,
      availability: cat.availability,
    })),
  ),
  items: c.menu.items.map((i) => ({
    category: i.category,
    ...both((l) => ({
      name: i.name[l],
      slug: i.slug,
      description: i.description[l],
      price: i.price,
      portion: i.portion,
      tags: i.tags,
      allergens: i.allergens,
      itemStatus: i.status,
      channel: i.channel,
      featured: i.featured,
      optionGroups: i.optionGroups.map((g) => ({
        key: g.id,
        name: g.name[l],
        type: g.type,
        required: g.required,
        min: g.min,
        max: g.max,
        options: g.options.map((o) => ({ key: o.id, name: o.name[l], priceDelta: o.priceDelta })),
      })),
    })),
  })),
  lunches: c.menu.lunches.map((x) =>
    both((l) => ({
      date: x.date,
      soup: x.soup[l],
      main: x.main[l],
      price: x.price,
      availableOnline: x.availableOnline,
      portionsLimit: x.portionsLimit,
    })),
  ),
  events: c.events.map((e) =>
    both((l) => ({
      title: e.title[l],
      slug: e.slug,
      date: e.date,
      description: e.description[l],
      price: e.price,
      seats: e.seats,
      eventStatus: e.status,
    })),
  ),
  pages: c.pages.map((p) =>
    both((l) => ({
      title: p.title[l],
      slug: p.slug,
      blocks: p.blocks.map((b) => block(b, l)).filter(Boolean),
      seo: { metaTitle: p.seo.metaTitle[l], metaDescription: p.seo.metaDescription[l] },
    })),
  ),
  singles: {
    'opening-hour': both((l) => ({
      weekly: c.hours.weekly,
      exceptions: c.hours.exceptions.map((e) => ({ ...e, note: loc(e.note, l) })),
    })),
    'ordering-setting': both(() => ({
      asapPickupMin: c.ordering.asapPickupMin,
      asapDeliveryMin: c.ordering.asapDeliveryMin,
      maxOrdersPerSlot: c.ordering.maxOrdersPerSlot,
      packagingRule: c.ordering.packaging,
      tipPresets: c.ordering.tipPresets,
      deliveryZones: c.ordering.deliveryZones.map((z) => ({
        key: z.id,
        name: z.name,
        prefixes: z.prefixes,
        minOrder: z.minOrder,
        fee: z.fee,
        freeFrom: z.freeFrom,
      })),
    })),
    'reservation-setting': both(() => ({ ...c.reservations, blockedRanges: [] })),
    'voucher-setting': both((l) => ({
      presetAmounts: c.vouchers.presetAmounts,
      customMin: c.vouchers.customMin,
      customMax: c.vouchers.customMax,
      validityMonths: c.vouchers.validityMonths,
      templates: c.vouchers.templates.map((t) => ({ key: t.id, name: t.name[l], ...t.colors })),
    })),
    banner: both((l) =>
      c.banner
        ? {
            text: c.banner.text[l],
            variant: c.banner.variant,
            activeFrom: c.banner.activeFrom,
            activeTo: c.banner.activeTo,
          }
        : {},
    ),
    'business-info': both((l) => ({
      name: c.business.name,
      tagline: c.business.tagline[l],
      ...c.business.address,
      phone: c.business.phone,
      email: c.business.email,
      nip: c.business.nip,
      socials: c.business.socials,
      lat: c.business.geo.lat,
      lng: c.business.geo.lng,
      priceRange: c.business.priceRange,
      seats: c.business.seats,
    })),
  },
};

const target = resolve(import.meta.dirname, '../../cms/data/seed.json');
writeFileSync(target, JSON.stringify(out, null, 2));
console.warn(`CMS seed written to ${target}`);
