import { getTankCatalog } from '../catalog/tanks/catalog';
import { getHeroSpec, PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import { ZORO_ANIMATIONS, ZORO_SKINS } from '../catalog/zoroCatalog';
import {
  getHeroExtraAtlasFxUrls,
  getSharedExtraAtlasFxUrls,
  resolveAtlasDef,
} from '../render3d/atlasFx';
import {
  getHeroSakugaAtlasUrls,
  resolveMeleeSakugaComboVfx,
} from '../render3d/sakugaVfx';
import { MOBA_BASIC_DATA_BY_HERO } from './basicAutoAttack';
import { COMBO_DATA_BY_HERO } from './combos';
import type { GameMode, HeroId, ZoroSkinId } from './types';

/**
 * GOLDEN RULE (Pre-Match Hero VFX Preload):
 * Before entering any match, EVERY hero present in the match MUST have ALL of its
 * skill VFX, combo/basic attack atlases, Sakuga flipbooks, bullet sheets, special
 * textures, and icons preloaded and warmed up on the GPU so casts never stutter.
 *
 * Future heroes added to:
 * - PLAYABLE_HERO_ORDER / HERO_REGISTRY
 * - TANK_CATALOG
 * - COMBO_DATA_BY_HERO
 * - MOBA_BASIC_DATA_BY_HERO
 * - MELEE_SAKUGA_PRESETS
 * are automatically discovered by this manifest with zero extra preload lists.
 *
 * Only non-catalog bespoke textures (e.g. procedural rig atlases) belong in
 * HERO_SPECIAL_VFX_URLS below.
 */
export const HERO_SPECIAL_VFX_URLS: Partial<Record<HeroId, readonly string[]>> = {
  doraemon: [
    '/heroes/doraemon/vfx/lanpangzi03_body.png',
    '/heroes/doraemon/vfx/lanpangzi03_cannon.png',
  ],
  luffy: [
    '/heroes/luffy/vfx/luffy_cloud_atlas.png',
    '/assets/aistudio/image_e6348153.png',
  ],
  shadowblade: [
    '/heroes/shadowblade/assets/runtime/html5/assets_m4/054b5db5094acc43350e_body_0.png',
    '/heroes/shadowblade/assets/runtime/html5/assets_m4/054b5db5094acc43350e_shadow_0.png',
    '/heroes/shadowblade/assets/runtime/html5/assets_m4/fa2c5a1903f4f6f6e3eb_cannon_0.png',
  ],
};

export interface MatchVfxRequest {
  heroId: HeroId;
  zoroSkin?: ZoroSkinId;
  mode: GameMode;
  botHeroId?: HeroId;
  extraHeroIds?: readonly HeroId[];
}

export interface MatchVfxManifest {
  heroIds: HeroId[];
  sharedVfxUrls: string[];
  heroVfxUrls: string[];
  vfxUrls: string[];
  iconUrls: string[];
}

export interface HeroVfxCoverageReport {
  heroId: HeroId;
  referencedAtlasKeys: string[];
  missingAtlasKeys: string[];
  vfxUrls: string[];
  iconUrls: string[];
}

function pushUnique(target: string[], seen: Set<string>, url?: string | null): void {
  if (!url || typeof url !== 'string' || seen.has(url)) return;
  seen.add(url);
  target.push(url);
}

/**
 * Returns the deduplicated list of ALL heroes present in the match.
 */
export function collectPresentHeroIds(req: MatchVfxRequest): HeroId[] {
  const out: HeroId[] = [];
  const seen = new Set<HeroId>();
  const add = (id?: HeroId) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push(id);
  };

  add(req.heroId);
  if (req.mode === 'pvp' && req.botHeroId) {
    add(req.botHeroId);
  }
  if (req.extraHeroIds) {
    for (const extraId of req.extraHeroIds) {
      add(extraId);
    }
  }
  return out;
}

/**
 * Automatically discovers every atlas key (`sakuga_*`, `grid:*`, `catalog:*`)
 * referenced by a hero's combo data, basic auto-attack data, and melee Sakuga presets.
 */
