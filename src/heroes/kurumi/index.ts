import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'kurumi',
  tankId: '10000095',
  spec: getHeroSpec('kurumi'),
  paths: {
    assetsDir: 'public/heroes/kurumi',
    spritesDir: 'public/heroes/kurumi/sprites',
    vfxDir: 'public/heroes/kurumi/assets/runtime/html5',
    iconsDir: 'public/heroes/kurumi/icons',
    audioDir: 'public/heroes/kurumi/assets/source/zh_CN/sound',
    runtimeActionScript: 'src/game/engine.ts',
    referenceActionScript: 'public/heroes/kurumi/code/kurumi_actions.py',
    manifestFile: 'public/heroes/kurumi/tank_manifest.json',
  },
};
