import type { z } from 'zod';

/** Parses with Zod; ZodError is turned into a 400 by the error handler. */
export function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  return schema.parse(value);
}
