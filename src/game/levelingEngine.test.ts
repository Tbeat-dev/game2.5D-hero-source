import assert from 'node:assert/strict';
import test from 'node:test';
import { getBalance, resetBalanceOverrides } from './balance.config';
import {
  applyLevelStats,
  buildLevelSnapshotFields,
  getModeLevelDamageMult,
  grantXp,
  isLevelingEnabled,
  type LevelableActor,
} from './leveling';
import { createInitialPlayer, createTrainingDummy, getPlayerPower } from './rules';
import { isPveLike } from './types';

function makeLevelableFromPlayer(heroId: 'zoro' | 'naruto', mode: 'training' | 'pvp'): LevelableActor {
  const p = createInitialPlayer(heroId, '593', mode);
  return p as LevelableActor;
}

test('getModeLevelDamageMult returns 1 in pvp for any level and scales only in training', () => {
  resetBalanceOverrides();
  for (const lvl of [1, 5, 10, 15]) {
    assert.equal(getModeLevelDamageMult('pvp', lvl), 1);
  }
  assert.equal(getModeLevelDamageMult('training', 1), 1);
  assert.ok(Math.abs(getModeLevelDamageMult('training', 15) - 1.56) < 1e-9);
});

test('buildLevelSnapshotFields returns all undefined outside training and real values in training', () => {
  resetBalanceOverrides();
  const actor = { level: 4, xp: 80, levelUpTimer: 0.45 };

  assert.deepEqual(buildLevelSnapshotFields('pvp', actor), {
    level: undefined,
    xp: undefined,
    xpToNext: undefined,
    levelUpTimer: undefined,
  });
  assert.deepEqual(buildLevelSnapshotFields('training', actor), {
    level: 4,
    xp: 80,
    xpToNext: 250,
    levelUpTimer: 0.45,
  });
});

test('pvp remains untouched by grantXp, applyLevelStats, and keeps exact level-1 stats while training enables leveling', () => {
  resetBalanceOverrides();
  const pvpZoro = createInitialPlayer('zoro', '593', 'pvp');
  const trZoro = createInitialPlayer('zoro', '593', 'training');

  assert.equal(isPveLike('training'), true);
  assert.equal(isLevelingEnabled('pvp'), false);
  assert.equal(isLevelingEnabled('training'), true);

  // Training level 1 uses base stats (NOT PvP x4)
  assert.equal(trZoro.maxHp, 120);
  assert.equal(trZoro.maxMana, 120);
  assert.equal(getPlayerPower(trZoro), 24);
  assert.equal(pvpZoro.maxHp, trZoro.maxHp * 4);

  // grantXp / applyLevelStats do nothing in pvp
  assert.equal(grantXp(pvpZoro as LevelableActor, 500, { mode: 'pvp' }).gained, 0);
  assert.equal(applyLevelStats(pvpZoro as LevelableActor, 15, 'pvp'), false);
  assert.equal(pvpZoro.maxHp, 480);
  assert.equal(getPlayerPower(pvpZoro), 24);
});

test('training mode dummy 500 HP x5 kills reaches level 2 and xpGranted prevents double award on same frame', () => {
  resetBalanceOverrides();
  const player = makeLevelableFromPlayer('zoro', 'training');
  const dummy = createTrainingDummy(1);
  // Mirror engine.spawnPracticeDummy() behavior in 'training'
  const stdHp = getBalance().trainingDummies.types.standard.maxHp;
  assert.equal(stdHp, 500);
  dummy.maxHp = stdHp;
  dummy.hp = stdHp;

  const xpReward = getBalance().xpRewards.dummyStandard;
  assert.equal(xpReward, 20);

  for (let kill = 1; kill <= 5; kill++) {
    // Simulate two lethal hits landing on the same frame before respawn reset
    dummy.hp = 0;
    const hit1 = grantXp(player, xpReward, { mode: 'training', source: dummy });
    const hit2 = grantXp(player, xpReward, { mode: 'training', source: dummy });
    assert.equal(hit1.gained, xpReward);
    assert.equal(hit2.gained, 0);
    // Respawn dummy and reset flag like engine.ts dummy hp<=0 branch
    dummy.hp = dummy.maxHp;
    dummy.xpGranted = false;
  }

  assert.equal(player.level, 2);
  assert.equal(player.xp, 0);
  assert.equal(player.maxHp, Math.round(120 * 1.08));
  assert.equal(player.maxMana, Math.round(120 * 1.05));
  assert.equal(player.levelUpTimer, 0.6);
  assert.ok(Math.abs(getPlayerPower(createInitialPlayer('zoro', '593', 'training')) - 24) < 1e-9);
  assert.ok(
    Math.abs(
      getPlayerPower({
        baseDamage: 24,
        swordLevel: 1,
        levelDamageMult: player.levelDamageMult,
      }) -
        24 * 1.04
    ) < 1e-9
  );
});

test('applyLevelStats recomputes from baseMaxHp/baseMaxMana without compounding', () => {
  resetBalanceOverrides();
  const actor = makeLevelableFromPlayer('zoro', 'training');
  actor.hp = actor.maxHp * 0.5;
  actor.mana = actor.maxMana * 0.25;

  // Apply level 15 twice — must NOT compound
  assert.equal(applyLevelStats(actor, 15, 'training'), true);
  const firstHp = actor.maxHp;
  const firstMana = actor.maxMana;
  assert.equal(firstHp, Math.round(120 * 2.12));
  assert.equal(firstMana, Math.round(120 * 1.7));

  assert.equal(applyLevelStats(actor, 15, 'training'), true);
  assert.equal(actor.maxHp, firstHp);
  assert.equal(actor.maxMana, firstMana);
  assert.ok(Math.abs(actor.hp / actor.maxHp - 0.5) < 0.02);
  assert.ok(Math.abs(actor.mana / actor.maxMana - 0.25) < 0.02);
});
