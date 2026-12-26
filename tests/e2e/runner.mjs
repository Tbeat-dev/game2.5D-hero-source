/**
 * tests/e2e/runner.mjs
 *
 * Headless Chromium E2E & Monkey test runner powered by global `playwright-cli`.
 * Supports all U3 scenarios + U4 seeded monkey testing without adding extra npm deps.
 *
 * Usage:
 *   node tests/e2e/runner.mjs --suite=smoke
 *   node tests/e2e/runner.mjs --suite=all
 *   node tests/e2e/runner.mjs --suite=monkey --seed=42 --actions=300 --viewport=1280x720
 *   node tests/e2e/runner.mjs --suite=monkey --replay=tests/e2e/__reports__/monkey-42.json
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
function getArg(name, fallback) {
  const prefix = `--${name}=`;
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

const SUITE = getArg('suite', 'smoke');
const BASE_URL = (process.env.E2E_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SEED = Number(getArg('seed', '12345'));
const ACTIONS = Number(getArg('actions', '300'));
const VIEWPORT_ARG = getArg('viewport', '1280x720');
const REPLAY_PATH = getArg('replay', '');
const OUT_DIR = path.resolve('tests/e2e/__reports__');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.resolve('.playwright-cli'), { recursive: true });

function parseViewport(str) {
  const [w, h] = String(str).split('x').map(Number);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 200 || h < 200) {
    return { width: 1280, height: 720 };
  }
  return { width: Math.round(w), height: Math.round(h) };
}

function runCli(cliArgs, timeoutMs = 45_000) {
  const res = spawnSync('playwright-cli', cliArgs, {
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 10 * 1024 * 1024,
  });
  return {
    status: res.status ?? -1,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
  };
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

function closeBrowser() {
  runCli(['close'], 10_000);
}

/**
 * Browser-side invariant checker injected into page.evaluate().
 * Returns { ok, screen, violations }.
 */
