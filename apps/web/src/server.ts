import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { apiOrigin } from './api-origin';

const browserDistFolder = join(import.meta.dirname, '../browser');
const API = apiOrigin(process.env['API_INTERNAL_URL']);
const SITE = process.env['PUBLIC_WEB_URL'] || 'https://korzen.example';

const app = express();
// Angular only renders requests for known hosts (SSRF protection): the public domain is added to the
// ones from angular.json. NG_ALLOWED_HOSTS (comma-separated) overrides it, e.g. for several domains.
const angularApp = new AngularNodeAppEngine(
  process.env['NG_ALLOWED_HOSTS'] ? {} : { allowedHosts: [new URL(SITE).hostname] },
);
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers (the CSP for scripts is generated at build time — angular.json security.autoCsp).
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(self), geolocation=(), microphone=()',
    ...(process.env['NODE_ENV'] === 'production'
      ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }
      : {}),
  });
  next();
});

// Behind a CDN + load balancer (Render) the last X-Forwarded-For entry is the platform's own proxy,
// so every visitor would share the API rate limits. CLIENT_IP_HEADER names a header set by the edge.
// Enable it only where the edge overwrites that header — otherwise clients could spoof their IP.
const CLIENT_IP_HEADER = process.env['CLIENT_IP_HEADER']?.toLowerCase();

// Same-origin API: cookies (demo_sid, staff session) work without CORS. SSE streams pass through.
app.use(
  '/api',
  createProxyMiddleware({
    target: `${API}/api`,
    changeOrigin: false,
    xfwd: true,
    proxyTimeout: 0,
    timeout: 0,
    on: {
      proxyReq: (proxyReq, req) => {
        const ip = CLIENT_IP_HEADER && req.headers[CLIENT_IP_HEADER];
        if (typeof ip === 'string' && isIP(ip)) proxyReq.setHeader('X-Forwarded-For', ip);
      },
    },
  }),
);

app.get('/runtime-config.json', (_req, res) => {
  res
    .set('Cache-Control', 'public, max-age=300')
    .json({ analyticsUrl: process.env['ANALYTICS_URL'] || null });
});

app.get('/robots.txt', (_req, res) => {
  res
    .type('text/plain')
    .send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /panel',
        'Disallow: /zamow/koszyk',
        'Disallow: /zamow/status',
        'Disallow: /demo/skrzynka',
        'Disallow: /en/zamow/koszyk',
        'Disallow: /en/zamow/status',
        'Disallow: /en/demo/skrzynka',
        'Disallow: /__fake-checkout',
        `Sitemap: ${SITE}/sitemap.xml`,
        '',
      ].join('\n'),
    );
});

const STATIC_PATHS = [
  '/',
  '/menu',
  '/zamow',
  '/rezerwacja',
  '/vouchery',
  '/vouchery/sprawdz',
  '/wydarzenia',
  '/kontakt',
  '/o-nas',
  '/regulamin',
  '/polityka-prywatnosci',
  '/cookies',
  '/demo',
];

app.get('/sitemap.xml', (_req, res) => {
  const urls = STATIC_PATHS.map((p) => {
    const pl = `${SITE}${p === '/' ? '' : p}`;
    const en = `${SITE}/en${p === '/' ? '' : p}`;
    const alt = `<xhtml:link rel="alternate" hreflang="pl" href="${pl || SITE}"/><xhtml:link rel="alternate" hreflang="en" href="${en}"/>`;
    return `<url><loc>${pl || SITE}</loc>${alt}</url><url><loc>${en}</loc>${alt}</url>`;
  }).join('');
  res
    .type('application/xml')
    .set('Cache-Control', 'public, max-age=3600')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`,
    );
});

app.use(express.static(browserDistFolder, { maxAge: '1y', index: false, redirect: false }));

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) throw error;
    console.warn(`Korzeń web (SSR) listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
