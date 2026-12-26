import { HERO_REGISTRY, getHeroSpec, type HeroSpec } from '../catalog/tanks/registry';
import { ZORO_SKINS, ZORO_SPRITE_CLIPS, type ZoroSpriteState } from '../catalog/zoroCatalog';
import { DEFAULT_BALANCE_CONFIG } from './balance.config';
import {
  TANK_SPRITE_CONFIG,
  isTankSpriteHero,
  type TankSpriteState,
} from './tankSpriteCatalog';
import { HERO_SKILL_TARGET_CONFIGS, type SkillIndicatorType, type SkillSlot } from './skillTargeting';
import type { HeroId, ZoroSkinId } from './types';

export type ExtendedAnimState = 'idle' | 'running' | 'attack' | 'hit' | 'dodge' | 'death';
export type CoreSpriteClipState = TankSpriteState | ZoroSpriteState;

export interface AdaptedPassiveSpec {
  name: string;
  summary: string;
  iconUrl?: string;
}

export interface AdaptedSkillSpec {
  slot: SkillSlot;
  key: 'Q' | 'E' | 'R';
  nativeId?: number;
  name: string;
  shortName: string;
  description: string;
  cooldownSec: number;
  cooldownLabel: string;
  manaCost: number;
  costLabel: string;
  maxCharges: number;
  rechargeIntervalSec: number;
  rangeWorld: number;
  targetType: SkillIndicatorType;
  color: string;
  iconUrl?: string;
  affectedByCdr: boolean;
}

export interface SpriteClipInfo {
  state: CoreSpriteClipState;
  frameCount: number;
  fps: number;
  durationSec: number;
  hasDedicatedAsset: boolean;
}

export interface HeroSpriteAdapterInfo {
  heroId: HeroId;
  directions: 8;
  basePath: string;
  clips: Record<CoreSpriteClipState, SpriteClipInfo>;
  missingClips: readonly ('hit' | 'dodge' | 'death')[];
  has3dUltimateForm: boolean;
}

export interface HeroSkillAdapterSpec {
  heroId: HeroId;
  name: string;
  title: string;
  role: HeroSpec['role'];
  roleLabel: string;
  attackSchool: HeroSpec['attackSchool'];
  color: string;
  accent: string;
  avatarUrl?: string;
  passive: AdaptedPassiveSpec;
  skills: Record<SkillSlot, AdaptedSkillSpec>;
  sprite: HeroSpriteAdapterInfo;
  has3dUltimateForm: boolean;
  availableSkinIds: readonly ZoroSkinId[];
  activeSkinId: ZoroSkinId | null;
}

export interface MissingClipFallbackTransform {
  requestedState: 'hit' | 'dodge' | 'death';
  fallbackClip: CoreSpriteClipState;
  flashTimer: number;
  squashX: number;
  squashY: number;
  alpha: number;
  tiltRad: number;
  liftMeters: number;
  afterImageTint: string | null;
}

const SLOTS: readonly SkillSlot[] = ['q', 'e', 'r'];
const MISSING_STATES = ['hit', 'dodge', 'death'] as const;
const ZORO_SKIN_IDS: readonly ZoroSkinId[] = ['593', '595', '10641', '10642'];

function buildClipInfo(
  state: CoreSpriteClipState,
  frameCount: number,
  fps: number
): SpriteClipInfo {
  const safeFrames = Math.max(1, Math.floor(frameCount));
  const safeFps = Math.max(1, fps);
  return {
    state,
    frameCount: safeFrames,
    fps: safeFps,
    durationSec: safeFrames / safeFps,
    hasDedicatedAsset: true,
  };
}

/**
 * Reads authentic sprite clip metadata dynamically from TANK_SPRITE_CONFIG / ZORO_SPRITE_CLIPS.
 * Never hardcodes frame counts (e.g. Sasuke running/attack = 7f, Chopper attack = 16f).
 */
export function getHeroSpriteClipInfo(heroId: HeroId): HeroSpriteAdapterInfo {
  if (heroId === 'zoro') {
    return {
      heroId,
      directions: 8,
      basePath: '/heroes/zoro/sprites',
      clips: {
        idle: buildClipInfo('idle', ZORO_SPRITE_CLIPS.idle.frameCount, ZORO_SPRITE_CLIPS.idle.fps),
        running: buildClipInfo(
          'running',
          ZORO_SPRITE_CLIPS.running.frameCount,
          ZORO_SPRITE_CLIPS.running.fps
        ),
        attack: buildClipInfo(
          'attack',
          ZORO_SPRITE_CLIPS.attack.frameCount,
          ZORO_SPRITE_CLIPS.attack.fps
        ),
      },
      missingClips: MISSING_STATES,
      has3dUltimateForm: false,
    };
  }

  if (isTankSpriteHero(heroId)) {
    const entry = TANK_SPRITE_CONFIG[heroId];
    return {
      heroId,
      directions: 8,
      basePath: entry.basePath ?? `/heroes/${heroId}/sprites`,
      clips: {
        idle: buildClipInfo('idle', entry.clips.idle.frameCount, entry.clips.idle.fps),
        running: buildClipInfo(
          'running',
          entry.clips.running.frameCount,
          entry.clips.running.fps
        ),
        attack: buildClipInfo('attack', entry.clips.attack.frameCount, entry.clips.attack.fps),
      },
      missingClips: MISSING_STATES,
      has3dUltimateForm: heroId === 'luffy',
    };
  }

  // Defensive fallback for unknown IDs
  return {
    heroId,
    directions: 8,
    basePath: `/heroes/${heroId}/sprites`,
    clips: {
      idle: buildClipInfo('idle', 8, 6),
      running: buildClipInfo('running', 8, 9),
      attack: buildClipInfo('attack', 9, 12),
    },
    missingClips: MISSING_STATES,
    has3dUltimateForm: false,
  };
}

