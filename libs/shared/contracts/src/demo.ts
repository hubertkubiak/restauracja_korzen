import { z } from 'zod';

export const DemoMessageSchema = z.object({
  id: z.string(),
  channel: z.enum(['email', 'sms']),
  to: z.string(),
  subject: z.string().nullable(),
  bodyHtml: z.string().nullable(),
  bodyText: z.string(),
  attachmentName: z.string().nullable(),
  createdAt: z.string(),
});
export type DemoMessage = z.infer<typeof DemoMessageSchema>;

export const DemoInfoSchema = z.object({
  demoMode: z.boolean(),
  stripeFake: z.boolean(),
  staffPassword: z.string().nullable(),
  staffAccounts: z.array(z.object({ email: z.string(), role: z.string() })),
  testVouchers: z.array(z.object({ code: z.string(), balance: z.number() })),
  turnstileSiteKey: z.string().nullable(),
  authorName: z.string().nullable(),
  authorUrl: z.string().nullable(),
});
export type DemoInfo = z.infer<typeof DemoInfoSchema>;
