import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_WORLD_HEIGHT,
  DEFAULT_WORLD_WIDTH,
  MODE_RULES,
  getModeRules,
  getWorldBounds,
  registerModeRules,
  unregisterModeRules,
  type GameModeRules,
} from './index';

test('MODE_RULES registers only pvp (1v1) and training (3D)', () => {
  assert.equal(MODE_RULES.has('pvp'), true);
  assert.equal(MODE_RULES.has('training'), true);
  assert.equal(MODE_RULES.has('pve'), false);
  assert.equal(MODE_RULES.has('pvp3v3'), false);

  const pvp = getModeRules('pvp');
  assert.equal(pvp.hpMultiplier, 4);
  assert.equal(pvp.baseManaRegen, 13);
  assert.equal(pvp.features.bots, true);
  assert.equal(pvp.features.pvpCombat, true);
  assert.equal(pvp.features.chests, false);

  const training = getModeRules('training');
  assert.equal(training.features.trainingArena, true);
  assert.equal(training.features.leveling, true);
  assert.equal(training.features.waves, false);

  assert.deepEqual(getWorldBounds('training'), {
    minX: 0,
    maxX: DEFAULT_WORLD_WIDTH,
    minY: 0,
    maxY: DEFAULT_WORLD_HEIGHT,
  });
});

test('registerModeRules supports custom mode rules without changing engine code', () => {
  const customRule: GameModeRules = {
    id: 'fake_mode_test',
    label: 'Fake Mode Test',
    worldBounds: () => ({ minX: -500, maxX: 4500, minY: -500, maxY: 4500 }),
    hpMultiplier: 2.5,
    baseManaRegen: 15,
    features: {
      chests: false,
      waves: false,
      dummies: true,
      trainingArena: false,
      bots: true,
      pvpCombat: true,
      leveling: true,
    },
    camera: { presetId: 'iso', viewLock: 'free' },
    hud: {
      showBotPanel: true,
      showWaveCounter: false,
      showTrainingDebug: false,
      bannerLabel: 'Fake Mode',
    },
  };

  registerModeRules(customRule);
  try {
    const resolved = getModeRules('fake_mode_test');
    assert.equal(resolved.label, 'Fake Mode Test');
    assert.equal(resolved.hpMultiplier, 2.5);
    assert.deepEqual(getWorldBounds('fake_mode_test'), {
      minX: -500,
      maxX: 4500,
      minY: -500,
      maxY: 4500,
    });
    assert.equal(resolved.camera.presetId, 'iso');
  } finally {
    unregisterModeRules('fake_mode_test');
  }
  assert.equal(MODE_RULES.has('fake_mode_test'), false);
});
