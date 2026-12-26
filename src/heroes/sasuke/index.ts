import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'sasuke',
  tankId: '10000093',
  spec: getHeroSpec('sasuke'),
  paths: {
    assetsDir: 'public/heroes/sasuke',
    spritesDir: 'public/heroes/sasuke/sprite',
    vfxDir: 'public/heroes/sasuke/vfx',
    iconsDir: 'public/heroes/sasuke/icons',
    audioDir: 'public/heroes/sasuke/audio',
    runtimeActionScript: 'src/game/engine.ts',
    comboScript: 'src/game/combos/combo_sasuke.ts',
    basicAttackScript: 'src/game/basicAutoAttack/basic_sasuke.ts',
  },
};
