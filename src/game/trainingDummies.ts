import { HERO_UNIT_TO_WORLD } from '../../heroes.config.js';
import { getBalance } from './balance.config';
import { WORLD_HEIGHT, WORLD_WIDTH, clamp, createTrainingDummy, lerp, resolveCircleObstacles } from './rules';
import { computeDamageTaken } from './stats';
import type { Enemy, Obstacle } from './types';

export type TrainingDummyType = 'standard' | 'tank' | 'mobile';

export interface TrainingDummyPlacement {
  type: TrainingDummyType;
  x: number;
  y: number;
}

/**
 * Bố trí mặc định cho Trường Luyện Tập: 3 standard, 2 tank, 1 mobile.
 * Các vị trí cách nhau >= 200 px, nằm gọn trong vùng chơi và tránh toàn bộ vật cản mặc định.
 */
const DEFAULT_SLOTS: Record<TrainingDummyType, ReadonlyArray<{ x: number; y: number }>> = {
  standard: [
    { x: 984, y: 700 },
    { x: 540, y: 680 },
    { x: 880, y: 1080 },
  ],
  tank: [
    { x: 1220, y: 680 },
    { x: 1240, y: 300 },
  ],
  mobile: [{ x: 880, y: 290 }],
};

export function getDefaultTrainingDummyLayout(): TrainingDummyPlacement[] {
  const layoutCfg = getBalance().trainingDummies.defaultLayout;
  const order: TrainingDummyType[] = ['standard', 'tank', 'mobile'];
  const placements: TrainingDummyPlacement[] = [];

  for (const type of order) {
    const count = Math.max(0, Math.floor(layoutCfg[type] ?? 0));
    const slots = DEFAULT_SLOTS[type];
    for (let i = 0; i < count; i++) {
      const base = slots[i % slots.length];
      // Nếu người dùng override tăng số lượng vượt slot mặc định, xếp lệch ngang thêm 220px
      const wrap = Math.floor(i / slots.length);
      const x = clamp(base.x + wrap * 220, 120, WORLD_WIDTH - 120);
      const y = clamp(base.y, 120, WORLD_HEIGHT - 120);
      placements.push({ type, x, y });
    }
  }
  return placements;
}

export function createTrainingDummyUnit(
  id: number,
  type: TrainingDummyType,
  x: number,
  y: number
): Enemy {
  const cfg = getBalance().trainingDummies.types[type];
  const dummy = createTrainingDummy(id, x, y);
  dummy.maxHp = cfg.maxHp;
  dummy.hp = cfg.maxHp;
  dummy.damage = 0;
  dummy.aggroRange = 0;
  dummy.attackRange = 0;
  dummy.xpGranted = false;
  dummy.dummyType = type;
  dummy.dummyRespawnTimer = 0;
  dummy.dummyInvulnTimer = 0;
  dummy.dummyFadeInTimer = 0;
  dummy.dummyDamageReductionPct = cfg.damageReductionPct;
  dummy.dummyXpReward = cfg.xpReward;
  dummy.dummyRespawnSeconds = cfg.respawnSeconds;
  const patrolTotalPx = Math.max(0, cfg.patrolDistanceUnits * HERO_UNIT_TO_WORLD);
  dummy.dummyPatrolHalfRange = patrolTotalPx * 0.5;
  dummy.dummyPatrolSpeed = Math.max(0, cfg.patrolSpeed);
  dummy.dummyPatrolDir = 1;
  dummy.speed = dummy.dummyPatrolSpeed;
  return dummy;
}

export function buildDefaultTrainingDummies(startId = 1): Enemy[] {
  const placements = getDefaultTrainingDummyLayout();
  return placements.map((slot, idx) =>
    createTrainingDummyUnit(startId + idx, slot.type, slot.x, slot.y)
  );
}

export function getTrainingDummyFadeAlpha(en: Pick<Enemy, 'dummyFadeInTimer'>): number {
  const timer = en.dummyFadeInTimer ?? 0;
  if (timer <= 0) return 1;
  const total = Math.max(0.01, getBalance().trainingDummies.respawnFadeInSeconds);
  return clamp(1 - timer / total, 0, 1);
}

