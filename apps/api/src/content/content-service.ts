import type { Logger } from '../logger';
import type { ContentBundle, ContentSource } from './content-source';

/**
 * In-memory cache (TTL 60 s) in front of the CMS. A CMS webhook invalidates it immediately.
 * When the CMS is down, the last good snapshot is served (stale-if-error).
 */
export class ContentService {
  private cache: { bundle: ContentBundle; loadedAt: number } | null = null;
  private inflight: Promise<ContentBundle> | null = null;

  constructor(
    private readonly source: ContentSource,
    private readonly log: Logger,
    private readonly ttlMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  get sourceName(): string {
    return this.source.name;
  }

  async get(): Promise<ContentBundle> {
    if (this.cache && this.now() - this.cache.loadedAt < this.ttlMs) return this.cache.bundle;
    if (this.inflight) return this.inflight;
    this.inflight = this.source
      .load()
      .then((bundle) => {
        this.cache = { bundle, loadedAt: this.now() };
        return bundle;
      })
      .catch((err: unknown) => {
        if (this.cache) {
          this.log.warn({ err }, 'CMS unavailable — serving stale content');
          return this.cache.bundle;
        }
        throw err;
      })
      .finally(() => {
        this.inflight = null;
      });
    return this.inflight;
  }

  invalidate(): void {
    this.cache = null;
  }

  async setItemStatus(itemId: string, status: 'visible' | 'unavailable'): Promise<void> {
    await this.source.setItemStatus(itemId, status);
    this.invalidate();
  }
}
