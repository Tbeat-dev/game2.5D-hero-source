import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_SCALE_K } from '../combos/comboEngine';
import {
  BASIC_KAKASHI,
  BASIC_LUFFY,
  BASIC_NARUTO,
  BASIC_PO,
  BASIC_SASUKE,
  BASIC_ZORO,
  MOBA_BASIC_DATA_BY_HERO,
  MOBA_BASIC_HERO_IDS,
  MOBA_ENABLED_HERO_IDS,
  MOBA_MAX_ATTACK_SPEED,
  MOBA_WHITE_FLASH_SEC,
  USE_MOBA_BASIC_ATTACK,
  cancelMobaAutoAttackForSkill,
  clearMobaOnHitHooks,
  computeAttackTiming,
  computeEdgeToEdgeDistanceWorld,
  createMobaAutoAttackRuntime,
  emitMobaOnHit,
  mobaMetersToWorld,
  registerMobaOnHitHook,
  resetMobaAutoAttackCooldown,
  scaleAtlasLayerForCycle,
  selectMobaTarget,
  stepMobaAutoAttack,
  type MobaTargetCandidate,
} from './index';

function makeCandidate(
  id: number,
  xMeters: number,
  yMeters = 0,
  kind: MobaTargetCandidate['kind'] = 'creep',
  hp = 500,
  radiusMeters = 1.2
): MobaTargetCandidate {
  return {
    id,
    x: mobaMetersToWorld(xMeters),
    y: mobaMetersToWorld(yMeters),
    radius: mobaMetersToWorld(radiusMeters),
    hp,
    alive: hp > 0,
    targetable: true,
    kind,
  };
}

