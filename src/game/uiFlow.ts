import { PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import type { Screen } from './screenState';
import type { GameMode, GamePhase, HeroId } from './types';

export interface UiTransitionRule {
  from: Screen;
  event: string;
  to: Screen;
}

export const ALL_UI_SCREENS: readonly Screen[] = [
  'boot',
  'loading',
  'select',
  'ingame',
] as const;

/**
 * Simplified screen transition model: direct boot into 3D Training with quick
 * Hero Select and instant Training <-> 1v1 switching.
 */
export const EXPECTED_UI_TRANSITIONS: readonly UiTransitionRule[] = [
  { from: 'boot', event: 'boot_complete', to: 'loading' },

  { from: 'loading', event: 'world_ready', to: 'ingame' },
  { from: 'loading', event: 'cancel_loading', to: 'select' },
  { from: 'loading', event: 'retry_loading', to: 'loading' },

  { from: 'select', event: 'back_to_game', to: 'ingame' },
  { from: 'select', event: 'start_match', to: 'loading' },

  { from: 'ingame', event: 'open_select', to: 'select' },
  { from: 'ingame', event: 'switch_mode', to: 'loading' },
  { from: 'ingame', event: 'restart_match', to: 'ingame' },
] as const;

export function isValidUiTransition(from: Screen, to: Screen): boolean {
  if (from === to) return true;
  return EXPECTED_UI_TRANSITIONS.some((rule) => rule.from === from && rule.to === to);
}

export function getAllowedNextScreens(from: Screen): Screen[] {
  const set = new Set<Screen>();
  for (const rule of EXPECTED_UI_TRANSITIONS) {
    if (rule.from === from) set.add(rule.to);
  }
  return Array.from(set);
}

/**
 * BFS shortest path from any screen to target (default 'ingame').
 * Returns null if unreachable.
 */
export function findShortestPathToScreen(
  start: Screen,
  target: Screen = 'ingame',
  transitions: readonly UiTransitionRule[] = EXPECTED_UI_TRANSITIONS
): Screen[] | null {
  if (start === target) return [start];
  const queue: Screen[][] = [[start]];
  const visited = new Set<Screen>([start]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    for (const rule of transitions) {
      if (rule.from !== current) continue;
      if (visited.has(rule.to)) continue;
      const nextPath = [...path, rule.to];
      if (rule.to === target) return nextPath;
      visited.add(rule.to);
      queue.push(nextPath);
    }
  }
  return null;
}

export function resolveValidHeroId(
  candidate: string | null | undefined,
  fallback: HeroId = 'zoro'
): HeroId {
  if (candidate && PLAYABLE_HERO_ORDER.includes(candidate as HeroId)) {
    return candidate as HeroId;
  }
  return PLAYABLE_HERO_ORDER.includes(fallback) ? fallback : PLAYABLE_HERO_ORDER[0];
}

export function resolveValidGameMode(
  candidate: string | null | undefined,
  fallback: GameMode = 'training'
): GameMode {
  if (candidate === 'pvp' || candidate === 'training') {
    return candidate;
  }
  return fallback;
}

export type MatchOutcomeLabel = 'win' | 'lose' | 'draw' | 'ongoing' | 'paused';

export interface MatchSummaryInput {
  phase: GamePhase;
  mode: GameMode;
  elapsedSeconds: number;
  kills: number;
  deaths?: number;
  assists?: number;
  damageDealt?: number;
  forcedOutcome?: 'win' | 'lose' | 'draw' | null;
}

export interface MatchSummaryResult {
  outcome: MatchOutcomeLabel;
  heading: string;
  timeLabel: string;
  safeElapsedSeconds: number;
  safeKills: number;
  safeDamageDealt: number;
  kdaRatio: number;
  dps: number;
  mvpScore: number;
}

export function formatMatchTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function summarizeMatchResult(input: MatchSummaryInput): MatchSummaryResult {
  const safeElapsedSeconds =
    Number.isFinite(input.elapsedSeconds) && input.elapsedSeconds >= 0
      ? Math.floor(input.elapsedSeconds)
      : 0;
  const safeKills =
    Number.isFinite(input.kills) && input.kills >= 0 ? Math.floor(input.kills) : 0;
  const safeDeaths =
    Number.isFinite(input.deaths ?? 0) && (input.deaths ?? 0) >= 0 ? Math.floor(input.deaths ?? 0) : 0;
  const safeAssists =
    Number.isFinite(input.assists ?? 0) && (input.assists ?? 0) >= 0
      ? Math.floor(input.assists ?? 0)
      : 0;
  const safeDamageDealt =
    Number.isFinite(input.damageDealt ?? 0) && (input.damageDealt ?? 0) >= 0
      ? Math.round(input.damageDealt ?? 0)
      : 0;

  let outcome: MatchOutcomeLabel;
  if (input.forcedOutcome === 'draw') {
    outcome = 'draw';
  } else if (input.phase === 'victory' || input.forcedOutcome === 'win') {
    outcome = 'win';
  } else if (input.phase === 'gameover' || input.forcedOutcome === 'lose') {
    outcome = 'lose';
  } else if (input.phase === 'paused') {
    outcome = 'paused';
  } else {
    outcome = 'ongoing';
  }

  const isPvp = input.mode === 'pvp';
  const heading =
    outcome === 'paused'
      ? 'Tạm Dừng'
      : outcome === 'draw'
        ? 'Hòa Trận'
        : isPvp
          ? outcome === 'win'
            ? 'Chiến Thắng Đấu Trường 1v1'
            : 'Thất Bại Trong Trận 1v1'
          : outcome === 'win'
            ? 'Hoàn Thành Tập Luyện'
            : 'Kết Thúc Tập Luyện';

  const kdaRatio = Number(((safeKills + safeAssists) / Math.max(1, safeDeaths)).toFixed(2));
  const dps = safeElapsedSeconds > 0 ? Math.round(safeDamageDealt / safeElapsedSeconds) : 0;
  const mvpScore = Number((safeKills * 3 + safeAssists * 1.5 - safeDeaths * 1 + dps * 0.01).toFixed(1));

  return {
    outcome,
    heading,
    timeLabel: formatMatchTime(safeElapsedSeconds),
    safeElapsedSeconds,
    safeKills,
    safeDamageDealt,
    kdaRatio,
    dps,
    mvpScore,
  };
}
