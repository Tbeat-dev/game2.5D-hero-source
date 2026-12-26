import assert from 'node:assert/strict';
import test from 'node:test';
import { resetBalanceOverrides, setBalanceOverride } from './balance.config';
import {
  BASIC_ATTACK_BUFF_ASPD_MULT,
  resolveActorBasicAttackStats,
  resolveHeroBasicAttackStats,
} from './basicAttack';
import {
  createMobaAutoAttackRuntime,
  getMobaBasicAttackHeroData,
  stepMobaAutoAttack,
} from './basicAutoAttack';
import {
  applyLevelStats,
  getModeLevelAttackSpeedBonusRatio,
  getModeLevelAttackSpeedMult,
  getModeLevelManaRegenMult,
  isLevelingEnabled,
  type LevelableActor,
} from './leveling';
import { createInitialPlayer } from './rules';

test('getModeLevelManaRegenMult returns 1 outside training and 1.42 at level 15 in training', () => {
  resetBalanceOverrides();
  for (const lvl of [1, 5, 10, 15]) {
    assert.equal(getModeLevelManaRegenMult('pvp', lvl), 1);
  }
  assert.equal(getModeLevelManaRegenMult('training', 1), 1);
  assert.ok(Math.abs(getModeLevelManaRegenMult('training', 15) - 1.42) < 1e-9);
});

test('getModeLevelAttackSpeedBonusRatio and Mult stay neutral in pvp and clamp at cap in training', () => {
  resetBalanceOverrides();
  for (const lvl of [1, 5, 15]) {
    assert.equal(getModeLevelAttackSpeedBonusRatio('pvp', lvl), 0);
    assert.equal(getModeLevelAttackSpeedMult('pvp', lvl, 0), 1);
    assert.equal(getModeLevelAttackSpeedMult('pvp', lvl, 40), 1.4);
  }
  assert.equal(getModeLevelAttackSpeedBonusRatio('training', 1), 0);
  assert.ok(Math.abs(getModeLevelAttackSpeedBonusRatio('training', 15) - 0.28) < 1e-9);
  assert.ok(Math.abs(getModeLevelAttackSpeedMult('training', 15, 0) - 1.28) < 1e-9);
  assert.ok(Math.abs(getModeLevelAttackSpeedMult('training', 15, 40) - 1.68) < 1e-9);
  // Clamping at caps.attackSpeedBonusPct (100%)
  assert.equal(getModeLevelAttackSpeedMult('training', 15, 90), 2.0);
  setBalanceOverride('stats.perLevelPct.attackSpeed', 20);
  assert.equal(getModeLevelAttackSpeedBonusRatio('training', 15), 1.0);
  resetBalanceOverrides();
});

test('ranged basic attack cooldown at level 1 training equals exact legacy cooldown with and without Apocalypse buff', () => {
  resetBalanceOverrides();
  assert.equal(BASIC_ATTACK_BUFF_ASPD_MULT, 1.4);

  const base = resolveHeroBasicAttackStats('apocalypse');
  const unbuffed = resolveActorBasicAttackStats({
    heroId: 'apocalypse',
    apocAspdBoostTimer: 0,
    kakashiEmpowerTimer: 0,
  });
  const unbuffedExisting = Math.max(0, (unbuffed.attackSpeed / base.attackSpeed - 1) * 100);
  const unbuffedCd = base.cooldownSec / getModeLevelAttackSpeedMult('training', 1, unbuffedExisting);
  assert.ok(Math.abs(unbuffedCd - unbuffed.cooldownSec) < 1e-9);

  const buffed = resolveActorBasicAttackStats({
    heroId: 'apocalypse',
    apocAspdBoostTimer: 2,
    kakashiEmpowerTimer: 0,
  });
  const buffedExisting = Math.max(0, (buffed.attackSpeed / base.attackSpeed - 1) * 100);
  assert.ok(Math.abs(buffedExisting - 40) < 1e-6);
  const buffedCd = base.cooldownSec / getModeLevelAttackSpeedMult('training', 1, buffedExisting);
  assert.ok(Math.abs(buffedCd - buffed.cooldownSec) < 1e-9);

  // At level 15 training, buffed total bonus is 40% + 28% = 68% -> faster cooldown
  const lvl15BuffedCd = base.cooldownSec / getModeLevelAttackSpeedMult('training', 15, buffedExisting);
  assert.ok(Math.abs(lvl15BuffedCd - base.cooldownSec / 1.68) < 1e-9);
});

