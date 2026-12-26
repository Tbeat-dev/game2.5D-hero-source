import type { HeroId } from '../game/types';

export interface HeroSpriteScaleSpec {
  anchorY: number;
  heightMeters: number;
}

/**
 * 3D world-space heights (in meters) for hero billboard sprites.
 * Sized ~1.55x larger than the legacy 3.1-3.4m values so pixel-art and
 * composite heroes stay crisp and unmistakable inside dense skill VFX.
 */
export const HERO_SPRITE_SCALE_CONFIG: Record<HeroId, HeroSpriteScaleSpec> = {
  chopper: { anchorY: 6 / 60, heightMeters: 4.85 },
  apocalypse: { anchorY: 10 / 68, heightMeters: 5.0 },
  panda: { anchorY: 10 / 64, heightMeters: 5.3 },
  thor: { anchorY: 11 / 68, heightMeters: 5.25 },
  kakashi: { anchorY: 10 / 64, heightMeters: 5.15 },
  naruto: { anchorY: 10 / 68, heightMeters: 5.15 },
  doraemon: { anchorY: 13 / 88, heightMeters: 5.85 },
  luffy: { anchorY: 10 / 64, heightMeters: 5.15 },
  sasuke: { anchorY: 14 / 92, heightMeters: 5.15 },
  zoro: { anchorY: 11 / 68, heightMeters: 5.2 },
  kurumi: { anchorY: 11 / 68, heightMeters: 5.05 },
  thanhgiong: { anchorY: 11 / 68, heightMeters: 5.15 },
  shadowblade: { anchorY: 10 / 64, heightMeters: 5.15 },
};

export const HERO_SPRITE_RENDER_ORDER = 4;

/**
 * Character-centered auras, mantles, and shields should draw behind hero sprites
 * (renderOrder 3 < 4) so active buffs frame the hero instead of hiding them.
 */
const BEHIND_ACTOR_BILLBOARD_ANIMS = new Set([
  'si_leishenk',
  'buff_zuozhu5',
  'buff_zuozhu01',
  'buff_xiaolimao02',
  'skill_xiaolimao02',
  'buff_xuanwo_r01',
  'buff_lanpangzi01',
  'buff_xiongmao01',
]);

/**
 * Draw Doraemon's spinning Take-copter above his sprite (4) and strictly below
 * the ornate overhead unit bar (4.5) so it stays visible without hiding HP.
 */
export const DORAEMON_FLIGHT_HALO_RENDER_ORDER = 4.2;

/**
 * Keep the Take-copter disc proportioned to Doraemon's 88x88 mecha helmet crown.
 */
export const DORAEMON_FLIGHT_HALO_SIZE_MULT = 0.68;

/**
 * Distance (in meters along the camera/billboard UP vector) from Doraemon's
 * sprite foot anchor (y=75 in the 88x88 frame) to right atop his helmet crown
 * (y=12 idle/attack, y=9..14 running).
 */
export function computeDoraemonFlightHaloHeadOffset(squashY = 1): number {
  const spec = HERO_SPRITE_SCALE_CONFIG.doraemon;
  const footToCrownPx = 75 - 8;
  return (footToCrownPx / 88) * spec.heightMeters * squashY;
}

export const PANDA_VFX_SCALE_BOOSTS = {
  shield: 1.85,
  aura: 1.18,
  roll: 1.28,
  skill: 1.05,
  default: 0.95,
} as const;

export function resolvePandaVfxScaleBoost(anim: string): number {
  if (anim === 'buff_xiongmao01') return PANDA_VFX_SCALE_BOOSTS.shield;
  if (anim === 'buff_xiongmao02') return PANDA_VFX_SCALE_BOOSTS.aura;
  if (anim === 'buff_xiongmao03') return PANDA_VFX_SCALE_BOOSTS.roll;
  if (anim === 'skill_xiongmao01' || anim === 'blow_xiongmao_k') return PANDA_VFX_SCALE_BOOSTS.skill;
  return PANDA_VFX_SCALE_BOOSTS.default;
}

export function resolveBillboardSkillRenderOrder(anim: string): number {
  return BEHIND_ACTOR_BILLBOARD_ANIMS.has(anim) ? 3 : 5;
}

export function resolveAdditiveVfxOpacity(
  isAdditive: boolean,
  isBehindActorAura: boolean
): number {
  if (!isAdditive) return 0.96;
  return isBehindActorAura ? 0.88 : 0.78;
}