export function collectHeroComboAtlasKeys(heroId: HeroId): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  const add = (key?: string | null) => {
    if (!key || typeof key !== 'string' || seen.has(key)) return;
    seen.add(key);
    keys.push(key);
  };

  const comboData = (COMBO_DATA_BY_HERO as Partial<Record<string, (typeof COMBO_DATA_BY_HERO)[keyof typeof COMBO_DATA_BY_HERO]>>)[heroId];
  if (comboData) {
    for (const step of comboData.steps) {
      for (const layer of step.layers) {
        add(layer.atlas);
      }
    }
  }

  const basicData = (MOBA_BASIC_DATA_BY_HERO as Partial<Record<string, (typeof MOBA_BASIC_DATA_BY_HERO)[keyof typeof MOBA_BASIC_DATA_BY_HERO]>>)[heroId];
  if (basicData) {
    for (const variant of basicData.variants) {
      for (const layer of variant.swingLayers) {
        add(layer.atlas);
      }
      for (const layer of variant.impactLayers) {
        add(layer.atlas);
      }
    }
  }

  for (let step = 1; step <= 3; step++) {
    const preset = resolveMeleeSakugaComboVfx(heroId, step);
    if (!preset) continue;
    add(preset.slashAnim);
    add(preset.impactAnim);
    add(preset.secondarySlash?.anim);
    add(preset.finisherBurst?.anim);
  }

  return keys;
}

/**
 * Collects ALL VFX asset URLs required by a single hero (bullets, skill animations,
 * per-frame atlases, Sakuga flipbooks, extra grid atlases, combo/basic atlases,
 * and bespoke special VFX textures).
 */
export function collectHeroSkillVfxUrls(heroId: HeroId, zoroSkin?: ZoroSkinId): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const add = (url?: string | null) => pushUnique(urls, seen, url);

  // 1. Declarative hero Sakuga & extra grid atlas helpers
  for (const url of getHeroSakugaAtlasUrls(heroId)) add(url);
  for (const url of getHeroExtraAtlasFxUrls(heroId)) add(url);

  // 2. Auto-discovered combo / basic-attack / Sakuga-preset atlases
  const atlasKeys = collectHeroComboAtlasKeys(heroId);
  for (const key of atlasKeys) {
    const { def } = resolveAtlasDef(key);
    if (!def) continue;
    add(def.atlasUrl);
    for (const frame of def.frames) {
      add(frame.atlasUrl);
    }
  }

  // 3. Bespoke non-catalog VFX textures (e.g. Doraemon body/cannon, Luffy cloud atlas)
  const special = HERO_SPECIAL_VFX_URLS[heroId];
  if (special) {
    for (const url of special) add(url);
  }

  // 4. Hero bullet sheets & catalog animation atlases (all frames)
  if (heroId === 'zoro') {
    const activeSkin = ZORO_SKINS[zoroSkin ?? '593'] ?? ZORO_SKINS['593'];
    add(activeSkin.bullet1Url);
    add(activeSkin.bullet2Url);
    add(activeSkin.bullet3Url);
    for (const anim of Object.values(ZORO_ANIMATIONS)) {
      add(anim.atlasUrl);
    }
  }

  const entry = getTankCatalog(heroId);
  if (entry) {
    add(entry.basicBullet?.url);
    for (const sb of Object.values(entry.skillBullets)) {
      add(sb?.url);
    }
    for (const anim of Object.values(entry.animations)) {
      add(anim.atlasUrl);
      for (const frame of anim.frames) {
        add(frame.atlasUrl);
      }
    }
  }

  // 5. Kakashi Q can copy E-skills from PvE/training enemies (apocalypse, chopper, zoro).
  if (heroId === 'kakashi') {
    const copySpecs: Array<{ id: HeroId; anims: readonly string[] }> = [
      { id: 'apocalypse', anims: ['skill_tianqi02', 'skill_tianqi03', 'tianqi02_blow'] },
      { id: 'chopper', anims: ['skill_xiaolimao01', 'buff_xiaolimao01'] },
      { id: 'zoro', anims: ['skill_suolong03'] },
    ];
    for (const spec of copySpecs) {
      const cat = getTankCatalog(spec.id);
      if (!cat) continue;
      add(cat.skillBullets.e?.url);
      for (const animKey of spec.anims) {
        const anim = cat.animations[animKey];
        if (!anim) continue;
        add(anim.atlasUrl);
        for (const frame of anim.frames) {
          add(frame.atlasUrl);
        }
      }
    }
  }

  return urls;
}

