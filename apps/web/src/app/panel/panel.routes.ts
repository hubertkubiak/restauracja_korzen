import { inject } from '@angular/core';
import { Router, type Routes } from '@angular/router';
import { PanelAuth, roleGuard, staffGuard } from './auth';

/** Lazy, client-only staff panel (no SSR, noindex). Roles are enforced by the API; guards only route. */
export const panelRoutes: Routes = [
  { path: 'logowanie', loadComponent: () => import('./login').then((m) => m.PanelLogin) },
  {
    path: '',
    canActivate: [staffGuard],
    loadComponent: () => import('./shell').then((m) => m.PanelShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        // Redirects run before guards (staffGuard hasn't loaded the session yet), so load it here.
        redirectTo: async () => {
          const auth = inject(PanelAuth);
          const router = inject(Router);
          const me = await auth.load();
          return router.parseUrl(me ? auth.homeFor(me.role) : '/panel/logowanie');
        },
      },
      {
        path: 'rezerwacje',
        canActivate: [roleGuard('floor', 'manager')],
        loadComponent: () => import('./reservations').then((m) => m.PanelReservations),
      },
      {
        path: 'vouchery',
        canActivate: [roleGuard('floor', 'manager')],
        loadComponent: () => import('./vouchers').then((m) => m.PanelVouchers),
      },
      {
        path: 'kody',
        canActivate: [roleGuard('manager')],
        loadComponent: () => import('./promo').then((m) => m.PanelPromo),
      },
      {
        path: 'eventy',
        canActivate: [roleGuard('manager')],
        loadComponent: () => import('./inquiries').then((m) => m.PanelInquiries),
      },
      {
        path: 'raporty',
        canActivate: [roleGuard('manager')],
        loadComponent: () => import('./reports').then((m) => m.PanelReports),
      },
      {
        path: 'kuchnia',
        canActivate: [roleGuard('kitchen', 'manager')],
        loadComponent: () => import('./kitchen/kitchen').then((m) => m.KitchenBoard),
      },
    ],
  },
];
