import assert from 'node:assert/strict';
import test from 'node:test';
import { resetBalanceOverrides } from './balance.config';
import {
  buildLevelSnapshotFields,
  getModeLevelAttackSpeedBonusRatio,
  getModeLevelAttackSpeedMult,
  getModeLevelDamageMult,
  getModeLevelManaRegenMult,
  grantXp,
  isLevelingEnabled,
  applyLevelStats,
  type LevelableActor,
} from './leveling';
import { createInitialPlayer, createTrainingDummy, getPlayerPower, TRAINING_DUMMY_MAX_HP } from './rules';
import { ccDuration } from './stats';

test('pvp keeps neutral behavior across all leveling, scaling, dummy, and CC helpers', () => {
  resetBalanceOverrides();

  const mode = 'pvp' as const;
  assert.equal(isLevelingEnabled(mode), false);

  // Leveling/stat multipliers stay strictly neutral regardless of level
  for (const lvl of [1, 5, 10, 15]) {
    assert.equal(getModeLevelDamageMult(mode, lvl), 1);
    assert.equal(getModeLevelManaRegenMult(mode, lvl), 1);
    assert.equal(getModeLevelAttackSpeedBonusRatio(mode, lvl), 0);
    assert.equal(getModeLevelAttackSpeedMult(mode, lvl, 0), 1);
    assert.equal(getModeLevelAttackSpeedMult(mode, lvl, 40), 1.4);
  }

  // Snapshot hides level/xp fields
  assert.deepEqual(buildLevelSnapshotFields(mode, { level: 9, xp: 50, levelUpTimer: 0.4 }), {
    level: undefined,
    xp: undefined,
    xpToNext: undefined,
    levelUpTimer: undefined,
  });

  // Player stats & grantXp/applyLevelStats do not mutate
  const p = createInitialPlayer('zoro', '593', mode);
  const origHp = p.maxHp;
  const origMana = p.maxMana;
  const origPower = getPlayerPower(p);
  assert.equal(origHp, 480);
  assert.equal(origMana, 120);
  assert.equal(origPower, 24);
  assert.equal(grantXp(p as LevelableActor, 999, { mode }).gained, 0);
  assert.equal(applyLevelStats(p as LevelableActor, 15, mode), false);
  assert.equal(p.maxHp, origHp);
  assert.equal(p.maxMana, origMana);
  assert.equal(getPlayerPower(p), origPower);

  // CC duration returns exact baseDuration when tenacity = 0 (as in pvp)
  assert.equal(ccDuration(p, 'stun', 1.0, { tenacityPct: 0 }), 1.0);
  assert.equal(ccDuration(p, 'slow', 2.0, { tenacityPct: 0 }), 2.0);
  assert.equal(ccDuration(p, 'root', 1.5, { tenacityPct: 0 }), 1.5);
  assert.equal(ccDuration(p, 'silence', 1.5, { tenacityPct: 0 }), 1.5);
  assert.equal(ccDuration(p, 'knockback', 0.25, { tenacityPct: 60 }), 0.25);

  // Legacy training dummy remains 99999 HP with no dummyType
  const legacyDummy = createTrainingDummy(1);
  assert.equal(legacyDummy.maxHp, TRAINING_DUMMY_MAX_HP);
  assert.equal(legacyDummy.hp, 99999);
  assert.equal(legacyDummy.dummyType, undefined);
});
