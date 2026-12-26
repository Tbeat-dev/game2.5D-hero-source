import { buildPixelSlashVariants } from './pixelSlash';
import type { MobaBasicAttackHeroData } from './types';

/**
 * Po (Panda) basic auto-attack data (MOBA model).
 * Legacy combo formula: totalDmg=77, totalDur=2.57s, DPS=29.96 -> baseDamage = 29.96 / 0.75 = 39.95 -> 40.
 * Uses clean uploaded pixel-art slash sheets (color2: Crimson / Red).
 */
export const BASIC_PO: MobaBasicAttackHeroData = {
  heroId: 'panda',
  baseAS: 0.75,
  windupRatio: 0.38,
  attackRangeMeters: 3.75,
  baseDamage: 40,
  passive: null,
  variants: buildPixelSlashVariants({
    idPrefix: 'po',
    color: 'color2',
    baseAS: 0.75,
    windupRatio: 0.38,
    scaleBase: 7.2,
    forwardMeters: 3.1,
    upMeters: 1.56,
    names: {
      v0: 'Đấm Thẳng Nặng',
      v1: 'Húc Bụng',
      v2: 'Lăn Người',
      v3: 'Wuxi Finger Hold + Skadoosh',
    },
  }),
};
