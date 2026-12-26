import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'naruto',
  tankId: '10000044',
  spec: getHeroSpec('naruto'),
  paths: {
    assetsDir: 'public/heroes/naruto',
    spritesDir: 'public/heroes/naruto/sprites',
    vfxDir: 'public/heroes/naruto/vfx',
    iconsDir: 'public/heroes/naruto/icons',
    audioDir: 'public/heroes/naruto/audio',
    runtimeActionScript: 'src/game/engine.ts',
    comboScript: 'src/game/combos/combo_naruto.ts',
    basicAttackScript: 'src/game/basicAutoAttack/basic_naruto.ts',
  },
};
