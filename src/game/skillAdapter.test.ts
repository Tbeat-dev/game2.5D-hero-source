import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAdaptedHeroSkills,
  getAllAdaptedHeroSpecs,
  getHeroSpriteClipInfo,
  resolveMissingClipFallback,
  resolvePlayableSpriteClip,
} from './skillAdapter';
import type { HeroId, ZoroSkinId } from './types';

const ALL_HERO_IDS: HeroId[] = [
  'zoro',
  'apocalypse',
  'chopper',
  'panda',
  'thor',
  'naruto',
  'kakashi',
  'doraemon',
  'luffy',
  'sasuke',
];

test('skillAdapter adapts all 10 heroes with valid Passive and Q/E/R metadata', () => {
  const all = getAllAdaptedHeroSpecs();
  assert.equal(all.length, 10);

  for (const id of ALL_HERO_IDS) {
    const spec = getAdaptedHeroSkills(id);
    assert.equal(spec.heroId, id);
    assert.ok(spec.passive.name.length > 0);
    assert.ok(spec.passive.summary.length > 0);

    for (const slot of ['q', 'e', 'r'] as const) {
      const sk = spec.skills[slot];
      assert.equal(sk.slot, slot);
      assert.ok(sk.name.length > 0);
      assert.ok(sk.shortName.length > 0);
      assert.ok(sk.cooldownSec > 0, `${id}.${slot} cooldown must be > 0`);
      assert.ok(sk.manaCost >= 0, `${id}.${slot} manaCost must be >= 0`);
      assert.ok(sk.maxCharges >= 1, `${id}.${slot} maxCharges must be >= 1`);
      assert.ok(sk.rangeWorld > 0, `${id}.${slot} rangeWorld must be > 0`);
    }
  }
});

test('skillAdapter preserves real multi-charge counts for Zoro E, Chopper E, and Thor Q', () => {
  assert.equal(getAdaptedHeroSkills('zoro').skills.e.maxCharges, 3);
  assert.equal(getAdaptedHeroSkills('zoro').skills.e.rechargeIntervalSec, 10);
  assert.equal(getAdaptedHeroSkills('chopper').skills.e.maxCharges, 2);
  assert.equal(getAdaptedHeroSkills('chopper').skills.e.rechargeIntervalSec, 8);
  assert.equal(getAdaptedHeroSkills('thor').skills.q.maxCharges, 2);
  assert.equal(getAdaptedHeroSkills('thor').skills.q.rechargeIntervalSec, 6);
});

test('skillAdapter supports all 4 Zoro skins and marks Luffy Gear 5 3D model flag', () => {
  const zoroSkins: ZoroSkinId[] = ['593', '595', '10641', '10642'];
  const baseZoro = getAdaptedHeroSkills('zoro');
  assert.deepEqual(baseZoro.availableSkinIds, zoroSkins);

  for (const skin of zoroSkins) {
    const adapted = getAdaptedHeroSkills('zoro', skin);
    assert.equal(adapted.activeSkinId, skin);
    assert.ok(adapted.skills.q.iconUrl && adapted.skills.q.iconUrl.length > 0);
    assert.ok(adapted.skills.e.iconUrl && adapted.skills.e.iconUrl.length > 0);
  }

  assert.equal(getAdaptedHeroSkills('luffy').has3dUltimateForm, true);
  assert.equal(getAdaptedHeroSkills('luffy').sprite.has3dUltimateForm, true);
  assert.equal(getAdaptedHeroSkills('zoro').has3dUltimateForm, false);
});

test('skillAdapter reads authentic sprite clip frame counts without hardcoding', () => {
  const sasuke = getHeroSpriteClipInfo('sasuke');
  assert.equal(sasuke.directions, 8);
  assert.equal(sasuke.clips.idle.frameCount, 8);
  assert.equal(sasuke.clips.running.frameCount, 7);
  assert.equal(sasuke.clips.attack.frameCount, 7);
  assert.ok(sasuke.basePath.includes('/heroes/sasuke/'));

  const chopper = getHeroSpriteClipInfo('chopper');
  assert.equal(chopper.clips.attack.frameCount, 16);
  assert.equal(chopper.clips.attack.fps, 24);

  const doraemon = getHeroSpriteClipInfo('doraemon');
  assert.equal(doraemon.clips.attack.frameCount, 8);
  assert.equal(doraemon.clips.attack.fps, 20);
  assert.ok(doraemon.basePath.includes('/heroes/doraemon/'));

  const zoro = getHeroSpriteClipInfo('zoro');
  assert.equal(zoro.clips.idle.frameCount, 8);
  assert.equal(zoro.clips.running.frameCount, 8);
  assert.equal(zoro.clips.attack.frameCount, 9);
});

test('missing hit/dodge/death clips resolve safely to existing clips with fallback transforms', () => {
  for (const state of ['hit', 'dodge', 'death'] as const) {
    const fb = resolveMissingClipFallback(state, { isMoving: true, facingDirSign: -1 });
    assert.equal(fb.requestedState, state);
    assert.ok(['idle', 'running', 'attack'].includes(fb.fallbackClip));
    assert.ok(fb.flashTimer >= 0);
    assert.ok(fb.squashX > 0 && fb.squashY > 0);
    assert.ok(fb.alpha > 0 && fb.alpha <= 1);

    const resolved = resolvePlayableSpriteClip('sasuke', state, true);
    assert.equal(resolved.isFallback, true);
    assert.ok(resolved.clip.hasDedicatedAsset);
    assert.ok(resolved.clip.frameCount > 0);
  }

  const running = resolvePlayableSpriteClip('sasuke', 'running');
  assert.equal(running.isFallback, false);
  assert.equal(running.clip.frameCount, 7);
});
