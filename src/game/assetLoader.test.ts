import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AssetLoader,
  collectAllAudioUrls,
  collectAllHeroSpriteUrls,
  collectAllUiAndIconUrls,
  collectAllVfxAndBulletUrls,
  collectMatchAssetUrls,
  collectMatchSkillIconUrls,
  collectTierABootUrls,
  collectTierBHeroUrls,
  warmNetworkCacheBatch,
} from './assetLoader';
import { getHeroSakugaAtlasUrls } from '../render3d/sakugaVfx';
import { getHeroExtraAtlasFxUrls, getSharedExtraAtlasFxUrls } from '../render3d/atlasFx';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('AssetLoader deduplicates concurrent and repeated requests via Map cache', async () => {
  let calls = 0;
  const loader = new AssetLoader({
    maxConcurrency: 4,
    fetcher: async (url) => {
      calls += 1;
      await sleep(15);
      return { close: () => void url };
    },
  });

  await Promise.all([
    loader.load('/a.png'),
    loader.load('/a.png'),
    loader.load('/a.png'),
  ]);
  await loader.load('/a.png');

  assert.equal(calls, 1);
  assert.equal(loader.getStats().cacheHits, 3);
  assert.equal(loader.getStats().cachedCount, 1);
});

test('AssetLoader enforces maxConcurrency limit', async () => {
  let active = 0;
  let maxSeen = 0;
  const loader = new AssetLoader({
    maxConcurrency: 3,
    fetcher: async () => {
      active += 1;
      maxSeen = Math.max(maxSeen, active);
      await sleep(20);
      active -= 1;
      return { close: () => {} };
    },
  });

  const urls = Array.from({ length: 12 }, (_, i) => `/img-${i}.png`);
  const progressLog: number[] = [];
  const res = await loader.loadBatch(urls, {
    onProgress: (p) => progressLog.push(p.percent),
  });

  assert.equal(res.loaded, 12);
  assert.equal(res.failedUrls.length, 0);
  assert.ok(maxSeen <= 3, `expected maxSeen <= 3, got ${maxSeen}`);
  assert.equal(progressLog[progressLog.length - 1], 100);
});

test('AssetLoader retries once after transient error and succeeds', async () => {
  const attempts = new Map<string, number>();
  const loader = new AssetLoader({
    maxRetries: 1,
    timeoutMs: 200,
    fetcher: async (url) => {
      const n = (attempts.get(url) ?? 0) + 1;
      attempts.set(url, n);
      if (n === 1) throw new Error('Transient network hiccup');
      return { close: () => {} };
    },
  });

  await loader.load('/flaky.png');
  assert.equal(attempts.get('/flaky.png'), 2);
  assert.equal(loader.getStats().retries, 1);
  assert.equal(loader.getStats().failures, 0);
});

test('AssetLoader times out slow assets and reports batch failures without hanging', async () => {
  const loader = new AssetLoader({
    maxRetries: 1,
    timeoutMs: 30,
    fetcher: async () => {
      await sleep(120);
      return { close: () => {} };
    },
  });

  const res = await loader.loadBatch(['/slow.png']);
  assert.equal(res.loaded, 1);
  assert.deepEqual(res.failedUrls, ['/slow.png']);
  assert.equal(loader.getStats().failures, 1);
  assert.equal(loader.has('/slow.png'), false);
});

test('AssetLoader disposeUrls and dispose release ImageBitmap resources', async () => {
  let closed = 0;
  const loader = new AssetLoader({
    fetcher: async () => ({
      close: () => {
        closed += 1;
      },
    }),
  });

  await loader.loadBatch(['/u1.png', '/u2.png', '/u3.png']);
  loader.disposeUrls(['/u1.png']);
  assert.equal(closed, 1);
  assert.equal(loader.has('/u1.png'), false);
  assert.equal(loader.has('/u2.png'), true);

  loader.dispose();
  assert.equal(closed, 3);
  assert.equal(loader.getStats().cachedCount, 0);
});

