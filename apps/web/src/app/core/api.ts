import { HttpClient, HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  AdminInquiry,
  AdminOrder,
  AdminReservation,
  AdminVoucher,
  AvailabilityResponse,
  BusinessContent,
  CreateOrderRequestInput,
  CreateOrderResponse,
  CreateReservationRequestInput,
  DeliveryCheckResponse,
  DemoInfo,
  DemoMessage,
  EventInquiryRequestInput,
  HomeContent,
  Menu,
  OrderingStatus,
  Page,
  PromoCode,
  PromoCodeInput,
  PublicOrder,
  QuoteRequestInput,
  QuoteResponse,
  ReportSummary,
  ReservationPublic,
  ReservationSettings,
  RestaurantEvent,
  StaffMe,
  VoucherCheckResponse,
  VoucherPurchaseRequestInput,
  VoucherPurchaseResponse,
  VoucherSettings,
} from '@korzen/contracts';

// Local copy of the envelope check: importing runtime code from @korzen/contracts would pull Zod
// into the initial bundle.
function isApiErrorBody(
  v: unknown,
): v is { error: { code: string; message: string; details?: unknown } } {
  return (
    typeof v === 'object' &&
    v !== null &&
    'error' in v &&
    typeof (v as { error: unknown }).error === 'object'
  );
}

/** Absolute API origin used during SSR (relative URLs only work in the browser). */
export const API_ORIGIN = new InjectionToken<string>('API_ORIGIN', { factory: () => '' });

export const apiOriginInterceptor: HttpInterceptorFn = (req, next) => {
  const origin = inject(API_ORIGIN);
  if (origin && req.url.startsWith('/api/')) return next(req.clone({ url: `${origin}${req.url}` }));
  return next(req);
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof HttpErrorResponse && isApiErrorBody(err.error)) {
    return new ApiError(
      err.status,
      err.error.error.code,
      err.error.error.message,
      err.error.error.details,
    );
  }
  if (err instanceof HttpErrorResponse) return new ApiError(err.status, 'NETWORK', err.message);
  return new ApiError(0, 'UNKNOWN', String(err));
}

export interface PublicSettings {
  vouchers: VoucherSettings;
  reservations: ReservationSettings;
  ordering: {
    tipPresets: number[];
    deliveryZones: {
      id: string;
      name: string;
      prefixes: string[];
      minOrder: number;
      fee: number;
      freeFrom: number;
    }[];
    packaging: { perItem: number; max: number };
    asapPickupMin: number;
    asapDeliveryMin: number;
  };
  turnstileSiteKey: string | null;
}

const B = '/api/v1';

