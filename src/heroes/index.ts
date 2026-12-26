import type { HeroId } from '../catalog/tanks/catalog';
import type { HeroFolderEntry, HeroFolderPaths } from './types';
import { HERO_ENTRY as zoroEntry } from './zoro';
import { HERO_ENTRY as apocalypseEntry } from './apocalypse';
import { HERO_ENTRY as chopperEntry } from './chopper';
import { HERO_ENTRY as pandaEntry } from './panda';
import { HERO_ENTRY as thorEntry } from './thor';
import { HERO_ENTRY as narutoEntry } from './naruto';
import { HERO_ENTRY as kakashiEntry } from './kakashi';
import { HERO_ENTRY as luffyEntry } from './luffy';
import { HERO_ENTRY as sasukeEntry } from './sasuke';
import { HERO_ENTRY as doraemonEntry } from './doraemon';
import { HERO_ENTRY as kurumiEntry } from './kurumi';
import { HERO_ENTRY as thanhgiongEntry } from './thanhgiong';
import { HERO_ENTRY as shadowbladeEntry } from './shadowblade';

export const HERO_FOLDERS: Record<HeroId, HeroFolderEntry> = {
  zoro: zoroEntry,
  apocalypse: apocalypseEntry,
  chopper: chopperEntry,
  panda: pandaEntry,
  thor: thorEntry,
  naruto: narutoEntry,
  kakashi: kakashiEntry,
  luffy: luffyEntry,
  sasuke: sasukeEntry,
  doraemon: doraemonEntry,
  kurumi: kurumiEntry,
  thanhgiong: thanhgiongEntry,
  shadowblade: shadowbladeEntry,
};

export function getHeroFolder(heroId: HeroId): HeroFolderEntry {
  return HERO_FOLDERS[heroId];
}

export type { HeroFolderEntry, HeroFolderPaths };
