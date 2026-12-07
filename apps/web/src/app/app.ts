import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Toasts } from '@korzen/ui';
import { filter } from 'rxjs';
import { Analytics } from './core/analytics';
import { ConsentBanner } from './components/consent-banner';
import { ContentStore } from './core/content';
import { DemoBar, InfoBars, MobileBar } from './layout/bars';
import { Footer } from './layout/footer';
import { Header } from './layout/header';

@Component({
  selector: 'k-root',
  imports: [
    RouterOutlet,
    TranslocoPipe,
    Header,
    Footer,
    DemoBar,
    InfoBars,
    MobileBar,
    Toasts,
    ConsentBanner,
  ],
  template: `
    @if (chrome()) {
      <a class="skip-link" href="#main">{{ 'common.skip' | transloco }}</a>
      <k-demo-bar />
      <k-header />
      <k-info-bars />
      <main id="main" tabindex="-1"><router-outlet /></main>
      <k-footer />
      <k-mobile-bar />
    } @else {
      <router-outlet />
    }
    <k-toasts />
    <!-- No consent needed by default (cookieless analytics); flip when adding tracking that needs it. -->
    <k-consent-banner [required]="false" />
  `,
})
export class App {
  private readonly router = inject(Router);
  /** The staff panel and the fake checkout have their own minimal chrome. */
  protected readonly chrome = signal(true);

  constructor() {
    inject(ContentStore)
      .loadBusiness()
      .catch(() => undefined);
    void inject(Analytics).init();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.chrome.set(!url.startsWith('/panel') && !url.startsWith('/__fake-checkout'));
    });
  }
}