test('stepMobaAutoAttack applies extraBonusAS/maxBonusAS without mutating rt.bonusAS or clamping debug overrides', () => {
  const heroData = getMobaBasicAttackHeroData('zoro');
  const rt = createMobaAutoAttackRuntime('zoro');
  const dummyCand = {
    id: 100,
    kind: 'creep' as const,
    x: 40,
    y: 0,
    radius: 16,
    hp: 500,
    alive: true,
    targetable: true,
  };

  stepMobaAutoAttack({
    rt,
    heroData,
    dt: 0.016,
    originX: 0,
    originY: 0,
    originRadius: 16,
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: true,
    candidates: [dummyCand],
    extraBonusAS: 0.28,
    maxBonusAS: 1.0,
  });
  assert.equal(rt.bonusAS, 0, 'rt.bonusAS must not be overwritten by extraBonusAS');
  const expectedCycle = 1 / (heroData.baseAS * 1.28);
  assert.ok(Math.abs(rt.attackCycleSec - expectedCycle) < 1e-6);

  // maxBonusAS caps normal bonusAS + extraBonusAS
  const rtCap = createMobaAutoAttackRuntime('zoro');
  rtCap.bonusAS = 0.9;
  stepMobaAutoAttack({
    rt: rtCap,
    heroData,
    dt: 0.016,
    originX: 0,
    originY: 0,
    originRadius: 16,
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: true,
    candidates: [dummyCand],
    extraBonusAS: 0.5,
    maxBonusAS: 1.0,
  });
  assert.ok(Math.abs(rtCap.attackCycleSec - 1 / Math.min(2.5, heroData.baseAS * 2.0)) < 1e-6);

  // debugBonusASOverride bypasses maxBonusAS cap (only clamped by MOBA_MAX_ATTACK_SPEED = 2.5)
  const rtDbg = createMobaAutoAttackRuntime('zoro');
  rtDbg.debugBonusASOverride = 1.5;
  stepMobaAutoAttack({
    rt: rtDbg,
    heroData,
    dt: 0.016,
    originX: 0,
    originY: 0,
    originRadius: 16,
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: true,
    candidates: [dummyCand],
    extraBonusAS: 0.28,
    maxBonusAS: 1.0,
  });
  assert.ok(Math.abs(rtDbg.attackCycleSec - 1 / Math.min(2.5, heroData.baseAS * 2.5)) < 1e-6);
});

test('switchPlayerHero level preservation logic keeps level/xp/ratios in training and leaves pvp untouched', () => {
  resetBalanceOverrides();
  // Mirror switchPlayerHero branch for 'training'
  const prevTraining = createInitialPlayer('zoro', '593', 'training');
  prevTraining.level = 10;
  prevTraining.xp = 123;
  prevTraining.levelUpTimer = 0.4;
  applyLevelStats(prevTraining as LevelableActor, 10, 'training');
  prevTraining.hp = Math.round(prevTraining.maxHp * 0.5);
  prevTraining.mana = Math.round(prevTraining.maxMana * 0.25);

  const prevHpRatio = prevTraining.hp / prevTraining.maxHp;
  const prevManaRatio = prevTraining.mana / prevTraining.maxMana;
  const freshTraining = createInitialPlayer('naruto', '593', 'training');
  if (isLevelingEnabled('training')) {
    freshTraining.xp = prevTraining.xp ?? 0;
    freshTraining.levelUpTimer = 0;
    applyLevelStats(freshTraining as LevelableActor, prevTraining.level ?? 1, 'training');
  }
  freshTraining.hp = Math.round(freshTraining.maxHp * prevHpRatio);
  freshTraining.mana = Math.round(freshTraining.maxMana * prevManaRatio);

  assert.equal(freshTraining.level, 10);
  assert.equal(freshTraining.xp, 123);
  assert.equal(freshTraining.levelUpTimer, 0);
  assert.ok(Math.abs(freshTraining.hp / freshTraining.maxHp - 0.5) < 0.02);
  assert.ok(Math.abs(freshTraining.mana / freshTraining.maxMana - 0.25) < 0.02);

  // Mirror switchPlayerHero branch for 'pvp' — does not copy level/xp
  const freshPvp = createInitialPlayer('naruto', '593', 'pvp');
  assert.equal(isLevelingEnabled('pvp'), false);
  assert.equal(freshPvp.level, 1);
  assert.equal(freshPvp.xp, 0);
});
