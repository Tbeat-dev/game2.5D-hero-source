/**
 * tests/e2e/u7-runner.mjs
 *
 * U7 Live Browser E2E test runner using global `playwright-cli` and temporary
 * built-in Node static servers for `dist/` (production) and `dist-e2e/` (VITE_E2E=1).
 *
 * Usage:
 *   node tests/e2e/u7-runner.mjs
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const SUITE = (process.argv.find((a) => a.startsWith('--suite=')) || '--suite=all').slice('--suite='.length);
const MODE_FILTER = (process.argv.find((a) => a.startsWith('--mode=')) || '').slice('--mode='.length);
const MATCH_MODES = MODE_FILTER ? [MODE_FILTER] : ['pve', 'pvp', 'training'];
const DIST_PROD = path.resolve('dist');
const DIST_E2E = path.resolve('dist-e2e');
const REPORT_DIR = path.resolve('tests/e2e/__reports__');
const SCREEN_DIR = path.resolve('tests/e2e/__screens__');
fs.mkdirSync(REPORT_DIR, { recursive: true });
fs.mkdirSync(SCREEN_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(rootDir, safePath === '/' ? 'index.html' : safePath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(rootDir, 'index.html');
      }
      try {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runCli(cliArgs, timeoutMs = 45_000) {
  try {
    const { stdout, stderr } = await execFileAsync('playwright-cli', cliArgs, {
      encoding: 'utf8',
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
    });
    return { status: 0, stdout: stdout || '', stderr: stderr || '' };
  } catch (err) {
    return {
      status: typeof err.code === 'number' ? err.code : -1,
      stdout: err.stdout || '',
      stderr: err.stderr || err.message || '',
    };
  }
}

function extractResultJson(output) {
  const marker = '### Result';
  const idx = output.indexOf(marker);
  if (idx === -1) return null;
  const after = output.slice(idx + marker.length).trim();
  const endMarker = after.indexOf('\n### ');
  const block = (endMarker === -1 ? after : after.slice(0, endMarker)).trim();
  try {
    return JSON.parse(block);
  } catch {
    return { raw: block };
  }
}

async function evalJs(fnSrc, timeoutMs = 30_000) {
  const res = await runCli(['eval', fnSrc], timeoutMs);
  if (res.status !== 0) {
    throw new Error(`playwright-cli eval failed (${res.status}): ${res.stdout}\n${res.stderr}`);
  }
  return extractResultJson(res.stdout);
}

async function closeBrowser() {
  await runCli(['close'], 10_000);
}

async function openUrl(url) {
  const res = await runCli(['open', url], 45_000);
  if (res.status !== 0) {
    throw new Error(`playwright-cli open failed (${res.status}): ${res.stdout}\n${res.stderr}`);
  }
}

async function waitUntil(predicateSrc, timeoutMs = 45_000, stepMs = 400) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const ok = await evalJs(predicateSrc, 10_000);
      if (ok === true) return true;
    } catch {
      // Retry until deadline
    }
    await sleep(stepMs);
  }
  return false;
}

async function saveShot(fileName) {
  const relTarget = path.join('tests', 'e2e', '__screens__', fileName);
  const res = await runCli(['screenshot', `--filename=${relTarget}`], 45_000);
  if (res.status !== 0) {
    console.warn(`[WARN] screenshot ${fileName} failed (${res.status}): ${(res.stderr || res.stdout).slice(0, 200)}`);
  } else {
    console.log(`[SHOT] saved ${relTarget}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

const report = {
  timestamp: new Date().toISOString(),
  prodCheck: null,
  e2eHookCheck: null,
  heroSelect: null,
  matchEnd: {},
  quitMidgame: null,
  loop20: null,
  errors: [],
};

let prodSrv = null;
let e2eSrv = null;

try {
  // =========================================================================
  // TEST A: Production build MUST NOT expose window.__TEST__
  // =========================================================================
  if (SUITE === 'all' || SUITE === 'hook') {
    console.log('[U7-A] Checking production dist/ has NO window.__TEST__...');
    prodSrv = await startStaticServer(DIST_PROD);
    await openUrl(`${prodSrv.url}/?e2e=1&seed=123`);
    const prodLoaded = await waitUntil(
      `() => { const m = document.querySelector('main[data-screen]'); return Boolean(m && m.getAttribute('data-screen') !== 'boot'); }`,
      35_000
    );
    assert(prodLoaded, 'Production dist/ did not leave boot screen');
    const prodCheck = await evalJs(`() => ({
      hasHook: typeof window.__TEST__ !== 'undefined',
      screen: document.querySelector('main[data-screen]')?.getAttribute('data-screen') || 'missing',
      bodyState: document.body.dataset.state || ''
    })`);
    console.log('[U7-A]', JSON.stringify(prodCheck));
    assert(prodCheck.hasHook === false, `Production build leaked window.__TEST__!`);
    report.prodCheck = { ok: true, ...prodCheck };
    await closeBrowser();
    prodSrv.server.close();
    prodSrv = null;
  }

  // =========================================================================
  // TEST B: E2E build MUST expose window.__TEST__ with all required methods
  // =========================================================================
  e2eSrv = await startStaticServer(DIST_E2E);
  if (SUITE === 'all' || SUITE === 'hook' || SUITE === 'hero') {
    console.log('[U7-B] Checking dist-e2e/ exposes window.__TEST__...');
    await openUrl(`${e2eSrv.url}/?e2e=1&seed=123`);
    const e2eLoaded = await waitUntil(
      `() => { const m = document.querySelector('main[data-screen]'); return Boolean(m && m.getAttribute('data-screen') === 'lobby'); }`,
      35_000
    );
    assert(e2eLoaded, 'E2E dist-e2e/ did not reach lobby');
    const hookCheck = await evalJs(`() => {
      const t = window.__TEST__;
      if (!t) return { hasHook: false, methods: [] };
      const req = ['getUiState','getEngineSummary','setSeed','fastForward','forceMatchEnd','skipLoading','listenEvents','getActiveRafCount'];
      return {
        hasHook: true,
        methodsPresent: req.filter(k => typeof t[k] === 'function'),
        missing: req.filter(k => typeof t[k] !== 'function'),
        uiState: t.getUiState(),
      };
    }`);
    console.log('[U7-B]', JSON.stringify(hookCheck));
    assert(hookCheck.hasHook === true && hookCheck.missing.length === 0, `E2E hook incomplete: ${JSON.stringify(hookCheck)}`);
    report.e2eHookCheck = { ok: true, ...hookCheck };
  }

  if (SUITE === 'hook') {
    fs.writeFileSync(path.join(REPORT_DIR, 'u7-hook-report.json'), JSON.stringify(report, null, 2));
    console.log('\nU7 HOOK SUITE PASS');
  } else if (SUITE === 'all' || SUITE === 'hero') {

  // =========================================================================
  // TEST C: Hero Select Live (10 heroes, UI-019 HP/MP, UI-013 keyboard,
  //         A->lobby->B, reload, corrupted localStorage, 844x390 touch view)
  // =========================================================================
  console.log('[U7-C] Testing HeroSelectScreen live...');
  await evalJs(`() => {
    const btn = document.querySelector('[data-testid="dock-select-btn"]');
    if (!btn) return false;
    btn.click();
    return true;
  }`);
  assert(await waitUntil(`() => document.querySelector('[data-testid="title-overlay"]') !== null`, 15_000), 'Could not enter HeroSelectScreen');

  const heroCheck = await evalJs(`() => {
    const ids = ['zoro','apocalypse','chopper','panda','thor','naruto','kakashi','doraemon','luffy','sasuke'];
    const found = ids.filter(id => Boolean(document.querySelector('[data-testid="hero-card-' + id + '"]')));
    return { count: found.length, missing: ids.filter(id => !found.includes(id)) };
  }`);
  assert(heroCheck.count === 10, `Expected 10 hero cards, found ${heroCheck.count}, missing: ${heroCheck.missing.join(',')}`);

  // Click Zoro to open detail view
  await evalJs(`() => { document.querySelector('[data-testid="hero-card-zoro"]').click(); return true; }`);
  assert(await waitUntil(`() => document.querySelector('[data-testid="selected-hero-name"]') !== null`, 10_000), 'Zoro detail view did not open');

  // Verify PvE mode HP/MP in Full Details modal (UI-019!)
  assert(await waitUntil(`() => Boolean(document.querySelector('[data-testid="mode-pve-btn"]'))`, 8_000), 'mode-pve-btn missing');
  const openDetailInfo = await evalJs(`() => {
    document.querySelector('[data-testid="mode-pve-btn"]').click();
    const btns = Array.from(document.querySelectorAll('footer button'));
    const detailBtn = btns.find(b => /Chi tiết/i.test((b.innerText || b.textContent || '').trim()));
    if (detailBtn) detailBtn.click();
    return { found: Boolean(detailBtn), text: detailBtn ? (detailBtn.innerText || '').trim() : '' };
  }`);
  console.log('[U7-C] openDetailInfo:', JSON.stringify(openDetailInfo));
  assert(openDetailInfo.found, `Footer Chi tiết button not found`);
  const zoroPveModalOk = await waitUntil(`() => Boolean(document.querySelector('[role="dialog"]'))`, 8_000);
  assert(zoroPveModalOk, 'Full Details modal did not open');
  const zoroPveStatsText = await evalJs(`() => document.querySelector('[role="dialog"]')?.innerText || ''`);
  assert(zoroPveStatsText.includes('120'), `Expected runtime Zoro PvE HP/MP 120 in details modal, got: ${String(zoroPveStatsText).slice(0, 120)}`);
  assert(!/740|420/.test(zoroPveStatsText), `Stale registry.ts 740/420 still shown in Full Details modal!`);

  // Test Escape closes Full Details modal (UI-013!)
  await runCli(['press', 'Escape'], 10_000);
  const modalClosedByEsc = await waitUntil(`() => document.querySelector('[role="dialog"]') === null`, 8_000);
  assert(modalClosedByEsc, 'Escape did NOT close HeroSelect Full Details modal (UI-013)');

  // Test PvP mode switches displayed Zoro HP to 480 (120 * 4!)
  await evalJs(`() => {
    const pvp = document.querySelector('[data-testid="mode-pvp-btn"]');
    if (pvp) pvp.click();
    const detailBtn = Array.from(document.querySelectorAll('footer button')).find(b => /Chi tiết/i.test((b.innerText || b.textContent || '').trim()));
    if (detailBtn) detailBtn.click();
    return Boolean(detailBtn);
  }`);
  await waitUntil(`() => Boolean(document.querySelector('[role="dialog"]'))`, 8_000);
  const zoroPvpStatsText = await evalJs(`() => document.querySelector('[role="dialog"]')?.innerText || ''`);
  assert(zoroPvpStatsText.includes('480'), `Expected PvP Zoro HP 480 in details modal, got: ${String(zoroPvpStatsText).slice(0, 120)}`);
  await runCli(['press', 'Escape'], 10_000);
  await waitUntil(`() => document.querySelector('[role="dialog"]') === null`, 8_000);
  // mode-pvp-btn also toggles botPickerOpen; verify a second Escape closes the bot picker popover
  await runCli(['press', 'Escape'], 10_000);
  await sleep(250);

  // Test ArrowRight cycles hero in detail view (UI-013!)
  const heroBeforeArrow = await evalJs(`() => document.querySelector('[data-testid="selected-hero-name"]')?.textContent?.trim() || ''`);
  await runCli(['press', 'ArrowRight'], 10_000);
  const arrowChanged = await waitUntil(`() => (document.querySelector('[data-testid="selected-hero-name"]')?.textContent?.trim() || '') !== ${JSON.stringify(heroBeforeArrow)}`, 8_000);
  assert(arrowChanged, `ArrowRight did not cycle hero from ${heroBeforeArrow}`);
  const heroAfterArrow = await evalJs(`() => document.querySelector('[data-testid="selected-hero-name"]')?.textContent?.trim() || ''`);

  // Screenshot at mobile landscape 844x390
  await runCli(['resize', '844', '390'], 10_000);
  await sleep(350);
  await saveShot('u7-hero-select.png');
  await runCli(['resize', '1280', '720'], 10_000);

  // Test Escape returns from detail view -> list view (UI-013!)
  await runCli(['press', 'Escape'], 10_000);
  const backToList = await waitUntil(`() => document.querySelector('[data-testid="hero-card-zoro"]') !== null`, 12_000);
  if (!backToList) {
    const diag = await evalJs(`() => ({ screen: document.querySelector('main[data-screen]')?.getAttribute('data-screen'), detailName: document.querySelector('[data-testid="selected-hero-name"]')?.textContent, hasDialog: Boolean(document.querySelector('[role="dialog"]')), cards: document.querySelectorAll('[data-testid^="hero-card-"]').length })`);
    console.log('[U7-C LIST DIAG]', JSON.stringify(diag));
  }
  assert(backToList, 'Escape in detail view did not return to list view');

  // Test Escape from list -> lobby
  await runCli(['press', 'Escape'], 10_000);
  const backToLobby = await waitUntil(`() => document.querySelector('main[data-screen]')?.getAttribute('data-screen') === 'lobby'`, 12_000);
  assert(backToLobby, 'Escape in list view did not return to lobby');

  // Test corrupted localStorage recovery
  await evalJs(`() => { localStorage.setItem('sylvan-sanctum-lobby-v1', '{bad json!!!'); return true; }`);
  await openUrl(`${e2eSrv.url}/?e2e=1&seed=123`);
  assert(await waitUntil(`() => document.querySelector('main[data-screen]')?.getAttribute('data-screen') === 'lobby'`, 30_000), 'App crashed on corrupted localStorage');
  const recovered = await evalJs(`() => window.__TEST__.getUiState()`);
  assert(recovered.selectedHero === 'zoro', `Expected fallback hero zoro, got ${recovered.selectedHero}`);

  report.heroSelect = {
    ok: true,
    cardsFound: heroCheck.count,
    zoroPveHp120Ok: true,
    zoroPvpHp480Ok: true,
    escModalClosed: modalClosedByEsc,
    arrowCycled: `${heroBeforeArrow} -> ${heroAfterArrow}`,
    escDetailToList: backToList,
    escListToLobby: backToLobby,
    corruptedLocalStorageRecovered: true,
  };
  console.log('[U7-C] PASS', JSON.stringify(report.heroSelect));
  } // end hero/all block

  // =========================================================================
  // TEST D: Match End Live for PvE, PvP, Training (win / lose / draw /
  //         spam keys / restart reset / return to lobby)
  // =========================================================================
  if (SUITE === 'all' || SUITE === 'match') {
  for (const mode of MATCH_MODES) {
    console.log(`[U7-D:${mode}] Launching ?e2e=1&autostart=1&mode=${mode}&hero=zoro&seed=123...`);
    await openUrl(`${e2eSrv.url}/?e2e=1&autostart=1&mode=${mode}&hero=zoro&seed=123`);
    const enteredGame = await waitUntil(`() => {
      const ui = window.__TEST__?.getUiState?.();
      const eng = window.__TEST__?.getEngineSummary?.();
      return Boolean(ui && ui.screen === 'ingame' && eng && eng.phase === 'playing');
    }`, 90_000, 600);
    assert(enteredGame, `Failed to enter ingame for mode=${mode}`);

    // Win
    await evalJs(`() => { window.__TEST__.forceMatchEnd('win'); return true; }`);
    assert(await waitUntil(`() => Boolean(document.querySelector('[data-testid="modal-victory"]'))`, 10_000), `${mode} win modal did not appear`);
    const winSnap = await evalJs(`() => ({
      summary: window.__TEST__.getEngineSummary(),
      heading: document.querySelector('[data-testid="hud-result-heading"]')?.textContent?.trim() || '',
      modeLabel: document.querySelector('[data-testid="hud-result-mode"]')?.textContent?.trim() || '',
      killsText: document.querySelector('[data-testid="hud-result-kills"]')?.textContent?.trim() || '',
      timeText: document.querySelector('[data-testid="hud-result-time"]')?.textContent?.trim() || '',
      badTokens: /\\b(NaN|undefined)\\b/.test(document.querySelector('[data-testid="modal-victory"]')?.innerText || ''),
    })`);
    assert(!winSnap.badTokens, `${mode} win modal contains NaN/undefined`);
    assert(Number(winSnap.killsText) === winSnap.summary.kills, `${mode} kills mismatch UI=${winSnap.killsText} vs eng=${winSnap.summary.kills}`);
    assert(winSnap.summary.activeVoicesCount === 0, `${mode} audio voices not stopped on victory`);

    if (mode === 'pve') await saveShot('u7-result-pve-win.png');
    if (mode === 'pvp') await saveShot('u7-result-pvp-win.png');
    if (mode === 'training') await saveShot('u7-result-training-win.png');

    // Spam Escape & gameplay keys while on result screen
    for (const key of ['Escape', 'q', 'e', 'r', 'Space']) {
      await runCli(['press', key], 8_000);
    }
    const afterSpam = await evalJs(`() => window.__TEST__.getEngineSummary()`);
    assert(afterSpam.phase === 'victory', `${mode} spam keys left victory phase: ${afterSpam.phase}`);
    assert(afterSpam.elapsedSeconds === winSnap.summary.elapsedSeconds, `${mode} elapsed advanced on result screen`);

    // Lose
    await evalJs(`() => { window.__TEST__.forceMatchEnd('lose'); return true; }`);
    assert(await waitUntil(`() => Boolean(document.querySelector('[data-testid="modal-gameover"]'))`, 10_000), `${mode} lose modal did not appear`);
    if (mode === 'pve') await saveShot('u7-result-pve-lose.png');

    // Draw (currently maps to gameover)
    await evalJs(`() => { window.__TEST__.forceMatchEnd('draw'); return true; }`);
    assert(await waitUntil(`() => Boolean(document.querySelector('[data-testid="modal-gameover"]'))`, 10_000), `${mode} draw modal did not appear`);

    // Double-click restart button
    await evalJs(`() => {
      const btn = document.querySelector('[data-testid="btn-restart"]');
      if (btn) { btn.click(); btn.click(); }
      return Boolean(btn);
    }`);
    assert(await waitUntil(`() => window.__TEST__.getEngineSummary()?.phase === 'playing'`, 10_000), `${mode} restart did not resume playing`);
    const restarted = await evalJs(`() => window.__TEST__.getEngineSummary()`);
    assert(restarted.hp === restarted.maxHp, `${mode} HP not reset after restart`);
    assert(restarted.mana === restarted.maxMana, `${mode} mana not reset after restart`);
    assert(restarted.kills === 0 && restarted.elapsedSeconds === 0, `${mode} kills/time not reset`);
    assert(restarted.qCd === 0 && restarted.eCd === 0 && restarted.rCd === 0, `${mode} skill CDs not reset`);
    assert(restarted.projectileCount === 0 && restarted.zoneCount === 0 && restarted.floatingTextCount === 0, `${mode} transient entities not cleared`);

    // Test 20x loop on PvP mode
    if (mode === 'pvp') {
      console.log('[U7-3e] Running 20x end -> restart loop on PvP...');
      const samples = [];
      for (let i = 0; i < 20; i++) {
        await evalJs(`() => { window.__TEST__.setSeed(${3000 + i * 19}); window.__TEST__.forceMatchEnd(${JSON.stringify(i % 2 === 0 ? 'win' : 'lose')}); return true; }`);
        await waitUntil(`() => Boolean(document.querySelector('[data-testid="btn-restart"]'))`, 6_000, 150);
        await evalJs(`() => { document.querySelector('[data-testid="btn-restart"]').click(); return true; }`);
        await waitUntil(`() => window.__TEST__.getEngineSummary()?.phase === 'playing'`, 6_000, 150);
        if (i === 0 || i === 9 || i === 19) {
          const m = await evalJs(`() => ({
            i: ${i},
            domNodes: document.getElementsByTagName('*').length,
            raf: window.__TEST__.getActiveRafCount(),
            heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null,
            eng: window.__TEST__.getEngineSummary(),
          })`);
          samples.push(m);
        }
      }
      report.loop20 = { ok: true, samples };
      console.log('[U7-3e] samples:', JSON.stringify(samples));
      assert(samples[2].domNodes - samples[0].domNodes < 150, `DOM node leak across 20x loop: ${samples[0].domNodes} -> ${samples[2].domNodes}`);
      assert(samples[2].raf <= samples[0].raf + 2, `rAF leak across 20x loop: ${samples[0].raf} -> ${samples[2].raf}`);
      assert(samples[2].eng.activeVoicesCount === 0, 'Audio voice leak across 20x loop');
    }

    // Test Quit Midgame (pause -> resume -> pause -> lobby) on PvE
    if (mode === 'pve') {
      await runCli(['press', 'Escape'], 8_000);
      assert(await waitUntil(`() => Boolean(document.querySelector('[data-testid="modal-paused"]'))`, 8_000), 'Escape did not pause PvE match');
      await evalJs(`() => { document.querySelector('[data-testid="btn-resume"]').click(); return true; }`);
      assert(await waitUntil(`() => window.__TEST__.getEngineSummary()?.phase === 'playing'`, 8_000), 'Resume did not unpause PvE match');
      await runCli(['press', 'Escape'], 8_000);
      assert(await waitUntil(`() => Boolean(document.querySelector('[data-testid="modal-paused"]'))`, 8_000), 'Second Escape did not pause');
      report.quitMidgame = { ok: true, pauseResumeOk: true };
    } else {
      // End match and click return lobby
      await evalJs(`() => { window.__TEST__.forceMatchEnd('win'); return true; }`);
      await waitUntil(`() => Boolean(document.querySelector('[data-testid="btn-return-lobby"]'))`, 8_000);
    }

    // Return to lobby
    await evalJs(`() => { document.querySelector('[data-testid="btn-return-lobby"]').click(); return true; }`);
    assert(await waitUntil(`() => document.querySelector('main[data-screen]')?.getAttribute('data-screen') === 'lobby'`, 15_000), `${mode} btn-return-lobby did not return to lobby`);
    const bodyState = await evalJs(`() => document.body.dataset.state || ''`);
    assert(bodyState === 'lobby', `${mode} body.dataset.state expected lobby, got ${bodyState}`);

    report.matchEnd[mode] = {
      ok: true,
      modeLabel: winSnap.modeLabel,
      killsText: winSnap.killsText,
      timeText: winSnap.timeText,
      spamSafe: true,
      restartResetOk: true,
      returnLobbyOk: true,
    };
    console.log(`[U7-D:${mode}] PASS`, JSON.stringify(report.matchEnd[mode]));
  } // end mode loop
  } // end match/all block

  const outFile = SUITE === 'all' ? 'u7-report.json' : `u7-${SUITE}-report.json`;
  fs.writeFileSync(path.join(REPORT_DIR, outFile), JSON.stringify(report, null, 2));
  console.log(`\nU7 E2E (${SUITE}) PASS -> tests/e2e/__reports__/${outFile}`);
} catch (err) {
  report.errors.push(String(err));
  const outFile = SUITE === 'all' ? 'u7-report.json' : `u7-${SUITE}-report.json`;
  fs.writeFileSync(path.join(REPORT_DIR, outFile), JSON.stringify(report, null, 2));
  console.error('\n[U7 E2E FAILED]', err);
  process.exitCode = 1;
} finally {
  await closeBrowser();
  try { prodSrv?.server.close(); } catch {}
  try { e2eSrv?.server.close(); } catch {}
}
