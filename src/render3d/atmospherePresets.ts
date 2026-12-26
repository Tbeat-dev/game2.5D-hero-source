import type { WorldBounds2D } from '../game/collision3d';

export type StageBiomeKey = 'vigil' | 'lantern' | 'ashen' | 'sunken' | 'royal';
export type StageType = 'explore' | 'arena' | 'boss' | 'combat';

export type AmbientParticleMode = 'leaf' | 'petal' | 'ember' | 'spore' | 'stardust';

export type ExploreSubZoneId = 'south' | 'west' | 'east' | 'north';
export type SubZoneId = ExploreSubZoneId | 'arena';

export interface AtmospherePreset {
  background: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  groundTint: number;
  ambientParticleColor: number;
  ambientParticleMode: AmbientParticleMode;
}

export interface ResolvedZoneInfo {
  zoneId: SubZoneId;
  zoneLabel: string;
  presetOverride: AtmospherePreset;
}

export const BIOME_LABELS_VI: Record<StageBiomeKey, string> = {
  vigil: 'Vigil Square',
  lantern: 'Sân Đèn Lồng',
  ashen: 'Rừng Tro',
  sunken: 'Nguyện Đường Chìm',
  royal: 'Lăng Mộ Hoàng Gia',
};

export const BIOME_ATMOSPHERE_PRESETS: Record<StageBiomeKey, AtmospherePreset> = {
  vigil: {
    background: 0x1a2826,
    fogColor: 0x20322f,
    fogNear: 28,
    fogFar: 138,
    fogDensity: 0.0068,
    hemiSky: 0xbfd8c8,
    hemiGround: 0x2d3528,
    hemiIntensity: 1.15,
    sunColor: 0xffe8c2,
    sunIntensity: 1.95,
    groundTint: 0xdce6cf,
    ambientParticleColor: 0xbef264,
    ambientParticleMode: 'leaf',
  },
  lantern: {
    background: 0x1c1733,
    fogColor: 0x261d42,
    fogNear: 24,
    fogFar: 122,
    fogDensity: 0.0078,
    hemiSky: 0xc4b5fd,
    hemiGround: 0x3b261d,
    hemiIntensity: 1.08,
    sunColor: 0xfdba74,
    sunIntensity: 1.78,
    groundTint: 0xe6c8a8,
    ambientParticleColor: 0xfbbf24,
    ambientParticleMode: 'petal',
  },
  ashen: {
    background: 0x2a1414,
    fogColor: 0x381b18,
    fogNear: 22,
    fogFar: 112,
    fogDensity: 0.0086,
    hemiSky: 0xfca5a5,
    hemiGround: 0x2b1713,
    hemiIntensity: 1.0,
    sunColor: 0xfb923c,
    sunIntensity: 1.9,
    groundTint: 0xc8a298,
    ambientParticleColor: 0xff6b35,
    ambientParticleMode: 'ember',
  },
  sunken: {
    background: 0x0f242c,
    fogColor: 0x14313b,
    fogNear: 20,
    fogFar: 108,
    fogDensity: 0.009,
    hemiSky: 0x67e8f9,
    hemiGround: 0x102128,
    hemiIntensity: 1.02,
    sunColor: 0x99f6e4,
    sunIntensity: 1.55,
    groundTint: 0x9ac6cb,
    ambientParticleColor: 0x2dd4bf,
    ambientParticleMode: 'spore',
  },
  royal: {
    background: 0x14152b,
    fogColor: 0x1d1d3d,
    fogNear: 24,
    fogFar: 118,
    fogDensity: 0.0079,
    hemiSky: 0x93c5fd,
    hemiGround: 0x29201a,
    hemiIntensity: 1.04,
    sunColor: 0xfde68a,
    sunIntensity: 1.82,
    groundTint: 0xd0c6b5,
    ambientParticleColor: 0xfef08a,
    ambientParticleMode: 'stardust',
  },
};

export const EXPLORE_SUBZONE_LABELS: Record<ExploreSubZoneId, string> = {
  south: 'Trại Khởi Đầu',
  west: 'Vùng Đèn Lồng',
  east: 'Vực Tàn Tích',
  north: 'Đài Cổng Bắc',
};

