import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'zoro',
  tankId: '10000077',
  spec: getHeroSpec('zoro'),
  paths: {
    assetsDir: 'public/heroes/zoro',
    spritesDir: 'public/heroes/zoro/sprites',
    vfxDir: 'public/heroes/zoro/vfx',
    iconsDir: 'public/heroes/zoro/icons',
    audioDir: 'public/heroes/zoro/audio',
    runtimeActionScript: 'src/game/engine.ts',
    voiceDir: 'public/heroes/zoro/voice',
    comboScript: 'src/game/combos/combo_zoro.ts',
    basicAttackScript: 'src/game/basicAutoAttack/basic_zoro.ts',
  },
};
