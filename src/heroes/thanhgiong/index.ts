import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'thanhgiong',
  tankId: '10000063',
  spec: getHeroSpec('thanhgiong'),
  paths: {
    assetsDir: 'public/heroes/thach_sanh',
    spritesDir: 'public/heroes/thanhgiong/sprites',
    vfxDir: 'public/heroes/thach_sanh/assets/runtime/html5',
    iconsDir: 'public/heroes/thanhgiong/icons',
    audioDir: 'public/heroes/thach_sanh/assets/source/zh_CN/sound',
    runtimeActionScript: 'src/game/engine.ts',
    referenceActionScript: 'public/heroes/thach_sanh/code/thachsanh_actions.py',
    manifestFile: 'public/heroes/thach_sanh/tank_manifest.json',
  },
};
