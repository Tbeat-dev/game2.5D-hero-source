import { buildPixelSlashVariants } from './pixelSlash';
import type { MobaBasicAttackHeroData } from './types';

/**
 * Sasuke basic auto-attack data (MOBA model).
 * Legacy combo formula: totalDmg=66, totalDur=2.25s, DPS=29.33 -> baseDamage = 29.33 / 0.90 = 32.59 -> 33.
 * Uses clean uploaded pixel-art slash sheets (color3: Purple / Violet-Cyan).
 */
export const BASIC_SASUKE: MobaBasicAttackHeroData = {
  heroId: 'sasuke',
  baseAS: 0.9,
  windupRatio: 0.27,
  attackRangeMeters: 3.75,
  baseDamage: 33,
  passive: null,
  variants: buildPixelSlashVariants({
    idPrefix: 'sasuke',
    color: 'color3',
    baseAS: 0.9,
    windupRatio: 0.27,
    scaleBase: 6.6,
    forwardMeters: 3.0,
    upMeters: 1.56,
    names: {
      v0: 'Hắc Kiếm Trảm',
      v1: 'Chidori Duệ Kiếm',
      v2: 'Sharingan Blitz',
      v3: 'Chidori Kirin Burst',
    },
  }),
};
