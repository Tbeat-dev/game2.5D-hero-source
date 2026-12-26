import { getHeroSpec } from '../../catalog/tanks/registry';
import type { HeroFolderEntry } from '../types';

export const HERO_ENTRY: HeroFolderEntry = {
  id: 'shadowblade',
  tankId: '10000108',
  spec: getHeroSpec('shadowblade'),
  paths: {
    assetsDir: 'public/heroes/shadowblade',
    spritesDir: 'public/heroes/shadowblade/sprites',
    vfxDir: 'public/heroes/shadowblade/assets/runtime/html5',
    iconsDir: 'public/heroes/shadowblade/assets/source/zh_CN/icon',
    audioDir: 'public/heroes/shadowblade/assets/source/zh_CN/sound',
    runtimeActionScript: 'src/game/engine.ts',
    referenceActionScript: 'public/heroes/shadowblade/code/shadowblade_actions.py',
    manifestFile: 'public/heroes/shadowblade/tank_manifest.json',
  },
};
