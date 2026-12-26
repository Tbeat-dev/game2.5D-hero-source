import type { HeroId } from './types';
import type { SkillSlot } from './skillTargeting';

export const VRAM_BUDGET_LOW_MED_BYTES = 350 * 1024 * 1024; // 350 MB

export interface FrameTimeStats {
  sampleCount: number;
  avgMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

export interface RendererInfoSnapshot {
  programs: number;
  geometries: number;
  textures: number;
  calls: number;
  triangles: number;
}

export interface CastWindowRecord {
  heroId: HeroId;
  slot: SkillSlot;
  castIndex: 1 | 2;
  startMs: number;
  durationMs: number;
  frameSamplesMs: number[];
  startInfo: RendererInfoSnapshot;
  endInfo: RendererInfoSnapshot;
  startCanvasTextures: number;
  endCanvasTextures: number;
  startDecodeCount: number;
  endDecodeCount: number;
  finalized: boolean;
}

export interface SkillCastMetricSummary {
  heroId: HeroId;
  slot: SkillSlot;
  firstCast: {
    avgMs: number;
    p95Ms: number;
    p99Ms: number;
    maxMs: number;
    deltaPrograms: number;
    deltaGeometries: number;
    deltaTextures: number;
    deltaCanvasTextures: number;
    deltaDecodes: number;
    samples: number;
  } | null;
  secondCast: {
    avgMs: number;
    p95Ms: number;
    p99Ms: number;
    maxMs: number;
    deltaPrograms: number;
    deltaGeometries: number;
    deltaTextures: number;
    deltaCanvasTextures: number;
    deltaDecodes: number;
    samples: number;
  } | null;
  firstVsSecondP99Ratio: number | null;
}

export interface PerfSnapshot {
  rendererInfo: RendererInfoSnapshot;
  estimatedVramBytes: number;
  estimatedVramMb: number;
  decodeAudioDataTotal: number;
  decodeAudioDataDuringCast: number;
  canvasTextureTotal: number;
  canvasTextureDuringCast: number;
  frameTimes: FrameTimeStats;
  skillCasts: SkillCastMetricSummary[];
}

export interface TextureDimensionEntry {
  width: number;
  height: number;
  hasMipmaps?: boolean;
}

export interface BudgetedHeroAtlasCandidate<T = string> {
  heroId: HeroId;
  isPlayer: boolean;
  distanceSq: number;
  estimatedBytes: number;
  payload: T;
}

export interface BudgetedAtlasSelection<T = string> {
  included: BudgetedHeroAtlasCandidate<T>[];
  deferred: BudgetedHeroAtlasCandidate<T>[];
  totalBytes: number;
  budgetExceeded: boolean;
}

export function computePercentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const clampedP = Math.max(0, Math.min(1, p));
  const idx = Math.min(sorted.length - 1, Math.ceil(clampedP * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

export function computeFrameTimeStats(samples: readonly number[]): FrameTimeStats {
  if (samples.length === 0) {
    return { sampleCount: 0, avgMs: 0, p95Ms: 0, p99Ms: 0, maxMs: 0 };
  }
  let sum = 0;
  let max = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sum += v;
    if (v > max) max = v;
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    sampleCount: samples.length,
    avgMs: Number((sum / samples.length).toFixed(2)),
    p95Ms: Number(computePercentile(sorted, 0.95).toFixed(2)),
    p99Ms: Number(computePercentile(sorted, 0.99).toFixed(2)),
    maxMs: Number(max.toFixed(2)),
  };
}

export function estimateSingleTextureVramBytes(entry: TextureDimensionEntry): number {
  const w = Math.max(0, Math.floor(entry.width));
  const h = Math.max(0, Math.floor(entry.height));
  if (w === 0 || h === 0) return 0;
  const base = w * h * 4;
  return entry.hasMipmaps ? Math.ceil(base * 1.3333333) : base;
}

export function estimateTextureVramBytes(entries: readonly TextureDimensionEntry[]): number {
  let total = 0;
  for (let i = 0; i < entries.length; i++) {
    total += estimateSingleTextureVramBytes(entries[i]);
  }
  return total;
}

/**
 * Selects which hero VFX atlases fit inside the VRAM budget on Low/Medium quality.
 * Player atlases are always kept first; bot atlases are ordered by distance to camera ascending.
 */
export function selectHeroAtlasesWithinBudget<T>(
  candidates: readonly BudgetedHeroAtlasCandidate<T>[],
  baseUsedBytes: number,
  budgetBytes: number = VRAM_BUDGET_LOW_MED_BYTES
): BudgetedAtlasSelection<T> {
  const sorted = [...candidates].sort((a, b) => {
    if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
    return a.distanceSq - b.distanceSq;
  });

  const included: BudgetedHeroAtlasCandidate<T>[] = [];
  const deferred: BudgetedHeroAtlasCandidate<T>[] = [];
  let totalBytes = Math.max(0, baseUsedBytes);
  let budgetExceeded = false;

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    const next = totalBytes + Math.max(0, item.estimatedBytes);
    if (item.isPlayer || next <= budgetBytes) {
      included.push(item);
      totalBytes = next;
      if (totalBytes > budgetBytes) {
        budgetExceeded = true;
      }
    } else {
      budgetExceeded = true;
      deferred.push(item);
    }
  }

  return { included, deferred, totalBytes, budgetExceeded };
}

function summarizeCastRecord(rec: CastWindowRecord | null) {
  if (!rec) return null;
  const stats = computeFrameTimeStats(rec.frameSamplesMs);
  return {
    avgMs: stats.avgMs,
    p95Ms: stats.p95Ms,
    p99Ms: stats.p99Ms,
    maxMs: stats.maxMs,
    deltaPrograms: rec.endInfo.programs - rec.startInfo.programs,
    deltaGeometries: rec.endInfo.geometries - rec.startInfo.geometries,
    deltaTextures: rec.endInfo.textures - rec.startInfo.textures,
    deltaCanvasTextures: rec.endCanvasTextures - rec.startCanvasTextures,
    deltaDecodes: rec.endDecodeCount - rec.startDecodeCount,
    samples: stats.sampleCount,
  };
}

export class PerfMetricsTracker {
  private readonly frameRing: number[];
  private readonly ringSize: number;
  private ringHead = 0;
  private ringCount = 0;

