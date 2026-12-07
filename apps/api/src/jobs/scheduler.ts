import cron from 'node-cron';
import type { AppContext } from '../context';

export interface JobDef {
  name: string;
  /** cron expression (6 fields = with seconds), evaluated in Europe/Warsaw */
  schedule: string;
  run: (ctx: AppContext) => Promise<unknown>;
}

function lockKey(name: string): number {
  let h = 0;
  for (const ch of name) h = (Math.imul(31, h) + ch.charCodeAt(0)) | 0;
  return h;
}

/**
 * Runs a job only if this process wins a Postgres advisory lock — safe even if a second API
 * instance is started by accident. The lock lives as long as the wrapping transaction.
 */
export async function runLocked(ctx: AppContext, job: JobDef): Promise<boolean> {
  return ctx.db.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<
        { locked: boolean }[]
      >`SELECT pg_try_advisory_xact_lock(${lockKey(job.name)}) AS locked`;
      if (!rows[0]?.locked) return false;
      await job.run(ctx);
      return true;
    },
    { timeout: 5 * 60_000, maxWait: 10_000 },
  );
}

export function startScheduler(ctx: AppContext, jobs: JobDef[]): () => void {
  const running = new Set<string>();
  const tasks = jobs.map((job) =>
    cron.schedule(
      job.schedule,
      async () => {
        if (running.has(job.name)) return; // never overlap the same job
        running.add(job.name);
        try {
          await runLocked(ctx, job);
        } catch (err) {
          ctx.log.error({ err, job: job.name }, 'Job failed');
        } finally {
          running.delete(job.name);
        }
      },
      { timezone: 'Europe/Warsaw', name: job.name },
    ),
  );
  ctx.log.info({ jobs: jobs.map((j) => j.name) }, 'Scheduler started');
  return () => tasks.forEach((t) => void t.stop());
}
