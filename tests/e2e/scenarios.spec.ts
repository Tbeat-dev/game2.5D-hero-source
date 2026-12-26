/**
 * U3 Scenario 3-10 consolidated specs index (match-end, quit-midgame, settings-keybinds,
 * hud-correctness, modals-stack, responsive, mobile-touch, moba-flow).
 * Executable headless runner: `tests/e2e/runner.mjs`.
 */
import { RESPONSIVE_VIEWPORTS } from './helpers';

export const E2E_SCENARIO_REGISTRY = {
  'match-end-win-lose': {
    modes: ['pve', 'pvp', 'training'],
    usesHook: ['fastForward', 'forceMatchEnd', 'getEngineSummary', 'getActiveRafCount'],
    checks: ['result modal heading & time match summary', 'double-click restart safe', 'full state reset on replay'],
  },
  'quit-midgame': {
    checks: ['pause -> return lobby -> re-enter has no leaked enemies/projectiles/zones/listeners', 'visibilitychange auto-pause'],
  },
  'settings-keybinds': {
    checks: ['rebind skillQ to KeyE swaps cleanly', 'reset defaults restores Q/E/R', 'graphics quality toggle mid-match', 'copy UI error log button (F8)'],
  },
  'hud-correctness': {
    checks: ['Q/E/R cooldowns, mana, XP/level, timer non-negative and non-NaN'],
  },
  'modals-stack': {
    checks: ['settings/mail/advanced settings ESC closes top layer only', 'no leaked focus or input lock'],
  },
  responsive: {
    viewports: RESPONSIVE_VIEWPORTS,
    checks: ['invariants (5) overlap/out-of-viewport & (6) text overflow on all 6 viewports', 'portrait 390x844 usable'],
  },
  'mobile-touch': {
    hasTouch: true,
    viewport: { width: 844, height: 390 },
    checks: ['virtual joystick and skill buttons receive touch without stuck state or accidental selection'],
  },
  'moba-flow': {
    skipped: true,
    skipReason: 'Full 5v5 draft/role-pick UI flow.ts is not yet implemented in this branch.',
  },
} as const;
