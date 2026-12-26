import { getAllTankSoundUrls, getTankCatalog, TANK_CATALOG } from '../catalog/tanks/catalog';
import { getHeroSpec, PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import { getAllHeroVoiceUrls } from '../catalog/voiceCatalog';
import { ZORO_ANIMATIONS, ZORO_SKINS } from '../catalog/zoroCatalog';
import { getAllExtraAtlasFxUrls } from '../render3d/atlasFx';
import { getAllSakugaAtlasUrls } from '../render3d/sakugaVfx';
import {
  collectHeroIconUrls,
  collectHeroSkillVfxUrls,
  collectPresentHeroIds,
  HERO_SPECIAL_VFX_URLS,
} from './heroVfxManifest';
import {
  getAllTankSpriteUrls,
  getTankSpriteFrameUrl,
  TANK_SPRITE_CONFIG,
  type TankSpriteHeroId,
} from './tankSpriteCatalog';
import type { GameMode, HeroId, ZoroSkinId } from './types';

export interface AssetLoadProgress {
  loaded: number;
  total: number;
  percent: number;
  failedCount: number;
  stageLabel: string;
  lastUrl?: string;
}

export interface DisposableAsset {
  close?: () => void;
  dispose?: () => void;
}

export interface AssetLoaderStats {
  totalRequests: number;
  cacheHits: number;
  networkLoads: number;
  retries: number;
  failures: number;
  cachedCount: number;
  activeCount: number;
  peakConcurrency: number;
}

export interface AssetLoaderOptions {
  maxConcurrency?: number;
  timeoutMs?: number;
  maxRetries?: number;
  fetcher?: (url: string, signal?: AbortSignal) => Promise<DisposableAsset | null>;
}

export interface LoadBatchOptions {
  stageLabel?: string;
  onProgress?: (progress: AssetLoadProgress) => void;
  signal?: AbortSignal;
}

const DIRS_8 = [
  'south',
  'south-east',
  'east',
  'north-east',
  'north',
  'north-west',
  'west',
  'south-west',
] as const;

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  if (timeoutMs <= 0) return promise;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout after ${timeoutMs}ms loading ${label}`));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function defaultBrowserFetchAsset(
  url: string,
  signal?: AbortSignal
): Promise<DisposableAsset | null> {
  if (typeof window === 'undefined') {
    return null;
  }

  // Prefer fetch + createImageBitmap for off-main-thread decoding and disposable memory
  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
    try {
      const res = await fetch(url, { signal, credentials: 'same-origin' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      const blob = await res.blob();
      const bitmap = await createImageBitmap(blob);
      return bitmap as unknown as DisposableAsset;
    } catch (err) {
      if (signal?.aborted) throw err;
      // Fall through to HTMLImageElement fallback below
    }
  }

  // Fallback to HTMLImageElement
  return await new Promise<DisposableAsset | null>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    const onAbort = () => {
      img.onload = null;
      img.onerror = null;
      img.src = '';
      reject(new Error(`Aborted loading ${url}`));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    img.onload = () => {
      signal?.removeEventListener('abort', onAbort);
      resolve({
        dispose: () => {
          img.src = '';
        },
      });
    };
    img.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Failed to decode image ${url}`));
    };
    img.src = url;
  });
}

/**
 * Tiered, deduplicating AssetLoader with concurrency control, timeout,
 * 1 automatic retry, ImageBitmap decoding, and explicit disposal.
 */
export class AssetLoader {
  private readonly maxConcurrency: number;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetcher: (url: string, signal?: AbortSignal) => Promise<DisposableAsset | null>;

  private readonly cache = new Map<string, Promise<DisposableAsset | null>>();
  private readonly resolvedAssets = new Map<string, DisposableAsset>();

  private activeCount = 0;
  private peakConcurrency = 0;
  private totalRequests = 0;
  private cacheHits = 0;
  private networkLoads = 0;
  private retries = 0;
  private failures = 0;
  private readonly queue: Array<() => void> = [];

