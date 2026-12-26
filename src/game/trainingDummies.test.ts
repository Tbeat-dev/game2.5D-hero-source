import assert from 'node:assert/strict';
import test from 'node:test';
import { HERO_UNIT_TO_WORLD } from '../../heroes.config.js';
import { getBalance, resetBalanceOverrides } from './balance.config';
import { grantXp, type LevelableActor } from './leveling';
import { WORLD_HEIGHT, WORLD_WIDTH, buildWorldData, createInitialPlayer, resolveCircleObstacles } from './rules';
import {
  buildDefaultTrainingDummies,
  createTrainingDummyUnit,
  getDefaultTrainingDummyLayout,
  getTrainingDummyFadeAlpha,
  markTrainingDummyKo,
  resolveTrainingDummyIncomingDamage,
  stepTrainingDummy,
} from './trainingDummies';

test('default training dummy layout has 3 standard, 2 tank, 1 mobile spaced >= 200px clear of obstacles', () => {
  resetBalanceOverrides();
  const layout = getDefaultTrainingDummyLayout();
  assert.equal(layout.length, 6);
  assert.equal(layout.filter((p) => p.type === 'standard').length, 3);
  assert.equal(layout.filter((p) => p.type === 'tank').length, 2);
  assert.equal(layout.filter((p) => p.type === 'mobile').length, 1);

  for (let i = 0; i < layout.length; i++) {
    const a = layout[i];
    assert.ok(a.x >= 120 && a.x <= WORLD_WIDTH - 120);
    assert.ok(a.y >= 120 && a.y <= WORLD_HEIGHT - 120);
    for (let j = i + 1; j < layout.length; j++) {
      const b = layout[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(dist >= 200, `dummies ${i} and ${j} too close: ${dist.toFixed(1)}px`);
    }
  }

  const obstacles = buildWorldData().obstacles;
  for (const p of layout) {
    const probe = { x: p.x, y: p.y };
    resolveCircleObstacles(probe, 18, obstacles, WORLD_WIDTH, WORLD_HEIGHT);
    assert.ok(Math.hypot(probe.x - p.x, probe.y - p.y) < 0.5, `dummy ${p.type} overlaps obstacle`);
  }
});

test('tank dummy reduces incoming damage by 30% via computeDamageTaken and dummy never attacks', () => {
  resetBalanceOverrides();
  const dummies = buildDefaultTrainingDummies(1);
  const tank = dummies.find((d) => d.dummyType === 'tank')!;
  const std = dummies.find((d) => d.dummyType === 'standard')!;
  assert.equal(tank.maxHp, 3000);
  assert.equal(std.maxHp, 500);
  assert.equal(tank.damage, 0);
  assert.equal(tank.aggroRange, 0);

  const stdRes = resolveTrainingDummyIncomingDamage(std, 100);
  assert.equal(stdRes.finalDamage, 100);
  assert.equal(stdRes.blockedByInvuln, false);

  const tankRes = resolveTrainingDummyIncomingDamage(tank, 100);
  assert.equal(tankRes.finalDamage, 70);
});

test('training dummy KO grants XP once, respawns after timer with full HP, 0.5s invuln, and fade-in', () => {
  resetBalanceOverrides();
  const player = createInitialPlayer('zoro', '593', 'training') as LevelableActor;
  const dummy = createTrainingDummyUnit(1, 'standard', 984, 700);
  assert.equal(dummy.dummyRespawnSeconds, 3);
  assert.equal(dummy.dummyXpReward, 20);

  markTrainingDummyKo(dummy);
  assert.equal(dummy.aiState, 'ko');
  const firstXp = grantXp(player, dummy.dummyXpReward!, { mode: 'training', source: dummy });
  const secondXp = grantXp(player, dummy.dummyXpReward!, { mode: 'training', source: dummy });
  assert.equal(firstXp.gained, 20);
  assert.equal(secondXp.gained, 0);

  // While KO, damage is ignored
  assert.equal(resolveTrainingDummyIncomingDamage(dummy, 50).ignored, true);

  // Before 3s, stays KO
  assert.equal(stepTrainingDummy(dummy, 2.0, []).respawned, false);
  assert.equal(dummy.aiState, 'ko');

  // At 3s, respawns at home with full HP, invuln 0.5s, fade-in active, xpGranted reset
  assert.equal(stepTrainingDummy(dummy, 1.0, []).respawned, true);
  assert.equal(dummy.aiState, 'patrol');
  assert.equal(dummy.hp, dummy.maxHp);
  assert.equal(dummy.xpGranted, false);
  assert.equal(dummy.dummyInvulnTimer, getBalance().trainingDummies.respawnInvulnSeconds);
  assert.ok(getTrainingDummyFadeAlpha(dummy) < 0.05);
  assert.equal(resolveTrainingDummyIncomingDamage(dummy, 100).blockedByInvuln, true);

  // After invuln + fade-in pass, normal damage and alpha=1 resume
  stepTrainingDummy(dummy, 0.6, []);
  assert.equal(getTrainingDummyFadeAlpha(dummy), 1);
  assert.equal(resolveTrainingDummyIncomingDamage(dummy, 100).finalDamage, 100);

  // Second kill grants XP again
  markTrainingDummyKo(dummy);
  assert.equal(grantXp(player, dummy.dummyXpReward!, { mode: 'training', source: dummy }).gained, 20);
});

test('mobile dummy patrols 6 units (252px) horizontally and reverses at bounds or obstacles', () => {
  resetBalanceOverrides();
  const mobile = createTrainingDummyUnit(1, 'mobile', 880, 290);
  assert.equal(mobile.maxHp, 800);
  assert.equal(mobile.dummyPatrolHalfRange, (6 * HERO_UNIT_TO_WORLD) / 2); // 126px -> total 252px
  assert.equal(mobile.dummyPatrolSpeed, 65);

  // Patrol right until hitting +126px bound and reversing
  for (let i = 0; i < 40; i++) {
    stepTrainingDummy(mobile, 0.1, []);
  }
  assert.equal(mobile.dummyPatrolDir, -1);
  assert.ok(mobile.x <= mobile.homeX + 126 && mobile.x >= mobile.homeX - 126);

  // Obstacle directly in front triggers reversal without tunneling
  const blocker = createTrainingDummyUnit(2, 'mobile', 500, 500);
  const obs = [{ id: 'box', x: 525, y: 480, w: 40, h: 40, kind: 'wall' as const }];
  stepTrainingDummy(blocker, 0.25, obs);
  assert.equal(blocker.dummyPatrolDir, -1);
  assert.ok(blocker.x + blocker.radius <= 525 + 0.6);
});