const INVARIANTS_FN_SRC = `() => {
  const violations = [];
  const mainEl = document.querySelector('main[data-screen]');
  const screen = mainEl ? mainEl.getAttribute('data-screen') || 'unknown' : 'missing';
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // (2) Bad text tokens in visible text
  const badTokenRe = /\\b(undefined|NaN)\\b|\\[object Object\\]/;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  let badHits = 0;
  while ((node = walker.nextNode()) && badHits < 5) {
    const val = (node.nodeValue || '').trim();
    if (!val) continue;
    const parent = node.parentElement;
    if (!parent) continue;
    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
    const style = window.getComputedStyle(parent);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    if (badTokenRe.test(val) || val === 'null') {
      violations.push({ code: 'BAD_TEXT_TOKEN', detail: val.slice(0, 80) + ' in <' + tag.toLowerCase() + '>' });
      badHits++;
    }
  }

  // (3) Single main screen check
  const screenRoots = document.querySelectorAll('[data-testid="lobby-screen"], [data-testid="title-overlay"], [data-testid="bag-screen"], [data-testid="profile-screen"], [data-testid="ranked-screen"], [data-testid="party-screen"], [data-testid="shop-screen"], [data-testid="world-load-overlay"], [data-testid="prematch-vs-screen"]');
  let visibleMainScreens = 0;
  for (const el of screenRoots) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) visibleMainScreens++;
  }
  if (screen === 'ingame') {
    if (visibleMainScreens > 0) {
      violations.push({ code: 'MULTIPLE_MAIN_SCREENS', detail: 'Non-ingame screen still visible during ingame: ' + visibleMainScreens });
    }
  } else if (visibleMainScreens !== 1) {
    violations.push({ code: 'MULTIPLE_MAIN_SCREENS', detail: 'Expected 1 visible screen for ' + screen + ', got ' + visibleMainScreens });
  }

  // (4) Canvas exists and non-zero size during ingame
  if (screen === 'ingame') {
    const canvas = document.querySelector('canvas[data-testid="game-canvas"]');
    const glCanvas = document.querySelector('[data-testid="game-3d-container"] canvas');
    const cRect = (glCanvas || canvas)?.getBoundingClientRect();
    if (!canvas || !cRect || cRect.width <= 0 || cRect.height <= 0) {
      violations.push({ code: 'MISSING_CANVAS', detail: 'Missing or zero-size game canvas in ingame' });
    }
  }

  // (5) Button overlap (>30%) and out-of-viewport interactive elements
  const buttons = Array.from(document.querySelectorAll('button, [role="button"], select, input[type="range"]')).filter((el) => {
    if (el.closest('.sr-only') || el.disabled) return false;
    const st = window.getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05 || st.pointerEvents === 'none') return false;
    const r = el.getBoundingClientRect();
    return r.width >= 16 && r.height >= 16;
  });

  // Only compare buttons sharing the same dialog/stacking context
  const rects = buttons.map((el) => {
    const dialog = el.closest('[role="dialog"]');
    return {
      el,
      dialog,
      label: (el.getAttribute('data-testid') || el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 32),
      r: el.getBoundingClientRect(),
    };
  });

  let outHits = 0;
  for (const item of rects) {
    const r = item.r;
    if (r.right <= 2 || r.left >= vw - 2 || r.bottom <= 2 || r.top >= vh - 2) {
      // Allow off-screen horizontally scrolled items inside scrollable strip
      const scroller = item.el.closest('.overflow-x-auto, .overflow-y-auto, [style*="overflow"]');
      if (!scroller && outHits < 5) {
        violations.push({ code: 'OUT_OF_VIEWPORT', detail: item.label + ' at (' + Math.round(r.left) + ',' + Math.round(r.top) + ')' });
        outHits++;
      }
    }
  }

  let overlapHits = 0;
  for (let i = 0; i < rects.length && overlapHits < 5; i++) {
    for (let j = i + 1; j < rects.length && overlapHits < 5; j++) {
      const a = rects[i];
      const b = rects[j];
      if (a.dialog !== b.dialog) continue;
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const xo = Math.max(0, Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left));
      const yo = Math.max(0, Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top));
      const inter = xo * yo;
      if (inter <= 0) continue;
      const areaA = Math.max(1, a.r.width * a.r.height);
      const areaB = Math.max(1, b.r.width * b.r.height);
      const ratio = inter / Math.min(areaA, areaB);
      if (ratio > 0.30) {
        violations.push({ code: 'BUTTON_OVERLAP', detail: a.label + ' <-> ' + b.label + ' (' + Math.round(ratio * 100) + '%)' });
        overlapHits++;
      }
    }
  }

  // (6) Overflow text inside hidden/clip boxes (sample key interactive/text elements)
  let overflowHits = 0;
  const textEls = document.querySelectorAll('h1, h2, h3, button span, [data-testid^="hud-"], [data-testid^="selected-hero-"]');
  for (const el of textEls) {
    if (overflowHits >= 5) break;
    const st = window.getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') continue;
    if (st.overflowX === 'hidden' || st.overflowX === 'clip') {
      const r = el.getBoundingClientRect();
      if (r.width > 12 && el.scrollWidth > el.clientWidth + 4 && !st.textOverflow.includes('ellipsis')) {
        violations.push({ code: 'TEXT_OVERFLOW', detail: (el.textContent || '').trim().slice(0, 32) + ' (' + el.scrollWidth + '>' + el.clientWidth + ')' });
        overflowHits++;
      }
    }
  }

  // (7) Visible dialogs must expose a close button or Escape hint
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter((d) => {
    const r = d.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  for (const d of dialogs) {
    const closeBtn = Array.from(d.querySelectorAll('button')).find((b) =>
      /đóng|xong|hủy|tiếp tục|màn hình chính|chơi lại|close|done|esc/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.textContent || ''))
    );
    if (!closeBtn) {
      violations.push({ code: 'MODAL_NO_CLOSE', detail: d.getAttribute('aria-label') || d.getAttribute('data-testid') || 'dialog' });
    }
  }

  return { ok: violations.length === 0, screen, violations, buttonCount: rects.length, dialogCount: dialogs.length };
}`;