  constructor(options: AssetLoaderOptions = {}) {
    this.maxConcurrency = Math.max(1, Math.min(8, Math.round(options.maxConcurrency ?? 5)));
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.maxRetries = Math.max(0, Math.min(3, options.maxRetries ?? 1));
    this.fetcher = options.fetcher ?? defaultBrowserFetchAsset;
  }

  private acquireSlot(): Promise<void> {
    if (this.activeCount < this.maxConcurrency) {
      this.activeCount += 1;
      if (this.activeCount > this.peakConcurrency) {
        this.peakConcurrency = this.activeCount;
      }
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.activeCount += 1;
        if (this.activeCount > this.peakConcurrency) {
          this.peakConcurrency = this.activeCount;
        }
        resolve();
      });
    });
  }

  private releaseSlot(): void {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const next = this.queue.shift();
    if (next) next();
  }

  /**
   * Load a single asset URL with Map deduplication, concurrency cap, timeout, and retry.
   */
  public load(url: string, signal?: AbortSignal): Promise<DisposableAsset | null> {
    this.totalRequests += 1;
    const existing = this.cache.get(url);
    if (existing) {
      this.cacheHits += 1;
      return existing;
    }

    const taskPromise = (async (): Promise<DisposableAsset | null> => {
      await this.acquireSlot();
      try {
        let attempt = 0;
        let lastErr: unknown = null;
        while (attempt <= this.maxRetries) {
          if (signal?.aborted) {
            throw new Error(`Aborted ${url}`);
          }
          try {
            if (attempt > 0) {
              this.retries += 1;
            }
            this.networkLoads += 1;
            const asset = await withTimeout(
              this.fetcher(url, signal),
              this.timeoutMs,
              url
            );
            if (asset) {
              this.resolvedAssets.set(url, asset);
            }
            return asset;
          } catch (err) {
            lastErr = err;
            attempt += 1;
            if (signal?.aborted || attempt > this.maxRetries) {
              break;
            }
          }
        }
        this.failures += 1;
        // Remove failed entry from cache so a subsequent explicit retry can try again
        this.cache.delete(url);
        throw lastErr ?? new Error(`Failed loading ${url}`);
      } finally {
        this.releaseSlot();
      }
    })();

    this.cache.set(url, taskPromise);
    return taskPromise;
  }

  /**
   * Load a deduplicated list of asset URLs concurrently (respecting maxConcurrency)
   * and report real progress %. Never hangs on single asset errors.
   */
  public async loadBatch(
    urls: readonly string[],
    options: LoadBatchOptions = {}
  ): Promise<{ loaded: number; total: number; failedUrls: string[] }> {
    const uniqueUrls = Array.from(new Set(urls.filter((u) => typeof u === 'string' && u.length > 0)));
    const total = uniqueUrls.length;
    const stageLabel = options.stageLabel ?? 'Đang nạp tài nguyên...';
    if (total === 0) {
      options.onProgress?.({
        loaded: 0,
        total: 0,
        percent: 100,
        failedCount: 0,
        stageLabel,
      });
      return { loaded: 0, total: 0, failedUrls: [] };
    }

    let loaded = 0;
    const failedUrls: string[] = [];

    options.onProgress?.({
      loaded: 0,
      total,
      percent: 0,
      failedCount: 0,
      stageLabel,
    });

    await Promise.all(
      uniqueUrls.map(async (url) => {
        if (options.signal?.aborted) return;
        try {
          await this.load(url, options.signal);
        } catch {
          failedUrls.push(url);
        } finally {
          loaded += 1;
          options.onProgress?.({
            loaded,
            total,
            percent: Math.min(100, Math.round((loaded / total) * 100)),
            failedCount: failedUrls.length,
            stageLabel,
            lastUrl: url,
          });
        }
      })
    );

    return { loaded, total, failedUrls };
  }

  public has(url: string): boolean {
    return this.cache.has(url);
  }

  public getStats(): AssetLoaderStats {
    return {
      totalRequests: this.totalRequests,
      cacheHits: this.cacheHits,
      networkLoads: this.networkLoads,
      retries: this.retries,
      failures: this.failures,
      cachedCount: this.cache.size,
      activeCount: this.activeCount,
      peakConcurrency: this.peakConcurrency,
    };
  }

  public disposeUrl(url: string): void {
    const asset = this.resolvedAssets.get(url);
    if (asset) {
      try {
        asset.close?.();
        asset.dispose?.();
      } catch {
        // Ignore disposal errors
      }
      this.resolvedAssets.delete(url);
    }
    this.cache.delete(url);
  }

  public disposeUrls(urls: readonly string[]): void {
    for (const url of urls) {
      this.disposeUrl(url);
    }
  }

  public dispose(): void {
    for (const asset of this.resolvedAssets.values()) {
      try {
        asset.close?.();
        asset.dispose?.();
      } catch {
        // Ignore disposal errors
      }
    }
    this.resolvedAssets.clear();
    this.cache.clear();
    this.queue.length = 0;
  }
}

