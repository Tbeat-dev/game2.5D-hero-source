import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_SHADER_VARIANT_KEYS,
  HERO_SPECIAL_RIG_KEYS,
  ShaderWarmupRegistry,
} from './shaderWarmupRegistry';

test('ShaderWarmupRegistry initializes all unique shader variants as pending', () => {
  const reg = new ShaderWarmupRegistry();
  const summary = reg.getSummary();
  assert.equal(summary.totalVariants, ALL_SHADER_VARIANT_KEYS.length);
  assert.equal(summary.compiledCount, 0);
  assert.equal(reg.isAllCompiled(), false);

  for (const key of ALL_SHADER_VARIANT_KEYS) {
    reg.markCompiled(key);
  }
  assert.equal(reg.isAllCompiled(), true);
  assert.deepEqual(reg.getPendingVariants(), []);
});

test('ShaderWarmupRegistry lists required special rigs per hero without duplicates', () => {
  const reg = new ShaderWarmupRegistry();
  const rigs = reg.getRequiredHeroRigKeys([
    'luffy',
    'naruto',
    'doraemon',
    'kakashi',
    'sasuke',
    'kakashi',
  ]);

  for (const key of HERO_SPECIAL_RIG_KEYS.luffy) assert.ok(rigs.includes(key));
  for (const key of HERO_SPECIAL_RIG_KEYS.naruto) assert.ok(rigs.includes(key));
  for (const key of HERO_SPECIAL_RIG_KEYS.doraemon) assert.ok(rigs.includes(key));
  for (const key of HERO_SPECIAL_RIG_KEYS.kakashi) assert.ok(rigs.includes(key));
  for (const key of HERO_SPECIAL_RIG_KEYS.sasuke) assert.ok(rigs.includes(key));

  // Verify no duplicates
  assert.equal(rigs.length, new Set(rigs).size);
  reg.markHeroRigWarmed('naruto_rasengan_rig');
  assert.ok(reg.getSummary().warmedHeroRigKeys.includes('naruto_rasengan_rig'));
});
