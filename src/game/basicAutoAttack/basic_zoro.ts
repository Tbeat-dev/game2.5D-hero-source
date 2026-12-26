import { buildPixelSlashVariants } from './pixelSlash';
import type { MobaBasicAttackHeroData } from './types';

/**
 * Zoro basic auto-attack data (MOBA model).
 * Legacy combo formula: totalDmg=70, totalDur=2.33s, DPS=30.04 -> baseDamage = 30.04 / 0.85 = 35.34 -> 35.
 * Uses clean uploaded pixel-art slash sheets (color1: Lime / Jade Green).
 */
export const BASIC_ZORO: MobaBasicAttackHeroData = {
  heroId: 'zoro',
  baseAS: 0.85,
  windupRatio: 0.3,
  attackRangeMeters: 3.75,
  baseDamage: 35,
  passive: null,
  variants: buildPixelSlashVariants({
    idPrefix: 'zoro',
    color: 'color1',
    baseAS: 0.85,
    windupRatio: 0.3,
    scaleBase: 6.9,
    forwardMeters: 3.1,
    upMeters: 1.58,
    names: {
      v0: 'Chém Ngang',
      v1: 'Chém Chéo Hất Lên',
      v2: 'Oni Giri',
      v3: 'Tatsu Maki',
    },
  }),
};
