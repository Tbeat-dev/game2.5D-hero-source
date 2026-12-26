export const enum AudioDecodePriority {
  PLAYER_CORE = 0,
  PLAYER_VOICE = 1,
  OTHER_SFX = 2,
  OTHER_VOICE = 3,
}

export interface AudioDecodeItem {
  url: string;
  priority: AudioDecodePriority;
  seq: number;
}

export interface AudioDecodeQueueStats {
  pending: number;
  enqueuedTotal: number;
  dequeuedTotal: number;
  byPriority: Record<AudioDecodePriority, number>;
}

/**
 * Deduplicated priority queue for match-scoped Web Audio decoding.
 * Ensures player core SFX always decode before voices and distant/other heroes,
 * preventing decode bursts on first user interaction or skill cast.
 */
export class AudioDecodeQueue {
  private readonly items: AudioDecodeItem[] = [];
  private readonly indexByUrl = new Map<string, AudioDecodeItem>();
  private nextSeq = 0;
  private enqueuedTotal = 0;
  private dequeuedTotal = 0;

  public size(): number {
    return this.items.length;
  }

  public has(url: string): boolean {
    return this.indexByUrl.has(url);
  }

  public clear(): void {
    this.items.length = 0;
    this.indexByUrl.clear();
  }

  public enqueue(url: string | null | undefined, priority: AudioDecodePriority): boolean {
    if (!url || typeof url !== 'string') return false;
    const existing = this.indexByUrl.get(url);
    if (existing) {
      if (priority < existing.priority) {
        existing.priority = priority;
        this.sortItems();
        return true;
      }
      return false;
    }

    const item: AudioDecodeItem = {
      url,
      priority,
      seq: this.nextSeq++,
    };
    this.items.push(item);
    this.indexByUrl.set(url, item);
    this.enqueuedTotal++;
    this.sortItems();
    return true;
  }

  public enqueueBatch(
    urls: readonly (string | null | undefined)[],
    priority: AudioDecodePriority
  ): number {
    let added = 0;
    for (let i = 0; i < urls.length; i++) {
      if (this.enqueue(urls[i], priority)) {
        added++;
      }
    }
    return added;
  }

  public takeNext(maxItems = 1): AudioDecodeItem[] {
    const count = Math.max(0, Math.min(this.items.length, Math.floor(maxItems)));
    if (count === 0) return [];
    const batch = this.items.splice(0, count);
    for (let i = 0; i < batch.length; i++) {
      this.indexByUrl.delete(batch[i].url);
    }
    this.dequeuedTotal += batch.length;
    return batch;
  }

  public getStats(): AudioDecodeQueueStats {
    const byPriority: Record<AudioDecodePriority, number> = {
      [AudioDecodePriority.PLAYER_CORE]: 0,
      [AudioDecodePriority.PLAYER_VOICE]: 0,
      [AudioDecodePriority.OTHER_SFX]: 0,
      [AudioDecodePriority.OTHER_VOICE]: 0,
    };
    for (let i = 0; i < this.items.length; i++) {
      byPriority[this.items[i].priority]++;
    }
    return {
      pending: this.items.length,
      enqueuedTotal: this.enqueuedTotal,
      dequeuedTotal: this.dequeuedTotal,
      byPriority,
    };
  }

  private sortItems(): void {
    this.items.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.seq - b.seq;
    });
  }
}
