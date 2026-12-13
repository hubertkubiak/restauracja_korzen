import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { apiOrigin } from '../api-origin';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { API_ORIGIN } from './core/api';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // During SSR the API is called directly (internal network), not through the public proxy.
    { provide: API_ORIGIN, useValue: apiOrigin(process.env['API_INTERNAL_URL']) },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
