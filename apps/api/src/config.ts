import { z } from 'zod';

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().default(3000),
  PUBLIC_WEB_URL: z.string().default('http://localhost:4200'),
  PUBLIC_API_URL: z.string().default('http://localhost:3000'),
  DEMO_MODE: bool,
  DEMO_AUTO_KITCHEN: bool,
  DEMO_ALWAYS_OPEN: bool,
  DEMO_STAFF_PASSWORD: z.string().default(''),
  DATABASE_URL: z.string().min(1),
  STRAPI_URL: z.string().default('http://localhost:1337'),
  STRAPI_READ_TOKEN: z.string().default(''),
  STRAPI_AVAILABILITY_TOKEN: z.string().default(''),
  STRAPI_WEBHOOK_SECRET: z.string().default(''),
  STRIPE_SECRET_KEY: z.string().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().default(''),
  STRIPE_FAKE: bool,
  SESSION_SECRET: z.string().min(8),
  VOUCHER_PEPPER: z.string().min(8),
  TURNSTILE_SECRET_KEY: z.string().default(''),
  TURNSTILE_SITE_KEY: z.string().default(''),
  MAIL_TRANSPORT: z.enum(['demo-outbox', 'smtp', 'resend']).default('demo-outbox'),
  SMTP_URL: z.string().default('smtp://localhost:1025'),
  RESEND_API_KEY: z.string().default(''),
  MAIL_FROM: z.string().default('Korzeń <zamowienia@korzen.example>'),
  SENTRY_DSN: z.string().default(''),
  AUTHOR_NAME: z.string().default(''),
  AUTHOR_URL: z.string().default(''),
  JOBS_ENABLED: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),
  LOG_LEVEL: z.string().default('info'),
  /** E2E only — never enable on a public instance */
  RATE_LIMIT_DISABLED: bool,
});

export type Config = z.infer<typeof EnvSchema> & {
  isProd: boolean;
  isTest: boolean;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const c = parsed.data;
  // Stripe without a real key falls back to the fake gateway so the demo always works.
  const stripeFake = c.STRIPE_FAKE || !/^sk_(test|live)_.{8,}/.test(c.STRIPE_SECRET_KEY);
  return {
    ...c,
    STRIPE_FAKE: stripeFake,
    isProd: c.NODE_ENV === 'production',
    isTest: c.NODE_ENV === 'test',
  };
}
