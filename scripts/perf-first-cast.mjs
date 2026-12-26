/**
 * scripts/perf-first-cast.mjs
 *
 * Script đo first-cast spike (Q/E/R) và tài nguyên GPU/Audio cho 10 tướng trong Sylvan Sanctum.
 *
 * Chế độ chạy:
 *   - Đo 1 tướng (1 tiến trình trình duyệt riêng, tránh tích tụ bộ nhớ/timeout):
 *       node scripts/perf-first-cast.mjs --hero zoro
 *   - Đo đủ 10 tướng (mỗi tướng spawn 1 tiến trình con độc lập với timeout riêng):
 *       node scripts/perf-first-cast.mjs
 *   - Chạy trên máy thật (PC iGPU / điện thoại qua ADB port-forward):
 *       PERF_APP_URL="http://localhost:3000/?autostart=1&mode=training" node scripts/perf-first-cast.mjs
 *
 * Lưu ý về môi trường container (headless Chromium + SwiftShader CPU WebGL):
 * - Script sử dụng `playwright-cli` toàn cục (đã cài sẵn trong container), KHÔNG cài thêm gói npm.
 * - Trên SwiftShader (CPU rendering), frame time tuyệt đối không đại diện GPU thật; các số đếm
 *   **delta** (Δprograms, Δgeometries, Δtextures, decodeAudioDataDuringCast) là chỉ số tin cậy chính.
 */

