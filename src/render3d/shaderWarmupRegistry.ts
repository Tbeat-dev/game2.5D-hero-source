import type { HeroId } from './../game/types';

export type ShaderVariantKey =
  | 'sprite_actor_basic'
  | 'mesh_basic_normal'
  | 'mesh_basic_additive'
  | 'mesh_basic_fogless_ring'
  | 'mesh_standard_shadow_caster'
  | 'mesh_standard_env_lit'
  | 'atlas_fx_shader_normal'
  | 'atlas_fx_shader_additive'
  | 'unit_bars_instanced_shader'
  | 'particle_instanced_basic'
  | 'line_basic_ring'
  | 'kamui_dome_basic';

export const ALL_SHADER_VARIANT_KEYS: readonly ShaderVariantKey[] = [
  'sprite_actor_basic',
  'mesh_basic_normal',
  'mesh_basic_additive',
  'mesh_basic_fogless_ring',
  'mesh_standard_shadow_caster',
  'mesh_standard_env_lit',
  'atlas_fx_shader_normal',
  'atlas_fx_shader_additive',
  'unit_bars_instanced_shader',
  'particle_instanced_basic',
  'line_basic_ring',
  'kamui_dome_basic',
] as const;

export const HERO_SPECIAL_RIG_KEYS: Readonly<Record<HeroId, readonly string[]>> = {
  zoro: [],
  luffy: [
    'luffy_gear5_body_arm',
    'luffy_gear5_crater',
    'luffy_shared_textures',
    'luffy_cloud_atlas',
    'luffy_haki_glow',
    'luffy_vortex',
    'luffy_shockwave',
    'luffy_crack',
  ],
  naruto: ['naruto_rasengan_rig', 'naruto_rasengan_swirl_tex'],
  sasuke: ['sasuke_decoy_rig'],
  kakashi: ['kakashi_wood_decoy_rig', 'kakashi_kamui_dome_meshes'],
  doraemon: [
    'doraemon_clean_beam_tex',
    'doraemon_barrier_rig',
    'doraemon_door_rig',
  ],
  chopper: [],
  panda: [],
  thor: [],
  apocalypse: [],
  kurumi: [],
  thanhgiong: [],
  shadowblade: [],
};

export interface ShaderWarmupSummary {
  totalVariants: number;
  compiledCount: number;
  pendingKeys: ShaderVariantKey[];
  compiledKeys: ShaderVariantKey[];
  warmedHeroRigKeys: string[];
}

/**
 * Registry keyed by UNIQUE shader/material program variant rather than per-hero duplication.
 * Ensures every blend mode, shadow-caster flag, fog flag, and custom ShaderMaterial program
 * is represented during loading warmup so first-cast combat never triggers shader compile hitches.
 */
export class ShaderWarmupRegistry {
  private readonly registered = new Set<ShaderVariantKey>();
  private readonly compiled = new Set<ShaderVariantKey>();
  private readonly warmedHeroRigs = new Set<string>();

  constructor(initialVariants: readonly ShaderVariantKey[] = ALL_SHADER_VARIANT_KEYS) {
    for (const key of initialVariants) {
      this.registered.add(key);
    }
  }

  public registerVariant(key: ShaderVariantKey): void {
    this.registered.add(key);
  }

  public markCompiled(key: ShaderVariantKey): void {
    this.registered.add(key);
    this.compiled.add(key);
  }

  public isCompiled(key: ShaderVariantKey): boolean {
    return this.compiled.has(key);
  }

  public getPendingVariants(): ShaderVariantKey[] {
    const out: ShaderVariantKey[] = [];
    for (const key of this.registered) {
      if (!this.compiled.has(key)) out.push(key);
    }
    return out;
  }

  public isAllCompiled(): boolean {
    for (const key of this.registered) {
      if (!this.compiled.has(key)) return false;
    }
    return true;
  }

  public markHeroRigWarmed(rigKey: string): void {
    this.warmedHeroRigs.add(rigKey);
  }

  public getRequiredHeroRigKeys(heroes: readonly HeroId[]): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < heroes.length; i++) {
      const list = HERO_SPECIAL_RIG_KEYS[heroes[i]] ?? [];
      for (let j = 0; j < list.length; j++) {
        if (!seen.has(list[j])) {
          seen.add(list[j]);
          out.push(list[j]);
        }
      }
    }
    return out;
  }

  public getSummary(): ShaderWarmupSummary {
    return {
      totalVariants: this.registered.size,
      compiledCount: this.compiled.size,
      pendingKeys: this.getPendingVariants(),
      compiledKeys: Array.from(this.compiled),
      warmedHeroRigKeys: Array.from(this.warmedHeroRigs),
    };
  }
}
