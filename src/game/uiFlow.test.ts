import assert from 'node:assert/strict';
import test from 'node:test';
import { getHeroSpec, PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import { DEFAULT_BALANCE_CONFIG } from './balance.config';
import {
  ALL_UI_SCREENS,
  EXPECTED_UI_TRANSITIONS,
  findShortestPathToScreen,
  formatMatchTime,
  isValidUiTransition,
  resolveValidGameMode,
  resolveValidHeroId,
  summarizeMatchResult,
} from './uiFlow';
import { computeRectOverlapRatio } from '../../tests/e2e/helpers';

test('all UI screens can reach ingame in <= 3 transitions (BFS)', () => {
  for (const s of ALL_UI_SCREENS) {
    const path = findShortestPathToScreen(s, 'ingame');
    assert.ok(path && path.length - 1 <= 3, `Screen ${s} unreachable from ingame: ${JSON.stringify(path)}`);
  }
  assert.deepEqual(findShortestPathToScreen('ingame', 'ingame'), ['ingame']);
  assert.ok((findShortestPathToScreen('loading', 'ingame')?.length ?? 99) <= 2);
  assert.ok((findShortestPathToScreen('select', 'ingame')?.length ?? 99) <= 2);
});

test('transition table contains only valid screen names and validates transitions', () => {
  const known = new Set(ALL_UI_SCREENS);
  for (const rule of EXPECTED_UI_TRANSITIONS) {
    assert.ok(known.has(rule.from), `Unknown from screen: ${rule.from}`);
    assert.ok(known.has(rule.to), `Unknown to screen: ${rule.to}`);
  }
  assert.equal(isValidUiTransition('boot', 'loading'), true);
  assert.equal(isValidUiTransition('loading', 'ingame'), true);
  assert.equal(isValidUiTransition('ingame', 'select'), true);
  assert.equal(isValidUiTransition('select', 'loading'), true);
  assert.equal(isValidUiTransition('select', 'ingame'), true);
});

test('resolveValidHeroId and resolveValidGameMode fall back safely on invalid or removed modes', () => {
  assert.equal(resolveValidHeroId('naruto'), 'naruto');
  assert.equal(resolveValidHeroId('missing-hero'), 'zoro');
  assert.equal(resolveValidHeroId(null, 'sasuke'), 'sasuke');
  assert.equal(resolveValidGameMode('pvp'), 'pvp');
  assert.equal(resolveValidGameMode('training'), 'training');
  assert.equal(resolveValidGameMode('pvp3v3'), 'training');
  assert.equal(resolveValidGameMode('pve'), 'training');
  assert.equal(resolveValidGameMode('invalid-mode'), 'training');
  assert.equal(resolveValidGameMode(undefined, 'pvp'), 'pvp');
});

test('summarizeMatchResult handles win/lose/draw, zero elapsed time, and avoids NaN', () => {
  assert.equal(formatMatchTime(0), '0:00');
  assert.equal(formatMatchTime(-10), '0:00');
  assert.equal(formatMatchTime(Number.NaN), '0:00');
  assert.equal(formatMatchTime(125), '2:05');

  const win = summarizeMatchResult({
    phase: 'victory',
    mode: 'pvp',
    elapsedSeconds: 0,
    kills: 5,
    deaths: 0,
    assists: 2,
    damageDealt: 1000,
  });
  assert.equal(win.outcome, 'win');
  assert.equal(win.dps, 0);
  assert.equal(win.kdaRatio, 7);
  assert.ok(Number.isFinite(win.mvpScore));

  const lose = summarizeMatchResult({
    phase: 'gameover',
    mode: 'training',
    elapsedSeconds: 90,
    kills: 1,
    deaths: 2,
    damageDealt: 450,
  });
  assert.equal(lose.outcome, 'lose');
  assert.equal(lose.timeLabel, '1:30');
  assert.equal(lose.dps, 5);

  const draw = summarizeMatchResult({
    phase: 'gameover',
    mode: 'pvp',
    elapsedSeconds: Number.NaN,
    kills: -3,
    deaths: -1,
    damageDealt: Number.NaN,
    forcedOutcome: 'draw',
  });
  assert.equal(draw.outcome, 'draw');
  assert.equal(draw.safeKills, 0);
  assert.equal(draw.safeElapsedSeconds, 0);
  assert.equal(draw.safeDamageDealt, 0);
  assert.ok(Number.isFinite(draw.kdaRatio));
  assert.ok(Number.isFinite(draw.dps));
  assert.ok(Number.isFinite(draw.mvpScore));
});

test('all 10 playable heroes have valid specs matching DEFAULT_BALANCE_CONFIG', () => {
  for (const heroId of PLAYABLE_HERO_ORDER) {
    const spec = getHeroSpec(heroId);
    const bal = DEFAULT_BALANCE_CONFIG.heroes[heroId];
    assert.ok(spec, `Missing spec for ${heroId}`);
    assert.ok(bal, `Missing DEFAULT_BALANCE_CONFIG entry for ${heroId}`);
    assert.ok(spec.name.trim().length > 0, `Empty name for ${heroId}`);
    assert.ok(spec.roleLabel.trim().length > 0, `Empty roleLabel for ${heroId}`);
    assert.ok(Number.isFinite(spec.baseHp) && spec.baseHp > 0);
    assert.ok(Number.isFinite(spec.baseMana) && spec.baseMana >= 0);
    assert.ok(Number.isFinite(bal.maxHp) && bal.maxHp > 0);
    assert.ok(Number.isFinite(bal.maxMana) && bal.maxMana >= 0);
    for (const slot of ['q', 'e', 'r'] as const) {
      const sk = spec.skills[slot];
      const skBal = bal.skills[slot];
      assert.ok(sk.name.trim().length > 0, `Empty ${slot} name for ${heroId}`);
      assert.ok(sk.costLabel.trim().length > 0, `Empty ${slot} costLabel for ${heroId}`);
      assert.ok(sk.cooldownLabel.trim().length > 0, `Empty ${slot} cooldownLabel for ${heroId}`);
      assert.ok(Number.isFinite(skBal.manaCost) && skBal.manaCost >= 0);
      assert.ok(Number.isFinite(skBal.cooldown) && skBal.cooldown >= 0);
    }
  }
});

test('computeRectOverlapRatio measures intersection accurately', () => {
  const a = { left: 0, top: 0, right: 100, bottom: 100 };
  const b = { left: 50, top: 0, right: 150, bottom: 100 };
  assert.equal(computeRectOverlapRatio(a, b), 0.5);
  assert.equal(computeRectOverlapRatio(a, { left: 200, top: 200, right: 250, bottom: 250 }), 0);
});
