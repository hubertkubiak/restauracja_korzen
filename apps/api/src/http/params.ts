import type { Request } from 'express';

/** Express 5 types route params as `string | string[]`; our routes only use simple segments. */
export function pid(req: Request, name = 'id'): string {
  const v = req.params[name];
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}
