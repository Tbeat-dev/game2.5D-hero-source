import {
  DEFAULT_PVP_HP_MULTIPLIER,
  DEFAULT_WORLD_HEIGHT,
  DEFAULT_WORLD_WIDTH,
  MODE_RULES,
  getModeRules,
  getWorldBounds,
  registerModeRules,
  unregisterModeRules,
  type GameModeCameraConfig,
  type GameModeFeatures,
  type GameModeHudConfig,
  type GameModeRules,
} from './types';

const ARENA_BOUNDS = () => ({
  minX: 0,
  maxX: DEFAULT_WORLD_WIDTH,
  minY: 0,
  maxY: DEFAULT_WORLD_HEIGHT,
});

export const PVP_MODE_RULES: GameModeRules = {
  id: 'pvp',
  label: 'Đấu Trường PvP 1v1',
  worldBounds: ARENA_BOUNDS,
  hpMultiplier: DEFAULT_PVP_HP_MULTIPLIER,
  baseManaRegen: 13,
  features: {
    chests: false,
    waves: false,
    dummies: false,
    trainingArena: false,
    bots: true,
    pvpCombat: true,
    leveling: false,
  },
  camera: { presetId: 'hd2d', viewLock: 'follow' },
  hud: {
    showBotPanel: true,
    showWaveCounter: false,
    showTrainingDebug: false,
    bannerLabel: 'PvP 1v1',
  },
};

export const TRAINING_MODE_RULES: GameModeRules = {
  id: 'training',
  label: 'Trường Luyện Tập',
  worldBounds: ARENA_BOUNDS,
  hpMultiplier: 1,
  baseManaRegen: 11,
  features: {
    chests: false,
    waves: false,
    dummies: false,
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
    bannerLabel: 'Trường Luyện Tập (Rỗng)',
  },
};

registerModeRules(PVP_MODE_RULES);
registerModeRules(TRAINING_MODE_RULES);

export {
  DEFAULT_PVP_HP_MULTIPLIER,
  DEFAULT_WORLD_HEIGHT,
  DEFAULT_WORLD_WIDTH,
  MODE_RULES,
  getModeRules,
  getWorldBounds,
  registerModeRules,
  unregisterModeRules,
};
export type {
  GameModeCameraConfig,
  GameModeFeatures,
  GameModeHudConfig,
  GameModeRules,
};
