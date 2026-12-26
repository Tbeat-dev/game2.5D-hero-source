import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'apocalypse',
  tankId: '10000072',
  spec: getHeroSpec('apocalypse'),
  paths: {
    assetsDir: 'public/heroes/apocalypse',
    spritesDir: 'public/heroes/apocalypse/sprites',
    vfxDir: 'public/heroes/apocalypse/vfx',
    iconsDir: 'public/heroes/apocalypse/icons',
    audioDir: 'public/heroes/apocalypse/audio',
    runtimeActionScript: 'src/game/engine.ts',

  },
};
