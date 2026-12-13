import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon, Logo } from '@korzen/ui';
import { CartStore } from '../core/cart';
import { LangService } from '../core/i18n/i18n';

@Component({
  selector: 'k-header',
  imports: [RouterLink, RouterLinkActive, TranslocoPipe, Icon, Logo],
  template: `
    <header class="header">
      <div class="container bar">
        <a [routerLink]="lang.link('/')" class="brand" [attr.aria-label]="'nav.home' | transloco"
          ><k-logo
        /></a>
        <button
          type="button"
          class="burger"
          [attr.aria-expanded]="open()"
          aria-controls="main-nav"
          (click)="open.set(!open())"
        >
          <k-icon [name]="open() ? 'x' : 'menu'" [size]="24" />
          <span class="visually-hidden">{{ 'nav.open' | transloco }}</span>
        </button>
        <nav id="main-nav" [class.is-open]="open()" [attr.aria-label]="'nav.label' | transloco">
          <ul>
            @for (item of items; track item.path) {
              <li>
                <a
                  [routerLink]="lang.link(item.path)"
                  routerLinkActive="active"
                  ariaCurrentWhenActive="page"
                  (click)="open.set(false)"
                  >{{ item.key | transloco }}</a
                >
              </li>
            }
          </ul>
          <div class="actions">
            <a
              class="lang"
              [href]="switchUrl()"
              [attr.hreflang]="lang.lang() === 'pl' ? 'en' : 'pl'"
              [attr.lang]="lang.lang() === 'pl' ? 'en' : 'pl'"
            >
              {{ 'common.langShort' | transloco
              }}<span class="visually-hidden"> — {{ 'common.lang' | transloco }}</span>
            </a>
            <a
              class="btn btn--sm cart"
              [routerLink]="lang.link('/zamow')"
              (click)="open.set(false)"
            >
              <k-icon name="bag" [size]="18" />
              {{ 'nav.order' | transloco }}
              <span class="count" [class.hidden]="cart.count() === 0" aria-live="polite">{{
                cart.count() || ''
              }}</span>
            </a>
          </div>
        </nav>
      </div>
    </header>
  `,
  styles: `
    .header {
      background: rgb(246 241 231 / 82%);
      backdrop-filter: saturate(1.4) blur(14px);
      -webkit-backdrop-filter: saturate(1.4) blur(14px);
      border-bottom: 1px solid rgb(31 59 45 / 10%);
      position: sticky;
      top: 0;
      z-index: 50;
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: var(--header-h);
      gap: 16px;
    }
    .brand {
      text-decoration: none;
    }
    .burger {
      display: none;
      background: none;
      border: 0;
      color: var(--c-green);
      min-width: 44px;
      min-height: 44px;
      cursor: pointer;
    }
    nav {
      display: flex;
      align-items: center;
      gap: 24px;
    }
    ul {
      display: flex;
      gap: 4px;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    ul a {
      position: relative;
      color: var(--c-ink);
      text-decoration: none;
      font-weight: 500;
      letter-spacing: 0.01em;
      padding: 10px 12px;
    }
    ul a::after {
      content: '';
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: 4px;
      height: 2px;
      border-radius: 2px;
      background: var(--c-terracotta);
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 0.25s ease;
    }
    ul a:hover,
    ul a.active {
      color: var(--c-green);
    }
    ul a:hover::after,
    ul a.active::after {
      transform: scaleX(1);
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .lang {
      font-weight: 700;
      color: var(--c-green);
      text-decoration: none;
      padding: 8px;
    }
    .count {
      background: var(--c-paper);
      color: var(--c-terracotta-700);
      border-radius: 999px;
      min-width: 22px;
      padding: 0 6px;
      font-size: 0.8rem;
      text-align: center;
    }
    .count.hidden {
      display: none;
    }
    @media (max-width: 980px) {
      .burger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      nav {
        display: none;
        position: absolute;
        inset: 100% 0 auto 0;
        background: var(--c-cream);
        flex-direction: column;
        align-items: stretch;
        padding: 16px;
        border-bottom: 1px solid var(--c-line);
        box-shadow: var(--shadow);
      }
      nav.is-open {
        display: flex;
      }
      ul {
        flex-direction: column;
      }
      ul a {
        display: block;
        padding: 12px;
      }
      .actions {
        justify-content: space-between;
      }
    }
  `,
})
export class Header {
  protected readonly lang = inject(LangService);
  protected readonly cart = inject(CartStore);
  private readonly router = inject(Router);
  protected readonly open = signal(false);
  protected readonly items = [
    { path: '/menu', key: 'nav.menu' },
    { path: '/rezerwacja', key: 'nav.reserve' },
    { path: '/vouchery', key: 'nav.vouchers' },
    { path: '/wydarzenia', key: 'nav.events' },
    { path: '/o-nas', key: 'nav.about' },
    { path: '/kontakt', key: 'nav.contact' },
  ];
  private readonly url = signal(this.router.url);
  protected readonly switchUrl = computed(() => {
    this.lang.lang();
    return this.lang.switchUrl(this.url());
  });

  constructor() {
    this.router.events.subscribe(() => this.url.set(this.router.url));
  }
}