import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_URL = process.env.PERF_APP_URL || 'http://localhost:3000/?autostart=1&mode=training';
const HEROES = [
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
const OUT_JSON = process.env.PERF_OUT_JSON || '.playwright-cli/perf-results.json';
const PER_HERO_TIMEOUT_MS = Number(process.env.PERF_HERO_TIMEOUT_MS || 90000);
const SCRIPT_PATH = fileURLToPath(import.meta.url);

function cli(cmd, timeout = 60000) {
  return execSync(`playwright-cli ${cmd}`, {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout,
  });
}

function evalJson(expr) {
  const safe = expr.replace(/"/g, '\\"');
  const out = cli(`eval "${safe}"`);
  const match = out.match(/### Result\s+([\s\S]*?)(?:\n### |$)/);
  if (!match) return null;
  const raw = match[1].trim();
  try {
    const first = JSON.parse(raw);
    return typeof first === 'string' ? JSON.parse(first) : first;
  } catch {
    return raw;
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForFrames(minDelta = 1, maxWaitMs = 9000) {
  const start = evalJson('window.__sylvanDebug?.getStats?.().frameCount ?? 0');
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    await sleep(350);
    const cur = evalJson('window.__sylvanDebug?.getStats?.().frameCount ?? 0');
    if (typeof cur === 'number' && typeof start === 'number' && cur - start >= minDelta) {
      return cur - start;
    }
  }
  return 0;
}

function parseHeroArg() {
  const idx = process.argv.indexOf('--hero');
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  return null;
}

async function runSingleHero(heroId) {
  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  const heroOutPath = path.join(path.dirname(OUT_JSON), `perf-hero-${heroId}.json`);
  const startedAt = new Date().toISOString();

  try {
    cli(`open --browser=chromium "${APP_URL}"`, 45000);
    cli('resize 1280 720', 15000);

    let hasDebug = false;
    for (let i = 0; i < 60; i++) {
      const check = evalJson('Boolean(window.__sylvanDebug && window.__sylvanDebug.getPerf)');
      if (check === true) {
        hasDebug = true;
        break;
      }
      await sleep(500);
    }

    if (!hasDebug) {
      const payload = { heroId, startedAt, appUrl: APP_URL, ok: false, error: 'debug_api_unavailable' };
      fs.writeFileSync(heroOutPath, JSON.stringify(payload, null, 2));
      console.log(JSON.stringify(payload));
      return;
    }

    await waitForFrames(1, 8000);

    evalJson(
      `(() => { window.__perfHeroReady = false; Promise.resolve(window.__sylvanDebug.setHeroForPerf('${heroId}', 'training')).then(() => { window.__perfHeroReady = true; }).catch((e) => { window.__perfHeroReady = String(e); }); return true; })()`
    );

    let readyVal = false;
    for (let i = 0; i < 60; i++) {
      readyVal = evalJson('window.__perfHeroReady');
      if (readyVal === true || typeof readyVal === 'string') break;
      await sleep(300);
    }
    if (readyVal !== true) {
      throw new Error(`Hero preload failed: ${readyVal}`);
    }

    // Settle 2 frames so all initial upload/warmup & HUD draw complete before measuring casts
    await waitForFrames(2, 9000);
    const beforeCast = evalJson('JSON.stringify(window.__sylvanDebug.getPerf())');
    evalJson('(() => { window.__sylvanDebug.resetPerf(); return true; })()');

    // Cast 1st time Q/E/R
    for (const slot of ['q', 'e', 'r']) {
      evalJson(`window.__sylvanDebug.castSkillForPerf('${slot}')`);
      await waitForFrames(1, 7000);
    }

    // Cast 2nd time Q/E/R
    for (const slot of ['q', 'e', 'r']) {
      evalJson(`window.__sylvanDebug.castSkillForPerf('${slot}')`);
      await waitForFrames(1, 7000);
    }

    const afterCast = evalJson('JSON.stringify(window.__sylvanDebug.getPerf())');
    const shaderWarmup = evalJson('JSON.stringify(window.__sylvanDebug.getShaderWarmup?.() ?? null)');
    const audioStats = evalJson('JSON.stringify(window.__sylvanDebug.getAudioDecodeStats?.() ?? null)');

    const deltas = {
      programs: (afterCast?.rendererInfo?.programs ?? 0) - (beforeCast?.rendererInfo?.programs ?? 0),
      geometries: (afterCast?.rendererInfo?.geometries ?? 0) - (beforeCast?.rendererInfo?.geometries ?? 0),
      textures: (afterCast?.rendererInfo?.textures ?? 0) - (beforeCast?.rendererInfo?.textures ?? 0),
      canvasTextures: (afterCast?.canvasTextureTotal ?? 0) - (beforeCast?.canvasTextureTotal ?? 0),
      decodeDuringCast: afterCast?.decodeAudioDataDuringCast ?? 0,
    };

    const payload = {
      heroId,
      startedAt,
      ok: true,
      beforeCast,
      perf: afterCast,
      deltas,
      shaderWarmup,
      audioStats,
    };
    fs.writeFileSync(heroOutPath, JSON.stringify(payload, null, 2));
    console.log(
      `[perf] ${heroId}: prog=${afterCast?.rendererInfo?.programs} (Δ${deltas.programs}) geo=${afterCast?.rendererInfo?.geometries} (Δ${deltas.geometries}) tex=${afterCast?.rendererInfo?.textures} (Δ${deltas.textures}) ctexCast=${afterCast?.canvasTextureDuringCast} decCast=${deltas.decodeDuringCast} vram=${afterCast?.estimatedVramMb}MB`
    );
  } finally {
    try {
      cli('close', 10000);
    } catch {
      // ignore close errors
    }
  }
}

function runAllHeroesIsolated() {
  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  const startedAt = new Date().toISOString();
  const results = [];

  for (const heroId of HEROES) {
    const heroOutPath = path.join(path.dirname(OUT_JSON), `perf-hero-${heroId}.json`);
    if (fs.existsSync(heroOutPath)) fs.unlinkSync(heroOutPath);
    console.log(`[perf] Spawning isolated run for ${heroId} (timeout ${PER_HERO_TIMEOUT_MS}ms)...`);
    const child = spawnSync(process.execPath, [SCRIPT_PATH, '--hero', heroId], {
      env: { ...process.env, PERF_OUT_JSON: OUT_JSON },
      encoding: 'utf-8',
      timeout: PER_HERO_TIMEOUT_MS,
      stdio: 'inherit',
    });
    if (fs.existsSync(heroOutPath)) {
      results.push(JSON.parse(fs.readFileSync(heroOutPath, 'utf-8')));
    } else {
      results.push({
        heroId,
        ok: false,
        error: child.error?.message || `exit=${child.status} signal=${child.signal}`,
      });
      try {
        execSync('playwright-cli close', { stdio: 'ignore', timeout: 8000 });
      } catch {
        // ignore
      }
    }
  }

  fs.writeFileSync(OUT_JSON, JSON.stringify({ startedAt, appUrl: APP_URL, isolatedPerHero: true, results }, null, 2));
  console.log(`[perf] Saved combined results to ${OUT_JSON}`);
}

const singleHero = parseHeroArg();
if (singleHero) {
  runSingleHero(singleHero).catch((err) => {
    console.error(`[perf] ${singleHero} failed:`, err.message);
    process.exit(1);
  });
} else {
  runAllHeroesIsolated();
}
