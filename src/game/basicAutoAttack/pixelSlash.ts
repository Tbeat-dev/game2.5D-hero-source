import type { AtlasFxLayerSpec } from '../../render3d/atlasFx';
import type { MobaBasicAttackVariant } from './types';

export type PixelSlashColorId = 'color1' | 'color2' | 'color3' | 'color4' | 'color5';
export type PixelSlashHeroId = 'zoro' | 'panda' | 'sasuke' | 'naruto' | 'kakashi';

/** Default basic-attack slash style across all game modes (PvE, Training, PvP 1v1, 3v3) and actors. */
export const DEFAULT_PIXEL_SLASH_ENABLED = true;

interface PixelSlashVariantNames {
  v0: string;
  v1: string;
  v2: string;
  v3: string;
}

export interface PixelSlashHeroPreset {
  idPrefix: string;
  color: PixelSlashColorId;
  /** Hero's base attack speed (attacks/sec), used to lock slash peaks to hit windup. */
  baseAS: number;
  /** Fraction of the base attack cycle where damage/hitstop lands. */
  windupRatio: number;
  names: PixelSlashVariantNames;
  /** Full quad size in world meters (pixel blade occupies ~56-73% of the 128px cell). */
  scaleBase?: number;
  forwardMeters?: number;
  upMeters?: number;
}

export const PIXEL_SLASH_HERO_DEFAULTS: Record<
  PixelSlashHeroId,
  {
    idPrefix: string;
    color: PixelSlashColorId;
    baseAS: number;
    windupRatio: number;
    scaleBase: number;
    forwardMeters: number;
    upMeters: number;
  }
> = {
  zoro: { idPrefix: 'zoro', color: 'color1', baseAS: 0.85, windupRatio: 0.3, scaleBase: 6.9, forwardMeters: 3.1, upMeters: 1.58 },
  panda: { idPrefix: 'po', color: 'color2', baseAS: 0.75, windupRatio: 0.38, scaleBase: 7.2, forwardMeters: 3.1, upMeters: 1.56 },
  sasuke: { idPrefix: 'sasuke', color: 'color3', baseAS: 0.9, windupRatio: 0.27, scaleBase: 6.6, forwardMeters: 3.0, upMeters: 1.56 },
  naruto: { idPrefix: 'naruto', color: 'color4', baseAS: 0.95, windupRatio: 0.28, scaleBase: 6.4, forwardMeters: 2.95, upMeters: 1.55 },
  kakashi: { idPrefix: 'kakashi', color: 'color5', baseAS: 0.9, windupRatio: 0.28, scaleBase: 6.6, forwardMeters: 3.0, upMeters: 1.58 },
};

