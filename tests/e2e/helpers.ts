import { findShortestPathToScreen, ALL_UI_SCREENS } from '../../src/game/uiFlow';
import type { Screen } from '../../src/game/screenState';
import type { GameMode, HeroId } from '../../src/game/types';

export interface AllowlistedConsolePattern {
  pattern: RegExp;
  reason: string;
}

/**
 * Benign console warnings/messages allowed during headless SwiftShader E2E runs.
 */
export const CONSOLE_ALLOWLIST: readonly AllowlistedConsolePattern[] = [
  {
    pattern: /Download the React DevTools/i,
    reason: 'Standard React dev-mode info banner',
  },
  {
    pattern: /WebSocket|vite.*hmr|DISABLED_HMR/i,
    reason: 'HMR is intentionally disabled in this container',
  },
  {
    pattern: /favicon\.ico/i,
    reason: 'Optional browser favicon request in headless mode',
  },
  {
    pattern: /AudioContext|decodeAudioData|Autoplay/i,
    reason: 'Headless Chromium without audio device may warn on Web Audio autoplay policy',
  },
  {
    pattern: /THREE\.WebGLRenderer:.*(SwiftShader|readPixels|precision|extension)/i,
    reason: 'Expected SwiftShader CPU WebGL diagnostic warning',
  },
];

export function isAllowlistedConsoleMessage(text: string): boolean {
  return CONSOLE_ALLOWLIST.some((entry) => entry.pattern.test(text));
}

export interface E2eGotoOptions {
  baseUrl?: string;
  seed?: number;
  mode?: GameMode;
  hero?: HeroId;
  autostart?: boolean;
  e2e?: boolean;
}

export function buildE2eUrl(opts: E2eGotoOptions = {}): string {
  const base = (opts.baseUrl || 'http://127.0.0.1:3000').replace(/\/$/, '');
  const params = new URLSearchParams();
  if (opts.e2e !== false) params.set('e2e', '1');
  if (opts.seed !== undefined) params.set('seed', String(opts.seed));
  if (opts.mode) params.set('mode', opts.mode);
  if (opts.hero) params.set('hero', opts.hero);
  if (opts.autostart) params.set('autostart', '1');
  const qs = params.toString();
  return qs ? `${base}/?${qs}` : `${base}/`;
}

export interface InvariantViolation {
  code:
    | 'BAD_TEXT_TOKEN'
    | 'MULTIPLE_MAIN_SCREENS'
    | 'MISSING_CANVAS'
    | 'BUTTON_OVERLAP'
    | 'OUT_OF_VIEWPORT'
    | 'TEXT_OVERFLOW'
    | 'MODAL_NO_CLOSE'
    | 'UNREACHABLE_LOBBY';
  detail: string;
}

export interface InvariantCheckResult {
  ok: boolean;
  screen: string;
  violations: InvariantViolation[];
}

/**
 * Pure check for invariant (8): every known screen can return to 'ingame' in <= 3 steps.
 */
export function checkModelLobbyReachability(maxSteps = 3): InvariantViolation[] {
  const violations: InvariantViolation[] = [];
  for (const screen of ALL_UI_SCREENS) {
    const path = findShortestPathToScreen(screen, 'ingame');
    if (!path) {
      violations.push({
        code: 'UNREACHABLE_LOBBY',
        detail: `Screen "${screen}" has no path back to lobby`,
      });
    } else if (path.length - 1 > maxSteps) {
      violations.push({
        code: 'UNREACHABLE_LOBBY',
        detail: `Screen "${screen}" takes ${path.length - 1} steps to lobby (max ${maxSteps}): ${path.join(' -> ')}`,
      });
    }
  }
  return violations;
}

/**
 * Pure helper evaluating overlap ratio between two rects relative to the smaller rect area.
 */
export function computeRectOverlapRatio(
  a: { left: number; top: number; right: number; bottom: number },
  b: { left: number; top: number; right: number; bottom: number }
): number {
  const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const inter = xOverlap * yOverlap;
  if (inter <= 0) return 0;
  const areaA = Math.max(1, (a.right - a.left) * (a.bottom - a.top));
  const areaB = Math.max(1, (b.right - b.left) * (b.bottom - b.top));
  return inter / Math.min(areaA, areaB);
}

/**
 * Standard viewport matrix required by U3 responsive checks.
 */
export const RESPONSIVE_VIEWPORTS: readonly { name: string; width: number; height: number }[] = [
  { name: 'desktop-fhd', width: 1920, height: 1080 },
  { name: 'desktop-laptop', width: 1366, height: 768 },
  { name: 'tablet-landscape', width: 1024, height: 768 },
  { name: 'ultrawide-20-9', width: 2400, height: 1080 },
  { name: 'mobile-landscape', width: 844, height: 390 },
  { name: 'mobile-portrait', width: 390, height: 844 },
];

export type { Screen };
