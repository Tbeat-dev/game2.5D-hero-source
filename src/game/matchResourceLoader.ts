import {
  selectHeroAtlasesWithinBudget,
  VRAM_BUDGET_LOW_MED_BYTES,
  type BudgetedHeroAtlasCandidate,
} from './perfMetrics';
import type { HeroId, ZoroSkinId } from './types';

export type MatchLoadStage = 'images' | 'rigs' | 'shaders' | 'audio' | 'done';

export interface MatchLoadProgress {
  stage: MatchLoadStage;
  percent: number;
  stageLabel: string;
}

export interface MatchLoadRequest {
  heroes: readonly HeroId[];
  playerHeroId?: HeroId;
  zoroSkin?: ZoroSkinId;
  mapAssets?: readonly string[];
  qualityTier?: 'low' | 'medium' | 'high';
  cameraFocus?: { x: number; y: number };
  heroPositions?: Partial<Record<HeroId, { x: number; y: number }>>;
  onProgress?: (progress: MatchLoadProgress) => void;
  signal?: AbortSignal;
}

export interface MatchLoadResult {
  loadedHeroes: HeroId[];
  deferredBotAtlases: HeroId[];
  estimatedVramBytes: number;
  budgetExceeded: boolean;
  stageTimingsMs: {
    images: number;
    rigs: number;
    shaders: number;
    audio: number;
    total: number;
  };
}

export interface MatchResourceLoaderAdapter {
  /** Stage 1: Fetch & prepare sprite / VFX atlas / icon / optional map assets for the selected heroes. */
  loadImages: (
    heroes: readonly HeroId[],
    options: {
      zoroSkin?: ZoroSkinId;
      mapAssets?: readonly string[];
      onProgress?: (loaded: number, total: number) => void;
      signal?: AbortSignal;
    }
  ) => Promise<void>;
  /** Estimate uncompressed VRAM bytes for each hero's VFX atlas set (used for 10-hero Low/Medium budget). */
  estimateHeroAtlasBytes?: (heroId: HeroId, zoroSkin?: ZoroSkinId) => number;
  /** Estimate current base VRAM already used by renderer/shared textures. */
  estimateBaseVramBytes?: () => number;
  /** Stage 2: Pre-create procedural hero rigs & CanvasTextures for every hero in the match. */
  warmupHeroRigs: (heroes: readonly HeroId[]) => void;
  /** Stage 3: Time-sliced GPU texture upload (~6 ms budget per slice) + shader variant compilation. */
  uploadAndWarmupShaders: (
    heroes: readonly HeroId[],
    options: {
      priorityHeroId?: HeroId;
      timeSliceBudgetMs: number;
      signal?: AbortSignal;
      onProgress?: (uploaded: number, total: number) => void;
    }
  ) => Promise<void>;
  /** Stage 4: Enqueue match-scoped audio decode jobs (player core SFX first, others when idle). */
  enqueueMatchAudio: (heroes: readonly HeroId[], playerHeroId?: HeroId) => void;
}

export const TEXTURE_UPLOAD_SLICE_BUDGET_MS = 6;
export const TEN_HERO_BUDGET_THRESHOLD = 10;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function dedupeHeroes(heroes: readonly HeroId[], playerHeroId?: HeroId): HeroId[] {
  const out: HeroId[] = [];
  const seen = new Set<HeroId>();
  const add = (id?: HeroId) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push(id);
  };
  add(playerHeroId);
  for (let i = 0; i < heroes.length; i++) {
    add(heroes[i]);
  }
  return out;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new Error('Match load aborted');
  }
}

/**
 * Generic match-scoped resource loader designed for both current modes (Training, PvE, 1v1)
 * and future 10-hero MOBA matches: just pass `heroes` and optional `mapAssets`.
 *
 * Ordered lifecycle:
 *   1. images  -> fetch & decode hero/map textures (enforcing 350 MB VRAM budget on Low/Med w/ 10 heroes)
 *   2. rigs    -> pre-create hero procedural rigs & CanvasTextures
 *   3. shaders -> time-sliced GPU upload (~6ms/slice) + unique shader variant precompile
 *   4. audio   -> match-scoped priority decode queue (zero cast-time bursts)
 */
export class MatchResourceLoader {
  private readonly loadedHeroes = new Set<HeroId>();
  private readonly deferredBotAtlases = new Set<HeroId>();

  constructor(private readonly adapter: MatchResourceLoaderAdapter) {}

  public getLoadedHeroes(): HeroId[] {
    return Array.from(this.loadedHeroes);
  }

  public getDeferredBotAtlases(): HeroId[] {
    return Array.from(this.deferredBotAtlases);
  }

