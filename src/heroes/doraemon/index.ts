import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'doraemon',
  tankId: '10000080',
  spec: getHeroSpec('doraemon'),
  paths: {
    assetsDir: 'public/heroes/doraemon',
    spritesDir: 'public/heroes/doraemon/Sprites',
    vfxDir: 'public/heroes/doraemon/vfx',
    iconsDir: 'public/heroes/doraemon/icons',
    audioDir: 'public/heroes/doraemon/audio',
    runtimeActionScript: 'src/game/engine.ts',

  },
};