test('MOBA feature flag, all 6 heroes enabled, WORLD_SCALE_K=14, and preserved combo VFX', () => {
  assert.equal(USE_MOBA_BASIC_ATTACK, true);
  assert.equal(MOBA_WHITE_FLASH_SEC, 0.06);
  assert.equal(mobaMetersToWorld(1), WORLD_SCALE_K);
  for (const id of MOBA_BASIC_HERO_IDS) {
    assert.equal(MOBA_ENABLED_HERO_IDS.has(id), true, `Hero ${id} must be enabled in MOBA_ENABLED_HERO_IDS`);
  }

  // Check exact baseDamage values derived from legacy combo DPS / baseAS & 3.75m melee range (2.5m * 1.5)
  const expected: Record<string, { baseAS: number; windupRatio: number; rangeM: number; baseDamage: number }> = {
    zoro: { baseAS: 0.85, windupRatio: 0.30, rangeM: 3.75, baseDamage: 35 },
    panda: { baseAS: 0.75, windupRatio: 0.38, rangeM: 3.75, baseDamage: 40 },
    naruto: { baseAS: 0.95, windupRatio: 0.28, rangeM: 3.75, baseDamage: 31 },
    kakashi: { baseAS: 0.90, windupRatio: 0.28, rangeM: 3.75, baseDamage: 32 },
    sasuke: { baseAS: 0.90, windupRatio: 0.27, rangeM: 3.75, baseDamage: 33 },
    luffy: { baseAS: 0.80, windupRatio: 0.33, rangeM: 3.75, baseDamage: 36 },
  };
  for (const id of MOBA_BASIC_HERO_IDS) {
    const d = MOBA_BASIC_DATA_BY_HERO[id];
    assert.equal(d.baseAS, expected[id].baseAS);
    assert.equal(d.windupRatio, expected[id].windupRatio);
    assert.equal(d.attackRangeMeters, expected[id].rangeM);
    assert.equal(d.baseDamage, expected[id].baseDamage);
    assert.equal(d.passive, null);
    assert.equal(d.variants.length, 4);
    for (const v of d.variants) {
      assert.ok(v.swingLayers.length >= 1, `${id} variant ${v.name} missing swingLayers`);
      assert.ok(v.impactLayers.length >= 1, `${id} variant ${v.name} missing impactLayers`);
    }
  }

  // Clean pixel-art slash sheets (Slash 1/2/3 x matched hero color) for 5 melee heroes
  const expectedSlashColor: ReadonlyArray<{ data: typeof BASIC_ZORO; color: string }> = [
    { data: BASIC_ZORO, color: 'color1' }, // Lime / Jade Green
    { data: BASIC_PO, color: 'color2' }, // Crimson / Red
    { data: BASIC_SASUKE, color: 'color3' }, // Purple / Violet-Cyan
    { data: BASIC_NARUTO, color: 'color4' }, // Gold / Amber-Orange
    { data: BASIC_KAKASHI, color: 'color5' }, // Electric Sky Blue / Cyan
  ];
  for (const { data, color } of expectedSlashColor) {
    const usedSheets = new Set<string>();
    const windupSec = (1 / data.baseAS) * data.windupRatio;
    for (const v of data.variants) {
      for (const l of v.swingLayers) {
        const s = Array.isArray(l.scale) ? Math.max(l.scale[0], l.scale[1]) : l.scale;
        assert.ok(s >= 6.0, `${data.heroId} swing ${l.id} should be sized for melee reach (>=6m), got ${s}`);
        const d = l.delay ?? 0;
        assert.ok(
          d > 0 && d < windupSec,
          `${data.heroId} swing ${l.id} delay ${d} must fire strictly before windupSec ${windupSec.toFixed(3)}`
        );
        // Slash 1 should never mix part A & part B or include split artifact f4
        if (l.atlas.includes('pixel_slash_1_')) {
          assert.ok(Array.isArray(l.frames) && !l.frames.includes(4), `${l.id} must skip split frame 4`);
          assert.ok(l.frames.length <= 4, `${l.id} should play one clean slash segment`);
        }
        // Slash 3 should skip virtually empty frame 0
        if (l.atlas.includes('pixel_slash_3_')) {
          assert.ok(Array.isArray(l.frames) && !l.frames.includes(0), `${l.id} must skip empty frame 0`);
        }
      }
      for (const l of [...v.swingLayers, ...v.impactLayers]) {
        assert.match(
          l.atlas,
          new RegExp(`^grid:pixel_slash_[123]_${color}$`),
          `${data.heroId} basic attack layer ${l.id} should use ${color} pixel slash, got ${l.atlas}`
        );
        usedSheets.add(l.atlas);
      }
    }
    assert.equal(usedSheets.size, 3, `${data.heroId} should cycle all 3 slash variants`);
  }

  // Luffy preserved layers sanity
  assert.ok(BASIC_LUFFY.variants.some((v) => v.swingLayers.some((l) => l.atlas === 'catalog:10000046:fxstart_xiangpijuquan')));
});

test('Pixel slash is enabled by default for all 5 melee heroes across combo-step paths (PvP/3v3 bots & empowered strikes)', async () => {
  const {
    DEFAULT_PIXEL_SLASH_ENABLED,
    PIXEL_SLASH_HERO_DEFAULTS,
    buildPixelSlashLayersForComboStep,
    isPixelSlashHeroId,
  } = await import('./index');
  assert.equal(DEFAULT_PIXEL_SLASH_ENABLED, true);
  assert.equal(isPixelSlashHeroId('luffy'), false);

  for (const heroId of ['zoro', 'panda', 'sasuke', 'naruto', 'kakashi'] as const) {
    assert.equal(isPixelSlashHeroId(heroId), true);
    const color = PIXEL_SLASH_HERO_DEFAULTS[heroId].color;
    for (let step = 1; step <= 4; step++) {
      const hitTime = step === 4 ? 0.55 : 0.16;
      const res = buildPixelSlashLayersForComboStep(heroId, step, hitTime, hitTime * 2);
      assert.ok(res.swingLayers.length >= 1);
      assert.ok(res.impactLayers.length >= 1);
      for (const l of res.swingLayers) {
        assert.match(l.atlas, new RegExp(`^grid:pixel_slash_[123]_${color}$`));
        assert.ok((l.delay ?? 0) >= 0 && (l.delay ?? 0) < hitTime);
        const s = Array.isArray(l.scale) ? Math.max(l.scale[0], l.scale[1]) : l.scale;
        assert.ok(s >= 6.0, `${heroId} combo step ${step} swing scale should be >= 6m, got ${s}`);
      }
    }
  }
});

