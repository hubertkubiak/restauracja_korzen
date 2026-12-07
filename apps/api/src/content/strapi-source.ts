import { type ContentBundle, type ContentSource } from './content-source';
import {
  type Banner,
  BannerSchema,
  BusinessInfoSchema,
  type DailyLunch,
  type Localized,
  type MenuCategory,
  type MenuItem,
  MenuItemSchema,
  MenuCategorySchema,
  OpeningHoursSchema,
  OrderingSettingsSchema,
  type Page,
  PageSchema,
  ReservationSettingsSchema,
  type RestaurantEvent,
  EventSchema,
  VoucherSettingsSchema,
  DailyLunchSchema,
} from '@korzen/contracts';

type Json = Record<string, unknown>;
type Doc = Json & { documentId: string };

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v ?? 0));
const arr = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const L = (pl: unknown, en: unknown): Localized => ({ pl: str(pl), en: str(en) || str(pl) });

/**
 * Reads content from Strapi v5 REST API (read-only token). Localized documents are fetched for
 * `pl` and `en` and merged by documentId. Every mapped object is validated with the shared Zod
 * schema, so a misconfigured CMS fails loudly instead of corrupting prices.
 */
export class StrapiContentSource implements ContentSource {
  readonly name = 'strapi';

  constructor(
    private readonly baseUrl: string,
    private readonly readToken: string,
    private readonly writeToken: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async get(path: string, locale?: string): Promise<unknown> {
    const url = new URL(`/api/${path}`, this.baseUrl);
    if (locale) url.searchParams.set('locale', locale);
    url.searchParams.set('pagination[pageSize]', '500');
    const res = await this.fetchImpl(url, {
      headers: { Authorization: `Bearer ${this.readToken}` },
    });
    if (!res.ok) throw new Error(`Strapi ${path} → HTTP ${res.status}`);
    return ((await res.json()) as { data: unknown }).data;
  }

  private async both(path: string): Promise<{ pl: Doc[]; en: Map<string, Doc> }> {
    const [pl, en] = await Promise.all([this.get(path, 'pl'), this.get(path, 'en')]);
    const enMap = new Map((arr(en) as Doc[]).map((d) => [d.documentId, d]));
    return { pl: arr(pl) as Doc[], en: enMap };
  }

  private async single(path: string): Promise<{ pl: Json; en: Json }> {
    const [pl, en] = await Promise.all([
      this.get(path, 'pl'),
      this.get(path, 'en').catch(() => null),
    ]);
    return { pl: obj(pl), en: obj(en ?? pl) };
  }

  private media(v: unknown, altPl: unknown, altEn: unknown) {
    const m = obj(v);
    const url = str(m['url']);
    if (!url) return null;
    return {
      url: url.startsWith('http') ? url : new URL(url, this.baseUrl).toString(),
      alt: L(altPl, altEn),
    };
  }

  async load(): Promise<ContentBundle> {
    const populateItems =
      'menu-items?populate[optionGroups][populate]=options&populate[category]=true&populate[image]=true';
    const [
      cats,
      items,
      lunches,
      hours,
      ordering,
      reservations,
      vouchers,
      events,
      pages,
      banner,
      business,
    ] = await Promise.all([
      this.both('menu-categories'),
      this.both(populateItems),
      this.both('daily-lunches'),
      this.single('opening-hour?populate=*'),
      this.single('ordering-setting?populate=*'),
      this.single('reservation-setting?populate=*'),
      this.single('voucher-setting?populate[templates]=true'),
      this.both('events?populate=image'),
      this.both('pages?populate[blocks][populate]=*&populate[seo]=true'),
      this.single('banner'),
      this.single('business-info?populate=*'),
    ]);

    const categories: MenuCategory[] = cats.pl.map((c) =>
      MenuCategorySchema.parse({
        slug: str(c['slug']),
        name: L(c['name'], cats.en.get(c.documentId)?.['name']),
        order: num(c['order']),
        visible: c['visible'] !== false,
        channel: str(c['channel']) || 'both',
        availability: arr(c['availability']).map((w) => ({
          days: (w['days'] as number[]) ?? [],
          from: str(w['from']).slice(0, 5),
          to: str(w['to']).slice(0, 5),
        })),
        hot: c['hot'] === true,
      }),
    );

    const menuItems: MenuItem[] = items.pl.map((i) => {
      const en = items.en.get(i.documentId) ?? i;
      const enGroups = arr(en['optionGroups']);
      return MenuItemSchema.parse({
        id: str(i['slug']),
        slug: str(i['slug']),
        category: str(obj(i['category'])['slug']),
        name: L(i['name'], en['name']),
        description: L(i['description'], en['description']),
        price: num(i['price']),
        portion: str(i['portion']),
        image: this.media(i['image'], i['imageAlt'], en['imageAlt']),
        tags: (i['tags'] as unknown[]) ?? [],
        allergens: (i['allergens'] as unknown[]) ?? [],
        status: str(i['itemStatus']) || 'visible',
        channel: str(i['channel']) || 'both',
        featured: i['featured'] === true,
        optionGroups: arr(i['optionGroups']).map((g, gi) => {
          const eg = enGroups[gi] ?? g;
          const enOptions = arr(eg['options']);
          return {
            id: str(g['key']),
            name: L(g['name'], eg['name']),
            type: str(g['type']) || 'single',
            required: g['required'] === true,
            min: num(g['min']),
            max: num(g['max']) || 1,
            options: arr(g['options']).map((o, oi) => ({
              id: str(o['key']),
              name: L(o['name'], enOptions[oi]?.['name']),
              priceDelta: num(o['priceDelta']),
            })),
          };
        }),
      });
    });

    const lunchList: DailyLunch[] = lunches.pl.map((l) => {
      const en = lunches.en.get(l.documentId) ?? l;
      return DailyLunchSchema.parse({
        date: str(l['date']),
        soup: L(l['soup'], en['soup']),
        main: L(l['main'], en['main']),
        price: num(l['price']),
        availableOnline: l['availableOnline'] !== false,
        portionsLimit: num(l['portionsLimit']),
      });
    });

    const eventList: RestaurantEvent[] = events.pl.map((e) => {
      const en = events.en.get(e.documentId) ?? e;
      return EventSchema.parse({
        slug: str(e['slug']),
        title: L(e['title'], en['title']),
        date: new Date(str(e['date'])).toISOString(),
        description: L(e['description'], en['description']),
        image: this.media(e['image'], e['title'], en['title']),
        price: num(e['price']),
        seats: num(e['seats']),
        status: str(e['eventStatus']) || 'upcoming',
      });
    });

    const pageList: Page[] = pages.pl.map((p) => {
      const en = pages.en.get(p.documentId) ?? p;
      const enBlocks = arr(en['blocks']);
      return PageSchema.parse({
        slug: str(p['slug']),
        title: L(p['title'], en['title']),
        seo: {
          metaTitle: L(obj(p['seo'])['metaTitle'], obj(en['seo'])['metaTitle']),
          metaDescription: L(obj(p['seo'])['metaDescription'], obj(en['seo'])['metaDescription']),
          ogImage: null,
        },
        blocks: arr(p['blocks']).map((b, bi) => mapBlock(b, enBlocks[bi] ?? b)),
      });
    });

    const b = banner.pl;
    const bannerValue: Banner | null = str(b['text'])
      ? BannerSchema.parse({
          text: L(b['text'], banner.en['text']),
          variant: str(b['variant']) || 'info',
          activeFrom: new Date(str(b['activeFrom'])).toISOString(),
          activeTo: new Date(str(b['activeTo'])).toISOString(),
        })
      : null;

    const biz = business.pl;
    const businessInfo = BusinessInfoSchema.parse({
      name: str(biz['name']),
      tagline: L(biz['tagline'], business.en['tagline']),
      address: {
        street: str(biz['street']),
        postcode: str(biz['postcode']),
        city: str(biz['city']),
      },
      phone: str(biz['phone']),
      email: str(biz['email']),
      nip: str(biz['nip']),
      socials: arr(biz['socials']).map((s) => ({ name: str(s['name']), url: str(s['url']) })),
      geo: { lat: num(biz['lat']), lng: num(biz['lng']) },
      priceRange: str(biz['priceRange']) || '$$',
      seats: num(biz['seats']) || 40,
    });

    const suppliersPage = pageList.find((p) => p.slug === 'o-nas');
    const suppliers =
      suppliersPage?.blocks.flatMap((bl) => (bl.type === 'suppliers' ? bl.items : [])) ?? [];

    return {
      menu: { categories, items: menuItems, lunches: lunchList },
      hours: OpeningHoursSchema.parse({
        weekly: arr(hours.pl['weekly']).map((w) => ({
          day: num(w['day']),
          open: str(w['open']).slice(0, 5),
          close: str(w['close']).slice(0, 5),
          ...(w['kitchenClose'] ? { kitchenClose: str(w['kitchenClose']).slice(0, 5) } : {}),
          ...(w['onlineOrdersClose']
            ? { onlineOrdersClose: str(w['onlineOrdersClose']).slice(0, 5) }
            : {}),
        })),
        exceptions: arr(hours.pl['exceptions']).map((e, ei) => ({
          date: str(e['date']),
          closed: e['closed'] === true,
          ...(e['open'] ? { open: str(e['open']).slice(0, 5) } : {}),
          ...(e['close'] ? { close: str(e['close']).slice(0, 5) } : {}),
          ...(e['note'] ? { note: L(e['note'], arr(hours.en['exceptions'])[ei]?.['note']) } : {}),
        })),
      }),
      ordering: OrderingSettingsSchema.parse({
        asapPickupMin: num(ordering.pl['asapPickupMin']),
        asapDeliveryMin: num(ordering.pl['asapDeliveryMin']),
        maxOrdersPerSlot: num(ordering.pl['maxOrdersPerSlot']),
        packaging: obj(ordering.pl['packagingRule']),
        tipPresets: ordering.pl['tipPresets'],
        deliveryZones: arr(ordering.pl['deliveryZones']).map((z) => ({
          id: str(z['key']),
          name: str(z['name']),
          prefixes: z['prefixes'],
          minOrder: num(z['minOrder']),
          fee: num(z['fee']),
          freeFrom: num(z['freeFrom']),
        })),
      }),
      reservations: ReservationSettingsSchema.parse({
        slotCapacity: num(reservations.pl['slotCapacity']),
        windowCapacity: num(reservations.pl['windowCapacity']),
        windowMinutes: num(reservations.pl['windowMinutes']) || 120,
        maxPartySize: num(reservations.pl['maxPartySize']),
        daysAhead: num(reservations.pl['daysAhead']) || 30,
        blockedRanges: arr(reservations.pl['blockedRanges']).map((r) => ({
          from: new Date(str(r['from'])).toISOString(),
          to: new Date(str(r['to'])).toISOString(),
          note: str(r['note']),
        })),
      }),
      vouchers: VoucherSettingsSchema.parse({
        presetAmounts: vouchers.pl['presetAmounts'],
        customMin: num(vouchers.pl['customMin']),
        customMax: num(vouchers.pl['customMax']),
        validityMonths: num(vouchers.pl['validityMonths']),
        templates: arr(vouchers.pl['templates']).map((t, ti) => ({
          id: str(t['key']),
          name: L(t['name'], arr(vouchers.en['templates'])[ti]?.['name']),
          colors: {
            background: str(t['background']),
            foreground: str(t['foreground']),
            accent: str(t['accent']),
          },
        })),
      }),
      events: eventList,
      pages: pageList,
      banner: bannerValue,
      business: businessInfo,
      suppliers,
    };
  }

  async setItemStatus(itemId: string, status: 'visible' | 'unavailable'): Promise<void> {
    if (!this.writeToken) throw new Error('STRAPI_AVAILABILITY_TOKEN is not configured');
    const list = (await this.get(
      `menu-items?filters[slug][$eq]=${encodeURIComponent(itemId)}`,
      'pl',
    )) as Doc[];
    const doc = list[0];
    if (!doc) throw new Error(`Menu item ${itemId} not found in CMS`);
    // itemStatus is not localized, so updating one locale updates all of them.
    const res = await this.fetchImpl(
      new URL(`/api/menu-items/${doc.documentId}?locale=pl`, this.baseUrl),
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${this.writeToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { itemStatus: status } }),
      },
    );
    if (!res.ok) throw new Error(`Strapi update failed: HTTP ${res.status}`);
  }
}

function mapBlock(b: Json, en: Json): unknown {
  switch (str(b['__component'])) {
    case 'blocks.text':
      return {
        type: 'text',
        heading: L(b['heading'], en['heading']),
        body: L(b['body'], en['body']),
      };
    case 'blocks.cta':
      return {
        type: 'cta',
        label: L(b['label'], en['label']),
        href: str(b['href']),
        text: L(b['text'], en['text']),
      };
    case 'blocks.suppliers':
      return {
        type: 'suppliers',
        items: arr(b['items']).map((s, si) => ({
          name: str(s['name']),
          place: str(s['place']),
          what: L(s['what'], arr(en['items'])[si]?.['what']),
        })),
      };
    default:
      return { type: 'text', body: L('', '') };
  }
}
