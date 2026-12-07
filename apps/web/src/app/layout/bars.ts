import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from '@korzen/ui';
import { Analytics } from '../core/analytics';
import { ContentStore } from '../core/content';
import { LangService } from '../core/i18n/i18n';
import { todayText } from './today';

@Component({
  selector: 'k-demo-bar',
  imports: [RouterLink, TranslocoPipe, Icon],
  template: `<div class="demo-bar no-print" role="note">
    <div class="container inner">
      <k-icon name="info" [size]="18" />
      <span>{{ 'demo.bar' | transloco }}</span>
      <a [routerLink]="lang.link('/demo')">{{ 'demo.how' | transloco }}</a>
      <a routerLink="/panel">{{ 'demo.panel' | transloco }}</a>
      <a [routerLink]="lang.link('/demo/skrzynka')">{{ 'demo.inbox' | transloco }}</a>
    </div>
  </div>`,
  styles: `
    .demo-bar {
      background: var(--c-ink);
      color: #f3efe6;
      font-size: 0.85rem;
    }
    .inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 14px;
      padding-top: 8px;
      padding-bottom: 8px;
    }
    a {
      color: #ffd9c4;
      font-weight: 600;
    }
    a:hover {
      color: #fff;
    }
  `,
})
export class DemoBar {
  protected readonly lang = inject(LangService);
}

@Component({
  selector: 'k-info-bars',
  imports: [TranslocoPipe, Icon],
  template: `
    @if (banner(); as b) {
      <div class="banner" [class.warn]="b.variant === 'warning'">
        <div class="container">{{ b.text[lang.lang()] }}</div>
      </div>
    }
    @if (today(); as t) {
      <div class="today" [class.open]="t.open">
        <div class="container inner">
          <k-icon name="clock" [size]="16" />
          <span>{{ t.key | transloco: t.params }}</span>
          @if (t.note) {
            <span class="note">· {{ t.note }}</span>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .banner {
      background: var(--c-terracotta-700);
      color: #fff;
      font-weight: 600;
      text-align: center;
      padding: 8px 0;
      font-size: 0.95rem;
    }
    .banner.warn {
      background: #6b4a00;
    }
    .today {
      background: var(--c-cream-200);
      font-size: 0.9rem;
      color: var(--c-ink);
    }
    .today.open {
      background: var(--c-green-100);
      color: var(--c-green);
    }
    .inner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-top: 6px;
      padding-bottom: 6px;
    }
    .note {
      color: var(--c-ink-muted);
    }
  `,
})
export class InfoBars {
  protected readonly lang = inject(LangService);
  private readonly content = inject(ContentStore);
  protected readonly banner = computed(() => this.content.business()?.banner ?? null);
  protected readonly today = computed(() => {
    const b = this.content.business();
    return b ? todayText(b.hours, new Date(), this.lang.lang()) : null;
  });
}

@Component({
  selector: 'k-mobile-bar',
  imports: [RouterLink, TranslocoPipe, Icon],
  template: `<div class="mobile-bar no-print">
    <a class="btn btn--block" [routerLink]="lang.link('/zamow')"
      ><k-icon name="bag" [size]="18" />{{ 'nav.orderShort' | transloco }}</a
    >
    @if (phone(); as p) {
      <a
        class="btn btn--ghost btn--block"
        [href]="'tel:' + p"
        (click)="analytics.track('click_phone')"
        ><k-icon name="phone" [size]="18" />{{ 'nav.call' | transloco }}</a
      >
    }
  </div>`,
  styles: `
    .mobile-bar {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 60;
      display: flex;
      gap: 8px;
      padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
      background: var(--c-paper);
      border-top: 1px solid var(--c-line);
      box-shadow: 0 -4px 16px rgb(0 0 0 / 6%);
    }
    .btn--ghost {
      background: var(--c-paper);
    }
    @media (min-width: 980px) {
      .mobile-bar {
        display: none;
      }
    }
  `,
})
export class MobileBar {
  protected readonly lang = inject(LangService);
  protected readonly analytics = inject(Analytics);
  private readonly content = inject(ContentStore);
  protected readonly phone = computed(
    () => this.content.business()?.business.phone.replaceAll(' ', '') ?? null,
  );
}