test('Case 1: AS 1.0 deals 10 continuous hits in 10.0s ± 0.05s', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  const target = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.01;
  const hitTimes: number[] = [];
  let t = 0;
  let elapsedAfterLast = 0;

  while (hitTimes.length < 10 && t < 15) {
    const ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: false,
      basicPressed: t === 0,
      basicHeld: true,
      candidates: [target],
    });
    if (ev.fireHit && ev.hitTargetId === 1) {
      hitTimes.push(t);
    }
    t += dt;
  }

  assert.equal(hitTimes.length, 10, 'Should land 10 hits');
  // 1st hit lands at ~0.28s (windup), 10th hit lands at ~9.28s (9.00s after 1st)
  const intervalSpan = hitTimes[9] - hitTimes[0];
  assert.ok(
    Math.abs(intervalSpan - 9.0) <= 0.05,
    `9 intervals between 1st and 10th hit at AS 1.0 must be 9.0s ±0.05s, got ${intervalSpan.toFixed(4)}s`
  );
  // Wait for 10th cycle cooldown to finish
  elapsedAfterLast = t;
  while (rt.cooldownRemainingSec > 0 && elapsedAfterLast < 12) {
    stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: false,
      basicPressed: false,
      basicHeld: false,
      candidates: [target],
    });
    elapsedAfterLast += dt;
  }
  assert.ok(
    Math.abs(elapsedAfterLast - 10.0) <= 0.05,
    `Total 10 attack cycles at AS 1.0 must be 10.0s ±0.05s, got ${elapsedAfterLast.toFixed(4)}s`
  );
});

test('Case 2: Canceling backswing by moving keeps cooldownRemainingSec so next hit cannot fire early', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  const target = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.01;
  let t = 0;
  let firstHitTime = -1;
  let secondHitTime = -1;

  // Run until 1st hit lands (enters backswing)
  while (firstHitTime < 0 && t < 1.0) {
    const ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: false,
      basicPressed: t === 0,
      basicHeld: true,
      candidates: [target],
    });
    if (ev.fireHit && ev.hitTargetId === 1) firstHitTime = t;
    t += dt;
  }
  assert.equal(rt.state, 'backswing');
  assert.ok(rt.cooldownRemainingSec > 0.6);

  // Cancel backswing with movement input
  const cancelEv = stepMobaAutoAttack({
    rt,
    heroData: BASIC_NARUTO,
    dt,
    originX: 0,
    originY: 0,
    originRadius: mobaMetersToWorld(1.2),
    facingAngle: 0,
    hasMoveInput: true,
    basicPressed: false,
    basicHeld: false,
    candidates: [target],
  });
  assert.equal(cancelEv.cancelActiveSwingFx, true);
  assert.equal(rt.state, 'idle');
  assert.ok(rt.cooldownRemainingSec > 0.6, 'Backswing cancel must preserve cooldownRemainingSec');
  t += dt;

  // Immediately spam attack again — 2nd hit must NOT arrive earlier than 1.0s after 1st
  while (secondHitTime < 0 && t < 2.5) {
    const ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: false,
      basicPressed: true,
      basicHeld: true,
      candidates: [target],
    });
    if (ev.fireHit && ev.hitTargetId === 1) secondHitTime = t;
    t += dt;
  }
  const delta = secondHitTime - firstHitTime;
  assert.ok(delta >= 0.99, `Next hit after backswing cancel fired too early: ${delta.toFixed(4)}s`);
});

