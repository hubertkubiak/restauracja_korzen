import { inject } from '@angular/core';
import type { CanActivateChildFn, Routes } from '@angular/router';
import { type Lang, LangService } from './core/i18n/i18n';

const setLang =
  (lang: Lang): CanActivateChildFn =>
  () => {
    inject(LangService).set(lang);
    return true;
  };

const pages: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then((m) => m.HomePage) },
  { path: 'menu', loadComponent: () => import('./pages/menu/menu').then((m) => m.MenuPage) },
  { path: 'zamow', loadComponent: () => import('./pages/order/order').then((m) => m.OrderPage) },
  {
    path: 'zamow/koszyk',
    loadComponent: () => import('./pages/order/cart-page').then((m) => m.CartPage),
  },
  {
    path: 'zamow/status/:publicId',
    loadComponent: () => import('./pages/order/status').then((m) => m.StatusPage),
  },
  {
    path: 'wydarzenia',
    loadComponent: () => import('./pages/events/events').then((m) => m.EventsPage),
  },
  {
    path: 'kontakt',
    loadComponent: () => import('./pages/contact/contact').then((m) => m.ContactPage),
  },
  ...['o-nas', 'regulamin', 'polityka-prywatnosci', 'cookies'].map((slug) => ({
    path: slug,
    data: { slug },
    loadComponent: () => import('./pages/cms-page/cms-page').then((m) => m.CmsPage),
  })),
  { path: '**', loadComponent: () => import('./pages/not-found').then((m) => m.NotFoundPage) },
];

export const routes: Routes = [
  {
    path: '__fake-checkout',
    canActivate: [() => (inject(LangService).set('pl'), true)],
    loadComponent: () => import('./pages/fake-checkout').then((m) => m.FakeCheckoutPage),
  },
  { path: 'en', canActivateChild: [setLang('en')], children: pages },
  { path: '', canActivateChild: [setLang('pl')], children: pages },
];