export function resolveTrainingDummyIncomingDamage(
  en: Pick<
    Enemy,
    'aiState' | 'dummyRespawnTimer' | 'dummyInvulnTimer' | 'dummyDamageReductionPct'
  >,
  rawDamage: number
): { finalDamage: number; blockedByInvuln: boolean; ignored: boolean } {
  if (en.aiState === 'ko' || (en.dummyRespawnTimer ?? 0) > 0) {
    return { finalDamage: 0, blockedByInvuln: false, ignored: true };
  }
  if ((en.dummyInvulnTimer ?? 0) > 0) {
    return { finalDamage: 0, blockedByInvuln: true, ignored: false };
  }
  const drRatio = Math.max(0, (en.dummyDamageReductionPct ?? 0) / 100);
  const reduced = computeDamageTaken(rawDamage, drRatio);
  return {
    finalDamage: rawDamage > 0 ? Math.max(1, Math.round(reduced)) : 0,
    blockedByInvuln: false,
    ignored: false,
  };
}

export function respawnTrainingDummy(en: Enemy): void {
  const cfg = getBalance().trainingDummies;
  en.x = en.homeX;
  en.y = en.homeY;
  en.vx = 0;
  en.vy = 0;
  en.hp = en.maxHp;
  en.aiState = 'patrol';
  en.koTimer = 0;
  en.dummyRespawnTimer = 0;
  en.xpGranted = false;
  en.idleRegenTimer = 0;
  en.dummyInvulnTimer = cfg.respawnInvulnSeconds;
  en.dummyFadeInTimer = cfg.respawnFadeInSeconds;
  en.dummyPatrolDir = 1;
  en.stunTimer = 0;
  en.rootTimer = 0;
  en.silenceTimer = 0;
  en.slowTimer = 0;
  en.slowPct = 0;
  en.hitFlashTimer = 0;
  en.whiteFlashTimer = 0;
  en.squashX = 1;
  en.squashY = 1;
}

export function markTrainingDummyKo(en: Enemy): void {
  const fallbackRespawn = en.dummyType
    ? getBalance().trainingDummies.types[en.dummyType].respawnSeconds
    : 3;
  en.hp = 0;
  en.aiState = 'ko';
  en.koTimer = 0.35;
  en.vx = 0;
  en.vy = 0;
  en.dummyRespawnTimer = en.dummyRespawnSeconds ?? fallbackRespawn;
  en.dummyFadeInTimer = 0;
  en.dummyInvulnTimer = 0;
}

