import type { WorldBounds2D } from '../collision3d';
import type { GameMode } from '../types';

export interface GameModeFeatures {
  /** Chests spawn and can be opened. */
  chests: boolean;
  /** Wave progression / enemy spawns. */
  waves: boolean;
  /** Training dummies (6 respawning dummies in training mode, 1 static in pve). */
  dummies: boolean;
  /** Uses the 6-dummy respawning training arena & debug panel. */
  trainingArena: boolean;
  /** Spawns an AI bot opponent. */
  bots: boolean;
  /** Hero-vs-hero combat (opponent targeting, PvP mana regen, PvP banners/HUD). */
  pvpCombat: boolean;
  /** Enables XP / leveling system. */
  leveling: boolean;
}

export interface GameModeCameraConfig {
  presetId: 'hd2d' | 'close' | 'iso';
  viewLock: 'follow' | 'free';
}

export interface GameModeHudConfig {
  showBotPanel: boolean;
  showWaveCounter: boolean;
  showTrainingDebug: boolean;
  bannerLabel: string;
}

export interface GameModeRules {
  id: string;
  label: string;
  worldBounds: () => WorldBounds2D;
  hpMultiplier: number;
  baseManaRegen: number;
  features: GameModeFeatures;
  camera: GameModeCameraConfig;
  hud: GameModeHudConfig;
  spawn?: (ctx: unknown) => void;
  onTick?: (ctx: unknown, dt: number) => void;
  checkEnd?: (ctx: unknown) => 'playing' | 'victory' | 'gameover' | null;
}

export const DEFAULT_WORLD_WIDTH = 1800;
export const DEFAULT_WORLD_HEIGHT = 1300;
export const DEFAULT_PVP_HP_MULTIPLIER = 4;

export const MODE_RULES = new Map<string, GameModeRules>();

export function registerModeRules(rules: GameModeRules): void {
  MODE_RULES.set(rules.id, rules);
}

export function unregisterModeRules(id: string): boolean {
  return MODE_RULES.delete(id);
}

export function getModeRules(mode: GameMode | string): GameModeRules {
  const found = MODE_RULES.get(mode);
  if (found) return found;
  const fallback = MODE_RULES.get('training');
  if (fallback) return fallback;
  return {
    id: mode,
    label: mode,
    worldBounds: () => ({ minX: 0, maxX: DEFAULT_WORLD_WIDTH, minY: 0, maxY: DEFAULT_WORLD_HEIGHT }),
    hpMultiplier: 1,
    baseManaRegen: 11,
    features: {
      chests: true,
      waves: false,
      dummies: true,
      trainingArena: true,
      bots: false,
      pvpCombat: false,
      leveling: true,
    },
    camera: { presetId: 'hd2d', viewLock: 'follow' },
    hud: {
      showBotPanel: false,
      showWaveCounter: false,
      showTrainingDebug: true,
      bannerLabel: 'Trường Luyện — Hình Nhân Luyện Tập',
    },
  };
}

export function getWorldBounds(mode: GameMode | string): WorldBounds2D {
  return getModeRules(mode).worldBounds();
}
