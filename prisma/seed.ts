// `pnpm setup` / `prisma db seed`: demo staff, promo codes, test vouchers and order history.
import 'dotenv/config';
import { loadConfig } from '../apps/api/src/config';
import { createLogger } from '../apps/api/src/logger';
import { buildContext } from '../apps/api/src/bootstrap';
import { resetDemo, seedDemoData } from '../apps/api/src/demo/seed-data';
import { ensureDemoStaff } from '../apps/api/src/admin/auth';

const config = loadConfig();
const log = createLogger('info', false);
const ctx = buildContext(config, log);

try {
  if (config.DEMO_MODE) await resetDemo(ctx);
  else if ((await ctx.db.order.count()) === 0) await seedDemoData(ctx);
  else await ensureDemoStaff(ctx);
  log.info('Seed finished');
} finally {
  await ctx.db.$disconnect();
}
