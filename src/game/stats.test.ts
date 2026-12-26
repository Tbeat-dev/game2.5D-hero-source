import assert from 'node:assert/strict';
import test from 'node:test';
import { resetBalanceOverrides, setBalanceOverride } from './balance.config';
import { applyLevelStats, getLevel, getXp, grantXp, isLevelingEnabled, xpToNext, type LevelableActor } from './leveling';
import {
  applyCc,
  ccDuration,
  computeCooldown,
  computeDamageTaken,
  getLevelDamageMultiplier,
  getStat,
} from './stats';
import { isPveLike } from './types';

function makeZoroActor(overrides?: Partial<LevelableActor>): LevelableActor {
  return {
    heroId: 'zoro',
    level: 1,
    xp: 0,
    levelUpTimer: 0,
    hp: 120,
    maxHp: 120,
    ghostHp: 120,
    mana: 120,
    maxMana: 120,
    tenacityPct: 0,
    ...overrides,
  };
}

test('isPveLike returns true for training, false for pvp', () => {
  assert.equal(isPveLike('training'), true);
  assert.equal(isPveLike('pvp'), false);
});

test('Zoro stat scaling at levels 1, 5, 10, and 15 matches config multipliers', () => {
  resetBalanceOverrides();
  const zoro = makeZoroActor();

  // Level 1 matches base exactly
  assert.equal(getLevelDamageMultiplier(1), 1);
  assert.equal(getStat(zoro, 'attackDamage', 1), 24);
  assert.equal(getStat(zoro, 'maxHp', 1), 120);
  assert.equal(getStat(zoro, 'maxMana', 1), 120);

  // Level 5 (delta 4): AD x1.16, maxHp x1.32, maxMana x1.20
  assert.ok(Math.abs(getLevelDamageMultiplier(5) - 1.16) < 1e-9);
  assert.ok(Math.abs(getStat(zoro, 'maxHp', 5) - 120 * 1.32) < 1e-9);
  assert.ok(Math.abs(getStat(zoro, 'maxMana', 5) - 120 * 1.2) < 1e-9);

  // Level 10 (delta 9): AD x1.36, maxHp x1.72, maxMana x1.45
  assert.ok(Math.abs(getLevelDamageMultiplier(10) - 1.36) < 1e-9);
  assert.ok(Math.abs(getStat(zoro, 'maxHp', 10) - 120 * 1.72) < 1e-9);
  assert.ok(Math.abs(getStat(zoro, 'maxMana', 10) - 120 * 1.45) < 1e-9);

  // Level 15 (delta 14): AD x1.56, maxHp x2.12, maxMana x1.70
  assert.ok(Math.abs(getLevelDamageMultiplier(15) - 1.56) < 1e-9);
  assert.ok(Math.abs(getStat(zoro, 'attackDamage', 15) - 24 * 1.56) < 1e-9);
  assert.ok(Math.abs(getStat(zoro, 'maxHp', 15) - 120 * 2.12) < 1e-9);
  assert.ok(Math.abs(getStat(zoro, 'maxMana', 15) - 120 * 1.7) < 1e-9);
});

test('CDR caps at 40% and computeCooldown never slows skills below 0.5s baseCd', () => {
  resetBalanceOverrides();
  const zoro = makeZoroActor();

  assert.equal(getStat(zoro, 'cooldownReduction', 1, { bonusPct: 100 }), 40);
  // Exact identity when cdr = 0 and cooldownScale = 1
  assert.equal(computeCooldown(1.5, { cdrPct: 0, cooldownScale: 1 }), 1.5);
  assert.equal(computeCooldown(0.3, { cdrPct: 0, cooldownScale: 1 }), 0.3);
  // Skill with baseCd < 0.5s must NEVER be slowed down
  assert.equal(computeCooldown(0.3, { cdrPct: 100, cooldownScale: 1 }), 0.3);
  // affectedByCdr = false ignores CDR
  assert.equal(computeCooldown(60, { cdrPct: 100, affectedByCdr: false }), 60);
  // 100% CDR still capped at 40%
  assert.ok(Math.abs(computeCooldown(10, { cdrPct: 100 }) - 6) < 1e-9);
  // Zoro E (1.5s) at max 40% CDR -> 0.9s
  assert.ok(Math.abs(computeCooldown(1.5, { cdrPct: 40 }) - 0.9) < 1e-9);
  // Skill above 0.5s clamped to 0.5s floor after CDR
  assert.equal(computeCooldown(0.7, { cdrPct: 40 }), 0.5);
});