/**
 * Collects avatar + passive + Q/E/R skill icon URLs for a single hero.
 */
export function collectHeroIconUrls(heroId: HeroId): string[] {
  const spec = getHeroSpec(heroId);
  const urls: string[] = [];
  const seen = new Set<string>();
  pushUnique(urls, seen, spec.avatarUrl);
  pushUnique(urls, seen, spec.passiveIconUrl);
  pushUnique(urls, seen, spec.skills.q.iconUrl);
  pushUnique(urls, seen, spec.skills.e.iconUrl);
  pushUnique(urls, seen, spec.skills.r.iconUrl);
  return urls;
}

/**
 * Builds the complete pre-match VFX & icon manifest strictly covering
 * shared arena VFX plus ALL heroes present in the match.
 */
export function collectMatchVfxManifest(req: MatchVfxRequest): MatchVfxManifest {
  const heroIds = collectPresentHeroIds(req);
  const sharedVfxUrls = Array.from(new Set(getSharedExtraAtlasFxUrls()));
  const heroVfxUrls: string[] = [];
  const heroVfxSeen = new Set<string>();
  const iconUrls: string[] = [];
  const iconSeen = new Set<string>();

  for (const id of heroIds) {
    for (const url of collectHeroSkillVfxUrls(id, id === 'zoro' ? req.zoroSkin : undefined)) {
      pushUnique(heroVfxUrls, heroVfxSeen, url);
    }
    for (const url of collectHeroIconUrls(id)) {
      pushUnique(iconUrls, iconSeen, url);
    }
  }

  const vfxUrls: string[] = [];
  const vfxSeen = new Set<string>();
  for (const url of sharedVfxUrls) pushUnique(vfxUrls, vfxSeen, url);
  for (const url of heroVfxUrls) pushUnique(vfxUrls, vfxSeen, url);

  return {
    heroIds,
    sharedVfxUrls,
    heroVfxUrls,
    vfxUrls,
    iconUrls,
  };
}

/**
 * Pure audit helper used by unit tests to enforce the Golden Rule across
 * every current and future playable hero.
 */
export function auditHeroVfxCoverage(heroId: HeroId): HeroVfxCoverageReport {
  const referencedAtlasKeys = collectHeroComboAtlasKeys(heroId);
  const vfxUrls = collectHeroSkillVfxUrls(heroId);
  const vfxSet = new Set(vfxUrls);
  const missingAtlasKeys: string[] = [];

  for (const key of referencedAtlasKeys) {
    const { def } = resolveAtlasDef(key);
    if (!def) {
      missingAtlasKeys.push(`${key} (unresolved)`);
      continue;
    }
    if (def.atlasUrl && !vfxSet.has(def.atlasUrl)) {
      missingAtlasKeys.push(`${key} (${def.atlasUrl})`);
      continue;
    }
    for (const frame of def.frames) {
      if (frame.atlasUrl && !vfxSet.has(frame.atlasUrl)) {
        missingAtlasKeys.push(`${key} (${frame.atlasUrl})`);
        break;
      }
    }
  }

  return {
    heroId,
    referencedAtlasKeys,
    missingAtlasKeys,
    vfxUrls,
    iconUrls: collectHeroIconUrls(heroId),
  };
}

export function auditAllPlayableHeroesVfxCoverage(): HeroVfxCoverageReport[] {
  return PLAYABLE_HERO_ORDER.map((heroId) => auditHeroVfxCoverage(heroId));
}
