import { stepPvpBotDecision, type PvpBotBrainState, type PvpBotDecision } from '../rules';
import type { Obstacle, Player, ZoneEffect } from '../types';

export interface BotControllerContext {
  opponent: Player;
  obstacles: Obstacle[];
  zones: ZoneEffect[];
  rng: () => number;
}

export interface BotController {
  update(actor: Player, ctx: BotControllerContext, dt: number): PvpBotDecision;
  reset?(actorId?: number): void;
}

export function createDefaultBotBrainState(): PvpBotBrainState {
  return {
    strafeSign: 1,
    strafeSwitchTimer: 1.4,
    skillThinkTimer: 0.45,
  };
}

/**
 * Shared bot controller backed by a per-actor `Map<actorId, PvpBotBrainState>`.
 * Used for both legacy 1v1 PvP and multi-bot modes (e.g. 5v5 / sandbox5).
 */
export class DefaultBotController implements BotController {
  public readonly brains = new Map<number, PvpBotBrainState>();

  public getBrain(actorId: number): PvpBotBrainState {
    let brain = this.brains.get(actorId);
    if (!brain) {
      brain = createDefaultBotBrainState();
      this.brains.set(actorId, brain);
    }
    return brain;
  }

  public setBrain(actorId: number, state: PvpBotBrainState): void {
    this.brains.set(actorId, state);
  }

  public reset(actorId?: number): void {
    if (actorId === undefined) {
      this.brains.clear();
    } else {
      this.brains.delete(actorId);
    }
  }

  public update(actor: Player, ctx: BotControllerContext, dt: number): PvpBotDecision {
    const brain = this.getBrain(actor.id);
    return stepPvpBotDecision(
      actor,
      ctx.opponent,
      ctx.obstacles,
      ctx.zones,
      brain,
      dt,
      ctx.rng
    );
  }
}
