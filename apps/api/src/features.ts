import type { Router } from 'express';
import type { AppContext } from './context';
import type { Limiters } from './http/rate-limit';

export interface Features {
  routers: ((ctx: AppContext, limiters: Limiters) => Router)[];
  rawRouters: ((ctx: AppContext) => Router)[];
  /** starts background jobs; returns a stop function */
  start: () => () => void;
}

/** Registry of feature modules (wired in one place for main.ts and tests). */
export function features(_ctx: AppContext): Features {
  return { routers: [], rawRouters: [], start: () => () => undefined };
}
