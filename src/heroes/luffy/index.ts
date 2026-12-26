import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'luffy',
  tankId: '10000046',
  spec: getHeroSpec('luffy'),
  paths: {
    assetsDir: 'public/heroes/luffy',
    spritesDir: 'public/heroes/luffy/sprites',
    vfxDir: 'public/heroes/luffy/vfx',
    iconsDir: 'public/heroes/luffy/icons',
    audioDir: 'public/heroes/luffy/audio',
    runtimeActionScript: 'src/game/engine.ts',
    comboScript: 'src/game/combos/combo_luffy.ts',
    basicAttackScript: 'src/game/basicAutoAttack/basic_luffy.ts',
  },
};
