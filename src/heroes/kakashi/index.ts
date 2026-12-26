import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'kakashi',
  tankId: '10000055',
  spec: getHeroSpec('kakashi'),
  paths: {
    assetsDir: 'public/heroes/kakashi',
    spritesDir: 'public/heroes/kakashi/sprites',
    vfxDir: 'public/heroes/kakashi/vfx',
    iconsDir: 'public/heroes/kakashi/icons',
    audioDir: 'public/heroes/kakashi/audio',
    runtimeActionScript: 'src/game/engine.ts',
    comboScript: 'src/game/combos/combo_kakashi.ts',
    basicAttackScript: 'src/game/basicAutoAttack/basic_kakashi.ts',
  },
};