  private rendererInfo: RendererInfoSnapshot = {
    programs: 0,
    geometries: 0,
    textures: 0,
    calls: 0,
    triangles: 0,
  };
  private estimatedVramBytes = 0;
  private decodeAudioDataTotal = 0;
  private decodeAudioDataDuringCast = 0;
  private canvasTextureTotal = 0;
  private canvasTextureDuringCast = 0;

  private activeWindows: CastWindowRecord[] = [];
  private castCounts = new Map<string, number>();
  private firstCasts = new Map<string, CastWindowRecord>();
  private secondCasts = new Map<string, CastWindowRecord>();

  constructor(ringSize = 600) {
    this.ringSize = Math.max(30, ringSize);
    this.frameRing = new Array<number>(this.ringSize).fill(0);
  }

  public isInCastWindow(): boolean {
    return this.activeWindows.length > 0;
  }

  public resetSession(): void {
    this.ringHead = 0;
    this.ringCount = 0;
    this.decodeAudioDataDuringCast = 0;
    this.canvasTextureDuringCast = 0;
    this.activeWindows.length = 0;
    this.castCounts.clear();
    this.firstCasts.clear();
    this.secondCasts.clear();
  }

  public resetAll(): void {
    this.resetSession();
    this.decodeAudioDataTotal = 0;
    this.canvasTextureTotal = 0;
    this.estimatedVramBytes = 0;
    this.rendererInfo = {
      programs: 0,
      geometries: 0,
      textures: 0,
      calls: 0,
      triangles: 0,
    };
  }

  public updateRendererInfo(info: RendererInfoSnapshot, estimatedVramBytes?: number): void {
    this.rendererInfo.programs = info.programs;
    this.rendererInfo.geometries = info.geometries;
    this.rendererInfo.textures = info.textures;
    this.rendererInfo.calls = info.calls;
    this.rendererInfo.triangles = info.triangles;
    if (typeof estimatedVramBytes === 'number' && Number.isFinite(estimatedVramBytes)) {
      this.estimatedVramBytes = Math.max(0, Math.round(estimatedVramBytes));
    }
  }

  public recordDecodeAudioData(): void {
    this.decodeAudioDataTotal++;
    if (this.activeWindows.length > 0) {
      this.decodeAudioDataDuringCast++;
    }
  }

  public recordCanvasTextureCreated(count = 1): void {
    const safe = Math.max(0, Math.floor(count));
    this.canvasTextureTotal += safe;
    if (this.activeWindows.length > 0) {
      this.canvasTextureDuringCast += safe;
    }
  }