test('Case 3: Single tap commits windup even when moving immediately after — stands still, lands hit, then unlocks movement', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  const target = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.02;

  // Tap once (not held!) with no move input on frame 0
  let ev = stepMobaAutoAttack({
    rt,
    heroData: BASIC_NARUTO,
    dt,
    originX: 0,
    originY: 0,
    originRadius: mobaMetersToWorld(1.2),
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: false,
    candidates: [target],
  });
  assert.equal(rt.state, 'windup');
  assert.equal(ev.lockMovement, true);
  assert.equal(ev.fireHit, false);

  // Immediately push movement while NOT holding attack — windup MUST NOT cancel!
  let hitCount = 0;
  let unlockedOnHit = false;
  for (let i = 0; i < 30; i++) {
    ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: true,
      basicPressed: false,
      basicHeld: false,
      candidates: [target],
    });
    if (ev.fireHit && ev.hitTargetId === 1) {
      hitCount += 1;
      unlockedOnHit = ev.lockMovement === false;
      break;
    }
    assert.equal(rt.state, 'windup', 'Move input must NOT cancel a committed windup from a single tap');
    assert.equal(ev.lockMovement, true, 'Hero must remain stopped until windup stage completes');
  }
  assert.equal(hitCount, 1, 'Single tap must complete windup and land its hit even when moving');
  assert.equal(unlockedOnHit, true, 'Movement must unlock immediately once windup finishes');
});

test('Case 4: +100% bonusAS halves cycle, caps at 2.5 AS, and scales swing VFX timing', () => {
  const normal = computeAttackTiming(0.95, 0, 0.28);
  const doubled = computeAttackTiming(0.95, 1.0, 0.28);
  assert.ok(Math.abs(doubled.attackCycleSec - normal.attackCycleSec * 0.5) < 1e-6);
  assert.ok(Math.abs(doubled.windupSec - normal.windupSec * 0.5) < 1e-6);

  const capped = computeAttackTiming(0.95, 5.0, 0.28);
  assert.equal(capped.as, MOBA_MAX_ATTACK_SPEED);

  const swing = BASIC_NARUTO.variants[0].swingLayers[0];
  const scaled = scaleAtlasLayerForCycle(swing, normal.attackCycleSec, doubled.attackCycleSec);
  assert.ok(Math.abs((scaled.delay ?? 0) - (swing.delay ?? 0) * 0.5) < 1e-6);
  assert.ok(Math.abs(scaled.fps - swing.fps * 2) < 1e-6);
  assert.ok(Math.abs((scaled.duration ?? 0) - (swing.duration ?? 0) * 0.5) < 1e-6);
});

test('Case 5: Target running out of range (> attackRange + 0.4m) before hit point misses but consumes cycle', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  const nearTarget = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.05;

  // Start windup while target is in range
  stepMobaAutoAttack({
    rt,
    heroData: BASIC_NARUTO,
    dt,
    originX: 0,
    originY: 0,
    originRadius: mobaMetersToWorld(1.2),
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: true,
    candidates: [nearTarget],
  });
  assert.equal(rt.state, 'windup');

  // Target dashes far beyond attackRange (3.75m) + tolerance (0.4m) before windup finishes
  const farTarget = makeCandidate(1, 8.0, 0, 'creep', 9999);
  let missedEv = null;
  for (let i = 0; i < 8; i++) {
    const ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: false,
      basicPressed: false,
      basicHeld: false,
      candidates: [farTarget],
    });
    if (ev.fireHit) {
      missedEv = ev;
      break;
    }
  }
  assert.ok(missedEv, 'Hit point should still fire');
  assert.equal(missedEv.hitTargetId, null, 'Out-of-range target must NOT take damage');
  assert.equal(missedEv.hitMissedReason, 'miss_out_of_range');
  assert.equal(rt.hitsMissed, 1);
  assert.equal(rt.hitsLanded, 0);
  assert.ok(rt.cooldownRemainingSec > 0.6, 'Miss must still consume attack cycle');
});