/**
 * Normalizes hero Passive + Q/E/R skill metadata from registry, balance config,
 * targeting config, and Zoro skin overrides.
 */
export function getAdaptedHeroSkills(
  heroId: HeroId,
  zoroSkin?: ZoroSkinId | null
): HeroSkillAdapterSpec {
  const spec = getHeroSpec(heroId);
  const resolvedId = spec.id;
  const balanceHero = DEFAULT_BALANCE_CONFIG.heroes[resolvedId];
  const targetCfg = HERO_SKILL_TARGET_CONFIGS[resolvedId];
  const resolvedSkin: ZoroSkinId | null =
    resolvedId === 'zoro'
      ? zoroSkin && zoroSkin in ZORO_SKINS
        ? zoroSkin
        : '593'
      : null;
  const skinSpec = resolvedSkin ? ZORO_SKINS[resolvedSkin] : null;

  const skills = {} as Record<SkillSlot, AdaptedSkillSpec>;
  for (const slot of SLOTS) {
    const uiSkill = spec.skills[slot];
    const balSkill = balanceHero.skills[slot];
    const tgt = targetCfg[slot];
    const skinIconUrl =
      skinSpec && slot === 'q'
        ? skinSpec.iconQUrl
        : skinSpec && slot === 'e'
          ? skinSpec.iconEUrl
          : undefined;

    skills[slot] = {
      slot,
      key: uiSkill.key,
      nativeId: uiSkill.nativeId,
      name: uiSkill.name,
      shortName: uiSkill.shortName,
      description: uiSkill.description,
      cooldownSec: balSkill.cooldown,
      cooldownLabel: uiSkill.cooldownLabel,
      manaCost: balSkill.manaCost,
      costLabel: uiSkill.costLabel,
      maxCharges: Math.max(1, balSkill.maxCharges || uiSkill.maxCharges || 1),
      rechargeIntervalSec: Math.max(0, balSkill.rechargeInterval || 0),
      rangeWorld: balSkill.range > 0 ? balSkill.range : tgt.castRange,
      targetType: tgt.type,
      color: uiSkill.color,
      iconUrl: skinIconUrl ?? uiSkill.iconUrl ?? spec.avatarUrl,
      affectedByCdr: balSkill.affectedByCdr,
    };
  }

  return {
    heroId: resolvedId,
    name: spec.name,
    title: spec.title,
    role: spec.role,
    roleLabel: spec.roleLabel,
    attackSchool: spec.attackSchool,
    color: spec.color,
    accent: spec.accent,
    avatarUrl: spec.avatarUrl,
    passive: {
      name: spec.passiveName,
      summary: spec.passiveSummary,
      iconUrl: spec.passiveIconUrl ?? spec.avatarUrl,
    },
    skills,
    sprite: getHeroSpriteClipInfo(resolvedId),
    has3dUltimateForm: resolvedId === 'luffy',
    availableSkinIds: resolvedId === 'zoro' ? ZORO_SKIN_IDS : [],
    activeSkinId: resolvedSkin,
  };
}

export function getAllAdaptedHeroSpecs(): HeroSkillAdapterSpec[] {
  return (Object.keys(HERO_REGISTRY) as HeroId[]).map((id) => getAdaptedHeroSkills(id));
}

/**
 * Safe visual fallback for sprite states absent on disk (`hit`, `dodge`, `death`).
 * Guarantees actors never crash or try to fetch missing PNG frames.
 */
export function resolveMissingClipFallback(
  state: 'hit' | 'dodge' | 'death',
  options?: { isMoving?: boolean; facingDirSign?: number; accentColor?: string }
): MissingClipFallbackTransform {
  const dirSign = options?.facingDirSign && options.facingDirSign < 0 ? -1 : 1;
  if (state === 'hit') {
    return {
      requestedState: 'hit',
      fallbackClip: options?.isMoving ? 'running' : 'idle',
      flashTimer: 0.14,
      squashX: 1.14,
      squashY: 0.88,
      alpha: 1,
      tiltRad: -0.09 * dirSign,
      liftMeters: 0.04,
      afterImageTint: null,
    };
  }
  if (state === 'dodge') {
    return {
      requestedState: 'dodge',
      fallbackClip: 'running',
      flashTimer: 0.06,
      squashX: 1.24,
      squashY: 0.78,
      alpha: 0.82,
      tiltRad: 0.18 * dirSign,
      liftMeters: 0.1,
      afterImageTint: options?.accentColor ?? '#38bdf8',
    };
  }
  return {
    requestedState: 'death',
    fallbackClip: 'idle',
    flashTimer: 0.25,
    squashX: 1.22,
    squashY: 0.56,
    alpha: 0.35,
    tiltRad: 0.55 * dirSign,
    liftMeters: 0,
    afterImageTint: null,
  };
}

/**
 * Resolves any requested animation state to a real clip that exists on disk.
 */
export function resolvePlayableSpriteClip(
  heroId: HeroId,
  requested: ExtendedAnimState,
  isMoving = false
): { clip: SpriteClipInfo; isFallback: boolean } {
  const info = getHeroSpriteClipInfo(heroId);
  if (requested === 'idle' || requested === 'running' || requested === 'attack') {
    return { clip: info.clips[requested], isFallback: false };
  }
  const fb = resolveMissingClipFallback(requested, { isMoving });
  return { clip: info.clips[fb.fallbackClip], isFallback: true };
}
