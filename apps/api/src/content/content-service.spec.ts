import { describe, expect, it, vi } from 'vitest';
import { ContentService } from './content-service';
import { SeedContentSource } from './seed-source';
import { createLogger } from '../logger';

describe('ContentService cache', () => {
  const log = createLogger('silent', false);

  it('caches for 60 s and reloads after TTL or invalidation', async () => {
    let now = 0;
    const source = new SeedContentSource();
    const load = vi.spyOn(source, 'load');
    const svc = new ContentService(source, log, 60_000, () => now);
    await svc.get();
    await svc.get();
    expect(load).toHaveBeenCalledTimes(1);
    now = 60_001;
    await svc.get();
    expect(load).toHaveBeenCalledTimes(2);
    svc.invalidate();
    await svc.get();
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('serves stale content when the source fails', async () => {
    let now = 0;
    const source = new SeedContentSource();
    const svc = new ContentService(source, log, 1000, () => now);
    const first = await svc.get();
    vi.spyOn(source, 'load').mockRejectedValue(new Error('down'));
    now = 5000;
    expect(await svc.get()).toBe(first);
  });

  it('propagates availability changes', async () => {
    const svc = new ContentService(new SeedContentSource(), log);
    await svc.setItemStatus('burger-korzen', 'unavailable');
    const item = (await svc.get()).menu.items.find((i) => i.id === 'burger-korzen');
    expect(item?.status).toBe('unavailable');
  });
});