export function isPixelSlashHeroId(heroId: string): heroId is PixelSlashHeroId {
  return (
    DEFAULT_PIXEL_SLASH_ENABLED &&
    (heroId === 'zoro' ||
      heroId === 'panda' ||
      heroId === 'sasuke' ||
      heroId === 'naruto' ||
      heroId === 'kakashi')
  );
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeAlignedDelay(windupSec: number, duration: number, peakRatio: number): number {
  const maxSafeDelay = Math.max(0, windupSec - 0.02);
  return round3(Math.min(maxSafeDelay, Math.max(0, windupSec - duration * peakRatio)));
}

/**
 * Builds clean, properly scaled 4-variant basic attack VFX using the uploaded
 * 128x128 pixel-art slash sprite sheets (Slash 1 / 2 / 3 x color1..5).
 *
 * Frame ranges reflect the actual alpha content of each sheet:
 * - Slash 1 contains two distinct slashes: part A [0,1,2,3] (peak f2) and part B [5,6,7,8] (peak f6, skipping split f4).
 * - Slash 2 is one continuous rising sweep [0..6] (peak f2..f3).
 * - Slash 3 is one overhead cleave [1..8] (peak f4..f5, skipping nearly empty f0).
 *
 * Every swing layer's delay is derived from `windupSec = (1 / baseAS) * windupRatio`
 * so the blade peak lands directly on the hero's damage frame and remains locked across
 * any Attack Speed via `scaleAtlasLayerForCycle`.
 */
export function buildPixelSlashVariants(
  preset: PixelSlashHeroPreset
): readonly [
  MobaBasicAttackVariant,
  MobaBasicAttackVariant,
  MobaBasicAttackVariant,
  MobaBasicAttackVariant,
] {
  const s1 = `grid:pixel_slash_1_${preset.color}`;
  const s2 = `grid:pixel_slash_2_${preset.color}`;
  const s3 = `grid:pixel_slash_3_${preset.color}`;

  const baseScale = preset.scaleBase ?? 6.6;
  const fwd = preset.forwardMeters ?? 3.0;
  const up = preset.upMeters ?? 1.56;
  const p = preset.idPrefix;

  const baseCycleSec = 1 / Math.max(0.05, preset.baseAS);
  const windupSec = baseCycleSec * preset.windupRatio;
  // Slightly weightier arcs for slower heavy hitters, snappier arcs for fast heroes.
  const rhythmFactor = Math.min(1.18, Math.max(0.92, baseCycleSec / 1.1));

  // Variant 0: Slash 1 part A [0, 1, 2, 3] — crisp horizontal forward crescent (peak f2 at ~0.55)
  const v0Frames = [0, 1, 2, 3];
  const v0Dur = round3(0.24 * rhythmFactor);
  const v0Fps = round2(v0Frames.length / v0Dur);
  const v0Delay = computeAlignedDelay(windupSec, v0Dur, 0.55);

  // Variant 1: Slash 2 [0..6] — rising diagonal arc with impact spikes (peak f2..f3 at ~0.40)
  const v1Frames = [0, 1, 2, 3, 4, 5, 6];
  const v1Dur = round3(0.28 * rhythmFactor);
  const v1Fps = round2(v1Frames.length / v1Dur);
  const v1Delay = computeAlignedDelay(windupSec, v1Dur, 0.4);

  // Variant 2: Slash 3 [1..8] — heavy curved overhead cleave (skip empty f0, peak f4..f5 at ~0.48)
  const v2Frames = [1, 2, 3, 4, 5, 6, 7, 8];
  const v2Dur = round3(0.3 * rhythmFactor);
  const v2Fps = round2(v2Frames.length / v2Dur);
  const v2Delay = computeAlignedDelay(windupSec, v2Dur, 0.48);

  // Variant 3: Finisher — Slash 1 part B [5, 6, 7, 8] (skip artifact f4, peak f6 at ~0.375)
  // paired with a tight cross-flash from Slash 3 [2..7].
  const v3aFrames = [5, 6, 7, 8];
  const v3aDur = round3(0.28 * rhythmFactor);
  const v3aFps = round2(v3aFrames.length / v3aDur);
  const v3aDelay = computeAlignedDelay(windupSec, v3aDur, 0.375);

  const v3bFrames = [2, 3, 4, 5, 6, 7];
  const v3bDur = round3(0.26 * rhythmFactor);
  const v3bFps = round2(v3bFrames.length / v3bDur);
  const v3bDelay = round3(Math.min(Math.max(0, windupSec - 0.02), v3aDelay + 0.05));

  return [
    {
      index: 0,
      name: preset.names.v0,
      swingLayers: [
        {
          id: `${p}-1-slash`,
          phase: 'swing',
          atlas: s1,
          frames: v0Frames,
          fps: v0Fps,
          duration: v0Dur,
          scale: baseScale,
          offset: { forward: fwd, up },
          orient: 'dirBillboard',
          tint: '#ffffff',
          blend: 'normal',
          delay: v0Delay,
          opacity: { start: 0.96, peak: 1.0, end: 0, fadeInRatio: 0.08, fadeOutRatio: 0.22 },
          scaleOverTime: { start: 0.94, end: 1.08 },
        },
      ],
      impactLayers: [
        {
          id: `${p}-1-impact`,
          phase: 'impact',
          atlas: s2,
          frames: [2, 3, 4],
          fps: 19,
          duration: 0.16,
          scale: round2(baseScale * 0.42),
          offset: { up },
          orient: 'billboard',
          tint: '#ffffff',
          blend: 'additive',
          opacity: { start: 0.92, peak: 1.0, end: 0, fadeInRatio: 0.05, fadeOutRatio: 0.45 },
          scaleOverTime: { start: 0.85, end: 1.15 },
        },
      ],
    },
    {
      index: 1,
      name: preset.names.v1,
      swingLayers: [
        {
          id: `${p}-2-slash`,
          phase: 'swing',
          atlas: s2,
          frames: v1Frames,
          fps: v1Fps,
          duration: v1Dur,
          scale: round2(baseScale * 1.04),
          offset: { forward: round2(fwd + 0.08), up: round2(up + 0.04) },
          orient: 'dirBillboard',
          tint: '#ffffff',
          blend: 'normal',
          delay: v1Delay,
          opacity: { start: 0.96, peak: 1.0, end: 0, fadeInRatio: 0.08, fadeOutRatio: 0.24 },
          scaleOverTime: { start: 0.94, end: 1.08 },
        },
      ],
      impactLayers: [
        {
          id: `${p}-2-impact`,
          phase: 'impact',
          atlas: s2,
          frames: [2, 3, 4],
          fps: 19,
          duration: 0.16,
          scale: round2(baseScale * 0.44),
          offset: { up },
          orient: 'billboard',
          tint: '#ffffff',
          blend: 'additive',
          opacity: { start: 0.92, peak: 1.0, end: 0, fadeInRatio: 0.05, fadeOutRatio: 0.45 },
          scaleOverTime: { start: 0.85, end: 1.15 },
        },
      ],
    },
    {
      index: 2,
      name: preset.names.v2,
      swingLayers: [
        {
          id: `${p}-3-slash`,
          phase: 'swing',
          atlas: s3,
          frames: v2Frames,
          fps: v2Fps,
          duration: v2Dur,
          scale: round2(baseScale * 1.06),
          offset: { forward: round2(fwd + 0.1), up: round2(up + 0.06) },
          orient: 'dirBillboard',
          tint: '#ffffff',
          blend: 'normal',
          delay: v2Delay,
          opacity: { start: 0.96, peak: 1.0, end: 0, fadeInRatio: 0.08, fadeOutRatio: 0.24 },
          scaleOverTime: { start: 0.94, end: 1.1 },
        },
      ],
      impactLayers: [
        {
          id: `${p}-3-impact`,
          phase: 'impact',
          atlas: s3,
          frames: [4, 5, 6],
          fps: 17,
          duration: 0.18,
          scale: round2(baseScale * 0.46),
          offset: { up },
          orient: 'billboard',
          tint: '#ffffff',
          blend: 'additive',
          opacity: { start: 0.94, peak: 1.0, end: 0, fadeInRatio: 0.05, fadeOutRatio: 0.45 },
          scaleOverTime: { start: 0.85, end: 1.18 },
        },
      ],
    },
    {
      index: 3,
      name: preset.names.v3,
      swingLayers: [
        {
          id: `${p}-4-slash-a`,
          phase: 'swing',
          atlas: s1,
          frames: v3aFrames,
          fps: v3aFps,
          duration: v3aDur,
          scale: round2(baseScale * 1.18),
          offset: { forward: round2(fwd - 0.05), up },
          orient: 'dirBillboard',
          angleOffsetRad: 0.08,
          tint: '#ffffff',
          blend: 'normal',
          delay: v3aDelay,
          opacity: { start: 0.98, peak: 1.0, end: 0, fadeInRatio: 0.08, fadeOutRatio: 0.26 },
          scaleOverTime: { start: 0.95, end: 1.12 },
        },
        {
          id: `${p}-4-slash-b`,
          phase: 'swing',
          atlas: s3,
          frames: v3bFrames,
          fps: v3bFps,
          duration: v3bDur,
          scale: round2(baseScale * 1.02),
          offset: { forward: round2(fwd + 0.1), up: round2(up + 0.08) },
          orient: 'dirBillboard',
          flipY: true,
          angleOffsetRad: -0.18,
          tint: '#ffffff',
          blend: 'normal',
          delay: v3bDelay,
          opacity: { start: 0.92, peak: 1.0, end: 0, fadeInRatio: 0.08, fadeOutRatio: 0.28 },
          scaleOverTime: { start: 0.92, end: 1.1 },
        },
      ],
      impactLayers: [
        {
          id: `${p}-4-impact`,
          phase: 'impact',
          atlas: s2,
          frames: [2, 3, 4],
          fps: 15,
          duration: 0.2,
          scale: round2(baseScale * 0.5),
          offset: { up: round2(up + 0.04) },
          orient: 'billboard',
          tint: '#ffffff',
          blend: 'additive',
          opacity: { start: 0.96, peak: 1.0, end: 0, fadeInRatio: 0.05, fadeOutRatio: 0.42 },
          scaleOverTime: { start: 0.85, end: 1.2 },
        },
      ],
    },
  ];
}

const PEAK_RATIO_BY_VARIANT: readonly [number, number, number, number] = [0.55, 0.4, 0.48, 0.375];

const COMBO_VARIANT_CACHE = new Map<
  PixelSlashHeroId,
  readonly [MobaBasicAttackVariant, MobaBasicAttackVariant, MobaBasicAttackVariant, MobaBasicAttackVariant]
>();

function getCachedPixelSlashVariants(heroId: PixelSlashHeroId) {
  let cached = COMBO_VARIANT_CACHE.get(heroId);
  if (!cached) {
    const cfg = PIXEL_SLASH_HERO_DEFAULTS[heroId];
    cached = buildPixelSlashVariants({
      ...cfg,
      names: { v0: '1', v1: '2', v2: '3', v3: '4' },
    });
    COMBO_VARIANT_CACHE.set(heroId, cached);
  }
  return cached;
}

/**
 * Resolves the default pixel-art slash & impact layers for any combo-engine step
 * (used by bots/allies in PvP 1v1 & 3v3, empowered strikes, and fallback attacks)
 * so every mode and actor uses the exact same sized, hero-colored pixel slashes
 * with blade peaks locked directly to `hitTimeSec`.
 */
export function buildPixelSlashLayersForComboStep(
  heroId: PixelSlashHeroId,
  stepNumber: number,
  hitTimeSec: number,
  _durationSec?: number
): {
  swingLayers: readonly AtlasFxLayerSpec[];
  impactLayers: readonly AtlasFxLayerSpec[];
} {
  const variants = getCachedPixelSlashVariants(heroId);
  const idx = (((Math.max(1, Math.floor(stepNumber)) - 1) % 4) + 4) % 4;
  const variant = variants[idx];
  const peakRatio = PEAK_RATIO_BY_VARIANT[idx];
  const safeHitTime = Math.max(0, hitTimeSec);

  let primaryDelay = 0;
  const swingLayers: AtlasFxLayerSpec[] = variant.swingLayers.map((layer, i) => {
    const dur = layer.duration ?? 0.26;
    let delay = 0;
    if (safeHitTime > 0) {
      if (i === 0) {
        const maxSafe = Math.max(0, safeHitTime - 0.015);
        delay = round3(Math.min(maxSafe, Math.max(0, safeHitTime - dur * peakRatio)));
        primaryDelay = delay;
      } else {
        delay = round3(Math.min(Math.max(0, safeHitTime - 0.01), primaryDelay + 0.045));
      }
    } else if (i > 0) {
      delay = 0.04;
    }
    return { ...layer, delay };
  });

  return {
    swingLayers,
    impactLayers: variant.impactLayers,
  };
}