test('collectMatchAssetUrls loads ONLY selected hero (+ bot in PvP), not all 10 heroes', () => {
  const bootUrls = collectTierABootUrls();
  assert.ok(bootUrls.length >= 10);

  const zoroOnly = collectMatchAssetUrls({
    heroId: 'zoro',
    zoroSkin: '593',
    mode: 'training',
    botHeroId: 'naruto',
  });
  assert.ok(zoroOnly.some((u) => u.includes('/zoro/')));
  assert.ok(!zoroOnly.some((u) => u.includes('/naruto/')), 'PvE must NOT preload bot hero naruto');
  assert.ok(!zoroOnly.some((u) => u.includes('/thor/')), 'must NOT preload unselected hero thor');

  const narutoVsSasuke = collectMatchAssetUrls({
    heroId: 'naruto',
    mode: 'pvp',
    botHeroId: 'sasuke',
  });
  assert.ok(narutoVsSasuke.some((u) => u.includes('/naruto/')));
  assert.ok(narutoVsSasuke.some((u) => u.includes('/sasuke/')));
  assert.ok(!narutoVsSasuke.some((u) => u.includes('/zoro/')), 'PvP must NOT preload unrelated zoro');
  assert.ok(collectTierBHeroUrls('panda').some((u) => u.includes('/panda/')));
});

test('collectMatchSkillIconUrls and hero VFX atlas helpers strictly scope to active hero(es)', () => {
  const pveIcons = collectMatchSkillIconUrls({ heroId: 'luffy', mode: 'training', botHeroId: 'naruto' });
  assert.ok(pveIcons.length >= 2 && pveIcons.length <= 5);
  assert.ok(pveIcons.some((u) => u.includes('/luffy/')));
  assert.ok(!pveIcons.some((u) => u.includes('/naruto/')));

  const pvpIcons = collectMatchSkillIconUrls({ heroId: 'luffy', mode: 'pvp', botHeroId: 'panda' });
  assert.ok(pvpIcons.some((u) => u.includes('/luffy/')));
  assert.ok(pvpIcons.some((u) => u.includes('/panda/')));
  assert.ok(!pvpIcons.some((u) => u.includes('/sasuke/')));

  const zoroSakuga = getHeroSakugaAtlasUrls('zoro');
  assert.ok(zoroSakuga.some((u) => u.includes('wind_slash_01')));
  assert.ok(!zoroSakuga.some((u) => u.includes('poison_shield_01')));
  assert.ok(!zoroSakuga.some((u) => u.includes('fire_slash_01')));

  const luffySakuga = getHeroSakugaAtlasUrls('luffy');
  assert.ok(luffySakuga.some((u) => u.includes('fire_slash_01')));
  assert.ok(luffySakuga.some((u) => u.includes('wind_vortex_01')));
  assert.ok(luffySakuga.some((u) => u.includes('dark_impact_03')));
  assert.ok(!luffySakuga.some((u) => u.includes('poison_shield_01')));

  assert.equal(getHeroSakugaAtlasUrls('thor').length, 0);
  assert.ok(getSharedExtraAtlasFxUrls().some((u) => u.includes('line_atlas1_21ecefbd')));
  assert.ok(getHeroExtraAtlasFxUrls('naruto').some((u) => u.includes('image_fac3c66f')));
  assert.ok(!getHeroExtraAtlasFxUrls('naruto').some((u) => u.includes('image_5a2d7085')));
});

test('full-app preload collectors cover UI, audio, VFX, sprites and warmNetworkCacheBatch deduplicates', async () => {
  const ui = collectAllUiAndIconUrls();
  const audio = collectAllAudioUrls();
  const vfx = collectAllVfxAndBulletUrls();
  const sprites = collectAllHeroSpriteUrls();

  assert.ok(!ui.includes('/ui/celestial/lobby/bg.jpg'));
  assert.ok(ui.includes('/ui/celestial/loading/bg.jpg'));
  assert.ok(ui.includes('/ui/celestial/vs/bg.jpg'));
  assert.ok(audio.includes('/audio/shared/deadtank2.mp3'));
  assert.ok(audio.some((u) => u.includes('/doraemon/audio/')));
  assert.ok(vfx.some((u) => u.includes('luffy_cloud_atlas.png')));
  assert.ok(vfx.some((u) => u.includes('wind_slash_01')));
  assert.ok(sprites.some((u) => u.includes('/zoro/sprites/idle/')));
  assert.ok(sprites.some((u) => u.includes('/doraemon/Sprites/')));

  let calls = 0;
  const testUrls = ['/warm-test-1.png', '/warm-test-2.png', '/warm-test-1.png'];
  const r1 = await warmNetworkCacheBatch(testUrls, {
    maxConcurrency: 2,
    fetcher: async () => {
      calls += 1;
      await sleep(5);
    },
  });
  const r2 = await warmNetworkCacheBatch(testUrls, {
    maxConcurrency: 2,
    fetcher: async () => {
      calls += 1;
    },
  });
  assert.equal(r1.loaded, 2);
  assert.equal(r1.failedUrls.length, 0);
  assert.equal(r2.loaded, 2);
  assert.equal(calls, 2, 'warmed URLs must not be fetched twice');
});
