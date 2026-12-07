import { DOCUMENT, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type AnalyticsEvent =
  | 'begin_checkout'
  | 'purchase_order'
  | 'purchase_voucher'
  | 'reservation_submit'
  | 'event_inquiry_submit'
  | 'click_phone'
  | 'click_directions';

type PlausibleFn = (event: string, opts?: { props?: Record<string, string | number> }) => void;

/**
 * Cookieless analytics (Plausible/Umami). The script is loaded only when the server exposes
 * ANALYTICS_URL in /runtime-config.json — by default nothing is loaded and no consent is needed.
 */
@Injectable({ providedIn: 'root' })
export class Analytics {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private started = false;

  async init(): Promise<void> {
    if (!this.browser || this.started) return;
    this.started = true;
    try {
      const cfg = (await (await fetch('/runtime-config.json')).json()) as { analyticsUrl?: string };
      if (!cfg.analyticsUrl) return;
      const s = this.doc.createElement('script');
      s.defer = true;
      s.src = cfg.analyticsUrl;
      s.dataset['domain'] = this.doc.location.hostname;
      this.doc.head.appendChild(s);
    } catch {
      // analytics is optional
    }
  }

  track(event: AnalyticsEvent, props?: Record<string, string | number>): void {
    if (!this.browser) return;
    const w = this.doc.defaultView as
      | (Window & { plausible?: PlausibleFn; umami?: { track: (e: string, p?: object) => void } })
      | null;
    w?.plausible?.(event, props ? { props } : undefined);
    w?.umami?.track(event, props);
  }
}
