import assert from 'node:assert/strict';
import test from 'node:test';
import { BALANCE as SOURCE_HEROES_BALANCE, HERO_UNIT_TO_WORLD } from '../../heroes.config.js';
import {
  BALANCE,
  BALANCE_CONFIG,
  DEFAULT_BALANCE_CONFIG,
  exportBalanceJson,
  getBalance,
  getMobileDummyPatrolDistancePx,
  resetBalanceOverrides,
  setBalanceOverride,
  validateBalanceConfig,
  type BalanceConfig,
} from './balance.config';

function cloneDefaults(): BalanceConfig {
  return JSON.parse(JSON.stringify(DEFAULT_BALANCE_CONFIG)) as BalanceConfig;
}

test('re-exports BALANCE from heroes.config.js unchanged', () => {
  assert.strictEqual(BALANCE, SOURCE_HEROES_BALANCE);
  assert.equal(HERO_UNIT_TO_WORLD, 42);
});

test('DEFAULT_BALANCE_CONFIG matches current hardcoded gameplay values', () => {
  assert.equal(Object.isFrozen(DEFAULT_BALANCE_CONFIG), true);
  assert.equal(Object.isFrozen(DEFAULT_BALANCE_CONFIG.heroes.zoro.skills.q), true);

  // Zoro defaults match rules.ts / engine.ts / skillTargeting.ts
  const zoro = DEFAULT_BALANCE_CONFIG.heroes.zoro;
  assert.equal(zoro.maxHp, 120);
  assert.equal(zoro.maxMana, 120);
  assert.equal(zoro.skillBaseDamage, 24);
  assert.equal(zoro.moveSpeed, 117.5);
  assert.equal(zoro.manaRegen, 11);
  assert.equal(zoro.manaRegenPvp, 13);
  assert.equal(zoro.skills.q.manaCost, 25);
  assert.equal(zoro.skills.e.manaCost, 20);
  assert.equal(zoro.skills.r.manaCost, 35);
  assert.equal(zoro.skills.q.damageMultiplierPct, 207);
  assert.equal(zoro.skills.e.damageMultiplierPct, 322);
  assert.equal(zoro.skills.r.damageMultiplierPct, 150);
  assert.equal(zoro.skills.q.range, 212);
  assert.equal(zoro.skills.e.range, 212);
  assert.equal(zoro.skills.e.cooldown, 1.5);
  assert.equal(zoro.skills.e.maxCharges, 3);
  assert.equal(zoro.skills.e.rechargeInterval, 10);

  // Summoner spells match keybindings.ts and ignore CDR
  assert.equal(DEFAULT_BALANCE_CONFIG.summonerSpells.heal.keyDefault, 'KeyC');
  assert.equal(DEFAULT_BALANCE_CONFIG.summonerSpells.heal.affectedByCdr, false);
  assert.equal(DEFAULT_BALANCE_CONFIG.summonerSpells.flash.keyDefault, 'KeyF');
  assert.equal(DEFAULT_BALANCE_CONFIG.summonerSpells.flash.affectedByCdr, false);

  // Caps & CC rules
  assert.equal(DEFAULT_BALANCE_CONFIG.stats.caps.damageReductionPct, 85);
  assert.equal(DEFAULT_BALANCE_CONFIG.stats.caps.minCooldownSeconds, 0.5);
  assert.equal(DEFAULT_BALANCE_CONFIG.ccTypes.knockback.affectedByTenacity, false);
  assert.deepEqual(DEFAULT_BALANCE_CONFIG.leveling.enabledModes, ['training']);
  assert.equal(DEFAULT_BALANCE_CONFIG.leveling.levelDamagePerLevelPct, 4);
  assert.equal(DEFAULT_BALANCE_CONFIG.leveling.SKILL_GATING, false);
});

test('mobile dummy patrol distance converts 6 units to 252 world px', () => {
  assert.equal(DEFAULT_BALANCE_CONFIG.trainingDummies.types.mobile.patrolDistanceUnits, 6);
  assert.equal(DEFAULT_BALANCE_CONFIG.trainingDummies.types.mobile.patrolSpeed, 65);
  assert.equal(getMobileDummyPatrolDistancePx(DEFAULT_BALANCE_CONFIG), 252);
});

test('validateBalanceConfig warns and restores defaults on NaN, negative, or missing fields', () => {
  const broken = cloneDefaults();
  broken.globals.damageMultiplier = Number.NaN;
  broken.trainingDummies.types.tank.maxHp = -100;
  delete (broken.stats.caps as Partial<typeof broken.stats.caps>).damageReductionPct;

  const warnings: string[] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '));
  };
  try {
    const res = validateBalanceConfig(broken);
    assert.equal(res.valid, false);
    assert.ok(warnings.some((w) => w.includes('globals.damageMultiplier')));
    assert.ok(warnings.some((w) => w.includes('trainingDummies.types.tank.maxHp')));
    assert.ok(warnings.some((w) => w.includes('stats.caps.damageReductionPct')));
  } finally {
    console.warn = origWarn;
  }

  assert.equal(broken.globals.damageMultiplier, 1);
  assert.equal(broken.trainingDummies.types.tank.maxHp, 3000);
  assert.equal(broken.stats.caps.damageReductionPct, 85);
});

test('getBalance, setBalanceOverride, resetBalanceOverrides, and exportBalanceJson work safely', () => {
  resetBalanceOverrides();
  assert.strictEqual(getBalance(), BALANCE_CONFIG);
  assert.equal(getBalance().globals.damageMultiplier, 1);

  assert.equal(setBalanceOverride('globals.damageMultiplier', 1.5), true);
  assert.equal(setBalanceOverride('trainingDummies.types.standard.maxHp', 750), true);
  assert.equal(getBalance().globals.damageMultiplier, 1.5);
  assert.equal(getBalance().trainingDummies.types.standard.maxHp, 750);
  // Frozen default must remain untouched
  assert.equal(DEFAULT_BALANCE_CONFIG.globals.damageMultiplier, 1);
  assert.equal(DEFAULT_BALANCE_CONFIG.trainingDummies.types.standard.maxHp, 500);

  const exported = JSON.parse(exportBalanceJson()) as BalanceConfig;
  assert.equal(exported.globals.damageMultiplier, 1.5);
  assert.equal(exported.trainingDummies.types.standard.maxHp, 750);

  // Invalid overrides must be rejected with warning and preserve current values
  const warnings: string[] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '));
  };
  try {
    assert.equal(setBalanceOverride('globals.damageMultiplier', -2), false);
    assert.equal(setBalanceOverride('globals.damageMultiplier', Number.NaN), false);
    assert.equal(setBalanceOverride('globals.damageMultiplier', '1.5'), false);
    assert.equal(setBalanceOverride('leveling.SKILL_GATING', 123), false);
    assert.equal(setBalanceOverride('nonexistent.path', 10), false);
    assert.equal(setBalanceOverride('__proto__.polluted', true), false);
  } finally {
    console.warn = origWarn;
  }
  assert.ok(warnings.length >= 6);
  assert.equal(getBalance().globals.damageMultiplier, 1.5);
  assert.equal(getBalance().leveling.SKILL_GATING, false);

  resetBalanceOverrides();
  assert.equal(getBalance().globals.damageMultiplier, 1);
  assert.equal(getBalance().trainingDummies.types.standard.maxHp, 500);
});
