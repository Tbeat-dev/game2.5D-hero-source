import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeLevelUpBadgeScale,
  computeTrainingLevelPop,
  computeXpRatio,
  getDisplayLevel,
} from './UnitBars';

test('computeLevelUpBadgeScale starts at 1.4, decreases monotonically, and ends at 1.0', () => {
  const s0 = computeLevelUpBadgeScale(0);
  const sMid = computeLevelUpBadgeScale(0.5);
  const s1 = computeLevelUpBadgeScale(1);

  assert.equal(s0, 1.4);
  assert.equal(s1, 1.0);
  assert.ok(sMid > s1 && sMid < s0, `expected 1.0 < ${sMid} < 1.4`);
  assert.ok(computeLevelUpBadgeScale(0.25) > sMid);
  assert.ok(sMid > computeLevelUpBadgeScale(0.75));
});

test('computeTrainingLevelPop returns 1.0 at rest or invalid inputs and 0..1 while active', () => {
  assert.equal(computeTrainingLevelPop(0, 0.6), 1.0);
  assert.equal(computeTrainingLevelPop(0.6, 0.6), 0);
  assert.equal(computeTrainingLevelPop(0.3, 0.6), 0.5);
  assert.equal(computeTrainingLevelPop(Number.NaN, 0.6), 1.0);
  assert.equal(computeTrainingLevelPop(-0.2, 0.6), 1.0);
  assert.equal(computeTrainingLevelPop(0.3, 0), 1.0);
  assert.equal(computeTrainingLevelPop(0.3, Number.NaN), 1.0);
});

test('training rest state produces badgeScale 1.0 with no stuck 1.4x enlargement', () => {
  assert.equal(computeLevelUpBadgeScale(computeTrainingLevelPop(0, 0.6)), 1.0);
});

test('computeXpRatio handles max level, negative/NaN xp, and partial progress', () => {
  assert.equal(computeXpRatio(0, 0), 1);
  assert.equal(computeXpRatio(50, 0), 1);
  assert.equal(computeXpRatio(-10, 100), 0);
  assert.equal(computeXpRatio(Number.NaN, 100), 0);
  assert.equal(computeXpRatio(50, 100), 0.5);
  assert.equal(computeXpRatio(150, 100), 1);
});

test('getDisplayLevel prefers actor.level, falls back to swordLevel, and clamps to 1..99', () => {
  assert.equal(getDisplayLevel({ level: 7, swordLevel: 2 }), 7);
  assert.equal(getDisplayLevel({ swordLevel: 3 }), 3);
  assert.equal(getDisplayLevel({ level: 0, swordLevel: 5 }), 1);
  assert.equal(getDisplayLevel({ level: 120, swordLevel: 1 }), 99);
  assert.equal(getDisplayLevel({ level: undefined, swordLevel: 15 }), 15);
});
