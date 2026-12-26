/**
 * U3 Scenario 2: hero-select.spec.ts
 * Verifies all 10 heroes selectable, stats match config, persistence across reload,
 * corrupt localStorage recovery, double-click Start safety, and mode switching.
 */
import { PLAYABLE_HERO_ORDER } from '../../src/catalog/tanks/registry';

export const SCENARIO_ID = 'hero-select';
export const HERO_IDS = PLAYABLE_HERO_ORDER;
export const PLAYWRIGHT_STEPS = [
  'corrupt localStorage sylvan-sanctum-lobby-v1 -> reload -> recover to defaults',
  'open select screen -> select each of 10 heroes -> verify name/role/skill MP cost',
  'select naruto -> reload -> verify lastHero persists as naruto',
  'switch modes (pve/pvp/training) -> verify selected hero does not reset',
  'double-click Start button -> verify only one match initializes',
];