export const EXPLORE_SUBZONE_PRESETS: Record<ExploreSubZoneId, AtmospherePreset> = {
  // Nam: Trại Khởi Đầu — sáng ấm an toàn
  south: {
    background: 0x1f2d28,
    fogColor: 0x273a32,
    fogNear: 30,
    fogFar: 145,
    fogDensity: 0.0062,
    hemiSky: 0xd9ebd2,
    hemiGround: 0x3b3525,
    hemiIntensity: 1.24,
    sunColor: 0xfff0c8,
    sunIntensity: 2.05,
    groundTint: 0xe8e5cf,
    ambientParticleColor: 0xfde68a,
    ambientParticleMode: 'leaf',
  },
  // Tây: Vùng Đèn Lồng — vàng cam / tím lam
  west: {
    background: 0x1d1736,
    fogColor: 0x291f4a,
    fogNear: 24,
    fogFar: 120,
    fogDensity: 0.0079,
    hemiSky: 0xb7a7ff,
    hemiGround: 0x422616,
    hemiIntensity: 1.08,
    sunColor: 0xffb35c,
    sunIntensity: 1.8,
    groundTint: 0xe0c0b8,
    ambientParticleColor: 0xfb923c,
    ambientParticleMode: 'petal',
  },
  // Đông: Vực Tàn Tích — đỏ tro / cam rực
  east: {
    background: 0x2c1415,
    fogColor: 0x3b1a18,
    fogNear: 21,
    fogFar: 108,
    fogDensity: 0.0088,
    hemiSky: 0xf87171,
    hemiGround: 0x2b1511,
    hemiIntensity: 0.98,
    sunColor: 0xff7b39,
    sunIntensity: 1.92,
    groundTint: 0xc9968c,
    ambientParticleColor: 0xff5a2a,
    ambientParticleMode: 'ember',
  },
  // Bắc: Đài Cổng Bắc — xanh đêm / cyan hoàng kim
  north: {
    background: 0x0d1c36,
    fogColor: 0x13284a,
    fogNear: 26,
    fogFar: 128,
    fogDensity: 0.0073,
    hemiSky: 0x38bdf8,
    hemiGround: 0x21241a,
    hemiIntensity: 1.12,
    sunColor: 0xfef08a,
    sunIntensity: 1.88,
    groundTint: 0xb5d3dc,
    ambientParticleColor: 0x22d3ee,
    ambientParticleMode: 'stardust',
  },
};

function lerpHex(hexA: number, hexB: number, t: number): number {
  const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
  const rA = (hexA >> 16) & 0xff;
  const gA = (hexA >> 8) & 0xff;
  const bA = hexA & 0xff;
  const rB = (hexB >> 16) & 0xff;
  const gB = (hexB >> 8) & 0xff;
  const bB = hexB & 0xff;
  const r = Math.round(rA + (rB - rA) * clamped);
  const g = Math.round(gA + (gB - gA) * clamped);
  const b = Math.round(bA + (bB - bA) * clamped);
  return (r << 16) | (g << 8) | b;
}

function blendPresets(
  base: AtmospherePreset,
  zone: AtmospherePreset,
  zoneWeight: number
): AtmospherePreset {
  const w = zoneWeight < 0 ? 0 : zoneWeight > 1 ? 1 : zoneWeight;
  return {
    background: lerpHex(base.background, zone.background, w),
    fogColor: lerpHex(base.fogColor, zone.fogColor, w),
    fogNear: base.fogNear + (zone.fogNear - base.fogNear) * w,
    fogFar: base.fogFar + (zone.fogFar - base.fogFar) * w,
    fogDensity: base.fogDensity + (zone.fogDensity - base.fogDensity) * w,
    hemiSky: lerpHex(base.hemiSky, zone.hemiSky, w),
    hemiGround: lerpHex(base.hemiGround, zone.hemiGround, w),
    hemiIntensity: base.hemiIntensity + (zone.hemiIntensity - base.hemiIntensity) * w,
    sunColor: lerpHex(base.sunColor, zone.sunColor, w),
    sunIntensity: base.sunIntensity + (zone.sunIntensity - base.sunIntensity) * w,
    groundTint: lerpHex(base.groundTint, zone.groundTint, w),
    ambientParticleColor: lerpHex(base.ambientParticleColor, zone.ambientParticleColor, w),
    ambientParticleMode: w >= 0.5 ? zone.ambientParticleMode : base.ambientParticleMode,
  };
}

// Pre-blended lookup table for zero per-frame allocations: [biome][subZone]
const BLENDED_EXPLORE_PRESETS: Record<
  StageBiomeKey,
  Record<ExploreSubZoneId, AtmospherePreset>