function buildScenarioCode(name, opts = {}) {
  const baseUrl = JSON.stringify(BASE_URL);
  const vp = opts.viewport || parseViewport(VIEWPORT_ARG);
  const seed = Number.isFinite(opts.seed) ? opts.seed : SEED;
  const actions = Number.isFinite(opts.actions) ? opts.actions : ACTIONS;

  const commonPreamble = `
    const baseUrl = ${baseUrl};
    const checkInvariants = ${INVARIANTS_FN_SRC};
    const consoleErrors = [];
    const allowlist = [
      /Download the React DevTools/i,
      /WebSocket|vite.*hmr|DISABLED_HMR/i,
      /favicon\\.ico/i,
      /AudioContext|decodeAudioData|Autoplay/i,
      /THREE\\.WebGLRenderer:.*(SwiftShader|readPixels|precision|extension)/i
    ];
    const isAllowed = (t) => allowlist.some((re) => re.test(t));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!isAllowed(text)) consoleErrors.push(text.slice(0, 200));
      }
    });
    page.on('pageerror', (err) => consoleErrors.push('pageerror: ' + err.message.slice(0, 200)));
    await page.setViewportSize({ width: ${vp.width}, height: ${vp.height} });
    const waitForScreen = async (expected, timeoutMs = 20000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const curr = await page.evaluate(() => document.querySelector('main[data-screen]')?.getAttribute('data-screen'));
        if (curr === expected) return true;
        await page.waitForTimeout(200);
      }
      return false;
    };
    const safeClick = async (selector, timeoutMs = 4000) => {
      const loc = page.locator(selector).first();
      if ((await loc.count()) === 0) return false;
      try {
        await loc.click({ timeout: timeoutMs });
        await page.waitForTimeout(250);
        return true;
      } catch {
        return false;
      }
    };
  `;

  if (name === 'boot') {
    return `async (page) => {
      ${commonPreamble}
      const t0 = Date.now();
      await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
      const reachedLobby = await waitForScreen('lobby', 25000);
      const bootMs = Date.now() - t0;
      const inv = await page.evaluate(checkInvariants);
      const hasHook = await page.evaluate(() => typeof window.__TEST__ === 'object');
      const bodyState = await page.evaluate(() => document.body.dataset.state || '');
      return JSON.stringify({ suite: 'boot', reachedLobby, bootMs, hasHook, bodyState, consoleErrors, inv });
    }`;
  }

  if (name === 'hero-select') {
    return `async (page) => {
      ${commonPreamble}
      await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
      await waitForScreen('lobby', 25000);
      const results = [];
      // Corrupt localStorage first and reload
      await page.evaluate(() => {
        localStorage.setItem('sylvan-sanctum-lobby-v1', '{broken-json');
      });
      await page.reload({ waitUntil: 'domcontentloaded' });
      const recovered = await waitForScreen('lobby', 25000);
      results.push({ step: 'corrupt-storage-recovery', ok: recovered });
      await safeClick('[data-testid="dock-select-btn"], button:has-text("Anh Hùng"), button:has-text("Tướng")');
      await page.waitForTimeout(350);
      const onSelect = await waitForScreen('select', 5000);
      const heroes = ['zoro','apocalypse','chopper','panda','thor','naruto','kakashi','luffy','sasuke','doraemon'];
      const picked = [];
      for (const h of heroes) {
        const card = page.locator('[data-testid="hero-card-' + h + '"]');
        if ((await card.count()) > 0) {
          await card.first().click({ timeout: 3000 });
          await page.waitForTimeout(120);
          const nameTxt = await page.locator('[data-testid="selected-hero-name"]').first().textContent().catch(() => '');
          picked.push({ hero: h, shown: (nameTxt || '').trim() });
          const backBtn = page.locator('[data-testid="detail-back-list-btn"]');
          if ((await backBtn.count()) > 0) {
            await backBtn.first().click({ timeout: 3000 });
            await page.waitForTimeout(150);
          }
        }
      }
      // Pick naruto and reload to verify persistence
      if ((await page.locator('[data-testid="hero-card-naruto"]').count()) > 0) {
        await page.locator('[data-testid="hero-card-naruto"]').first().click();
        await page.waitForTimeout(200);
      }
      const inv = await page.evaluate(checkInvariants);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForScreen('lobby', 25000);
      const storedHero = await page.evaluate(() => {
        try { return JSON.parse(localStorage.getItem('sylvan-sanctum-lobby-v1') || '{}').lastHero; } catch { return null; }
      });
      return JSON.stringify({ suite: 'hero-select', onSelect, pickedCount: picked.length, picked, storedHero, results, consoleErrors, inv });
    }`;
  }

  if (name === 'modals-stack') {
    return `async (page) => {
      ${commonPreamble}
      await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
      await waitForScreen('lobby', 25000);
      const steps = [];
      const waitForGone = async (selector, timeoutMs = 1800) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          if ((await page.locator(selector).count()) === 0) return true;
          await page.waitForTimeout(100);
        }
        return (await page.locator(selector).count()) === 0;
      };
      // Open Quick Settings modal in Lobby and test ESC
      await safeClick('[data-testid="lobby-settings-btn"]');
      await page.waitForTimeout(300);
      const settingsOpen1 = (await page.locator('[data-testid="lobby-settings-panel"]').count()) > 0;
      await page.keyboard.press('Escape');
      const settingsAfterEsc = await waitForGone('[data-testid="lobby-settings-panel"]');
      steps.push({ name: 'lobby-quick-settings-esc', opened: settingsOpen1, closedByEsc: settingsAfterEsc });

      // Open Mail modal and test ESC
      await safeClick('button[aria-label="Hộp thư"]');
      await page.waitForTimeout(300);
      const mailOpen = (await page.locator('[role="dialog"][aria-label="Hộp thư hệ thống"]').count()) > 0;
      await page.keyboard.press('Escape');
      const mailClosedByEsc = await waitForGone('[role="dialog"][aria-label="Hộp thư hệ thống"]');
      steps.push({ name: 'lobby-mail-esc', opened: mailOpen, closedByEsc: mailClosedByEsc });

      // Open Advanced Settings modal from Quick Settings and test ESC
      if ((await page.locator('[data-testid="lobby-settings-panel"]').count()) === 0) {
        await safeClick('[data-testid="lobby-settings-btn"]');
        await page.waitForTimeout(250);
      }
      await safeClick('button:has-text("Cài đặt nâng cao")');
      await page.waitForTimeout(300);
      const advOpen = (await page.locator('[data-testid="graphics-settings-modal"]').count()) > 0;
      const copyBtn = (await page.locator('[data-testid="btn-copy-ui-log"]').count()) > 0;
      await page.keyboard.press('Escape');
      const advClosedByEsc = await waitForGone('[data-testid="graphics-settings-modal"]');
      steps.push({ name: 'advanced-settings-esc', opened: advOpen, hasCopyLogBtn: copyBtn, closedByEsc: advClosedByEsc });

      const inv = await page.evaluate(checkInvariants);
      return JSON.stringify({ suite: 'modals-stack', steps, consoleErrors, inv });
    }`;
  }

  if (name === 'settings-keybinds') {
    return `async (page) => {
      ${commonPreamble}
      await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
      await waitForScreen('lobby', 25000);
      await safeClick('[data-testid="lobby-settings-btn"]');
      await page.waitForTimeout(250);
      await safeClick('button:has-text("Cài đặt nâng cao")');
      await page.waitForTimeout(300);
      await safeClick('[data-testid="settings-tab-controls"]');
      await page.waitForTimeout(250);
      // Rebind skillQ to KeyE (swap conflict test!)
      const qBefore = (await page.locator('[data-testid="rebind-skillQ"]').textContent() || '').trim();
      const eBefore = (await page.locator('[data-testid="rebind-skillE"]').textContent() || '').trim();
      await safeClick('[data-testid="rebind-skillQ"]');
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(200);
      const qAfterSwap = (await page.locator('[data-testid="rebind-skillQ"]').textContent() || '').trim();
      const eAfterSwap = (await page.locator('[data-testid="rebind-skillE"]').textContent() || '').trim();
      // Reset to defaults
      await safeClick('[data-testid="reset-keybindings"]');
      await page.waitForTimeout(200);
      const qAfterReset = (await page.locator('[data-testid="rebind-skillQ"]').textContent() || '').trim();
      // Check copy UI log button works
      await safeClick('[data-testid="btn-copy-ui-log"]');
      await page.waitForTimeout(200);
      const inv = await page.evaluate(checkInvariants);
      return JSON.stringify({
        suite: 'settings-keybinds',
        qBefore, eBefore, qAfterSwap, eAfterSwap, qAfterReset,
        swapWorked: qAfterSwap === 'E' && eAfterSwap === 'Q',
        resetWorked: qAfterReset === 'Q',
        consoleErrors,
        inv
      });
    }`;
  }

  if (name === 'responsive') {
    return `async (page) => {
      ${commonPreamble}
      const viewports = [
        { name: '1920x1080', width: 1920, height: 1080 },
        { name: '1366x768', width: 1366, height: 768 },
        { name: '1024x768', width: 1024, height: 768 },
        { name: '2400x1080', width: 2400, height: 1080 },
        { name: '844x390', width: 844, height: 390 },
        { name: '390x844', width: 390, height: 844 }
      ];
      await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
      await waitForScreen('lobby', 25000);
      const matrix = [];
      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(300);
        const inv = await page.evaluate(checkInvariants);
        const hasHorizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
        matrix.push({ viewport: vp.name, screen: inv.screen, ok: inv.ok && !hasHorizontalScroll, hasHorizontalScroll, violations: inv.violations });
      }
      return JSON.stringify({ suite: 'responsive', matrix, consoleErrors });
    }`;
  }

  if (name === 'nav-screens') {
    return `async (page) => {
      ${commonPreamble}
      await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
      await waitForScreen('lobby', 25000);
      const checks = [];
      const targets = [
        { name: 'profile', sel: '[data-testid="lobby-profile-btn"]', expected: 'profile' },
        { name: 'shop', sel: '[data-testid="dock-shop-btn"]', expected: 'shop' },
        { name: 'party', sel: '[data-testid="dock-party-btn"]', expected: 'party' },
        { name: 'ranked', sel: 'button:has-text("Xếp hạng"), button:has-text("Xếp Hạng")', expected: 'ranked' },
        { name: 'bag', sel: 'button:has-text("Túi đồ"), button:has-text("Túi")', expected: 'bag' },
        { name: 'select', sel: 'button:has-text("Tướng"), button:has-text("Anh Hùng")', expected: 'select' },
      ];
      for (const t of targets) {
        const clicked = await safeClick(t.sel);
        await page.waitForTimeout(350);
        const curr = await page.evaluate(() => document.querySelector('main[data-screen]')?.getAttribute('data-screen'));
        const inv = await page.evaluate(checkInvariants);
        checks.push({ target: t.name, clicked, expected: t.expected, actual: curr, ok: curr === t.expected && inv.ok, violations: inv.violations });
        // Return back to lobby
        const returned = await safeClick('[data-testid="page-back-btn"], [data-testid="select-back-lobby-btn"], button[aria-label*="Quay"], button[aria-label*="Về"]');
        if (!returned) {
          await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
        }
        await waitForScreen('lobby', 10000);
      }
      return JSON.stringify({ suite: 'nav-screens', checks, consoleErrors });
    }`;
  }

  if (name === 'monkey') {
    return `async (page) => {
      ${commonPreamble}
      // Deterministic PRNG (Mulberry32)
      let rngState = (${seed} >>> 0) || 1;
      const rand = () => {
        rngState = (rngState + 0x6D2B79F5) >>> 0;
        let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const allowedScreens = new Set(['boot','lobby','select','shop','profile','ranked','party','bag','loading','ingame']);
      await page.goto(baseUrl + '/?e2e=1&seed=${seed}', { waitUntil: 'domcontentloaded' });
      await waitForScreen('lobby', 25000);
      const history = [];
      const anomalies = [];
      const seenScreens = new Set();
      let stepsWithoutNewScreen = 0;
      const keys = ['Escape', 'Enter', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyB', 'F8'];

      for (let i = 0; i < ${actions}; i++) {
        const beforeScreen = await page.evaluate(() => document.querySelector('main[data-screen]')?.getAttribute('data-screen') || 'unknown');
        if (!seenScreens.has(beforeScreen)) {
          seenScreens.add(beforeScreen);
          stepsWithoutNewScreen = 0;
        } else {
          stepsWithoutNewScreen++;
        }

        const roll = rand();
        let actionDesc = '';
        if (roll < 0.65) {
          // Click a random visible interactive button (skip playing-start buttons occasionally to stay varied)
          const clickedInfo = await page.evaluate((rVal) => {
            const btns = Array.from(document.querySelectorAll('button:not([disabled])')).filter((b) => {
              const st = window.getComputedStyle(b);
              if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.2 || st.pointerEvents === 'none') return false;
              const rect = b.getBoundingClientRect();
              return rect.width >= 16 && rect.height >= 16 && rect.left >= 0 && rect.top >= 0 && rect.right <= window.innerWidth && rect.bottom <= window.innerHeight;
            });
            if (btns.length === 0) return null;
            const target = btns[Math.floor(rVal * btns.length)];
            // Avoid accidentally triggering long WebGL match loads every step in software mode
            const tid = target.getAttribute('data-testid') || '';
            if (/play-btn|start-match-btn|ranked-start-btn|party-start-btn/.test(tid)) {
              return { skipped: tid };
            }
            target.click();
            return { clicked: tid || (target.getAttribute('aria-label') || target.textContent || '').trim().slice(0, 28) };
          }, rand());
          actionDesc = clickedInfo?.clicked ? 'click:' + clickedInfo.clicked : clickedInfo?.skipped ? 'skip:' + clickedInfo.skipped : 'click:none';
        } else if (roll < 0.88) {
          const k = keys[Math.floor(rand() * keys.length)];
          await page.keyboard.press(k).catch(() => {});
          actionDesc = 'key:' + k;
        } else if (roll < 0.94) {
          const w = rand() < 0.5 ? ${vp.width} : (rand() < 0.5 ? 1024 : 844);
          const h = w === 844 ? 390 : (w === 1024 ? 768 : ${vp.height});
          await page.setViewportSize({ width: w, height: h });
          actionDesc = 'resize:' + w + 'x' + h;
        } else {
          // Simulate visibilitychange
          await page.evaluate(() => {
            document.dispatchEvent(new Event('visibilitychange'));
          });
          actionDesc = 'visibilitychange';
        }

        await page.waitForTimeout(80);
        const inv = await page.evaluate(checkInvariants);
        history.push(actionDesc);

        if (!allowedScreens.has(inv.screen)) {
          anomalies.push({ step: i, type: 'UNKNOWN_SCREEN', detail: inv.screen, action: actionDesc });
        }
        if (!inv.ok) {
          anomalies.push({ step: i, type: 'INVARIANT', screen: inv.screen, action: actionDesc, violations: inv.violations });
        }
        if (stepsWithoutNewScreen >= 30 && inv.screen !== 'lobby') {
          anomalies.push({ step: i, type: 'POTENTIAL_SOFT_LOCK', screen: inv.screen, action: actionDesc, tail: history.slice(-10) });
          stepsWithoutNewScreen = 0;
        }
      }

      // Deduplicate anomalies by signature
      const sigMap = new Map();
      for (const a of anomalies) {
        const sig = a.type === 'INVARIANT'
          ? a.screen + '|' + (a.violations || []).map((v) => v.code + ':' + v.detail.slice(0, 24)).join(',')
          : a.type + '|' + (a.screen || a.detail);
        if (!sigMap.has(sig)) sigMap.set(sig, { signature: sig, count: 0, sampleStep: a.step, sampleAction: a.action, sample: a });
        sigMap.get(sig).count++;
      }
      return JSON.stringify({
        suite: 'monkey',
        seed: ${seed},
        viewport: '${vp.width}x${vp.height}',
        actionsExecuted: history.length,
        seenScreens: Array.from(seenScreens),
        totalAnomalies: anomalies.length,
        uniqueAnomalies: Array.from(sigMap.values()),
        consoleErrors,
        historyTail: history.slice(-20)
      });
    }`;
  }

  throw new Error(`Unknown suite: ${name}`);
}

