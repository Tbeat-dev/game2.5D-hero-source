export type UnitTeam = 'blue' | 'red' | 'neutral';
export type ControllerKind = 'human' | 'bot' | 'none';

export interface TeamOwned {
  team?: UnitTeam | 'player' | 'bot';
  isBot?: boolean;
  controllerKind?: ControllerKind;
}

/**
 * Resolves a unit's team, falling back cleanly to legacy `team` ('player'|'bot')
 * and `isBot` semantics: player heroes default to `'blue'`, legacy PvP bot defaults to `'red'`.
 */
export function teamOf(unit: TeamOwned | null | undefined): UnitTeam {
  if (!unit) return 'neutral';
  if (unit.team === 'blue' || unit.team === 'red' || unit.team === 'neutral') {
    return unit.team;
  }
  if (unit.team === 'player') return 'blue';
  if (unit.team === 'bot') return 'red';
  return unit.isBot ? 'red' : 'blue';
}

/**
 * Returns true when two units belong to opposing non-neutral teams.
 */
export function isHostile(
  a: TeamOwned | null | undefined,
  b: TeamOwned | null | undefined
): boolean {
  if (!a || !b) return false;
  const ta = teamOf(a);
  const tb = teamOf(b);
  if (ta === 'neutral' || tb === 'neutral') return false;
  return ta !== tb;
}

/**
 * Resolves who controls an actor, defaulting from legacy `isBot`.
 */
export function controllerOf(unit: TeamOwned | null | undefined): ControllerKind {
  if (!unit) return 'none';
  if (unit.controllerKind) return unit.controllerKind;
  return unit.isBot ? 'bot' : 'human';
}
