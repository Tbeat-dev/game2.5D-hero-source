import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'panda',
  tankId: '10000003',
  spec: getHeroSpec('panda'),
  paths: {
    assetsDir: 'public/heroes/panda',
    spritesDir: 'public/heroes/panda/sprites',
    vfxDir: 'public/heroes/panda/vfx',
    iconsDir: 'public/heroes/panda/icons',
    audioDir: 'public/heroes/panda/audio',
    runtimeActionScript: 'src/game/engine.ts',
    comboScript: 'src/game/combos/combo_po.ts',
    basicAttackScript: 'src/game/basicAutoAttack/basic_po.ts',
  },
};