test('Case 6: Holding Đánh auto-switches target when current dies and never swings into empty air', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  const targetA = makeCandidate(1, 3.0, 0, 'creep', 100);
  const targetB = makeCandidate(2, 3.2, 0.5, 'creep', 100);

  // Lock onto target 1
  stepMobaAutoAttack({
    rt,
    heroData: BASIC_NARUTO,
    dt: 0.05,
    originX: 0,
    originY: 0,
    originRadius: mobaMetersToWorld(1.2),
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: true,
    candidates: [targetA, targetB],
  });
  assert.equal(rt.targetId, 1);

  // Target 1 dies -> holding Đánh immediately switches to target 2
  stepMobaAutoAttack({
    rt,
    heroData: BASIC_NARUTO,
    dt: 0.05,
    originX: 0,
    originY: 0,
    originRadius: mobaMetersToWorld(1.2),
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: false,
    basicHeld: true,
    candidates: [{ ...targetA, alive: false, hp: 0 }, targetB],
  });
  assert.equal(rt.targetId, 2);

  // All targets dead -> idle, no windup, no swing into empty air
  rt.state = 'idle';
  rt.cooldownRemainingSec = 0;
  const emptyEv = stepMobaAutoAttack({
    rt,
    heroData: BASIC_NARUTO,
    dt: 0.05,
    originX: 0,
    originY: 0,
    originRadius: mobaMetersToWorld(1.2),
    facingAngle: 0,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: true,
    candidates: [],
  });
  assert.equal(rt.state, 'idle');
  assert.equal(rt.targetId, null);
  assert.equal(emptyEv.spawnSwingLayers.length, 0);
  assert.equal(emptyEv.fireHit, false);
});

test('Target priority (hero > creep > structure), edge-to-edge clamp, resetAutoAttack, and onHit hook', () => {
  const hero = makeCandidate(10, 4.5, 0, 'hero', 500);
  const creep = makeCandidate(11, 3.0, 0, 'creep', 500);
  const structure = makeCandidate(12, 2.8, 0, 'structure', 500);
  const picked = selectMobaTarget(
    0,
    0,
    mobaMetersToWorld(1.2),
    [structure, creep, hero],
    mobaMetersToWorld(4.0)
  );
  assert.equal(picked?.candidate.id, 10, 'Hero must out-prioritize closer creep and structure');

  // Edge distance clamps target radius to [1.1m, 1.4m]
  const clampedSmall = computeEdgeToEdgeDistanceWorld(0, 0, 0, mobaMetersToWorld(3.0), 0, mobaMetersToWorld(0.2));
  assert.ok(Math.abs(clampedSmall - mobaMetersToWorld(1.9)) < 1e-6);

  // resetAutoAttack clears cooldown; default false keeps cooldown on backswing
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.state = 'backswing';
  rt.cooldownRemainingSec = 0.5;
  cancelMobaAutoAttackForSkill(rt, false);
  assert.equal(rt.cooldownRemainingSec, 0.5);
  resetMobaAutoAttackCooldown(rt);
  assert.equal(rt.cooldownRemainingSec, 0);

  // onHit hook fires cleanly
  clearMobaOnHitHooks();
  let called = 0;
  const unsub = registerMobaOnHitHook((a, t, info) => {
    if (a === 1 && t === 2 && info.damage === 31 && info.source === 'basicAutoAttack') called += 1;
  });
  emitMobaOnHit(1, 2, { heroId: 'naruto', damage: 31, attackIndex: 0, isCrit: false, source: 'basicAutoAttack' });
  unsub();
  emitMobaOnHit(1, 2, { heroId: 'naruto', damage: 31, attackIndex: 1, isCrit: false, source: 'basicAutoAttack' });
  assert.equal(called, 1);
});

test('Case 7: Move + hold basic attack commits windup, lands hit, then unlocks movement during cooldown', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  const target = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.02;

  let hitCount = 0;
  let sawLockedDuringWindup = false;
  let sawUnlockedDuringCooldown = false;

  for (let i = 0; i < 65; i++) {
    const ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: true,
      basicPressed: i === 0,
      basicHeld: true,
      candidates: [target],
    });
    if (ev.fireHit && ev.hitTargetId === 1) {
      hitCount += 1;
      assert.equal(ev.lockMovement, false, 'Movement must unlock immediately when windup stage finishes');
    } else if (rt.state === 'windup') {
      assert.equal(ev.lockMovement, true, 'Character must stand still during committed windup');
      sawLockedDuringWindup = true;
    } else if (hitCount >= 1 && rt.state === 'idle' && rt.cooldownRemainingSec > 0) {
      assert.equal(ev.lockMovement, false, 'Character must be free to move during cooldown after hit lands');
      sawUnlockedDuringCooldown = true;
    }
  }

  assert.equal(sawLockedDuringWindup, true);
  assert.equal(sawUnlockedDuringCooldown, true);
  assert.equal(hitCount, 2, 'Holding move + attack at AS 1.0 over 1.30s must land 2 clean hits instead of cancel-looping');
});