function runSuite(name, opts = {}) {
  const started = Date.now();
  closeBrowser();
  const openRes = runCli(['open', '--browser=chromium', `${BASE_URL}/?e2e=1&seed=${opts.seed ?? SEED}`], 40_000);
  if (openRes.status !== 0) {
    return { suite: name, ok: false, error: `Failed to open browser: ${openRes.stderr || openRes.stdout}`, ms: Date.now() - started };
  }
  try {
    const code = buildScenarioCode(name, opts);
    const res = runCli(['run-code', code], name === 'monkey' || name === 'nav-screens' ? 140_000 : 85_000);
    const parsed = extractResultJson(res.stdout);
    const data = typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
    let passed = res.status === 0 && Boolean(data);
    if (passed && name === 'modals-stack' && Array.isArray(data.steps)) {
      passed = data.steps.every((s) => s.opened && s.closedByEsc);
    }
    return { suite: name, ok: passed, data, ms: Date.now() - started, rawError: res.status !== 0 ? res.stderr || res.stdout : undefined };
  } finally {
    closeBrowser();
  }
}

const suitesToRun =
  SUITE === 'smoke'
    ? ['boot', 'modals-stack', 'settings-keybinds']
    : SUITE === 'all'
      ? ['boot', 'hero-select', 'nav-screens', 'modals-stack', 'settings-keybinds', 'responsive']
      : [SUITE];

const results = [];
for (const s of suitesToRun) {
  const r = runSuite(s, { seed: SEED, actions: ACTIONS, viewport: parseViewport(VIEWPORT_ARG) });
  results.push(r);
  console.log(`[E2E] ${s}: ${r.ok ? 'RUN_OK' : 'FAIL'} (${r.ms}ms)`);
  if (r.rawError) console.error(r.rawError.slice(0, 400));
}

const reportPath = path.join(OUT_DIR, `${SUITE}-${SEED}-${VIEWPORT_ARG}.json`);
fs.writeFileSync(reportPath, JSON.stringify({ suite: SUITE, seed: SEED, viewport: VIEWPORT_ARG, results }, null, 2));
console.log(`[E2E] Report saved to ${reportPath}`);
if (REPLAY_PATH) {
  console.log(`[E2E] Replay mode requested: ${REPLAY_PATH} (pass --seed from report to reproduce deterministically).`);
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
