import type { UiLogEntry } from './uiLog';
import type { Screen } from './screenState';
import type { GameMode, GamePhase, HeroId, ZoroSkinId } from './types';

export interface E2eUiState {
  screen: Screen;
  mode: GameMode;
  selectedHero: HeroId;
  selectedSkin: ZoroSkinId;
  selectedBotHero: HeroId;
  phase: GamePhase;
  openModals: string[];
  activeRafCount: number;
}

export interface E2eEngineSummary {
  heroId: HeroId;
  botHeroId: HeroId;
  mode: GameMode;
  skin: ZoroSkinId;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  level: number;
  xp: number;
  qCd: number;
  eCd: number;
  rCd: number;
  healCd: number;
  flashCd: number;
  hitstopTimer: number;
  defeatDelayTimer: number;
  enemyCount: number;
  dummyCount: number;
  projectileCount: number;
  zoneCount: number;
  floatingTextCount: number;
  botHp: number | null;
  botX: number | null;
  botY: number | null;
  isMuted: boolean;
  activeVoicesCount: number;
  decodedAudioCount: number;
  kills: number;
  elapsedSeconds: number;
  phase: GamePhase;
  outcome: 'win' | 'lose' | 'draw' | null;
  seed: number;
  rafActiveCount: number;
}

export interface E2eTestHookApi {
  getUiState: () => E2eUiState;
  getEngineSummary: () => E2eEngineSummary | null;
  setSeed: (seed: number) => void;
  fastForward: (seconds: number) => void;
  forceMatchEnd: (outcome: 'win' | 'lose' | 'draw') => void;
  skipLoading: () => void;
  listenEvents: (cb?: (entry: UiLogEntry) => void) => readonly UiLogEntry[] | (() => void);
  getActiveRafCount: () => number;
}

export interface E2eFlagEnv {
  viteE2e?: string;
  mode?: string;
  search?: string;
}

/**
 * Pure check for whether the E2E hook may be installed.
 * Production builds (without VITE_E2E=1 and mode !== 'test') NEVER expose window.__TEST__.
 */
export function isE2eHookEnabled(env: E2eFlagEnv): boolean {
  const buildFlag = env.viteE2e === '1' || env.viteE2e === 'true' || env.mode === 'test';
  if (!buildFlag) return false;
  if (env.mode === 'test') return true;
  if (!env.search) return false;
  try {
    const params = new URLSearchParams(env.search);
    return params.get('e2e') === '1';
  } catch {
    return false;
  }
}

export function resolveRuntimeE2eEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return isE2eHookEnabled({
    viteE2e: metaEnv.VITE_E2E,
    mode: metaEnv.MODE,
    search: window.location.search,
  });
}

export function parseE2eSeed(search: string): number | null {
  try {
    const raw = new URLSearchParams(search).get('seed');
    if (raw === null || raw.trim() === '') return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return null;
    return Math.abs(Math.floor(parsed)) >>> 0;
  } catch {
    return null;
  }
}

let activeRafIds = new Set<number>();
let rafWrapped = false;
let origRaf: typeof window.requestAnimationFrame | null = null;
let origCaf: typeof window.cancelAnimationFrame | null = null;

export function installRafCounter(): () => void {
  if (typeof window === 'undefined' || rafWrapped) return () => {};
  rafWrapped = true;
  origRaf = window.requestAnimationFrame.bind(window);
  origCaf = window.cancelAnimationFrame.bind(window);
  activeRafIds = new Set<number>();

  window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
    let id = 0;
    id = origRaf!((ts) => {
      activeRafIds.delete(id);
      cb(ts);
    });
    activeRafIds.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id: number): void => {
    activeRafIds.delete(id);
    origCaf!(id);
  };

  return () => {
    if (!rafWrapped) return;
    if (origRaf) window.requestAnimationFrame = origRaf;
    if (origCaf) window.cancelAnimationFrame = origCaf;
    origRaf = null;
    origCaf = null;
    activeRafIds.clear();
    rafWrapped = false;
  };
}

export function getActiveRafCount(): number {
  return activeRafIds.size;
}
