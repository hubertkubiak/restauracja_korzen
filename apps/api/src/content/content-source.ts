import type {
  Banner,
  BusinessInfo,
  Localized,
  Menu,
  OpeningHoursDto,
  OrderingSettings,
  Page,
  ReservationSettings,
  RestaurantEvent,
  VoucherSettings,
} from '@korzen/contracts';

/** Everything the API needs from the CMS, in one consistent snapshot. */
export interface ContentBundle {
  menu: Menu;
  hours: OpeningHoursDto;
  ordering: OrderingSettings;
  reservations: ReservationSettings;
  vouchers: VoucherSettings;
  events: RestaurantEvent[];
  pages: Page[];
  banner: Banner | null;
  business: BusinessInfo;
  suppliers: { name: string; place: string; what: Localized }[];
}

export interface ContentSource {
  readonly name: string;
  load(): Promise<ContentBundle>;
  /** Changes item availability (status field only). */
  setItemStatus(itemId: string, status: 'visible' | 'unavailable'): Promise<void>;
}
