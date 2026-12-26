export interface IncomingHitControlFlags {
  knockback?: number;
  knockbackDist?: number;
  stunDuration?: number;
  rootDuration?: number;
  silenceDuration?: number;
  isPeriodic?: boolean;
  isBasicAttack?: boolean;
  isSkill?: boolean;
  hitstopSec?: number;
}

export interface ResolvedDamageHitReaction {
  /** True only when the hit applies real crowd control (stun, root, silence, or displacement). */
  hasCrowdControl: boolean;
  /** Physical knockback velocity impulse to apply to the victim. Always 0 for non-CC damage. */
  knockbackImpulse: number;
  /** Global hitstop freeze duration. Always 0 for incoming damage so victims never flinch/freeze ("khựng"). */
  hitstopSec: number;
  /** Subtle visual squash X factor on impact. */
  squashX: number;
  /** Subtle visual squash Y factor on impact. */
  squashY: number;
}

/**
 * Resolves how a fighter reacts physically when receiving damage.
 * Non-CC damage (including ranged basic attacks, DoTs, minion hits, and damage-only skills)
 * must never freeze ("khựng"), knock back, or interrupt melee basic attacks.
 * Only explicit crowd-control effects (stun, root, silence, or displacement knockbackDist)
 * trigger physical knockback impulse and heavier squash feedback.
 */
export function resolveIncomingFighterHitReaction(
  opts?: IncomingHitControlFlags
): ResolvedDamageHitReaction {
  const isPeriodic = Boolean(opts?.isPeriodic);
  const hasHardCc =
    !isPeriodic &&
    ((opts?.stunDuration ?? 0) > 0 ||
      (opts?.rootDuration ?? 0) > 0 ||
      (opts?.silenceDuration ?? 0) > 0 ||
      (opts?.knockbackDist ?? 0) > 0);

  if (!hasHardCc) {
    return {
      hasCrowdControl: false,
      knockbackImpulse: 0,
      hitstopSec: 0,
      squashX: 1.06,
      squashY: 0.94,
    };
  }

  return {
    hasCrowdControl: true,
    knockbackImpulse: Math.max(0, opts?.knockback ?? 0),
    hitstopSec: 0,
    squashX: 1.22,
    squashY: 0.8,
  };
}