> = {
  vigil: {
    south: blendPresets(BIOME_ATMOSPHERE_PRESETS.vigil, EXPLORE_SUBZONE_PRESETS.south, 0.72),
    west: blendPresets(BIOME_ATMOSPHERE_PRESETS.vigil, EXPLORE_SUBZONE_PRESETS.west, 0.76),
    east: blendPresets(BIOME_ATMOSPHERE_PRESETS.vigil, EXPLORE_SUBZONE_PRESETS.east, 0.76),
    north: blendPresets(BIOME_ATMOSPHERE_PRESETS.vigil, EXPLORE_SUBZONE_PRESETS.north, 0.78),
  },
  lantern: {
    south: blendPresets(BIOME_ATMOSPHERE_PRESETS.lantern, EXPLORE_SUBZONE_PRESETS.south, 0.65),
    west: blendPresets(BIOME_ATMOSPHERE_PRESETS.lantern, EXPLORE_SUBZONE_PRESETS.west, 0.8),
    east: blendPresets(BIOME_ATMOSPHERE_PRESETS.lantern, EXPLORE_SUBZONE_PRESETS.east, 0.7),
    north: blendPresets(BIOME_ATMOSPHERE_PRESETS.lantern, EXPLORE_SUBZONE_PRESETS.north, 0.74),
  },
  ashen: {
    south: blendPresets(BIOME_ATMOSPHERE_PRESETS.ashen, EXPLORE_SUBZONE_PRESETS.south, 0.6),
    west: blendPresets(BIOME_ATMOSPHERE_PRESETS.ashen, EXPLORE_SUBZONE_PRESETS.west, 0.7),
    east: blendPresets(BIOME_ATMOSPHERE_PRESETS.ashen, EXPLORE_SUBZONE_PRESETS.east, 0.82),
    north: blendPresets(BIOME_ATMOSPHERE_PRESETS.ashen, EXPLORE_SUBZONE_PRESETS.north, 0.72),
  },
  sunken: {
    south: blendPresets(BIOME_ATMOSPHERE_PRESETS.sunken, EXPLORE_SUBZONE_PRESETS.south, 0.62),
    west: blendPresets(BIOME_ATMOSPHERE_PRESETS.sunken, EXPLORE_SUBZONE_PRESETS.west, 0.68),
    east: blendPresets(BIOME_ATMOSPHERE_PRESETS.sunken, EXPLORE_SUBZONE_PRESETS.east, 0.68),
    north: blendPresets(BIOME_ATMOSPHERE_PRESETS.sunken, EXPLORE_SUBZONE_PRESETS.north, 0.75),
  },
  royal: {
    south: blendPresets(BIOME_ATMOSPHERE_PRESETS.royal, EXPLORE_SUBZONE_PRESETS.south, 0.62),
    west: blendPresets(BIOME_ATMOSPHERE_PRESETS.royal, EXPLORE_SUBZONE_PRESETS.west, 0.7),
    east: blendPresets(BIOME_ATMOSPHERE_PRESETS.royal, EXPLORE_SUBZONE_PRESETS.east, 0.7),
    north: blendPresets(BIOME_ATMOSPHERE_PRESETS.royal, EXPLORE_SUBZONE_PRESETS.north, 0.78),
  },
};

export function getBiomeAtmospherePreset(biome: StageBiomeKey): AtmospherePreset {
  return BIOME_ATMOSPHERE_PRESETS[biome] ?? BIOME_ATMOSPHERE_PRESETS.vigil;
}

export function resolveZoneAtPos(
  x: number,
  y: number,
  bounds: WorldBounds2D,
  stageType: StageType,
  biome: StageBiomeKey = 'vigil'
): ResolvedZoneInfo {
  const safeBiome: StageBiomeKey = biome in BIOME_ATMOSPHERE_PRESETS ? biome : 'vigil';
  if (stageType !== 'explore') {
    return {
      zoneId: 'arena',
      zoneLabel: BIOME_LABELS_VI[safeBiome],
      presetOverride: BIOME_ATMOSPHERE_PRESETS[safeBiome],
    };
  }

  const bw = Math.max(1, bounds.maxX - bounds.minX);
  const bh = Math.max(1, bounds.maxY - bounds.minY);
  const nx = Math.max(0, Math.min(1, (x - bounds.minX) / bw));
  const ny = Math.max(0, Math.min(1, (y - bounds.minY) / bh));

  let zoneId: ExploreSubZoneId;
  if (ny >= 0.68) {
    zoneId = 'south';
  } else if (ny <= 0.3) {
    zoneId = 'north';
  } else if (nx < 0.5) {
    zoneId = 'west';
  } else {
    zoneId = 'east';
  }

  return {
    zoneId,
    zoneLabel: EXPLORE_SUBZONE_LABELS[zoneId],
    presetOverride: BLENDED_EXPLORE_PRESETS[safeBiome][zoneId],
  };
}