export function stepTrainingDummy(
  en: Enemy,
  dt: number,
  obstacles: Obstacle[],
  worldWidth = WORLD_WIDTH,
  worldHeight = WORLD_HEIGHT
): { respawned: boolean } {
  const safeDt = Math.max(0, dt);

  if (en.oniMarkTimer > 0) en.oniMarkTimer = Math.max(0, en.oniMarkTimer - safeDt);
  if (en.narutoEMarkTimer > 0) en.narutoEMarkTimer = Math.max(0, en.narutoEMarkTimer - safeDt);
  if (en.doraemonTrapTickCd > 0) en.doraemonTrapTickCd = Math.max(0, en.doraemonTrapTickCd - safeDt);
  if (en.doraemonEMarkTimer > 0) en.doraemonEMarkTimer = Math.max(0, en.doraemonEMarkTimer - safeDt);
  if (en.doraemonSpaceMarkTimer > 0) {
    en.doraemonSpaceMarkTimer = Math.max(0, en.doraemonSpaceMarkTimer - safeDt);
  }
  if (en.narutoCloneMarkTimer > 0) {
    en.narutoCloneMarkTimer = Math.max(0, en.narutoCloneMarkTimer - safeDt);
    if (en.narutoCloneMarkTimer === 0) en.narutoCloneStacks = 0;
  }
  if (en.thorMarkTimer > 0) {
    en.thorMarkTimer = Math.max(0, en.thorMarkTimer - safeDt);
    if (en.thorMarkTimer === 0) en.thorMarkStacks = 0;
  }
  if (en.thorMarkImmunityTimer > 0) {
    en.thorMarkImmunityTimer = Math.max(0, en.thorMarkImmunityTimer - safeDt);
  }
  if (en.stunTimer > 0) en.stunTimer = Math.max(0, en.stunTimer - safeDt);
  if (en.rootTimer > 0) en.rootTimer = Math.max(0, en.rootTimer - safeDt);
  if (en.silenceTimer > 0) en.silenceTimer = Math.max(0, en.silenceTimer - safeDt);
  if (en.slowTimer > 0) {
    en.slowTimer = Math.max(0, en.slowTimer - safeDt);
    if (en.slowTimer === 0) en.slowPct = 0;
  }

  en.damage = 0;
  en.aggroRange = 0;
  en.attackRange = 0;

  if (en.aiState === 'ko') {
    en.koTimer = Math.max(0, en.koTimer - safeDt);
    en.dummyRespawnTimer = Math.max(0, (en.dummyRespawnTimer ?? 0) - safeDt);
    en.vx = 0;
    en.vy = 0;
    if (en.dummyRespawnTimer <= 0) {
      respawnTrainingDummy(en);
      return { respawned: true };
    }
    return { respawned: false };
  }

  if ((en.dummyInvulnTimer ?? 0) > 0) {
    en.dummyInvulnTimer = Math.max(0, (en.dummyInvulnTimer ?? 0) - safeDt);
  }
  if ((en.dummyFadeInTimer ?? 0) > 0) {
    en.dummyFadeInTimer = Math.max(0, (en.dummyFadeInTimer ?? 0) - safeDt);
  }

  en.squashX = lerp(en.squashX, 1, clamp(safeDt * 12, 0, 1));
  en.squashY = lerp(en.squashY, 1, clamp(safeDt * 12, 0, 1));
  en.luffyPushRemaining = 0;
  en.luffyPushVx = 0;
  en.luffyPushVy = 0;
  en.aiState = 'patrol';

  // Mobile dummy tuần tra ngang quanh homeX, dừng/đổi hướng khi chạm biên hoặc vật cản
  const halfRange = en.dummyPatrolHalfRange ?? 0;
  const patrolSpeed = en.dummyPatrolSpeed ?? 0;
  if (halfRange > 0 && patrolSpeed > 0 && en.stunTimer <= 0 && en.rootTimer <= 0) {
    const slowScale = en.slowTimer > 0 ? clamp(1 - en.slowPct, 0.25, 1) : 1;
    const dir: 1 | -1 = en.dummyPatrolDir ?? 1;
    const moveSpeed = patrolSpeed * slowScale;
    const prevX = en.x;
    const targetX = en.x + dir * moveSpeed * safeDt;
    const minX = en.homeX - halfRange;
    const maxX = en.homeX + halfRange;
    const clampedTargetX = clamp(targetX, minX, maxX);
    const probe = { x: clampedTargetX, y: en.y };
    resolveCircleObstacles(probe, en.radius, obstacles, worldWidth, worldHeight);
    const blockedByObstacle = Math.hypot(probe.x - clampedTargetX, probe.y - en.y) > 0.5;

    if (blockedByObstacle) {
      // Đứng trước vật cản và quay đầu lại
      en.x = probe.x;
      en.y = probe.y;
      en.dummyPatrolDir = dir === 1 ? -1 : 1;
      en.vx = 0;
      en.vy = 0;
    } else {
      en.x = clampedTargetX;
      en.vx = safeDt > 0 ? (en.x - prevX) / safeDt : 0;
      en.vy = 0;
      en.walkDist += Math.abs(en.x - prevX);
      en.aimAngle = dir === 1 ? 0 : Math.PI;
      if (en.x >= maxX - 0.01 && dir === 1) {
        en.dummyPatrolDir = -1;
      } else if (en.x <= minX + 0.01 && dir === -1) {
        en.dummyPatrolDir = 1;
      }
    }
  } else {
    en.vx = 0;
    en.vy = 0;
  }

  return { respawned: false };
}
