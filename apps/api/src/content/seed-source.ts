import type { ContentBundle, ContentSource } from './content-source';
import { seedContent } from './seed';

/**
 * In-process content used when Strapi is not configured (no STRAPI_READ_TOKEN) — e.g. CI, E2E and
 * quick local starts. Availability changes are kept in memory.
 */
export class SeedContentSource implements ContentSource {
  readonly name = 'seed';
  private readonly overrides = new Map<string, 'visible' | 'unavailable'>();

  constructor(private readonly clock: () => Date = () => new Date()) {}

  async load(): Promise<ContentBundle> {
    const bundle = seedContent(this.clock());
    bundle.menu.items = bundle.menu.items.map((i) => {
      const status = this.overrides.get(i.id);
      return status ? { ...i, status } : i;
    });
    return bundle;
  }

  async setItemStatus(itemId: string, status: 'visible' | 'unavailable'): Promise<void> {
    this.overrides.set(itemId, status);
  }

  resetOverrides(): void {
    this.overrides.clear();
  }
}
