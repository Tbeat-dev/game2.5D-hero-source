import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveIncomingFighterHitReaction } from './damageHitLogic.ts';

test('default damage with no opts produces zero knockback and zero hitstop', () => {
  const res = resolveIncomingFighterHitReaction();
  assert.equal(res.hasCrowdControl, false);
  assert.equal(res.knockbackImpulse, 0);
  assert.equal(res.hitstopSec, 0);
});

test('ranged or melee basic attack damage never knocks back or freezes target', () => {
  const res = resolveIncomingFighterHitReaction({
    isBasicAttack: true,
    knockback: 140,
    hitstopSec: 0.04,
  });
  assert.equal(res.hasCrowdControl, false);
  assert.equal(res.knockbackImpulse, 0);
  assert.equal(res.hitstopSec, 0);
  assert.equal(res.squashX, 1.06);
  assert.equal(res.squashY, 0.94);
});

test('non-CC skill damage with legacy knockback impulse does not push target back', () => {
  const res = resolveIncomingFighterHitReaction({
    isSkill: true,
    knockback: 180,
    hitstopSec: 0.045,
  });
  assert.equal(res.hasCrowdControl, false);
  assert.equal(res.knockbackImpulse, 0);
  assert.equal(res.hitstopSec, 0);
});

test('periodic DoT damage never causes CC knockback or hitstop', () => {
  const res = resolveIncomingFighterHitReaction({
    isPeriodic: true,
    knockback: 200,
    stunDuration: 0.5,
  });
  assert.equal(res.hasCrowdControl, false);
  assert.equal(res.knockbackImpulse, 0);
  assert.equal(res.hitstopSec, 0);
});

test('stun, root, silence, or knockbackDist CC skills preserve knockback impulse without hitstop freeze', () => {
  const stunRes = resolveIncomingFighterHitReaction({
    isSkill: true,
    stunDuration: 1.0,
    knockback: 200,
  });
  assert.equal(stunRes.hasCrowdControl, true);
  assert.equal(stunRes.knockbackImpulse, 200);
  assert.equal(stunRes.hitstopSec, 0);
  assert.equal(stunRes.squashX, 1.22);
  assert.equal(stunRes.squashY, 0.8);

  const rootRes = resolveIncomingFighterHitReaction({
    isSkill: true,
    rootDuration: 1.2,
    knockback: 45,
  });
  assert.equal(rootRes.hasCrowdControl, true);
  assert.equal(rootRes.knockbackImpulse, 45);
  assert.equal(rootRes.hitstopSec, 0);

  const silenceRes = resolveIncomingFighterHitReaction({
    isSkill: true,
    silenceDuration: 1.5,
    knockback: 12,
  });
  assert.equal(silenceRes.hasCrowdControl, true);
  assert.equal(silenceRes.knockbackImpulse, 12);
  assert.equal(silenceRes.hitstopSec, 0);

  const pushRes = resolveIncomingFighterHitReaction({
    isSkill: true,
    knockbackDist: 140,
    knockback: 120,
  });
  assert.equal(pushRes.hasCrowdControl, true);
  assert.equal(pushRes.knockbackImpulse, 120);
  assert.equal(pushRes.hitstopSec, 0);
});
