/**
 * Internal API origin used by SSR and the `/api` proxy. Some hosts (Render Blueprints) can only
 * inject a bare `host:port`, so the scheme is optional.
 */
export function apiOrigin(value: string | undefined): string {
  if (!value) return 'http://localhost:3000';
  return /^https?:\/\//.test(value) ? value : `http://${value}`;
}
