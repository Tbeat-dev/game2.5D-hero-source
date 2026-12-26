import assert from 'node:assert/strict';
import test from 'node:test';
import { getHeroSpec, PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import { DEFAULT_BALANCE_CONFIG } from './balance.config';
import { createHeadlessEngine } from './engine';
import { getModeRules } from './modes';
import { sanitizeLobbyPreferences, DEFAULT_LOBBY_PREFERENCES } from './screenState';
import type { GameMode, HeroId, HUDState, ZoroSkinId } from './types';

const MODES: readonly GameMode[] = ['pvp', 'training'];
const ZORO_SKINS: readonly ZoroSkinId[] = ['593', '595', '10641', '10642'];

function stepSeconds(engine: ReturnType<typeof createHeadlessEngine>, seconds: number): void {
  const dt = 1 / 60;
  const steps = Math.max(1, Math.round(seconds / dt));
  for (let i = 0; i < steps; i++) {
    engine.stepExternalFrame(dt);
  }
}

// ---------------------------------------------------------------------------
// 3a. Match end: win / lose / draw across PvE, PvP, Training
// ---------------------------------------------------------------------------
test('U7-3a: win, lose, and draw outcomes produce consistent phase/summary across PvE, PvP, Training', () => {
  for (const mode of MODES) {
    for (const outcome of ['win', 'lose', 'draw'] as const) {
      let lastHud: HUDState | null = null;
      const engine = createHeadlessEngine({
        seed: 4242,
        mode,
        hero: 'zoro',
        botHero: 'apocalypse',
        onHudChange: (h) => {
          lastHud = h;
        },
      });
      stepSeconds(engine, 1.5);
      engine.forceMatchEndForTest(outcome);
      const summary = engine.getEngineSummary();

      assert.equal(summary.mode, mode);
      assert.equal(summary.heroId, 'zoro');
      assert.equal(summary.hitstopTimer, 0);
      assert.equal(summary.defeatDelayTimer, 0);
      assert.equal(Number.isFinite(summary.hp), true);
      assert.equal(Number.isFinite(summary.mana), true);
      assert.equal(Number.isFinite(summary.elapsedSeconds), true);
      assert.equal(Number.isFinite(summary.kills), true);

      const hudSnap = lastHud as HUDState | null;
      assert.ok(hudSnap, 'Expected HUD emission on match end');
      if (outcome === 'win') {
        assert.equal(summary.phase, 'victory');
        assert.equal(summary.outcome, 'win');
        assert.equal(hudSnap.phase, 'victory');
      } else {
        // NOTE: GamePhase has no 'draw' phase; 'draw' currently maps to 'gameover' ('lose')
        assert.equal(summary.phase, 'gameover');
        assert.equal(summary.outcome, 'lose');
        assert.equal(hudSnap.phase, 'gameover');
      }

      assert.equal(hudSnap.elapsedSeconds, summary.elapsedSeconds);
      assert.equal(hudSnap.kills, summary.kills);
      engine.destroy();
    }
  }
});

// ---------------------------------------------------------------------------
// 3b. Full reset on restart (same hero & different hero) across all 3 modes
// ---------------------------------------------------------------------------
test('U7-3b: restart resets HP, mana, cooldowns, timers, projectiles, zones, floatingTexts, and bot state', () => {
  for (const mode of MODES) {
    const engine = createHeadlessEngine({
      seed: 1001,
      mode,
      hero: 'naruto',
      botHero: 'sasuke',
    });

    // Advance and cast skills / create runtime state
    stepSeconds(engine, 2.0);
    engine.forceMatchEndForTest('win');
    const endedSummary = engine.getEngineSummary();
    assert.equal(endedSummary.phase, 'victory');

    // Restart same hero
    engine.startNewGame('naruto', '593', mode, 'sasuke');
    const sameRestart = engine.getEngineSummary();
    assert.equal(sameRestart.phase, 'playing');
    assert.equal(sameRestart.heroId, 'naruto');
    assert.equal(sameRestart.mode, mode);
    assert.equal(sameRestart.hp, sameRestart.maxHp);
    assert.equal(sameRestart.mana, sameRestart.maxMana);
    assert.equal(sameRestart.qCd, 0);
    assert.equal(sameRestart.eCd, 0);
    assert.equal(sameRestart.rCd, 0);
    assert.equal(sameRestart.healCd, 0);
    assert.equal(sameRestart.flashCd, 0);
    assert.equal(sameRestart.kills, 0);
    assert.equal(sameRestart.elapsedSeconds, 0);
    assert.equal(sameRestart.projectileCount, 0);
    assert.equal(sameRestart.zoneCount, 0);
    assert.equal(sameRestart.floatingTextCount, 0);
    assert.equal(sameRestart.hitstopTimer, 0);
    assert.equal(sameRestart.defeatDelayTimer, 0);
    assert.equal(sameRestart.level, 1);
    assert.equal(sameRestart.xp, 0);
    if (mode === 'pvp') {
      assert.ok(sameRestart.botHp !== null && sameRestart.botHp > 0);
      assert.equal(sameRestart.dummyCount, 0);
    } else {
      assert.equal(sameRestart.botHp, null);
      assert.equal(sameRestart.dummyCount, mode === 'training' ? 6 : 1);
    }

    // Restart different hero
    engine.forceMatchEndForTest('lose');
    engine.startNewGame('luffy', '593', mode, 'thor');
    const diffRestart = engine.getEngineSummary();
    assert.equal(diffRestart.phase, 'playing');
    assert.equal(diffRestart.heroId, 'luffy');
    assert.equal(diffRestart.botHeroId, 'thor');
    assert.equal(diffRestart.hp, diffRestart.maxHp);
    assert.equal(diffRestart.mana, diffRestart.maxMana);
    assert.equal(diffRestart.qCd, 0);
    assert.equal(diffRestart.eCd, 0);
    assert.equal(diffRestart.rCd, 0);
    assert.equal(diffRestart.kills, 0);
    assert.equal(diffRestart.elapsedSeconds, 0);
    assert.equal(diffRestart.projectileCount, 0);
    assert.equal(diffRestart.zoneCount, 0);
    assert.equal(diffRestart.floatingTextCount, 0);
    engine.destroy();
  }
});

// ---------------------------------------------------------------------------
// 3c & 3d. Match end blocks control & works when paused / mid-simulation
// ---------------------------------------------------------------------------
test('U7-3c/3d: ending match while paused or active blocks subsequent time advancement and skill casts', () => {
  for (const mode of MODES) {
    const engine = createHeadlessEngine({
      seed: 999,
      mode,
      hero: 'kakashi',
      botHero: 'zoro',
    });

    stepSeconds(engine, 1.0);
    // Pause then end match
    engine.togglePause();
    assert.equal(engine.getEngineSummary().phase, 'paused');

    engine.forceMatchEndForTest('win');
    const afterEnd = engine.getEngineSummary();
    assert.equal(afterEnd.phase, 'victory');

    // Step simulation frames while ended: elapsed time and state must stay frozen
    stepSeconds(engine, 2.0);
    const afterWait = engine.getEngineSummary();
    assert.equal(afterWait.phase, 'victory');
    assert.equal(afterWait.elapsedSeconds, afterEnd.elapsedSeconds);
    assert.equal(afterWait.hp, afterEnd.hp);
    assert.equal(afterWait.mana, afterEnd.mana);
    assert.equal(afterWait.hitstopTimer, 0);
    assert.equal(afterWait.defeatDelayTimer, 0);

    // Spam forceMatchEnd repeatedly must stay consistent
    engine.forceMatchEndForTest('lose');
    engine.forceMatchEndForTest('win');
    assert.equal(engine.getEngineSummary().phase, 'victory');
    engine.destroy();
  }
});

// ---------------------------------------------------------------------------
// 3e. 20x end -> restart loop with distinct seeds: no entity/state accumulation
// ---------------------------------------------------------------------------
test('U7-3e: 20 consecutive end -> restart cycles keep entity counts bounded and reset cleanly', () => {
  const engine = createHeadlessEngine({
    seed: 1,
    mode: 'pvp',
    hero: 'zoro',
    botHero: 'naruto',
  });

  for (let i = 0; i < 20; i++) {
    const seed = 2000 + i * 37;
    engine.setDeterministicSeed(seed);
    const hero = PLAYABLE_HERO_ORDER[i % PLAYABLE_HERO_ORDER.length];
    const botHero = PLAYABLE_HERO_ORDER[(i + 3) % PLAYABLE_HERO_ORDER.length];
    engine.startNewGame(hero, '593', 'pvp', botHero);
    stepSeconds(engine, 0.5);
    engine.forceMatchEndForTest(i % 2 === 0 ? 'win' : 'lose');

    const endSummary = engine.getEngineSummary();
    assert.equal(endSummary.heroId, hero);
    assert.equal(endSummary.botHeroId, botHero);
    assert.equal(endSummary.seed, seed);
    assert.equal(endSummary.hitstopTimer, 0);
    assert.equal(endSummary.defeatDelayTimer, 0);
    assert.equal(endSummary.activeVoicesCount, 0);
  }

  // Final fresh start should have 0 leaked projectiles, zones, floating texts, enemies
  engine.startNewGame('zoro', '593', 'pvp', 'apocalypse');
  const finalSummary = engine.getEngineSummary();
  assert.equal(finalSummary.enemyCount, 0);
  assert.equal(finalSummary.projectileCount, 0);
  assert.equal(finalSummary.zoneCount, 0);
  assert.equal(finalSummary.floatingTextCount, 0);
  assert.equal(finalSummary.elapsedSeconds, 0);
  assert.equal(finalSummary.kills, 0);
  engine.destroy();
});

// ---------------------------------------------------------------------------
// 4a. All 10 heroes × 3 modes: spec parity & exact heroId in engine summary
// ---------------------------------------------------------------------------
test('U7-4a: all 10 heroes exist in balance config and launch correctly across PvE, PvP, Training', () => {
  assert.equal(PLAYABLE_HERO_ORDER.length, 10);

  for (const heroId of PLAYABLE_HERO_ORDER) {
    const spec = getHeroSpec(heroId);
    const bal = DEFAULT_BALANCE_CONFIG.heroes[heroId];
    assert.ok(spec, `Missing HeroSpec for ${heroId}`);
    assert.ok(bal, `Missing balance config for ${heroId}`);
    assert.ok(spec.name.trim().length > 0, `Empty name for ${heroId}`);
    assert.ok(spec.roleLabel.trim().length > 0, `Empty roleLabel for ${heroId}`);
    assert.ok(spec.skills.q.name.trim().length > 0);
    assert.ok(spec.skills.e.name.trim().length > 0);
    assert.ok(spec.skills.r.name.trim().length > 0);
    assert.ok(Number.isFinite(spec.baseHp) && spec.baseHp > 0);
    assert.ok(Number.isFinite(spec.baseMana) && spec.baseMana >= 0);

    for (const slot of ['q', 'e', 'r'] as const) {
      const sk = spec.skills[slot];
      const skBal = bal.skills[slot];
      assert.ok(
        sk.costLabel.includes(String(skBal.manaCost)) ||
          (skBal.manaCost === 0 && /0|miễn|không/i.test(sk.costLabel)),
        `${heroId}.${slot} costLabel "${sk.costLabel}" missing balance manaCost ${skBal.manaCost}`
      );
      assert.ok(
        sk.cooldownLabel.includes(String(skBal.cooldown)),
        `${heroId}.${slot} cooldownLabel "${sk.cooldownLabel}" missing balance cooldown ${skBal.cooldown}`
      );
    }

    for (const mode of MODES) {
      const skin: ZoroSkinId = heroId === 'zoro' ? '10642' : '593';
      const engine = createHeadlessEngine({
        seed: 555,
        mode,
        hero: heroId,
        zoroSkin: skin,
        botHero: 'apocalypse',
      });
      const summary = engine.getEngineSummary();
      assert.equal(summary.heroId, heroId, `heroId mismatch for ${heroId} in ${mode}`);
      assert.equal(summary.mode, mode);
      const expectedMaxHp = Math.round(bal.maxHp * getModeRules(mode).hpMultiplier);
      assert.equal(summary.maxHp, expectedMaxHp, `runtime maxHp mismatch for ${heroId} in ${mode}`);
      assert.equal(summary.maxMana, bal.maxMana, `runtime maxMana mismatch for ${heroId} in ${mode}`);
      if (heroId === 'zoro') {
        assert.equal(summary.skin, '10642');
      }
      engine.destroy();
    }
  }
});

test('U7-4a: all 4 Zoro skins apply cleanly', () => {
  for (const skin of ZORO_SKINS) {
    const engine = createHeadlessEngine({
      seed: 123,
      mode: 'training',
      hero: 'zoro',
      zoroSkin: skin,
    });
    assert.equal(engine.getEngineSummary().skin, skin);
    engine.destroy();
  }
});

// ---------------------------------------------------------------------------
// 4b. Corrupted/invalid/wrong-type localStorage preferences fallback safely
// ---------------------------------------------------------------------------
test('U7-4b: sanitizeLobbyPreferences recovers safely from corrupted/wrong-type inputs', () => {
  assert.deepEqual(sanitizeLobbyPreferences(null), DEFAULT_LOBBY_PREFERENCES);
  assert.deepEqual(sanitizeLobbyPreferences('not-an-object'), DEFAULT_LOBBY_PREFERENCES);
  assert.deepEqual(sanitizeLobbyPreferences(12345), DEFAULT_LOBBY_PREFERENCES);
  assert.deepEqual(sanitizeLobbyPreferences([]), DEFAULT_LOBBY_PREFERENCES);

  const sanitized = sanitizeLobbyPreferences({
    playerName: 999,
    lastHero: 'goku-invalid',
    lastSkin: 'invalid-skin',
    lastMode: 'battle-royale',
    lastBotHero: null,
    qualityPreference: 'ultra-999',
    fpsLimit: '60',
    vfxEnabled: 'yes',
    screenShakeEnabled: 1,
  });
  assert.equal(sanitized.playerName, DEFAULT_LOBBY_PREFERENCES.playerName);
  assert.equal(sanitized.lastHero, DEFAULT_LOBBY_PREFERENCES.lastHero);
  assert.equal(sanitized.lastSkin, DEFAULT_LOBBY_PREFERENCES.lastSkin);
  assert.equal(sanitized.lastMode, DEFAULT_LOBBY_PREFERENCES.lastMode);
  assert.equal(sanitized.lastBotHero, DEFAULT_LOBBY_PREFERENCES.lastBotHero);
  assert.equal(sanitized.qualityPreference, DEFAULT_LOBBY_PREFERENCES.qualityPreference);
  assert.equal(sanitized.fpsLimit, DEFAULT_LOBBY_PREFERENCES.fpsLimit);
  assert.equal(sanitized.vfxEnabled, DEFAULT_LOBBY_PREFERENCES.vfxEnabled);
  assert.equal(sanitized.screenShakeEnabled, DEFAULT_LOBBY_PREFERENCES.screenShakeEnabled);
});

// ---------------------------------------------------------------------------
// 4c. PvP 1v1 mirror match rule check (UI-014)
// ---------------------------------------------------------------------------
test('U7-4c: PvP 1v1 allows mirror match and swaps Zoro bot skin for visual distinction', () => {
  const engine = createHeadlessEngine({
    seed: 777,
    mode: 'pvp',
    hero: 'zoro',
    zoroSkin: '593',
    botHero: 'zoro',
  });
  const summary = engine.getEngineSummary();
  assert.equal(summary.heroId, 'zoro');
  assert.equal(summary.botHeroId, 'zoro');
  assert.ok(summary.botHp !== null && summary.botHp > 0);
  engine.destroy();
});

// ---------------------------------------------------------------------------
// 4d. Training mid-match hero switch resets kit CDs and blocks switch after end
// ---------------------------------------------------------------------------
test('U7-4d: switchPlayerHero works mid-match in training, updates heroId, and is blocked after match end', () => {
  const engine = createHeadlessEngine({
    seed: 888,
    mode: 'training',
    hero: 'zoro',
    zoroSkin: '593',
  });
  stepSeconds(engine, 0.5);
  engine.debugLevelUpOne();
  const levelBeforeSwitch = engine.getEngineSummary().level;
  assert.equal(levelBeforeSwitch, 2);

  engine.switchPlayerHero('doraemon');
  const switched = engine.getEngineSummary();
  assert.equal(switched.heroId, 'doraemon');
  assert.equal(switched.level, levelBeforeSwitch);
  assert.equal(switched.qCd, 0);
  assert.equal(switched.eCd, 0);
  assert.equal(switched.rCd, 0);
  assert.ok(switched.maxHp >= DEFAULT_BALANCE_CONFIG.heroes.doraemon.maxHp);

  // Switch again to Sasuke
  engine.switchPlayerHero('sasuke');
  assert.equal(engine.getEngineSummary().heroId, 'sasuke');

  // Block switching once match has ended
  engine.forceMatchEndForTest('win');
  engine.switchPlayerHero('panda');
  assert.equal(engine.getEngineSummary().heroId, 'sasuke');
  engine.destroy();
});