/**
 * TIER A (Boot): Only tiny hero avatars (<= 64px) and essential lobby key art.
 */
export function collectTierABootUrls(): string[] {
  const urls: string[] = [];
  for (const id of PLAYABLE_HERO_ORDER) {
    const spec = getHeroSpec(id);
    if (spec.avatarUrl) urls.push(spec.avatarUrl);
  }
  urls.push('/ui/celestial/lobby/bg.jpg');
  return Array.from(new Set(urls));
}

/**
 * Collects all hero avatars and Q/E/R skill icons so in-game HUD buttons render immediately.
 */
export function collectAllHeroSkillIconUrls(): string[] {
  const urls: string[] = [];
  for (const id of PLAYABLE_HERO_ORDER) {
    const spec = getHeroSpec(id);
    if (spec.avatarUrl) urls.push(spec.avatarUrl);
    if (spec.passiveIconUrl) urls.push(spec.passiveIconUrl);
    if (spec.skills.q.iconUrl) urls.push(spec.skills.q.iconUrl);
    if (spec.skills.e.iconUrl) urls.push(spec.skills.e.iconUrl);
    if (spec.skills.r.iconUrl) urls.push(spec.skills.r.iconUrl);
  }
  return Array.from(new Set(urls));
}

/**
 * TIER B (Selected Hero Only): Directional idle frames, active bullets, and skill VFX atlases.
 * NEVER pulls sprites from unrelated heroes.
 */
export function collectTierBHeroUrls(heroId: HeroId, zoroSkin?: ZoroSkinId): string[] {
  const urls: string[] = [];

  if (heroId === 'zoro') {
    for (const dir of DIRS_8) {
      urls.push(`/heroes/zoro/sprites/idle/${dir}/frame_000.png`);
    }
  } else if (heroId in TANK_SPRITE_CONFIG) {
    for (const dir of DIRS_8) {
      urls.push(getTankSpriteFrameUrl(heroId as TankSpriteHeroId, 'idle', dir, 0));
    }
  }

  urls.push(...collectHeroSkillVfxUrls(heroId, zoroSkin));

  // Fallback guard for apocalypse catalog mapping if ever absent
  const entry = getTankCatalog(heroId) ?? (heroId === 'apocalypse' ? TANK_CATALOG['10000072'] : null);
  if (entry?.basicBullet?.url) {
    urls.push(entry.basicBullet.url);
  }

  return Array.from(new Set(urls));
}

export interface MatchAssetRequest {
  heroId: HeroId;
  zoroSkin?: ZoroSkinId;
  mode: GameMode;
  botHeroId?: HeroId;
  extraHeroIds?: readonly HeroId[];
}

