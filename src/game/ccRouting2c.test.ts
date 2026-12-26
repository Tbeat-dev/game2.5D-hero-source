import assert from 'node:assert/strict';
import test from 'node:test';
import { resetBalanceOverrides } from './balance.config';
import {
  applyNarutoCloneStack,
  applyThorMarkToTarget,
  createInitialPlayer,
  createTrainingDummy,
} from './rules';
import { ccDuration } from './stats';

test('ccDuration returns exact baseDuration when tenacity = 0 and never reduces knockback', () => {
  resetBalanceOverrides();
  const target = { tenacityPct: 0 };
  assert.equal(ccDuration(target, 'stun', 1.0), 1.0);
  assert.equal(ccDuration(target, 'slow', 2.0), 2.0);
  assert.equal(ccDuration(target, 'root', 1.5), 1.5);
  assert.equal(ccDuration(target, 'silence', 1.5), 1.5);
  assert.equal(ccDuration(target, 'knockback', 0.25), 0.25);

  const highTen = { tenacityPct: 60 };
  assert.ok(Math.abs(ccDuration(highTen, 'stun', 2.0) - 0.8) < 1e-9);
  assert.ok(Math.abs(ccDuration(highTen, 'slow', 2.0) - 0.8) < 1e-9);
  assert.ok(Math.abs(ccDuration(highTen, 'silence', 2.0) - 0.8) < 1e-9);
  assert.equal(ccDuration(highTen, 'knockback', 0.25), 0.25);
});

test('applyThorMarkToTarget respects player tenacity, ignores bot/monster tenacity, and returns 1.5s at tenacity 0', () => {
  resetBalanceOverrides();

  const p0 = createInitialPlayer('zoro', '593', 'training');
  p0.tenacityPct = 0;
  applyThorMarkToTarget(p0);
  applyThorMarkToTarget(p0);
  assert.equal(applyThorMarkToTarget(p0), 'stun');
  assert.equal(p0.stunTimer, 1.5);

  const pTen = createInitialPlayer('zoro', '593', 'training');
  pTen.tenacityPct = 60;
  applyThorMarkToTarget(pTen);
  applyThorMarkToTarget(pTen);
  assert.equal(applyThorMarkToTarget(pTen), 'stun');
  assert.ok(Math.abs(pTen.stunTimer - 0.6) < 1e-9);

  const bot = createInitialPlayer('zoro', '593', 'pvp');
  bot.isBot = true;
  bot.tenacityPct = 60; // bot must still behave as tenacity 0
  applyThorMarkToTarget(bot);
  applyThorMarkToTarget(bot);
  assert.equal(applyThorMarkToTarget(bot), 'stun');
  assert.equal(bot.stunTimer, 1.5);

  const dummy = createTrainingDummy(1);
  applyThorMarkToTarget(dummy);
  applyThorMarkToTarget(dummy);
  assert.equal(applyThorMarkToTarget(dummy), 'stun');
  assert.equal(dummy.stunTimer, 1.5);
});

test('applyNarutoCloneStack respects player tenacity, ignores bot/monster tenacity, and returns 1.5s at tenacity 0', () => {
  resetBalanceOverrides();

  const p0 = createInitialPlayer('zoro', '593', 'training');
  p0.tenacityPct = 0;
  for (let i = 0; i < 4; i++) applyNarutoCloneStack(p0);
  assert.equal(p0.slowTimer, 1.5);

  const pTen = createInitialPlayer('zoro', '593', 'training');
  pTen.tenacityPct = 50;
  for (let i = 0; i < 4; i++) applyNarutoCloneStack(pTen);
  assert.ok(Math.abs(pTen.slowTimer - 0.75) < 1e-9);

  const bot = createInitialPlayer('zoro', '593', 'pvp');
  bot.isBot = true;
  bot.tenacityPct = 60;
  for (let i = 0; i < 4; i++) applyNarutoCloneStack(bot);
  assert.equal(bot.slowTimer, 1.5);

  const dummy = createTrainingDummy(1);
  for (let i = 0; i < 4; i++) applyNarutoCloneStack(dummy);
  assert.equal(dummy.slowTimer, 1.5);
});
