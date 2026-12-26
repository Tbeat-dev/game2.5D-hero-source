import { getBalance } from './balance.config';
import { computeCooldown, getStat, type StatActorLike } from './stats';

export const TRAINING_DPS_WINDOW_SEC = 5;

export interface DamageLogEntry {
  timeSec: number;
  amount: number;
}

export interface TrainingDebugStatsSnapshot {
  level: number;
  xp: number;
  xpToNext: number;
  ad: number;
  maxHp: number;
  maxMana: number;
  cdrPct: number;
  cdrCapPct: number;
  maxCdrActive: boolean;
  tenacityPct: number;
  tenacityCapPct: number;
  maxTenacityActive: boolean;
  qMaxCd: number;
  eMaxCd: number;
  rMaxCd: number;
  qCd: number;
  eCd: number;
  rCd: number;
  dps5s: number;
  dummyCount: number;
  activeEnemyCount?: number;
  damageMultiplier: number;
  cooldownScale: number;
  standardDummyMaxHp: number;
  tankDummyMaxHp: number;
  mobileDummyMaxHp: number;
}

export function pruneDamageLog(
  entries: readonly DamageLogEntry[],
  nowSec: number,
  windowSec = TRAINING_DPS_WINDOW_SEC
): DamageLogEntry[] {
  const safeWindow = Math.max(0.1, windowSec);
  const cutoff = nowSec - safeWindow;
  return entries.filter((e) => e.amount > 0 && e.timeSec >= cutoff && e.timeSec <= nowSec + 1e-6);
}

export function computeTrainingDps(
  entries: readonly DamageLogEntry[],
  nowSec: number,
  windowSec = TRAINING_DPS_WINDOW_SEC
): number {
  const safeWindow = Math.max(0.1, windowSec);
  const cutoff = nowSec - safeWindow;
  let total = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.amount > 0 && e.timeSec >= cutoff && e.timeSec <= nowSec + 1e-6) {
      total += e.amount;
    }
  }
  return total / safeWindow;
}

export function computeDisplayedCdrAndTenacity(
  actor: StatActorLike,
  level: number,
  maxCdrActive: boolean,
  maxTenacityActive: boolean
): {
  cdrPct: number;
  cdrCapPct: number;
  tenacityPct: number;
  tenacityCapPct: number;
} {
  const caps = getBalance().stats.caps;
  const cdrCapPct = Math.max(0, caps.cooldownReductionPct);
  const tenacityCapPct = Math.max(0, caps.tenacityPct);
  const cdrPct = maxCdrActive
    ? cdrCapPct
    : getStat(actor, 'cooldownReduction', level);
  const tenacityPct = maxTenacityActive
    ? tenacityCapPct
    : getStat({ ...actor, tenacityPct: 0 }, 'tenacity', level);

  return { cdrPct, cdrCapPct, tenacityPct, tenacityCapPct };
}

export function computeDisplayedSkillCooldowns(
  qMaxCd: number,
  eMaxCd: number,
  rMaxCd: number,
  cdrPct: number
): { qMaxCd: number; eMaxCd: number; rMaxCd: number } {
  return {
    qMaxCd: computeCooldown(qMaxCd, { cdrPct }),
    eMaxCd: computeCooldown(eMaxCd, { cdrPct }),
    rMaxCd: computeCooldown(rMaxCd, { cdrPct }),
  };
}

export function trainingSnapshotsEqual(
  a: TrainingDebugStatsSnapshot | null,
  b: TrainingDebugStatsSnapshot | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.level === b.level &&
    a.xp === b.xp &&
    a.xpToNext === b.xpToNext &&
    a.ad === b.ad &&
    a.maxHp === b.maxHp &&
    a.maxMana === b.maxMana &&
    a.cdrPct === b.cdrPct &&
    a.cdrCapPct === b.cdrCapPct &&
    a.maxCdrActive === b.maxCdrActive &&
    a.tenacityPct === b.tenacityPct &&
    a.tenacityCapPct === b.tenacityCapPct &&
    a.maxTenacityActive === b.maxTenacityActive &&
    Math.abs(a.qMaxCd - b.qMaxCd) < 0.01 &&
    Math.abs(a.eMaxCd - b.eMaxCd) < 0.01 &&
    Math.abs(a.rMaxCd - b.rMaxCd) < 0.01 &&
    Math.abs(a.qCd - b.qCd) < 0.05 &&
    Math.abs(a.eCd - b.eCd) < 0.05 &&
    Math.abs(a.rCd - b.rCd) < 0.05 &&
    Math.abs(a.dps5s - b.dps5s) < 0.1 &&
    a.dummyCount === b.dummyCount &&
    a.activeEnemyCount === b.activeEnemyCount &&
    a.damageMultiplier === b.damageMultiplier &&
    a.cooldownScale === b.cooldownScale &&
    a.standardDummyMaxHp === b.standardDummyMaxHp &&
    a.tankDummyMaxHp === b.tankDummyMaxHp &&
    a.mobileDummyMaxHp === b.mobileDummyMaxHp
  );
}
