import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UNIT_BAR_RENDER_ORDER,
  USE_UNIT_BARS,
  computeTickStep,
  computeZoomBarScale,
  getDisplayLevel,
  getEnemySpriteHeight,
  stepUnitBarTracker,
  type UnitBarTracker,
} from './UnitBars';

function makeTracker(): UnitBarTracker {
  return {
    active: false,
    key: 0,
    entityId: -1,
    seenStamp: -1,
    hp: 0,
    maxHp: 1,
    hpRatio: 1,
    ghostRatio: 1,
    ghostHoldTimer: 0,
    hitFlashTimer: 0,
    healAlpha: 0,
    healStartRatio: 0,
    healEndRatio: 0,
    level: 1,
    levelPopTimer: 0,
    wasKO: false,
    koFadeTimer: 0,
    minionShowTimer: 0,
    alpha: 0,
  };
}

test('constants match MOBA layering spec', () => {
  assert.equal(USE_UNIT_BARS, true);
  assert.equal(UNIT_BAR_RENDER_ORDER, 4.5);
});

test('getDisplayLevel resolves clamped integer level from swordLevel', () => {
  assert.equal(getDisplayLevel({ swordLevel: 1 }), 1);
  assert.equal(getDisplayLevel({ swordLevel: 3 }), 3);
  assert.equal(getDisplayLevel({ swordLevel: 0 }), 1);
  assert.equal(getDisplayLevel({ swordLevel: 150 }), 99);
});

test('getEnemySpriteHeight matches WorldRenderer enemy sizes', () => {
  assert.equal(getEnemySpriteHeight('slime'), 2.65);
  assert.equal(getEnemySpriteHeight('dummy'), 3.65);
  assert.equal(getEnemySpriteHeight('skeleton'), 3.45);
});

test('computeTickStep produces readable ticks and caps at 20 cells', () => {
  const t100 = computeTickStep(100);
  assert.equal(t100.step, 200);
  assert.equal(t100.majorStep, 1000);

  const t1000 = computeTickStep(1000);
  assert.equal(t1000.step, 200);
  assert.equal(t1000.majorStep, 1000);
  assert.equal(Math.ceil(1000 / t1000.step), 5);

  const t3000 = computeTickStep(3000);
  assert.equal(t3000.step, 200);
  assert.equal(t3000.majorStep, 1000);
  assert.equal(Math.ceil(3000 / t3000.step), 15);
  assert.ok(Math.ceil(3000 / t3000.step) <= 20);

  const t5000 = computeTickStep(5000);
  assert.ok(Math.ceil(5000 / t5000.step) <= 20);

  const t50000 = computeTickStep(50000);
  assert.ok(Math.ceil(50000 / t50000.step) <= 20);

  const tDummy = computeTickStep(99999, 5);
  assert.ok(Math.ceil(99999 / tDummy.step) <= 5);
});

test('computeZoomBarScale stays fixed close-up and shrinks max 15% far out', () => {
  assert.equal(computeZoomBarScale(0.65), 1.0);
  assert.equal(computeZoomBarScale(1.0), 1.0);
  assert.ok(computeZoomBarScale(1.325) > 0.85 && computeZoomBarScale(1.325) < 1.0);
  assert.equal(computeZoomBarScale(1.65), 0.85);
  assert.equal(computeZoomBarScale(3.0), 0.85);
});

test('damage triggers 0.08s hit flash and 0.35s ghost hold before damping', () => {
  const tr = makeTracker();
  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 1000,
    maxHp: 1000,
    level: 1,
    isKO: false,
    isMinionAutoHide: false,
    dt: 0.016,
  });
  assert.equal(tr.hpRatio, 1.0);
  assert.equal(tr.ghostRatio, 1.0);

  // Drop to 30%
  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 300,
    maxHp: 1000,
    level: 1,
    isKO: false,
    isMinionAutoHide: false,
    dt: 0.016,
  });
  assert.equal(tr.hpRatio, 0.3);
  assert.equal(tr.ghostRatio, 1.0);
  assert.ok(tr.hitFlashTimer > 0.07);

  // Still holding ghost at 0.25s
  for (let i = 0; i < 5; i++) {
    stepUnitBarTracker(tr, {
      entityId: 1,
      hp: 300,
      maxHp: 1000,
      level: 1,
      isKO: false,
      isMinionAutoHide: false,
      dt: 0.05,
    });
  }
  assert.equal(tr.ghostRatio, 1.0);
  assert.equal(tr.hitFlashTimer, 0);

  // Advance past hold -> ghost damps downward
  for (let i = 0; i < 10; i++) {
    stepUnitBarTracker(tr, {
      entityId: 1,
      hp: 300,
      maxHp: 1000,
      level: 1,
      isKO: false,
      isMinionAutoHide: false,
      dt: 0.05,
    });
  }
  assert.ok(tr.ghostRatio < 0.9 && tr.ghostRatio > 0.3);
});