  public beginSkillCast(
    heroId: HeroId,
    slot: SkillSlot,
    nowMs: number = typeof performance !== 'undefined' ? performance.now() : Date.now(),
    windowDurationMs = 750
  ): void {
    const key = `${heroId}:${slot}`;
    const nextCount = (this.castCounts.get(key) ?? 0) + 1;
    this.castCounts.set(key, nextCount);
    if (nextCount > 2) return;

    const castIndex: 1 | 2 = nextCount === 1 ? 1 : 2;
    const rec: CastWindowRecord = {
      heroId,
      slot,
      castIndex,
      startMs: nowMs,
      durationMs: Math.max(150, windowDurationMs),
      frameSamplesMs: [],
      startInfo: { ...this.rendererInfo },
      endInfo: { ...this.rendererInfo },
      startCanvasTextures: this.canvasTextureTotal,
      endCanvasTextures: this.canvasTextureTotal,
      startDecodeCount: this.decodeAudioDataTotal,
      endDecodeCount: this.decodeAudioDataTotal,
      finalized: false,
    };

    if (castIndex === 1) {
      this.firstCasts.set(key, rec);
    } else {
      this.secondCasts.set(key, rec);
    }
    this.activeWindows.push(rec);
  }

  public recordFrameTime(
    frameMs: number,
    nowMs: number = typeof performance !== 'undefined' ? performance.now() : Date.now()
  ): void {
    const safeMs = Math.max(0, frameMs);
    this.frameRing[this.ringHead] = safeMs;
    this.ringHead = (this.ringHead + 1) % this.ringSize;
    if (this.ringCount < this.ringSize) {
      this.ringCount++;
    }

    if (this.activeWindows.length === 0) return;

    let writeIdx = 0;
    for (let i = 0; i < this.activeWindows.length; i++) {
      const win = this.activeWindows[i];
      win.frameSamplesMs.push(safeMs);
      win.endInfo = { ...this.rendererInfo };
      win.endCanvasTextures = this.canvasTextureTotal;
      win.endDecodeCount = this.decodeAudioDataTotal;
      if (nowMs - win.startMs >= win.durationMs) {
        win.finalized = true;
      } else {
        this.activeWindows[writeIdx++] = win;
      }
    }
    this.activeWindows.length = writeIdx;
  }

  public flushActiveWindows(): void {
    for (let i = 0; i < this.activeWindows.length; i++) {
      const win = this.activeWindows[i];
      win.endInfo = { ...this.rendererInfo };
      win.endCanvasTextures = this.canvasTextureTotal;
      win.endDecodeCount = this.decodeAudioDataTotal;
      win.finalized = true;
    }
    this.activeWindows.length = 0;
  }

  public getFrameSamples(): number[] {
    const out = new Array<number>(this.ringCount);
    const start = this.ringCount < this.ringSize ? 0 : this.ringHead;
    for (let i = 0; i < this.ringCount; i++) {
      out[i] = this.frameRing[(start + i) % this.ringSize];
    }
    return out;
  }

  public getSnapshot(): PerfSnapshot {
    const keys = new Set<string>([...this.firstCasts.keys(), ...this.secondCasts.keys()]);
    const skillCasts: SkillCastMetricSummary[] = [];
    for (const key of keys) {
      const [heroId, slot] = key.split(':') as [HeroId, SkillSlot];
      const first = summarizeCastRecord(this.firstCasts.get(key) ?? null);
      const second = summarizeCastRecord(this.secondCasts.get(key) ?? null);
      const ratio =
        first && second && second.p99Ms > 0
          ? Number((first.p99Ms / second.p99Ms).toFixed(2))
          : null;
      skillCasts.push({ heroId, slot, firstCast: first, secondCast: second, firstVsSecondP99Ratio: ratio });
    }

    return {
      rendererInfo: { ...this.rendererInfo },
      estimatedVramBytes: this.estimatedVramBytes,
      estimatedVramMb: Number((this.estimatedVramBytes / (1024 * 1024)).toFixed(2)),
      decodeAudioDataTotal: this.decodeAudioDataTotal,
      decodeAudioDataDuringCast: this.decodeAudioDataDuringCast,
      canvasTextureTotal: this.canvasTextureTotal,
      canvasTextureDuringCast: this.canvasTextureDuringCast,
      frameTimes: computeFrameTimeStats(this.getFrameSamples()),
      skillCasts,
    };
  }
}

export const globalPerfMetrics = new PerfMetricsTracker();