/**
 * Combines Tier B URLs (including ALL hero VFX) for every hero present in the current match.
 */
export function collectMatchAssetUrls(req: MatchAssetRequest): string[] {
  const heroIds = collectPresentHeroIds(req);
  const urls: string[] = [];
  for (const id of heroIds) {
    urls.push(...collectTierBHeroUrls(id, id === 'zoro' ? req.zoroSkin : undefined));
  }
  return Array.from(new Set(urls));
}

/**
 * Collects avatar + passive + Q/E/R skill icons for every hero present in the current match.
 */
export function collectMatchSkillIconUrls(req: MatchAssetRequest): string[] {
  const heroIds = collectPresentHeroIds(req);
  const urls: string[] = [];
  for (const id of heroIds) {
    urls.push(...collectHeroIconUrls(id));
  }
  return Array.from(new Set(urls));
}

/**
 * UI backgrounds kept for loading screen and 1v1 Pre-Match VS screen only.
 */
export const CELESTIAL_UI_KEY_ART_URLS: readonly string[] = [
  '/ui/celestial/loading/bg.jpg',
  '/ui/celestial/vs/bg.jpg',
  '/ui/celestial/vs/ally_sample.jpg',
  '/ui/celestial/vs/enemy_sample.jpg',
];

export function collectAllUiAndIconUrls(): string[] {
  return Array.from(new Set([...collectAllHeroSkillIconUrls(), ...CELESTIAL_UI_KEY_ART_URLS]));
}

export function collectAllAudioUrls(): string[] {
  return Array.from(
    new Set([
      '/audio/shared/deadtank2.mp3',
      ...getAllTankSoundUrls(),
      ...getAllHeroVoiceUrls(),
    ].filter((u): u is string => typeof u === 'string' && u.length > 0))
  );
}

export function collectAllVfxAndBulletUrls(): string[] {
  const urls: string[] = [];
  for (const skin of Object.values(ZORO_SKINS)) {
    if (skin.bullet1Url) urls.push(skin.bullet1Url);
    if (skin.bullet2Url) urls.push(skin.bullet2Url);
    if (skin.bullet3Url) urls.push(skin.bullet3Url);
  }
  for (const anim of Object.values(ZORO_ANIMATIONS)) {
    if (anim.atlasUrl) urls.push(anim.atlasUrl);
  }
  for (const entry of Object.values(TANK_CATALOG)) {
    if (entry.basicBullet?.url) urls.push(entry.basicBullet.url);
    for (const sb of Object.values(entry.skillBullets)) {
      if (sb?.url) urls.push(sb.url);
    }
    for (const anim of Object.values(entry.animations)) {
      if (anim.atlasUrl) urls.push(anim.atlasUrl);
      for (const frame of anim.frames) {
        if (frame.atlasUrl) urls.push(frame.atlasUrl);
      }
    }
  }
  for (const list of Object.values(HERO_SPECIAL_VFX_URLS)) {
    if (list) {
      for (const u of list) urls.push(u);
    }
  }
  urls.push(...getAllSakugaAtlasUrls());
  urls.push(...getAllExtraAtlasFxUrls());
  return Array.from(new Set(urls.filter((u) => typeof u === 'string' && u.length > 0)));
}

const ZORO_CLIP_COUNTS_FULL = {
  idle: 8,
  running: 8,
  attack: 9,
} as const;

export function collectAllHeroSpriteUrls(): string[] {
  const urls: string[] = [];
  for (const anim of ['idle', 'running', 'attack'] as const) {
    const count = ZORO_CLIP_COUNTS_FULL[anim];
    for (const dir of DIRS_8) {
      for (let i = 0; i < count; i++) {
        urls.push(`/heroes/zoro/sprites/${anim}/${dir}/frame_${String(i).padStart(3, '0')}.png`);
      }
    }
  }
  urls.push(...getAllTankSpriteUrls());
  return Array.from(new Set(urls.filter((u) => typeof u === 'string' && u.length > 0)));
}

