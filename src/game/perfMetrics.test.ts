import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeFrameTimeStats,
  computePercentile,
  estimateSingleTextureVramBytes,
  estimateTextureVramBytes,
  PerfMetricsTracker,
  selectHeroAtlasesWithinBudget,
  VRAM_BUDGET_LOW_MED_BYTES,
} from './perfMetrics';

test('computePercentile and computeFrameTimeStats compute avg, p95, p99, max accurately', () => {
  assert.equal(computePercentile([], 0.99), 0);
  const samples = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(computePercentile(samples, 0.95), 95);
  assert.equal(computePercentile(samples, 0.99), 99);

  const stats = computeFrameTimeStats(samples);
  assert.equal(stats.sampleCount, 100);
  assert.equal(stats.avgMs, 50.5);
  assert.equal(stats.p95Ms, 95);
  assert.equal(stats.p99Ms, 99);
  assert.equal(stats.maxMs, 100);
});

test('estimateTextureVramBytes estimates RGBA8 with optional mipmaps', () => {
  const noMip = estimateSingleTextureVramBytes({ width: 1024, height: 1024, hasMipmaps: false });
  assert.equal(noMip, 1024 * 1024 * 4);

  const withMip = estimateSingleTextureVramBytes({ width: 1024, height: 1024, hasMipmaps: true });
  assert.ok(withMip > noMip);
  assert.equal(
    estimateTextureVramBytes([
      { width: 512, height: 512 },
      { width: 0, height: 512 },
    ]),
    512 * 512 * 4
  );
});

test('selectHeroAtlasesWithinBudget keeps player first and defers farthest bots over 350 MB', () => {
  const perHero = 60 * 1024 * 1024;
  const candidates = [
    { heroId: 'zoro' as const, isPlayer: false, distanceSq: 900, estimatedBytes: perHero, payload: 'far' },
    { heroId: 'luffy' as const, isPlayer: true, distanceSq: 10000, estimatedBytes: perHero, payload: 'player' },
    { heroId: 'naruto' as const, isPlayer: false, distanceSq: 16, estimatedBytes: perHero, payload: 'near1' },
    { heroId: 'sasuke' as const, isPlayer: false, distanceSq: 64, estimatedBytes: perHero, payload: 'near2' },
    { heroId: 'kakashi' as const, isPlayer: false, distanceSq: 144, estimatedBytes: perHero, payload: 'near3' },
    { heroId: 'doraemon' as const, isPlayer: false, distanceSq: 256, estimatedBytes: perHero, payload: 'near4' },
    { heroId: 'chopper' as const, isPlayer: false, distanceSq: 400, estimatedBytes: perHero, payload: 'near5' },
  ];

  const sel = selectHeroAtlasesWithinBudget(candidates, 0, VRAM_BUDGET_LOW_MED_BYTES);
  assert.equal(sel.budgetExceeded, true);
  assert.equal(sel.included[0].payload, 'player');
  assert.deepEqual(
    sel.included.map((x) => x.payload),
    ['player', 'near1', 'near2', 'near3', 'near4']
  );
  assert.deepEqual(
    sel.deferred.map((x) => x.payload),
    ['near5', 'far']
  );
  assert.ok(sel.totalBytes <= VRAM_BUDGET_LOW_MED_BYTES);
});

test('PerfMetricsTracker tracks first/second cast spikes and deltas', () => {
  const tracker = new PerfMetricsTracker();
  tracker.updateRendererInfo(
    { programs: 12, geometries: 20, textures: 50, calls: 30, triangles: 500 },
    100 * 1024 * 1024
  );

  // First cast
  tracker.beginSkillCast('zoro', 'q', 1000);
  tracker.recordFrameTime(18, 1020);
  tracker.recordFrameTime(22, 1050);
  tracker.recordDecodeAudioData();
  tracker.recordCanvasTextureCreated(2);
  tracker.updateRendererInfo(
    { programs: 13, geometries: 22, textures: 52, calls: 35, triangles: 600 },
    102 * 1024 * 1024
  );
  tracker.recordFrameTime(16, 1700); // finalizes first cast window

  // Second cast
  tracker.beginSkillCast('zoro', 'q', 2000);
  tracker.recordFrameTime(16, 2020);
  tracker.recordFrameTime(17, 2050);
  tracker.recordFrameTime(16, 2700); // finalizes second cast window

  const snap = tracker.getSnapshot();
  assert.equal(snap.decodeAudioDataTotal, 1);
  assert.equal(snap.decodeAudioDataDuringCast, 1);
  assert.equal(snap.canvasTextureTotal, 2);
  assert.equal(snap.canvasTextureDuringCast, 2);

  assert.equal(snap.skillCasts.length, 1);
  const q = snap.skillCasts[0];
  assert.equal(q.firstCast?.deltaPrograms, 1);
  assert.equal(q.firstCast?.deltaGeometries, 2);
  assert.equal(q.firstCast?.deltaTextures, 2);
  assert.equal(q.firstCast?.deltaCanvasTextures, 2);
  assert.equal(q.firstCast?.deltaDecodes, 1);
  assert.equal(q.secondCast?.deltaPrograms, 0);
  assert.equal(q.secondCast?.deltaDecodes, 0);
  assert.ok((q.firstVsSecondP99Ratio ?? 0) > 1);
});