/** Typed client for the Korzeń API (contracts shared with the backend). */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private csrf = '';

  private async call<T>(p: Promise<T>): Promise<T> {
    try {
      return await p;
    } catch (err) {
      throw toApiError(err);
    }
  }
  get<T>(url: string, params?: Record<string, string | number>) {
    return this.call(firstValueFrom(this.http.get<T>(`${B}${url}`, { params })));
  }
  post<T>(url: string, body: unknown, headers?: Record<string, string>) {
    return this.call(
      firstValueFrom(
        this.http.post<T>(`${B}${url}`, body, { headers: { ...this.csrfHeader(), ...headers } }),
      ),
    );
  }
  patch<T>(url: string, body: unknown) {
    return this.call(
      firstValueFrom(this.http.patch<T>(`${B}${url}`, body, { headers: this.csrfHeader() })),
    );
  }
  put<T>(url: string, body: unknown) {
    return this.call(
      firstValueFrom(this.http.put<T>(`${B}${url}`, body, { headers: this.csrfHeader() })),
    );
  }
  delete<T>(url: string) {
    return this.call(
      firstValueFrom(this.http.delete<T>(`${B}${url}`, { headers: this.csrfHeader() })),
    );
  }
  private csrfHeader(): Record<string, string> {
    return this.csrf ? { 'x-csrf-token': this.csrf } : {};
  }
  setCsrf(token: string) {
    this.csrf = token;
  }

  // public content
  home = () => this.get<HomeContent>('/content/home');
  menu = () => this.get<Menu>('/content/menu');
  page = (slug: string) => this.get<Page>(`/content/pages/${slug}`);
  events = () => this.get<RestaurantEvent[]>('/content/events');
  business = () => this.get<BusinessContent>('/content/business');
  settings = () => this.get<PublicSettings>('/content/settings');

  // ordering
  orderingStatus = (type: 'pickup' | 'delivery') =>
    this.get<OrderingStatus>('/ordering/status', { type });
  deliveryCheck = (postcode: string) =>
    this.post<DeliveryCheckResponse>('/delivery/check', { postcode });
  quote = (q: QuoteRequestInput) => this.post<QuoteResponse>('/cart/quote', q);
  createOrder = (o: CreateOrderRequestInput, key: string) =>
    this.post<CreateOrderResponse>('/orders', o, { 'Idempotency-Key': key });
  order = (publicId: string) => this.get<PublicOrder>(`/orders/${publicId}`);

  // vouchers, reservations, events
  buyVoucher = (v: VoucherPurchaseRequestInput) =>
    this.post<VoucherPurchaseResponse>('/vouchers/purchase', v);
  checkVoucher = (code: string, turnstileToken?: string) =>
    this.post<VoucherCheckResponse>('/vouchers/check', { code, turnstileToken });
  availability = (date: string, guests: number) =>
    this.get<AvailabilityResponse>('/reservations/availability', { date, guests });
  reserve = (r: CreateReservationRequestInput) => this.post<ReservationPublic>('/reservations', r);
  reservationByToken = (token: string) =>
    this.get<ReservationPublic & { cancellable: boolean }>(`/reservations/by-token/${token}`);
  cancelReservation = (token: string) =>
    this.post<ReservationPublic>('/reservations/cancel', { token });
  inquiry = (i: EventInquiryRequestInput) => this.post<{ id: string }>('/event-inquiries', i);

  // demo
  demoInfo = () => this.get<DemoInfo>('/demo/info');
  outbox = () => this.get<DemoMessage[]>('/demo/outbox');
  fakeSession = (id: string) =>
    this.get<{
      sessionId: string;
      description: string;
      amount: number;
      email: string;
      state: string;
      cancelUrl: string;
    }>(`/__fake-checkout/${id}`);
  fakeComplete = (id: string, outcome: 'success' | 'failure') =>
    this.post<{ redirectUrl: string }>(`/__fake-checkout/${id}/complete`, { outcome });

  // staff panel
  login = (email: string, password: string) =>
    this.post<StaffMe>('/admin/auth/login', { email, password });
  logout = () => this.post<{ ok: true }>('/admin/auth/logout', {});
  me = () => this.get<StaffMe>('/admin/auth/me');
  adminOrders = () => this.get<AdminOrder[]>('/admin/orders');
  setOrderStatus = (id: string, body: { to: string; etaMinutes?: number; reason?: string }) =>
    this.patch<AdminOrder>(`/admin/orders/${id}/status`, body);
  refund = (id: string, body: { amount?: number; reason: string }) =>
    this.post<{ amount: number }>(`/admin/orders/${id}/refund`, body);
  setPos = (id: string, value: boolean) =>
    this.patch<AdminOrder>(`/admin/orders/${id}/pos-registered`, { value });
  ordering = () => this.get<{ open: boolean }>('/admin/ordering');
  setOrdering = (open: boolean) => this.patch<{ open: boolean }>('/admin/ordering', { open });
  availabilityList = () =>
    this.get<{ id: string; name: string; category: string; status: string; channel: string }[]>(
      '/admin/menu-availability',
    );
  setAvailability = (itemId: string, status: 'visible' | 'unavailable') =>
    this.patch('/admin/menu-availability', { itemId, status });
  adminReservations = (from: string, days: number) =>
    this.get<AdminReservation[]>('/admin/reservations', { from, days });
  patchReservation = (id: string, body: { status?: string; staffNotes?: string }) =>
    this.patch<AdminReservation>(`/admin/reservations/${id}`, body);
  adminVouchers = (query: string) => this.get<AdminVoucher[]>('/admin/vouchers', { query });
  adminVoucher = (id: string) => this.get<AdminVoucher>(`/admin/vouchers/${id}`);
  lookupVoucher = (code: string) => this.post<AdminVoucher>('/admin/vouchers/lookup', { code });
  redeemVoucher = (code: string, amount: number) =>
    this.post<{ balance: number }>('/admin/vouchers/redeem', { code, amount });
  adjustVoucher = (id: string, amount: number, reason: string) =>
    this.post<{ balance: number }>(`/admin/vouchers/${id}/adjust`, { amount, reason });
  promoCodes = () => this.get<PromoCode[]>('/admin/promo-codes');
  createPromo = (p: Partial<PromoCodeInput>) => this.post<PromoCode>('/admin/promo-codes', p);
  deletePromo = (id: string) => this.delete<{ ok: boolean }>(`/admin/promo-codes/${id}`);
  inquiries = () => this.get<AdminInquiry[]>('/admin/event-inquiries');
  patchInquiry = (id: string, status: string) =>
    this.patch<AdminInquiry>(`/admin/event-inquiries/${id}`, { status });
  report = (from: string, to: string, groupBy: string) =>
    this.get<ReportSummary>('/admin/reports/summary', { from, to, groupBy });
}