export interface WarmCacheOptions {
  maxConcurrency?: number;
  timeoutMs?: number;
  maxRetries?: number;
  stageLabel?: string;
  signal?: AbortSignal;
  onProgress?: (progress: AssetLoadProgress) => void;
  fetcher?: (url: string, signal?: AbortSignal) => Promise<void>;
}

const warmedNetworkUrls = new Set<string>();

async function defaultWarmFetch(url: string, signal?: AbortSignal): Promise<void> {
  if (typeof fetch !== 'function') return;
  const res = await fetch(url, {
    signal,
    credentials: 'same-origin',
    cache: 'force-cache',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} warming ${url}`);
  }
  // Drain compressed response body into HTTP cache without holding decoded RGBA bitmaps in RAM.
  await res.arrayBuffer();
}

/**
 * Warms arbitrary asset URLs (large VFX atlases, sprite sheets, audio files) into the browser
 * HTTP cache with bounded concurrency, per-file timeout, 1 retry, and deduplication.
 * Prevents the ~841MB RGBA memory spike of decoding every 4K/2K atlas into ImageBitmaps simultaneously.
 */
export async function warmNetworkCacheBatch(
  urls: readonly string[],
  options: WarmCacheOptions = {}
): Promise<{ loaded: number; total: number; failedUrls: string[] }> {
  const uniqueUrls = Array.from(new Set(urls.filter((u) => typeof u === 'string' && u.length > 0)));
  const total = uniqueUrls.length;
  const stageLabel = options.stageLabel ?? 'Đang nạp trước tài nguyên...';
  if (total === 0) {
    options.onProgress?.({ loaded: 0, total: 0, percent: 100, failedCount: 0, stageLabel });
    return { loaded: 0, total: 0, failedUrls: [] };
  }

  const maxConcurrency = Math.max(1, Math.min(12, Math.round(options.maxConcurrency ?? 8)));
  const timeoutMs = options.timeoutMs ?? 12000;
  const maxRetries = Math.max(0, Math.min(2, options.maxRetries ?? 1));
  const fetcher = options.fetcher ?? defaultWarmFetch;

  let cursor = 0;
  let loaded = 0;
  const failedUrls: string[] = [];

  options.onProgress?.({ loaded: 0, total, percent: 0, failedCount: 0, stageLabel });

  const worker = async () => {
    while (!options.signal?.aborted && cursor < total) {
      const url = uniqueUrls[cursor++];
      if (warmedNetworkUrls.has(url)) {
        loaded += 1;
        if (loaded === total || loaded % 8 === 0) {
          options.onProgress?.({
            loaded,
            total,
            percent: Math.min(100, Math.round((loaded / total) * 100)),
            failedCount: failedUrls.length,
            stageLabel,
            lastUrl: url,
          });
        }
        continue;
      }

      let ok = false;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (options.signal?.aborted) break;
        try {
          await withTimeout(fetcher(url, options.signal), timeoutMs, url);
          ok = true;
          warmedNetworkUrls.add(url);
          break;
        } catch {
          if (options.signal?.aborted) break;
        }
      }
      if (!ok && !options.signal?.aborted) {
        failedUrls.push(url);
      }
      loaded += 1;
      if (loaded === total || loaded % 6 === 0) {
        options.onProgress?.({
          loaded,
          total,
          percent: Math.min(100, Math.round((loaded / total) * 100)),
          failedCount: failedUrls.length,
          stageLabel,
          lastUrl: url,
        });
      }
    }
  };

  const workers = Math.min(maxConcurrency, total);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return { loaded, total, failedUrls };
}

/** Shared singleton loader used across boot, lobby, and match transitions. */
export const globalAssetLoader = new AssetLoader({
  maxConcurrency: 6,
  timeoutMs: 10000,
  maxRetries: 1,
});
