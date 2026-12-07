import { Injectable, inject, signal } from '@angular/core';
import type { BusinessContent, DemoInfo } from '@korzen/contracts';
import { Api, type PublicSettings } from './api';

/** Small app-wide caches for data used by the layout (footer, banner, demo bar). */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly api = inject(Api);
  readonly business = signal<BusinessContent | null>(null);
  readonly demo = signal<DemoInfo | null>(null);
  private businessP: Promise<BusinessContent> | null = null;
  private settingsP: Promise<PublicSettings> | null = null;
  private demoP: Promise<DemoInfo> | null = null;

  loadBusiness(): Promise<BusinessContent> {
    this.businessP ??= this.api.business().then((b) => {
      this.business.set(b);
      return b;
    });
    return this.businessP;
  }

  settings(): Promise<PublicSettings> {
    this.settingsP ??= this.api.settings();
    return this.settingsP;
  }

  loadDemo(): Promise<DemoInfo> {
    this.demoP ??= this.api.demoInfo().then((d) => {
      this.demo.set(d);
      return d;
    });
    return this.demoP;
  }
}