test('computeDamageTaken returns exact rawDamage at 0 DR and caps DR at 85%', () => {
  resetBalanceOverrides();
  assert.equal(computeDamageTaken(0.5, 0), 0.5);
  assert.equal(computeDamageTaken(13.7, 0), 13.7);
  // Global damageMultiplier must NOT apply inside computeDamageTaken
  setBalanceOverride('globals.damageMultiplier', 2);
  assert.equal(computeDamageTaken(13.7, 0), 13.7);
  resetBalanceOverrides();
  // DR = 100% caps at 85% -> 15% taken
  assert.ok(Math.abs(computeDamageTaken(100, 1.0) - 15) < 1e-9);
});

test('ccDuration is pure, respects 60% tenacity cap, ignores knockback, and supports immunity', () => {
  resetBalanceOverrides();
  const target = { tenacityPct: 100, stunTimer: 0, rootTimer: 0, silenceTimer: 0, slowTimer: 0 };

  // tenacity = 0 returns exact baseDuration
  assert.equal(ccDuration({ tenacityPct: 0 }, 'stun', 1.25), 1.25);
  assert.equal(ccDuration(null, 'slow', 2.0), 2.0);
  // tenacity = 100% capped at 60% -> 40% duration remains
  assert.ok(Math.abs(ccDuration(target, 'stun', 2.0) - 0.8) < 1e-9);
  // knockback ignores tenacity completely
  assert.equal(ccDuration(target, 'knockback', 0.25), 0.25);
  // Pure: must not mutate target timers
  assert.equal(target.stunTimer, 0);

  // applyCc writes timer using ccDuration result
  const applied = applyCc(target, 'stun', 2.0);
  assert.ok(Math.abs(applied - 0.8) < 1e-9);
  assert.ok(Math.abs(target.stunTimer - 0.8) < 1e-9);

  // ccImmunityAfterSeconds > 0 blocks CC when target is immune
  setBalanceOverride('stats.caps.ccImmunityAfterSeconds', 1.0);
  assert.equal(ccDuration({ tenacityPct: 0, ccImmunityTimer: 0.5 }, 'stun', 2.0), 0);
  assert.equal(ccDuration({ tenacityPct: 0, ccImmunityTimer: 0.5 }, 'knockback', 0.25), 0.25);
  resetBalanceOverrides();
});

test('grantXp only works in enabled modes, awards once per death, preserves HP/MP ratio, and caps at maxLevel', () => {
  resetBalanceOverrides();
  assert.equal(isLevelingEnabled('training'), true);
  assert.equal(isLevelingEnabled('pvp'), false);

  assert.equal(xpToNext(1), 100);
  assert.equal(xpToNext(2), 150);
  assert.equal(xpToNext(15), 0);

  // Disabled in PvP
  const pvpActor = makeZoroActor();
  const rPvp = grantXp(pvpActor, 500, { mode: 'pvp' });
  assert.equal(rPvp.gained, 0);
  assert.equal(getLevel(pvpActor), 1);
  assert.equal(getXp(pvpActor), 0);
  assert.equal(applyLevelStats(pvpActor, 5, 'pvp'), false);
  assert.equal(pvpActor.maxHp, 120);

  // Enabled in training with exact HP/MP ratio preservation (50% HP, 25% MP)
  const trActor = makeZoroActor({ hp: 60, maxHp: 120, mana: 30, maxMana: 120 });
  const deadEnemy = { xpGranted: false };
  const r1 = grantXp(trActor, 100, { mode: 'training', source: deadEnemy });
  assert.equal(r1.gained, 100);
  assert.equal(r1.leveledUp, true);
  assert.equal(trActor.level, 2);
  assert.equal(trActor.levelUpTimer, 0.6);
  // Ratio check
  assert.ok(Math.abs(trActor.hp / trActor.maxHp - 0.5) < 0.02);
  assert.ok(Math.abs(trActor.mana / trActor.maxMana - 0.25) < 0.02);

  // Second grantXp from the SAME dead source must be ignored
  const r2 = grantXp(trActor, 100, { mode: 'training', source: deadEnemy });
  assert.equal(r2.gained, 0);
  assert.equal(trActor.level, 2);

  // Massive XP caps cleanly at maxLevel 15 with xp = 0
  const rMax = grantXp(trActor, 99999, { mode: 'training' });
  assert.equal(rMax.level, 15);
  assert.equal(trActor.xp, 0);
  assert.equal(xpToNext(15), 0);
});