test('heal triggers bright green sweep and fades smoothly', () => {
  const tr = makeTracker();
  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 50,
    maxHp: 1000,
    level: 1,
    isKO: false,
    isMinionAutoHide: false,
    dt: 0.016,
  });
  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 450,
    maxHp: 1000,
    level: 1,
    isKO: false,
    isMinionAutoHide: false,
    dt: 0.016,
  });
  assert.equal(tr.healAlpha, 1.0);
  assert.equal(tr.healStartRatio, 0.05);
  assert.equal(tr.healEndRatio, 0.45);

  for (let i = 0; i < 10; i++) {
    stepUnitBarTracker(tr, {
      entityId: 1,
      hp: 450,
      maxHp: 1000,
      level: 1,
      isKO: false,
      isMinionAutoHide: false,
      dt: 0.05,
    });
  }
  assert.equal(tr.healAlpha, 0);
});

test('level up triggers 0.25s badge pop', () => {
  const tr = makeTracker();
  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 1000,
    maxHp: 1000,
    level: 1,
    isKO: false,
    isMinionAutoHide: false,
    dt: 0.016,
  });
  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 1000,
    maxHp: 1000,
    level: 2,
    isKO: false,
    isMinionAutoHide: false,
    dt: 0.05,
  });
  assert.equal(tr.level, 2);
  assert.ok(tr.levelPopTimer > 0.19 && tr.levelPopTimer <= 0.25);
});

test('KO fades bar alpha over 0.3s then hides', () => {
  const tr = makeTracker();
  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 200,
    maxHp: 1000,
    level: 1,
    isKO: false,
    isMinionAutoHide: false,
    dt: 0.016,
  });
  assert.equal(tr.alpha, 1);

  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 0,
    maxHp: 1000,
    level: 1,
    isKO: true,
    isMinionAutoHide: false,
    dt: 0.1,
  });
  assert.equal(tr.alpha, 1); // first frame entering KO starts fade at 0.3s

  stepUnitBarTracker(tr, {
    entityId: 1,
    hp: 0,
    maxHp: 1000,
    level: 1,
    isKO: true,
    isMinionAutoHide: false,
    dt: 0.1,
  });
  assert.ok(tr.alpha > 0.6 && tr.alpha < 0.7);

  for (let i = 0; i < 4; i++) {
    stepUnitBarTracker(tr, {
      entityId: 1,
      hp: 0,
      maxHp: 1000,
      level: 1,
      isKO: true,
      isMinionAutoHide: false,
      dt: 0.1,
    });
  }
  assert.equal(tr.alpha, 0);
});

test('minion hides at full HP, shows on hit, and hides 3s after returning to full HP', () => {
  const tr = makeTracker();
  stepUnitBarTracker(tr, {
    entityId: 10,
    hp: 100,
    maxHp: 100,
    level: 1,
    isKO: false,
    isMinionAutoHide: true,
    dt: 0.016,
  });
  assert.equal(tr.alpha, 0);

  // Hit minion
  stepUnitBarTracker(tr, {
    entityId: 10,
    hp: 60,
    maxHp: 100,
    level: 1,
    isKO: false,
    isMinionAutoHide: true,
    dt: 0.016,
  });
  assert.equal(tr.alpha, 1);

  // Back to full HP -> still visible for 3s
  stepUnitBarTracker(tr, {
    entityId: 10,
    hp: 100,
    maxHp: 100,
    level: 1,
    isKO: false,
    isMinionAutoHide: true,
    dt: 0.1,
  });
  assert.equal(tr.alpha, 1);

  // Advance 2.5s -> still visible
  for (let i = 0; i < 25; i++) {
    stepUnitBarTracker(tr, {
      entityId: 10,
      hp: 100,
      maxHp: 100,
      level: 1,
      isKO: false,
      isMinionAutoHide: true,
      dt: 0.1,
    });
  }
  assert.equal(tr.alpha, 1);

  // Advance another 0.6s -> hidden
  for (let i = 0; i < 6; i++) {
    stepUnitBarTracker(tr, {
      entityId: 10,
      hp: 100,
      maxHp: 100,
      level: 1,
      isKO: false,
      isMinionAutoHide: true,
      dt: 0.1,
    });
  }
  assert.equal(tr.alpha, 0);
});
