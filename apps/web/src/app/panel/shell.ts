import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon, type IconName, Logo } from '@korzen/ui';
import type { StaffRole } from '@korzen/contracts';
import { Seo } from '../core/seo';
import { PanelAuth } from './auth';

const NAV: { path: string; label: string; icon: IconName; roles: StaffRole[] }[] = [
  { path: '/panel/kuchnia', label: 'Kuchnia', icon: 'flame', roles: ['kitchen', 'manager'] },
  { path: '/panel/rezerwacje', label: 'Rezerwacje', icon: 'calendar', roles: ['floor', 'manager'] },
  { path: '/panel/vouchery', label: 'Vouchery', icon: 'gift', roles: ['floor', 'manager'] },
  { path: '/panel/kody', label: 'Kody promocyjne', icon: 'sparkles', roles: ['manager'] },
  { path: '/panel/eventy', label: 'Zapytania', icon: 'mail', roles: ['manager'] },
  { path: '/panel/raporty', label: 'Raporty', icon: 'chart', roles: ['manager'] },
];

const ROLE_LABEL: Record<StaffRole, string> = {
  owner: 'Właściciel',
  manager: 'Manager',
  kitchen: 'Kuchnia',
  floor: 'Sala',
};

@Component({
  selector: 'k-panel-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo],
  template: `
    <div class="panel">
      <header class="top no-print">
        <a routerLink="/" class="brand" aria-label="Strona restauracji"
          ><k-logo color="#F6F1E7"
        /></a>
        <nav aria-label="Panel">
          @for (item of nav(); track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active" ariaCurrentWhenActive="page"
              ><k-icon [name]="item.icon" [size]="18" />{{ item.label }}</a
            >
          }
        </nav>
        <div class="user">
          <span>{{ auth.me()?.email }} · {{ roleLabel() }}</span>
          <button type="button" class="btn btn--sm btn--light" (click)="logout()">
            <k-icon name="logout" [size]="16" />Wyloguj
          </button>
        </div>
      </header>
      <main id="main" class="content"><router-outlet /></main>
    </div>
  `,
  styles: `
    .panel {
      min-height: 100vh;
      background: #efe9dc;
    }
    .top {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      background: var(--c-green);
      color: var(--c-cream);
      padding: 8px 16px;
      position: sticky;
      top: 0;
      z-index: 30;
    }
    nav {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      flex: 1;
    }
    nav a {
      color: var(--c-cream);
      text-decoration: none;
      display: inline-flex;
      gap: 6px;
      align-items: center;
      padding: 10px 12px;
      border-radius: 10px;
      font-weight: 600;
      min-height: 44px;
    }
    nav a.active,
    nav a:hover {
      background: rgb(255 255 255 / 14%);
      color: #fff;
    }
    .user {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 0.85rem;
    }
    .content {
      padding: 16px;
    }
  `,
})
export class PanelShell {
  protected readonly auth = inject(PanelAuth);
  private readonly router = inject(Router);
  protected readonly nav = computed(() => NAV.filter((n) => this.auth.can(...n.roles)));
  protected readonly roleLabel = computed(() => {
    const r = this.auth.me()?.role;
    return r ? ROLE_LABEL[r] : '';
  });

  constructor() {
    inject(Seo).set({ title: 'Panel obsługi', noindex: true });
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/panel/logowanie');
  }
}
