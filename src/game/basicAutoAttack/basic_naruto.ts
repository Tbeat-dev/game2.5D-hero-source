import { buildPixelSlashVariants } from './pixelSlash';
import type { MobaBasicAttackHeroData } from './types';

/**
 * Naruto basic auto-attack data (MOBA model).
 * Legacy combo formula: totalDmg=66, totalDur=2.26s, DPS=29.20 -> baseDamage = 29.20 / 0.95 = 30.74 -> 31.
 * Uses clean uploaded pixel-art slash sheets (color4: Gold / Amber-Orange).
 */
export const BASIC_NARUTO: MobaBasicAttackHeroData = {
  heroId: 'naruto',
  baseAS: 0.95,
  windupRatio: 0.28,
  attackRangeMeters: 3.75,
  baseDamage: 31,
  passive: null,
  variants: buildPixelSlashVariants({
    idPrefix: 'naruto',
    color: 'color4',
    baseAS: 0.95,
    windupRatio: 0.28,
    scaleBase: 6.4,
    forwardMeters: 2.95,
    upMeters: 1.55,
    names: {
      v0: 'Ảnh Quyền',
      v1: 'Toàn Phong Cước',
      v2: 'Ảnh Phân Thân Liên Kích',
      v3: 'Rasengan',
    },
  }),
};
