import { buildPixelSlashVariants } from './pixelSlash';
import type { MobaBasicAttackHeroData } from './types';

/**
 * Kakashi basic auto-attack data (MOBA model).
 * Legacy combo formula: totalDmg=64, totalDur=2.19s, DPS=29.22 -> baseDamage = 29.22 / 0.90 = 32.47 -> 32.
 * Uses clean uploaded pixel-art slash sheets (color5: Electric Blue / Cyan).
 */
export const BASIC_KAKASHI: MobaBasicAttackHeroData = {
  heroId: 'kakashi',
  baseAS: 0.9,
  windupRatio: 0.28,
  attackRangeMeters: 3.75,
  baseDamage: 32,
  passive: null,
  variants: buildPixelSlashVariants({
    idPrefix: 'kakashi',
    color: 'color5',
    baseAS: 0.9,
    windupRatio: 0.28,
    scaleBase: 6.6,
    forwardMeters: 3.0,
    upMeters: 1.58,
    names: {
      v0: 'Lôi Nha',
      v1: 'Điện Quang Phản Kích',
      v2: 'Thuấn Thân Đâm Chớp',
      v3: 'Raikiri',
    },
  }),
};
