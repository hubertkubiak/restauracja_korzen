import { RenderMode, type ServerRoute } from '@angular/ssr';

/** Client-only: personal / dynamic pages and the staff panel (no SEO value, uses cookies). */
const clientOnly = [
  'panel',
  'panel/**',
  '__fake-checkout',
  'zamow/koszyk',
  'zamow/status/:publicId',
  'demo/skrzynka',
  'rezerwacja/anuluj/:token',
];

export const serverRoutes: ServerRoute[] = [
  ...clientOnly.flatMap((path): ServerRoute[] => [
    { path, renderMode: RenderMode.Client },
    ...(path.startsWith('panel') || path.startsWith('__')
      ? []
      : [{ path: `en/${path}`, renderMode: RenderMode.Client } satisfies ServerRoute]),
  ]),
  // Public pages: SSR on every request (content comes from the CMS), cached at the edge for 60 s.
  {
    path: '**',
    renderMode: RenderMode.Server,
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' },
  },
];
