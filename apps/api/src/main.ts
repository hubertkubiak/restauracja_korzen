import { loadConfig } from './config';
import { createLogger } from './logger';
import { buildContext } from './bootstrap';
import { createApp } from './app';
import { closeAllStreams } from './realtime/sse';
import { features } from './features';

const config = loadConfig();
const log = createLogger(config.LOG_LEVEL, !config.isProd);
const ctx = buildContext(config, log);
const { routers, rawRouters, start } = features(ctx);
const app = createApp(ctx, { routers, rawRouters });

const server = app.listen(config.API_PORT, () => {
  log.info(
    {
      port: config.API_PORT,
      content: ctx.content.sourceName,
      demo: config.DEMO_MODE,
      stripeFake: config.STRIPE_FAKE,
    },
    'Korzeń API listening',
  );
});
const stopJobs = start();

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info({ signal }, 'Shutting down');
  stopJobs();
  closeAllStreams();
  server.close(async () => {
    await ctx.db.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
