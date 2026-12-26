import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MatchResourceLoader,
  TEXTURE_UPLOAD_SLICE_BUDGET_MS,
  type MatchResourceLoaderAdapter,
} from './matchResourceLoader';
import type { HeroId } from './types';

function makeAdapter(events: string[], perHeroBytes = 10 * 1024 * 1024): MatchResourceLoaderAdapter {
  return {
    loadImages: async (heroes, opts) => {
      events.push(`images:${heroes.join(',')}`);
      opts.onProgress?.(heroes.length, heroes.length);
    },
    estimateBaseVramBytes: () => 20 * 1024 * 1024,
    estimateHeroAtlasBytes: () => perHeroBytes,
    warmupHeroRigs: (heroes) => {
      events.push(`rigs:${heroes.join(',')}`);
    },
    uploadAndWarmupShaders: async (heroes, opts) => {
      assert.equal(opts.timeSliceBudgetMs, TEXTURE_UPLOAD_SLICE_BUDGET_MS);
      events.push(`shaders:${opts.priorityHeroId}:${heroes.join(',')}`);
    },
    enqueueMatchAudio: (heroes, playerHeroId) => {
      events.push(`audio:${playerHeroId}:${heroes.join(',')}`);
    },
  };
}

test('MatchResourceLoader runs stages in strict order: images -> rigs -> shaders -> audio', async () => {
  const events: string[] = [];
  const stages: string[] = [];
  const loader = new MatchResourceLoader(makeAdapter(events));

  const res = await loader.loadForMatch({
    heroes: ['kakashi', 'zoro', 'kakashi'],
    playerHeroId: 'zoro',
    mapAssets: ['/map/ground.png'],
    onProgress: (p) => stages.push(p.stage),
  });

  assert.deepEqual(events, [
    'images:zoro,kakashi',
    'rigs:zoro,kakashi',
    'shaders:zoro:zoro,kakashi',
    'audio:zoro:zoro,kakashi',
  ]);
  assert.deepEqual(res.loadedHeroes, ['zoro', 'kakashi']);
  assert.deepEqual(res.deferredBotAtlases, []);
  assert.ok(stages.includes('images'));
  assert.ok(stages.includes('rigs'));
  assert.ok(stages.includes('shaders'));
  assert.ok(stages.includes('audio'));
  assert.equal(stages[stages.length - 1], 'done');
});

test('MatchResourceLoader enforces 350 MB VRAM budget on Low/Medium with 10 heroes', async () => {
  const events: string[] = [];
  const tenHeroes: HeroId[] = [
    'zoro',
    'luffy',
    'naruto',
    'sasuke',
    'kakashi',
    'doraemon',
    'chopper',
    'panda',
    'thor',
    'apocalypse',
  ];
  const loader = new MatchResourceLoader(makeAdapter(events, 50 * 1024 * 1024));

  const positions: Partial<Record<HeroId, { x: number; y: number }>> = {};
  tenHeroes.forEach((id, i) => {
    positions[id] = { x: i * 100, y: 0 };
  });

  const res = await loader.loadForMatch({
    heroes: tenHeroes,
    playerHeroId: 'zoro',
    qualityTier: 'medium',
    cameraFocus: { x: 0, y: 0 },
    heroPositions: positions,
  });

  assert.equal(res.budgetExceeded, true);
  assert.equal(res.loadedHeroes[0], 'zoro');
  assert.ok(res.loadedHeroes.length < 10);
  assert.ok(res.deferredBotAtlases.length > 0);
  assert.ok(res.deferredBotAtlases.includes('apocalypse'));
  assert.deepEqual(loader.getDeferredBotAtlases(), res.deferredBotAtlases);

  // Incremental load works for mid-match Training swap or deferred bot
  events.length = 0;
  await loader.preloadAdditionalHero('apocalypse');
  assert.equal(events.length, 4);
  assert.ok(loader.getLoadedHeroes().includes('apocalypse'));
  assert.ok(!loader.getDeferredBotAtlases().includes('apocalypse'));

  // Calling again is a no-op
  events.length = 0;
  await loader.preloadAdditionalHero('apocalypse');
  assert.equal(events.length, 0);
});
