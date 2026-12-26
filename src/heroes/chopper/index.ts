import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'chopper',
  tankId: '10000029',
  spec: getHeroSpec('chopper'),
  paths: {
    assetsDir: 'public/heroes/chopper',
    spritesDir: 'public/heroes/chopper/sprites',
    vfxDir: 'public/heroes/chopper/vfx',
    iconsDir: 'public/heroes/chopper/icons',
    audioDir: 'public/heroes/chopper/audio',
    runtimeActionScript: 'src/game/engine.ts',
    voiceDir: 'public/heroes/chopper/voice',
  },
};
