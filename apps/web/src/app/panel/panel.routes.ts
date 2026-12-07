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
        redirectTo: () => {
          const auth = inject(PanelAuth);
          return inject(Router).parseUrl(auth.homeFor(auth.me()!.role));
        },
      },
      {
        path: 'kuchnia',
        canActivate: [roleGuard('kitchen', 'manager')],
        loadComponent: () => import('./kitchen/kitchen').then((m) => m.KitchenBoard),
      },
    ],
  },
];