test('Case 8: Move + tap basic attack commits a single windup stage, lands hit, then moves freely', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  const target = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.02;

  let hitCount = 0;
  let lockedFrames = 0;
  let unlockedAfterHit = false;

  for (let i = 0; i < 40; i++) {
    const ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: true,
      basicPressed: i === 0,
      basicHeld: false,
      candidates: [target],
    });
    if (ev.lockMovement) lockedFrames += 1;
    if (ev.fireHit && ev.hitTargetId === 1) {
      hitCount += 1;
      assert.equal(ev.lockMovement, false);
    } else if (hitCount === 1 && !ev.lockMovement) {
      unlockedAfterHit = true;
    }
  }

  assert.ok(lockedFrames > 0, 'Tap attack while moving must stop for windup stage');
  assert.equal(hitCount, 1, 'Tap attack while moving must finish windup and land its hit');
  assert.equal(unlockedAfterHit, true, 'Character must resume moving immediately after windup finishes');
});

test('Case 9: Single tap facing away commits through turn + windup even when moving on the next frame', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  // Target behind the player (facingAngle = Math.PI, target at +X)
  const target = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.02;

  let ev = stepMobaAutoAttack({
    rt,
    heroData: BASIC_NARUTO,
    dt,
    originX: 0,
    originY: 0,
    originRadius: mobaMetersToWorld(1.2),
    facingAngle: Math.PI,
    hasMoveInput: false,
    basicPressed: true,
    basicHeld: false,
    candidates: [target],
  });
  assert.equal(rt.state, 'turn');
  assert.equal(ev.lockMovement, true);

  let sawWindup = false;
  let hitCount = 0;
  let unlockedOnHit = false;
  for (let i = 0; i < 40; i++) {
    ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: ev.facingAngle,
      hasMoveInput: true,
      basicPressed: false,
      basicHeld: false,
      candidates: [target],
    });
    const curState: string = rt.state;
    if (curState === 'windup') sawWindup = true;
    if (ev.fireHit && ev.hitTargetId === 1) {
      hitCount += 1;
      unlockedOnHit = ev.lockMovement === false;
      break;
    }
    assert.equal(ev.lockMovement, true, 'Hero must stand still through both turn and windup');
  }
  assert.equal(sawWindup, true);
  assert.equal(hitCount, 1);
  assert.equal(unlockedOnHit, true);
});

test('Case 10: Single tap while moving shortly before cooldown ends buffers and stops for the committed attack', () => {
  const rt = createMobaAutoAttackRuntime('naruto');
  rt.debugASOverride = 1.0;
  rt.cooldownRemainingSec = 0.1;
  const target = makeCandidate(1, 3.0, 0, 'creep', 9999);
  const dt = 0.02;

  let lockedFrames = 0;
  let hitCount = 0;
  let unlockedAfterHit = false;
  for (let i = 0; i < 40; i++) {
    const ev = stepMobaAutoAttack({
      rt,
      heroData: BASIC_NARUTO,
      dt,
      originX: 0,
      originY: 0,
      originRadius: mobaMetersToWorld(1.2),
      facingAngle: 0,
      hasMoveInput: true,
      basicPressed: i === 0,
      basicHeld: false,
      candidates: [target],
    });
    if (ev.lockMovement) lockedFrames += 1;
    if (ev.fireHit && ev.hitTargetId === 1) {
      hitCount += 1;
      assert.equal(ev.lockMovement, false);
    } else if (hitCount === 1 && !ev.lockMovement) {
      unlockedAfterHit = true;
    }
  }
  assert.ok(lockedFrames > 0, 'Buffered tap must stop character during windup once cooldown ends');
  assert.equal(hitCount, 1);
  assert.equal(unlockedAfterHit, true);
});