  public async loadForMatch(req: MatchLoadRequest): Promise<MatchLoadResult> {
    const tTotalStart = nowMs();
    const heroes = dedupeHeroes(req.heroes, req.playerHeroId);
    const primaryHero = req.playerHeroId ?? heroes[0];
    const qualityTier = req.qualityTier ?? 'medium';
    const focus = req.cameraFocus ?? { x: 0, y: 0 };

    let heroesToLoadNow = heroes;
    let deferredHeroes: HeroId[] = [];
    let estimatedVramBytes = this.adapter.estimateBaseVramBytes?.() ?? 0;
    let budgetExceeded = false;

    const enforceVramBudget =
      heroes.length >= TEN_HERO_BUDGET_THRESHOLD &&
      (qualityTier === 'low' || qualityTier === 'medium') &&
      typeof this.adapter.estimateHeroAtlasBytes === 'function';

    if (enforceVramBudget) {
      const candidates: BudgetedHeroAtlasCandidate<HeroId>[] = heroes.map((heroId) => {
        const pos = req.heroPositions?.[heroId];
        const dx = pos ? pos.x - focus.x : 0;
        const dy = pos ? pos.y - focus.y : 0;
        return {
          heroId,
          isPlayer: heroId === primaryHero,
          distanceSq: dx * dx + dy * dy,
          estimatedBytes: this.adapter.estimateHeroAtlasBytes!(heroId, req.zoroSkin),
          payload: heroId,
        };
      });
      const selection = selectHeroAtlasesWithinBudget(
        candidates,
        estimatedVramBytes,
        VRAM_BUDGET_LOW_MED_BYTES
      );
      heroesToLoadNow = selection.included.map((c) => c.payload);
      deferredHeroes = selection.deferred.map((c) => c.payload);
      estimatedVramBytes = selection.totalBytes;
      budgetExceeded = selection.budgetExceeded;
    } else if (typeof this.adapter.estimateHeroAtlasBytes === 'function') {
      for (let i = 0; i < heroes.length; i++) {
        estimatedVramBytes += this.adapter.estimateHeroAtlasBytes(heroes[i], req.zoroSkin);
      }
      budgetExceeded = estimatedVramBytes > VRAM_BUDGET_LOW_MED_BYTES;
    }

    // Stage 1: images
    throwIfAborted(req.signal);
    const tImagesStart = nowMs();
    req.onProgress?.({
      stage: 'images',
      percent: 10,
      stageLabel: `Đang nạp hình ảnh & VFX trận đấu (${heroesToLoadNow.length} tướng)...`,
    });
    await this.adapter.loadImages(heroesToLoadNow, {
      zoroSkin: req.zoroSkin,
      mapAssets: req.mapAssets,
      signal: req.signal,
      onProgress: (loaded, total) => {
        if (total <= 0) return;
        req.onProgress?.({
          stage: 'images',
          percent: Math.min(72, 10 + Math.round((loaded / total) * 62)),
          stageLabel: `Đang nạp sprite & hiệu ứng (${loaded}/${total})...`,
        });
      },
    });
    const imagesMs = nowMs() - tImagesStart;

    // Stage 2: procedural rigs & CanvasTextures
    throwIfAborted(req.signal);
    const tRigsStart = nowMs();
    req.onProgress?.({
      stage: 'rigs',
      percent: 78,
      stageLabel: 'Đang dựng rig 3D & texture thủ tục...',
    });
    this.adapter.warmupHeroRigs(heroesToLoadNow);
    const rigsMs = nowMs() - tRigsStart;

    // Stage 3: time-sliced texture upload & unique shader variant warmup
    throwIfAborted(req.signal);
    const tShadersStart = nowMs();
    req.onProgress?.({
      stage: 'shaders',
      percent: 82,
      stageLabel: 'Đang biên dịch shader GPU...',
    });
    await this.adapter.uploadAndWarmupShaders(heroesToLoadNow, {
      priorityHeroId: primaryHero,
      timeSliceBudgetMs: TEXTURE_UPLOAD_SLICE_BUDGET_MS,
      signal: req.signal,
      onProgress: (uploaded, total) => {
        if (total <= 0) return;
        req.onProgress?.({
          stage: 'shaders',
          percent: Math.min(94, 82 + Math.round((uploaded / total) * 12)),
          stageLabel: `Đang tải texture GPU (${uploaded}/${total})...`,
        });
      },
    });
    const shadersMs = nowMs() - tShadersStart;

    // Stage 4: match-scoped priority audio queue
    throwIfAborted(req.signal);
    const tAudioStart = nowMs();
    req.onProgress?.({
      stage: 'audio',
      percent: 95,
      stageLabel: 'Đang xếp hàng âm thanh tướng...',
    });
    this.adapter.enqueueMatchAudio(heroes, primaryHero);
    const audioMs = nowMs() - tAudioStart;

    for (let i = 0; i < heroesToLoadNow.length; i++) {
      this.loadedHeroes.add(heroesToLoadNow[i]);
      this.deferredBotAtlases.delete(heroesToLoadNow[i]);
    }
    for (let i = 0; i < deferredHeroes.length; i++) {
      this.deferredBotAtlases.add(deferredHeroes[i]);
    }

    req.onProgress?.({
      stage: 'done',
      percent: 100,
      stageLabel: 'Sẵn sàng chiến đấu!',
    });

    return {
      loadedHeroes: heroesToLoadNow,
      deferredBotAtlases: deferredHeroes,
      estimatedVramBytes,
      budgetExceeded,
      stageTimingsMs: {
        images: Number(imagesMs.toFixed(1)),
        rigs: Number(rigsMs.toFixed(1)),
        shaders: Number(shadersMs.toFixed(1)),
        audio: Number(audioMs.toFixed(1)),
        total: Number((nowMs() - tTotalStart).toFixed(1)),
      },
    };
  }

  /**
   * Incremental load for mid-match hero swaps (e.g. Training mode) or deferred bot atlases.
   */
  public async preloadAdditionalHero(
    heroId: HeroId,
    zoroSkin?: ZoroSkinId,
    signal?: AbortSignal
  ): Promise<void> {
    if (this.loadedHeroes.has(heroId)) return;
    await this.loadForMatch({
      heroes: [heroId],
      playerHeroId: heroId,
      zoroSkin,
      signal,
    });
  }
}
