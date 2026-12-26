import assert from 'node:assert/strict';
import test from 'node:test';
import { resetBalanceOverrides, setBalanceOverride } from './balance.config';
import {
  computeDisplayedCdrAndTenacity,
  computeDisplayedSkillCooldowns,
  computeTrainingDps,
  pruneDamageLog,
  trainingSnapshotsEqual,
  type TrainingDebugStatsSnapshot,
} from './trainingDebug';

test('computeTrainingDps sums only hits within the trailing 5s window', () => {
  const log = [
    { timeSec: 1, amount: 500 }, // outside [5, 10]
    { timeSec: 5, amount: 100 }, // boundary inside
    { timeSec: 7.5, amount: 250 },
    { timeSec: 10, amount: 150 },
  ];
  const pruned = pruneDamageLog(log, 10, 5);
  assert.equal(pruned.length, 3);
  assert.equal(computeTrainingDps(log, 10, 5), (100 + 250 + 150) / 5);
  assert.equal(computeTrainingDps([], 10, 5), 0);
});

test('computeDisplayedCdrAndTenacity reflects level scaling and max toggle caps', () => {
  resetBalanceOverrides();
  const base = computeDisplayedCdrAndTenacity({ heroId: 'zoro', level: 1 }, 1, false, false);
  assert.equal(base.cdrPct, 0);
  assert.equal(base.cdrCapPct, 40);
  assert.equal(base.tenacityPct, 0);
  assert.equal(base.tenacityCapPct, 60);

  const lvl15 = computeDisplayedCdrAndTenacity({ heroId: 'zoro', level: 15 }, 15, false, false);
  assert.equal(lvl15.tenacityPct, 14);

  const maxed = computeDisplayedCdrAndTenacity({ heroId: 'zoro', level: 15 }, 15, true, true);
  assert.equal(maxed.cdrPct, 40);
  assert.equal(maxed.tenacityPct, 60);

  const cds = computeDisplayedSkillCooldowns(10, 6, 20, maxed.cdrPct);
  assert.ok(Math.abs(cds.qMaxCd - 6) < 1e-9);
  assert.ok(Math.abs(cds.eMaxCd - 3.6) < 1e-9);
  assert.ok(Math.abs(cds.rMaxCd - 12) < 1e-9);

  setBalanceOverride('globals.cooldownScale', 0.5);
  const scaled = computeDisplayedSkillCooldowns(10, 6, 20, 0);
  assert.ok(Math.abs(scaled.qMaxCd - 5) < 1e-9);
  resetBalanceOverrides();
});

test('trainingSnapshotsEqual avoids redundant UI updates when unchanged', () => {
  const a: TrainingDebugStatsSnapshot = {
    level: 2,
    xp: 20,
    xpToNext: 150,
    ad: 25,
    maxHp: 130,
    maxMana: 126,
    cdrPct: 0,
    cdrCapPct: 40,
    maxCdrActive: false,
    tenacityPct: 1,
    tenacityCapPct: 60,
    maxTenacityActive: false,
    qMaxCd: 6,
    eMaxCd: 4,
    rMaxCd: 12,
    qCd: 0,
    eCd: 0,
    rCd: 0,
    dps5s: 50,
    dummyCount: 6,
    damageMultiplier: 1,
    cooldownScale: 1,
    standardDummyMaxHp: 500,
    tankDummyMaxHp: 3000,
    mobileDummyMaxHp: 800,
  };
  assert.equal(trainingSnapshotsEqual(a, { ...a }), true);
  assert.equal(trainingSnapshotsEqual(a, { ...a, level: 3 }), false);
});
