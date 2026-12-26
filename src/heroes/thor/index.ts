import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'thor',
  tankId: '10000039',
  spec: getHeroSpec('thor'),
  paths: {
    assetsDir: 'public/heroes/thor',
    spritesDir: 'public/heroes/thor/sprites',
    vfxDir: 'public/heroes/thor/vfx',
    iconsDir: 'public/heroes/thor/icons',
    audioDir: 'public/heroes/thor/audio',
    runtimeActionScript: 'src/game/engine.ts',

  },
};
