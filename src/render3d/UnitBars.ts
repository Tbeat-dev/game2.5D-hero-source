import * as THREE from 'three';
import type { ActorSnapshot, GameWorldSnapshot } from '../game/engine';
import { getBalance } from '../game/balance.config';
import { HERO_SPRITE_SCALE_CONFIG } from './heroSpriteScale';

/**
 * Toggle to fall back cleanly to legacy WorldRenderer hpBg/hpFill meshes if needed.
 * true = hide legacy bars and draw all unit bars in 1 InstancedMesh draw call.
 */
export const USE_UNIT_BARS = true;

/** Strictly above hero/enemy sprites (4), strictly below VFX/particles/projectiles (5–6). */
export const UNIT_BAR_RENDER_ORDER = 4.5;

export const MAX_UNIT_BAR_SLOTS = 64;

const QUAD_W_PX = 166;
const QUAD_H_PX = 50;

const GHOST_HOLD_SECONDS = 0.35;
const GHOST_DAMP_LAMBDA = 6.5;
const HIT_FLASH_SECONDS = 0.08;
const HEAL_SWEEP_SECONDS = 0.45;
const LEVEL_POP_SECONDS = 0.25;
const KO_FADE_SECONDS = 0.3;
const MINION_SHOW_SECONDS = 3.0;
const MAX_HP_TICKS = 20;

const TICK_STEPS = [200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000, 100000];

const KEY_PLAYER = 1;
const KEY_BOT = 2;
const KEY_CLONE_BASE = 100000;
const KEY_ENEMY_BASE = 200000;

const TEAM_SELF = 0;
const TEAM_ALLY = 1;
const TEAM_ENEMY = 2;
const TEAM_MINION = 3;

const FLAG_IS_SELF = 1;
const FLAG_HIDE_MANA = 2;
const FLAG_IS_MINION = 4;
const FLAG_SHOW_XP = 8;

/** Thanh XP chỉ hiện ở chế độ 'training' (khi actor có xp & xpToNext), dày ~2px dưới viền đáy khung vàng. */
const XP_BAR_TOP_VIEW = 171.0;
const XP_BAR_BOTTOM_VIEW = 181.25; // 10.25 viewY * (42.93 / 220) ≈ 2.0 px
const XP_BAR_COLOR_HEX = '#f5c542';
const LEVEL_UP_POP_MAX_SCALE = 1.4;
const LEVEL_UP_POP_SCALE_BONUS = LEVEL_UP_POP_MAX_SCALE - 1.0;

const ENEMY_ANCHOR_Y = 12 / 64;

const HERO_ORDER = [
  'zoro',
  'apocalypse',
  'chopper',
  'panda',
  'thor',
  'naruto',
  'kakashi',
  'doraemon',
  'luffy',
  'sasuke',
  'kurumi',
  'thanhgiong',
  'shadowblade',
] as const;

type IconMode = 'both' | 'shield' | 'swords';

const HERO_BAR_META: Record<string, { label: string; iconMode: IconMode }> = {
  zoro: { label: 'ZORO', iconMode: 'both' },
  apocalypse: { label: 'APOCALYPSE', iconMode: 'swords' },
  chopper: { label: 'CHOPPER', iconMode: 'shield' },
  panda: { label: 'PANDA', iconMode: 'both' },
  thor: { label: 'THOR', iconMode: 'shield' },
  naruto: { label: 'NARUTO', iconMode: 'swords' },
  kakashi: { label: 'KAKASHI', iconMode: 'swords' },
  doraemon: { label: 'DORAEMON', iconMode: 'shield' },
  luffy: { label: 'LUFFY', iconMode: 'both' },
  sasuke: { label: 'SASUKE', iconMode: 'swords' },
  kurumi: { label: 'KURUMI', iconMode: 'swords' },
  thanhgiong: { label: 'THẠCH SANH', iconMode: 'swords' },
  shadowblade: { label: 'SHADOWBLADE', iconMode: 'swords' },
};

function resolveHeroBarIndex(heroId: string): number {
  const idx = (HERO_ORDER as readonly string[]).indexOf(heroId);
  return idx >= 0 ? idx : 0;
}

/**
 * Single point resolving displayed hero level for the circular badge.
 * NOTE: Tam thoi dung cap vu khi (swordLevel) vi engine chua co he thong cap XP nhan vat.
 * Khi sau nay co hero level that, chi can sua ham nay.
 */
export function getDisplayLevel(actor: Pick<ActorSnapshot, 'swordLevel' | 'level'>): number {
  const raw =
    actor.level !== undefined && Number.isFinite(actor.level)
      ? actor.level
      : Number.isFinite(actor.swordLevel)
        ? actor.swordLevel
        : 1;
  return Math.max(1, Math.min(99, Math.floor(raw)));
}

/** Tỉ lệ thanh XP: cấp tối đa (xpToNext <= 0) hiển thị đầy 1.0; xp âm/NaN trả 0. */
export function computeXpRatio(xp: number, xpToNext: number): number {
  if (!Number.isFinite(xpToNext) || xpToNext <= 0) return 1;
  if (!Number.isFinite(xp) || xp <= 0) return 0;
  return THREE.MathUtils.clamp(xp / xpToNext, 0, 1);
}

/** Hệ số phóng to huy hiệu cấp khi lên cấp ở 'training': bật 1.4x -> về 1.0x (easeOut bậc 3). */
export function computeLevelUpBadgeScale(progress: number): number {
  const t = THREE.MathUtils.clamp(Number.isFinite(progress) ? progress : 1, 0, 1);
  const rem = 1 - t;
  return 1 + LEVEL_UP_POP_SCALE_BONUS * rem * rem * rem;
}

/**
 * Tiến trình hiệu ứng lên cấp ở 'training':
 * - Trạng thái nghỉ (levelUpTimer <= 0 hoặc không hợp lệ): trả 1.0 (đã hoàn tất, badgeScale = 1.0).
 * - Đang chạy (levelUpTimer > 0): trả tiến trình 0..1 tăng dần từ lúc bắt đầu (0) đến lúc kết thúc (1).
 */
export function computeTrainingLevelPop(levelUpTimer: number, vfxSeconds: number): number {
  if (
    !Number.isFinite(levelUpTimer) ||
    levelUpTimer <= 0 ||
    !Number.isFinite(vfxSeconds) ||
    vfxSeconds <= 0
  ) {
    return 1.0;
  }
  return THREE.MathUtils.clamp(1.0 - levelUpTimer / vfxSeconds, 0, 1);
}

export interface HpTickConfig {
  step: number;
  majorStep: number;
  maxTicks: number;
}

/**
 * Computes MOBA HP bar divider step.
 * Base: 200 HP thin tick, 1000 HP thick major tick (majorStep = step * 5).
 * Automatically scales step up so total segments never exceed 20.
 */
export function computeTickStep(maxHp: number, maxTicks = MAX_HP_TICKS): HpTickConfig {
  const safeMaxTicks = Math.max(1, Math.min(MAX_HP_TICKS, Math.floor(maxTicks)));
  if (!Number.isFinite(maxHp) || maxHp <= 0) {
    return { step: 200, majorStep: 1000, maxTicks: safeMaxTicks };
  }
  for (let i = 0; i < TICK_STEPS.length; i++) {
    const candidate = TICK_STEPS[i];
    if (Math.ceil(maxHp / candidate) <= safeMaxTicks) {
      return {
        step: candidate,
        majorStep: candidate * 5,
        maxTicks: safeMaxTicks,
      };
    }
  }
  const fallback = Math.ceil(maxHp / safeMaxTicks);
  return { step: fallback, majorStep: fallback * 5, maxTicks: safeMaxTicks };
}

/**
 * Keeps bar sizes fixed in screen-space pixels at normal/close zoom,
 * allowing only a gentle shrink of up to 15% when zoomed far out.
 */
export function computeZoomBarScale(zoomScale: number): number {
  if (!Number.isFinite(zoomScale) || zoomScale <= 1.0) return 1.0;
  if (zoomScale >= 1.65) return 0.85;
  const t = THREE.MathUtils.clamp((zoomScale - 1.0) / 0.65, 0, 1);
  return 1.0 - t * 0.15;
}

/** Resolves 3D enemy sprite height matching WorldRenderer.ts:2091. */
export function getEnemySpriteHeight(kind: string): number {
  if (kind === 'slime') return 2.65;
  if (kind === 'dummy') return 3.65;
  return 3.45;
}

export interface UnitBarTracker {
  active: boolean;
  key: number;
  entityId: number;
  seenStamp: number;
  hp: number;
  maxHp: number;
  hpRatio: number;
  ghostRatio: number;
  ghostHoldTimer: number;
  hitFlashTimer: number;
  healAlpha: number;
  healStartRatio: number;
  healEndRatio: number;
  level: number;
  levelPopTimer: number;
  wasKO: boolean;
  koFadeTimer: number;
  minionShowTimer: number;
  alpha: number;
}

function createTracker(): UnitBarTracker {
  return {
    active: false,
    key: 0,
    entityId: -1,
    seenStamp: -1,
    hp: 0,
    maxHp: 1,
    hpRatio: 1,
    ghostRatio: 1,
    ghostHoldTimer: 0,
    hitFlashTimer: 0,
    healAlpha: 0,
    healStartRatio: 0,
    healEndRatio: 0,
    level: 1,
    levelPopTimer: 0,
    wasKO: false,
    koFadeTimer: 0,
    minionShowTimer: 0,
    alpha: 0,
  };
}

export interface TrackerStepInput {
  entityId: number;
  hp: number;
  maxHp: number;
  level: number;
  isKO: boolean;
  isMinionAutoHide: boolean;
  dt: number;
}

/**
 * Pure per-unit animation state stepper (zero allocations, unit-testable in Node).
 */
export function stepUnitBarTracker(
  tr: UnitBarTracker,
  input: TrackerStepInput
): void {
  const safeMaxHp = Math.max(1, input.maxHp);
  const clampedHp = THREE.MathUtils.clamp(input.hp, 0, safeMaxHp);
  const newRatio = clampedHp / safeMaxHp;
  const dt = Math.max(0, Math.min(0.1, input.dt));

  const freshInit = !tr.active || tr.entityId !== input.entityId;
  const respawned = !freshInit && tr.wasKO && !input.isKO;

  if (freshInit || respawned) {
    tr.active = true;
    tr.entityId = input.entityId;
    tr.hp = clampedHp;
    tr.maxHp = safeMaxHp;
    tr.hpRatio = newRatio;
    tr.ghostRatio = newRatio;
    tr.ghostHoldTimer = 0;
    tr.hitFlashTimer = 0;
    tr.healAlpha = 0;
    tr.healStartRatio = 0;
    tr.healEndRatio = 0;
    tr.level = input.level;
    tr.levelPopTimer = 0;
    tr.wasKO = input.isKO;
    tr.koFadeTimer = input.isKO ? 0 : KO_FADE_SECONDS;
    tr.minionShowTimer = input.isMinionAutoHide && clampedHp < safeMaxHp ? MINION_SHOW_SECONDS : 0;
    tr.alpha = input.isKO ? 0 : input.isMinionAutoHide && clampedHp >= safeMaxHp ? 0 : 1;
    return;
  }

  // Max HP changed (e.g. hero switch / buff): rescale ghost conservatively
  if (safeMaxHp !== tr.maxHp) {
    tr.maxHp = safeMaxHp;
    tr.ghostRatio = Math.max(tr.ghostRatio, newRatio);
  }

  const prevRatio = tr.hpRatio;
  const tookDamage = clampedHp < tr.hp - 0.01;
  const healed = clampedHp > tr.hp + 0.01 && !input.isKO;

  tr.hp = clampedHp;
  tr.hpRatio = newRatio;

  if (tookDamage) {
    if (tr.ghostRatio < prevRatio) tr.ghostRatio = prevRatio;
    tr.ghostHoldTimer = GHOST_HOLD_SECONDS;
    tr.hitFlashTimer = HIT_FLASH_SECONDS;
    if (input.isMinionAutoHide) {
      tr.minionShowTimer = MINION_SHOW_SECONDS;
    }
  } else if (healed) {
    tr.healStartRatio = Math.min(prevRatio, newRatio);
    tr.healEndRatio = Math.max(prevRatio, newRatio);
    tr.healAlpha = 1.0;
    if (tr.ghostRatio < newRatio) tr.ghostRatio = newRatio;
  }

  // Ghost bar decay after hold period
  if (tr.ghostRatio > tr.hpRatio) {
    if (tookDamage) {
      // Keep full hold period starting on the impact frame
    } else if (tr.ghostHoldTimer > 0) {
      tr.ghostHoldTimer = Math.max(0, tr.ghostHoldTimer - dt);
    } else {
      tr.ghostRatio = THREE.MathUtils.damp(tr.ghostRatio, tr.hpRatio, GHOST_DAMP_LAMBDA, dt);
      if (tr.ghostRatio - tr.hpRatio < 0.002) {
        tr.ghostRatio = tr.hpRatio;
      }
    }
  } else {
    tr.ghostRatio = tr.hpRatio;
    tr.ghostHoldTimer = 0;
  }

  if (!tookDamage && tr.hitFlashTimer > 0) {
    tr.hitFlashTimer = Math.max(0, tr.hitFlashTimer - dt);
  }

  if (!healed && tr.healAlpha > 0) {
    tr.healAlpha = Math.max(0, tr.healAlpha - dt / HEAL_SWEEP_SECONDS);
  }

  // Level-up pop (0.25s)
  const leveledUp = input.level > tr.level;
  if (leveledUp) {
    tr.levelPopTimer = LEVEL_POP_SECONDS;
  }
  tr.level = input.level;
  if (!leveledUp && tr.levelPopTimer > 0) {
    tr.levelPopTimer = Math.max(0, tr.levelPopTimer - dt);
  }

  // KO fade (0.3s)
  if (input.isKO) {
    if (!tr.wasKO) {
      tr.koFadeTimer = KO_FADE_SECONDS;
    } else {
      tr.koFadeTimer = Math.max(0, tr.koFadeTimer - dt);
    }
    tr.wasKO = true;
    tr.alpha = THREE.MathUtils.clamp(tr.koFadeTimer / KO_FADE_SECONDS, 0, 1);
    return;
  }

  tr.wasKO = false;
  tr.koFadeTimer = KO_FADE_SECONDS;

  if (input.isMinionAutoHide) {
    if (clampedHp < safeMaxHp) {
      tr.minionShowTimer = MINION_SHOW_SECONDS;
    } else if (tr.minionShowTimer > 0) {
      tr.minionShowTimer = Math.max(0, tr.minionShowTimer - dt);
    }
    tr.alpha = tr.minionShowTimer > 0 ? 1 : 0;
  } else {
    tr.alpha = 1;
  }
}

function makeGoldDiagGrad(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, '#fff0b0');
  g.addColorStop(0.22, '#e3b24e');
  g.addColorStop(0.52, '#9c6a1f');
  g.addColorStop(0.78, '#f7d97d');
  g.addColorStop(1.0, '#4c3109');
  return g;
}

function makeGoldVertGrad(ctx: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0.0, '#fff4c4');
  g.addColorStop(0.32, '#dbae52');
  g.addColorStop(0.68, '#7c5419');
  g.addColorStop(1.0, '#c99c45');
  return g;
}

function makeWingGoldGrad(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, '#fff6cc');
  g.addColorStop(0.38, '#e4b959');
  g.addColorStop(0.75, '#9b6e24');
  g.addColorStop(1.0, '#54360d');
  return g;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>
) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

/**
 * Bakes 4-row ornate winged-gold healthbar frame atlas (820x880, NoColorSpace sRGB exact):
 *   Row 0: Self/Emerald Back  (wisps + outer gold chassis + dark steel recess)
 *   Row 1: Self/Emerald Front (rim stroke + winged medallion orb + cracked glow + wings + studs)
 *   Row 2: Enemy/Crimson Back
 *   Row 3: Enemy/Crimson Front
 */
function createOrnateFrameAtlasTexture(): THREE.CanvasTexture {
  const W = 820;
  const H = 220;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H * 4;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const palettes = [
    {
      wisp: ['#17883f', '#3ee470', '#98f966', '#bcff78'],
      orb: ['#5fffb2', '#118753', '#063e28', '#021f15'],
      gem: ['#b8ffdc', '#10b981', '#044e35'],
      crack: '#9dffc9',
      accent: '#38f5ff',
    },
    {
      wisp: ['#7f1d1d', '#dc2626', '#f43f5e', '#fda4af'],
      orb: ['#fca5a5', '#991b1b', '#450a0a', '#1c0404'],
      gem: ['#fecdd3', '#e11d48', '#4c0519'],
      crack: '#fda4af',
      accent: '#ff6b7a',
    },
  ];

  for (let p = 0; p < 2; p++) {
    const pal = palettes[p];

    // --- BACK ROW ---
    ctx.save();
    ctx.translate(0, p * 2 * H);

    // Subtle energy wisps above HP track & below mana track
    ctx.save();
    ctx.shadowColor = pal.wisp[1];
    ctx.shadowBlur = 12;
    const wispGrad = ctx.createLinearGradient(235, 0, 742, 0);
    wispGrad.addColorStop(0.0, pal.wisp[0]);
    wispGrad.addColorStop(0.48, pal.wisp[1]);
    wispGrad.addColorStop(0.85, pal.wisp[2]);
    wispGrad.addColorStop(1.0, pal.wisp[3]);
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = wispGrad;
    ctx.fill(
      new Path2D(
        'M235 84 C310 71, 390 88, 470 76 C545 66, 635 80, 742 75 C700 84, 610 85, 520 82 C430 88, 320 82, 235 84 Z'
      )
    );
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = pal.wisp[2];
    ctx.fill(
      new Path2D('M510 80 C585 68, 665 65, 756 80 C705 88, 620 86, 510 80 Z')
    );
    ctx.restore();

    // Outer gold chassis with drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    drawPolygon(ctx, [
      [186, 75],
      [756, 75],
      [718, 140],
      [690, 170],
      [176, 170],
    ]);
    ctx.fillStyle = makeGoldDiagGrad(ctx, 186, 75, 756, 170);
    ctx.fill();
    ctx.strokeStyle = '#3d270a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Inner dark steel bed
    const steelGrad = ctx.createLinearGradient(0, 82, 0, 164);
    steelGrad.addColorStop(0.0, '#1d262e');
    steelGrad.addColorStop(0.55, '#121a21');
    steelGrad.addColorStop(1.0, '#0b1116');
    drawPolygon(ctx, [
      [196, 82],
      [742, 82],
      [710, 136],
      [683, 162],
      [184, 162],
    ]);
    ctx.fillStyle = steelGrad;
    ctx.fill();

    // Right gold bevel wedge beside mana bar
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = makeGoldDiagGrad(ctx, 672, 141, 706, 162);
    ctx.fill(new Path2D('M686 141 L706 141 L684 162 L672 162 Z'));
    ctx.restore();

    // Bottom glowing accent notch
    ctx.save();
    ctx.shadowColor = pal.accent;
    ctx.shadowBlur = 10;
    drawPolygon(ctx, [
      [295, 161],
      [326, 161],
      [321, 168],
      [290, 168],
    ]);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // --- FRONT ROW ---
    ctx.save();
    ctx.translate(0, (p * 2 + 1) * H);

    // Thin gold inner rim stroke around skewed HP bar
    drawPolygon(ctx, [
      [212, 86],
      [734, 86],
      [708, 132],
      [192, 132],
    ]);
    ctx.strokeStyle = 'rgba(255, 240, 176, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Thin subtle rim around mana bar
    drawPolygon(ctx, [
      [196, 141],
      [686, 141],
      [676, 158],
      [186, 158],
    ]);
    ctx.strokeStyle = 'rgba(255, 240, 176, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Ornate Winged Level Medallion centered at (132, 112)
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.arc(132, 112, 74, 0, Math.PI * 2);
    ctx.fillStyle = makeGoldDiagGrad(ctx, 58, 38, 206, 186);
    ctx.fill();
    ctx.strokeStyle = '#3d270a';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(132, 112, 65, 0, Math.PI * 2);
    ctx.fillStyle = '#17242b';
    ctx.fill();
    ctx.strokeStyle = '#664413';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(132, 112, 60, 0, Math.PI * 2);
    ctx.fillStyle = makeGoldVertGrad(ctx, 52, 172);
    ctx.fill();

    // Inner glowing arcane orb
    ctx.save();
    ctx.beginPath();
    ctx.arc(132, 112, 56, 0, Math.PI * 2);
    ctx.clip();

    const orbGrad = ctx.createRadialGradient(123, 92, 4, 132, 112, 60);
    orbGrad.addColorStop(0.0, pal.orb[0]);
    orbGrad.addColorStop(0.4, pal.orb[1]);
    orbGrad.addColorStop(0.78, pal.orb[2]);
    orbGrad.addColorStop(1.0, pal.orb[3]);
    ctx.fillStyle = orbGrad;
    ctx.fillRect(72, 52, 120, 120);

    // Glowing arcane cracks
    ctx.strokeStyle = pal.crack;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M98 78 L112 96 L106 118 L120 132 L114 156'));
    ctx.stroke(new Path2D('M112 96 L132 104 L148 92 L168 82'));
    ctx.stroke(new Path2D('M132 104 L152 126 L166 138'));
    ctx.stroke(new Path2D('M106 118 L86 124'));
    ctx.stroke(new Path2D('M120 132 L144 146 L156 164'));

    // Gloss highlight ellipse
    ctx.save();
    ctx.translate(114, 88);
    ctx.rotate((-24 * Math.PI) / 180);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // Sculpted Left & Right Gold Wings
    const drawWing = (flip: boolean) => {
      ctx.save();
      if (flip) {
        ctx.translate(264, 0);
        ctx.scale(-1, 1);
      }
      ctx.shadowColor = 'rgba(255, 224, 120, 0.55)';
      ctx.shadowBlur = 7;
      ctx.fillStyle = makeWingGoldGrad(ctx, 74, 78, 120, 148);
      ctx.strokeStyle = '#4f330b';
      ctx.lineWidth = 2;
      const wingOuter = new Path2D(
        'M120 148 C100 134, 80 112, 74 78 C88 86, 102 98, 108 112 C96 104, 86 96, 80 88 C90 116, 102 132, 120 148 Z'
      );
      ctx.fill(wingOuter);
      ctx.stroke(wingOuter);
      ctx.fillStyle = makeGoldDiagGrad(ctx, 82, 88, 117, 140);
      const wingInner = new Path2D(
        'M117 140 C98 128, 86 110, 82 88 C94 98, 104 110, 111 124 C100 116, 94 110, 90 104 C98 122, 106 132, 117 140 Z'
      );
      ctx.fill(wingInner);
      ctx.stroke(wingInner);
      ctx.restore();
    };
    drawWing(false);
    drawWing(true);

    // 4 Diamond Corner Studs + Top Gem
    const drawStud = (cx: number, cy: number, r: number, isTopGem: boolean) => {
      ctx.save();
      ctx.translate(cx, cy);
      if (isTopGem) {
        ctx.shadowColor = pal.gem[1];
        ctx.shadowBlur = 10;
      }
      drawPolygon(ctx, [
        [0, -r],
        [r * 0.9, 0],
        [0, r],
        [-r * 0.9, 0],
      ]);
      ctx.fillStyle = makeGoldDiagGrad(ctx, -r, -r, r, r);
      ctx.fill();
      ctx.strokeStyle = '#3d270a';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const ir = r * 0.62;
      drawPolygon(ctx, [
        [0, -ir],
        [ir * 0.85, 0],
        [0, ir],
        [-ir * 0.85, 0],
      ]);
      if (isTopGem) {
        const gemG = ctx.createLinearGradient(-ir, -ir, ir, ir);
        gemG.addColorStop(0.0, pal.gem[0]);
        gemG.addColorStop(0.45, pal.gem[1]);
        gemG.addColorStop(1.0, pal.gem[2]);
        ctx.fillStyle = gemG;
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#ffffff';
        drawPolygon(ctx, [
          [0, -ir],
          [ir * 0.42, 0],
          [0, 0],
          [-ir * 0.42, 0],
        ]);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fff7d1';
        ctx.fill();
      }
      ctx.restore();
    };
    drawStud(132, 37, 18, true);
    drawStud(132, 187, 15, false);
    drawStud(58, 112, 15, false);
    drawStud(206, 112, 15, false);

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bakes per-hero auto-sized ornate nameplate + role badge icons (820 x 640, 10 rows of 64px).
 * Each row corresponds to viewY ∈ [30, 94] of the 820x220 ornate bar layout.
 */
function createHeroNameAtlasTexture(): THREE.CanvasTexture {
  const W = 820;
  const ROW_H = 64;
  const Y_OFFSET = 30;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = ROW_H * HERO_ORDER.length;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < HERO_ORDER.length; i++) {
    const heroId = HERO_ORDER[i];
    const meta = HERO_BAR_META[heroId] ?? { label: heroId.toUpperCase(), iconMode: 'both' as IconMode };
    const name = meta.label;

    ctx.save();
    ctx.translate(0, i * ROW_H - Y_OFFSET);

    ctx.font = '900 28px "Montserrat", "Be Vietnam Pro", system-ui, sans-serif';
    const rawW = ctx.measureText(name).width;
    const slotW = Math.max(150, Math.min(350, rawW + 58));
    const baseLeft = 196;
    const rightTopX = baseLeft + slotW;
    const rightBotX = rightTopX + 24;
    const centerX = (baseLeft + 10 + rightTopX) * 0.5;

    // Nameplate outer gold border
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    drawPolygon(ctx, [
      [baseLeft, 40],
      [rightTopX, 40],
      [rightBotX, 84],
      [188, 84],
    ]);
    const borderG = ctx.createLinearGradient(baseLeft, 0, rightBotX, 0);
    borderG.addColorStop(0.0, '#f7d87a');
    borderG.addColorStop(0.5, '#b5832c');
    borderG.addColorStop(1.0, '#6b4712');
    ctx.fillStyle = borderG;
    ctx.fill();
    ctx.strokeStyle = '#3d270a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Inner dark steel nameplate fill
    const steelG = ctx.createLinearGradient(0, 44, 0, 81);
    steelG.addColorStop(0.0, '#222d37');
    steelG.addColorStop(0.55, '#121a21');
    steelG.addColorStop(1.0, '#0a1016');
    drawPolygon(ctx, [
      [baseLeft + 5, 45],
      [rightTopX - 3, 45],
      [rightBotX - 7, 81],
      [194, 81],
    ]);
    ctx.fillStyle = steelG;
    ctx.fill();

    // Top metallic rim highlight
    ctx.strokeStyle = 'rgba(255,240,176,0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(baseLeft + 10, 47);
    ctx.lineTo(rightTopX - 6, 47);
    ctx.stroke();

    // Embossed gold hero name
    const textG = ctx.createLinearGradient(0, 48, 0, 78);
    textG.addColorStop(0.0, '#ffffff');
    textG.addColorStop(0.42, '#fff0b0');
    textG.addColorStop(0.84, '#e3b24e');
    textG.addColorStop(1.0, '#9c6a1f');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#070d14';
    ctx.lineWidth = 5;
    ctx.strokeText(name, centerX, 64);
    ctx.fillStyle = textG;
    ctx.fillText(name, centerX, 64);

    // Role Badge Icons right after nameplate
    const iconX = rightBotX + 12;
    ctx.save();
    ctx.translate(iconX, 46);
    ctx.shadowColor = 'rgba(255, 224, 120, 0.5)';
    ctx.shadowBlur = 6;

    const drawShield = (ox: number) => {
      ctx.save();
      ctx.translate(ox, 0);
      ctx.scale(1.32, 1.32);
      const shield = new Path2D('M12 2 L22 5.8 V12.6 C22 18.2 17.5 22.8 12 25 C6.5 22.8 2 18.2 2 12.6 V5.8 Z');
      ctx.fillStyle = makeGoldVertGrad(ctx, 2, 25);
      ctx.fill(shield);
      ctx.strokeStyle = '#4a300d';
      ctx.lineWidth = 1.6;
      ctx.stroke(shield);
      ctx.restore();
    };

    const drawSwords = (ox: number) => {
      ctx.save();
      ctx.translate(ox, 1);
      ctx.scale(1.32, 1.32);
      const s1 = new Path2D('M2 20 L18 4 L21 2 L19 5 L3 21 Z');
      const s2 = new Path2D('M20 20 L4 4 L1 2 L3 5 L19 21 Z');
      ctx.fillStyle = makeGoldDiagGrad(ctx, 0, 2, 22, 22);
      ctx.strokeStyle = '#4a300d';
      ctx.lineWidth = 1.2;
      ctx.fill(s1);
      ctx.stroke(s1);
      ctx.fill(s2);
      ctx.stroke(s2);
      ctx.strokeStyle = '#fff0b0';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1, 15.5);
      ctx.lineTo(7.5, 22);
      ctx.moveTo(21, 15.5);
      ctx.lineTo(14.5, 22);
      ctx.stroke();
      ctx.restore();
    };

    if (meta.iconMode === 'both') {
      drawShield(0);
      drawSwords(38);
    } else if (meta.iconMode === 'shield') {
      drawShield(0);
    } else {
      drawSwords(0);
    }
    ctx.restore();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createDigitAtlasTexture(): THREE.CanvasTexture {
  const cell = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cell * 10;
  canvas.height = cell;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '900 50px "Cinzel", "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  for (let d = 0; d < 10; d++) {
    const cx = d * cell + cell * 0.5;
    const cy = cell * 0.53;
    const ch = String(d);
    const g = ctx.createLinearGradient(0, cell * 0.14, 0, cell * 0.88);
    g.addColorStop(0.0, '#ffffff');
    g.addColorStop(0.38, '#fff0b0');
    g.addColorStop(0.82, '#e3b24e');
    g.addColorStop(1.0, '#9c6a1f');
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#3e2607';
    ctx.strokeText(ch, cx, cy);
    ctx.fillStyle = g;
    ctx.fillText(ch, cx, cy);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aAnchor;
  attribute vec4 aBarData;
  attribute vec4 aMeta;
  attribute vec4 aAnim;
  attribute vec4 aExtra;
  attribute float aHeroIdx;
  attribute float aXpRatio;

  uniform vec2 uViewport;
  uniform float uScale;

  varying vec2 vPx;
  varying vec4 vBarData;
  varying vec4 vMeta;
  varying vec4 vAnim;
  varying vec4 vExtra;
  varying float vHeroIdx;
  varying float vXpRatio;

  void main() {
    vBarData = aBarData;
    vMeta = aMeta;
    vAnim = aAnim;
    vExtra = aExtra;
    vHeroIdx = aHeroIdx;
    vXpRatio = aXpRatio;

    vec4 clip = projectionMatrix * viewMatrix * vec4(aAnchor, 1.0);
    if (aExtra.x <= 0.001 || clip.w <= 0.001) {
      vPx = vec2(0.0);
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vec2 localPx = vec2(
      position.x * ${QUAD_W_PX.toFixed(1)},
      (position.y + 0.5) * ${QUAD_H_PX.toFixed(1)}
    );
    vPx = localPx;

    vec2 safeVp = max(uViewport, vec2(1.0));
    vec2 ndcOffset = (localPx / safeVp) * 2.0 * uScale * clip.w;
    gl_Position = vec4(clip.xy + ndcOffset, clip.z, clip.w);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uDigitAtlas;
  uniform sampler2D uFrameAtlas;
  uniform sampler2D uNameAtlas;
  uniform float uTime;

  varying vec2 vPx;
  varying vec4 vBarData;
  varying vec4 vMeta;
  varying vec4 vAnim;
  varying vec4 vExtra;
  varying float vHeroIdx;
  varying float vXpRatio;

  const vec3 COL_BORDER = vec3(0.027, 0.051, 0.086);   // #070d16
  const vec3 COL_BG = vec3(0.035, 0.075, 0.102);       // #09131a
  const vec3 COL_ALLY = vec3(0.212, 0.639, 1.000);     // #36a3ff
  const vec3 COL_ENEMY = vec3(1.000, 0.302, 0.369);    // #ff4d5e
  const vec3 COL_MINION = vec3(0.961, 0.655, 0.259);   // #f5a742
  const vec3 COL_SHIELD = vec3(1.000, 0.953, 0.690);   // #fff3b0
  const vec3 COL_GHOST = vec3(0.996, 0.941, 0.541);    // #fef08a
  const vec3 COL_HEAL = vec3(0.525, 1.000, 0.678);     // #86ffad
  const vec3 COL_GOLD = vec3(0.961, 0.773, 0.259);     // #f5c542
  const vec3 COL_LOW_PULSE = vec3(1.000, 0.149, 0.239);

  float hasFlag(float mask, float bitVal) {
    return step(0.5, mod(floor(mask / bitVal + 0.001), 2.0));
  }

  vec3 getMinionTeamColor(float team) {
    if (team < 1.5) return COL_ALLY;
    if (team < 2.5) return COL_ENEMY;
    return COL_MINION;
  }

  vec3 getHeroHpGrad(float team, float u) {
    if (team < 0.5) {
      // Classic emerald -> neon lime (#17883f -> #3ee470 -> #98f966 -> #bcff78)
      vec3 c0 = vec3(0.090, 0.533, 0.247);
      vec3 c1 = vec3(0.243, 0.894, 0.439);
      vec3 c2 = vec3(0.596, 0.976, 0.400);
      vec3 c3 = vec3(0.737, 1.000, 0.471);
      if (u < 0.48) return mix(c0, c1, u / 0.48);
      if (u < 0.85) return mix(c1, c2, (u - 0.48) / 0.37);
      return mix(c2, c3, (u - 0.85) / 0.15);
    }
    // Crimson ruby enemy gradient
    vec3 e0 = vec3(0.498, 0.114, 0.114);
    vec3 e1 = vec3(0.863, 0.149, 0.149);
    vec3 e2 = vec3(0.957, 0.247, 0.369);
    vec3 e3 = vec3(0.992, 0.643, 0.686);
    if (u < 0.48) return mix(e0, e1, u / 0.48);
    if (u < 0.85) return mix(e1, e2, (u - 0.48) / 0.37);
    return mix(e2, e3, (u - 0.85) / 0.15);
  }

  vec4 alphaOver(vec4 dst, vec4 src) {
    float a = src.a + dst.a * (1.0 - src.a);
    if (a <= 0.0001) return vec4(0.0);
    vec3 rgb = (src.rgb * src.a + dst.rgb * dst.a * (1.0 - src.a)) / a;
    return vec4(rgb, a);
  }

  vec4 sampleFrameRow(float rowIdx, float u, float vTopDown) {
    if (u < 0.0 || u > 1.0 || vTopDown < 0.0 || vTopDown > 1.0) return vec4(0.0);
    float vc = clamp(vTopDown, 0.008, 0.992);
    float atlasV = 1.0 - (rowIdx + vc) * 0.25;
    return texture2D(uFrameAtlas, vec2(u, atlasV));
  }

  vec4 sampleNameRow(float heroIdx, float u, float viewY) {
    if (u < 0.0 || u > 1.0 || viewY < 30.0 || viewY > 94.0) return vec4(0.0);
    float localV = clamp((viewY - 30.0) / 64.0, 0.02, 0.98);
    float atlasV = 1.0 - (heroIdx + localV) / ${HERO_ORDER.length.toFixed(1)};
    return texture2D(uNameAtlas, vec2(u, atlasV));
  }

  vec4 sampleDigitCell(float digit, vec2 localUv) {
    if (localUv.x < 0.0 || localUv.x > 1.0 || localUv.y < 0.0 || localUv.y > 1.0) {
      return vec4(0.0);
    }
    vec2 atlasUv = vec2((digit + localUv.x) * 0.1, localUv.y);
    return texture2D(uDigitAtlas, atlasUv);
  }

  void renderMinionBar(
    float unitAlpha,
    float hpRatio,
    float ghostRatio,
    float team,
    float maxHp,
    float hitFlash,
    float healAlpha,
    float healStart,
    float healEnd,
    float tickStep,
    float majorStep
  ) {
    float barW = 42.0;
    float halfW = barW * 0.5;
    float hpH = 5.5;
    float outerBottom = 6.0;
    float hpBottom = outerBottom + 1.0;
    float hpTop = hpBottom + hpH;
    float outerTop = hpTop + 1.0;

    vec4 outCol = vec4(0.0);
    if (vPx.x >= -halfW - 1.0 && vPx.x <= halfW + 1.0 && vPx.y >= outerBottom && vPx.y <= outerTop) {
      outCol = vec4(COL_BORDER, 1.0);
    }
    if (vPx.x >= -halfW && vPx.x <= halfW && vPx.y >= hpBottom && vPx.y <= hpTop) {
      float u = clamp((vPx.x + halfW) / barW, 0.0, 1.0);
      float v = clamp((vPx.y - hpBottom) / hpH, 0.0, 1.0);
      vec3 c = COL_BG;
      float a = 0.9;
      if (u <= ghostRatio && u > hpRatio) {
        c = COL_GHOST;
        a = 0.92;
      }
      if (u <= hpRatio) {
        c = getMinionTeamColor(team) * mix(0.86, 1.08, v);
        a = 1.0;
      }
      if (healAlpha > 0.001 && u >= healStart && u <= healEnd) {
        c = mix(c, COL_HEAL, healAlpha * 0.9);
      }
      if (maxHp > tickStep + 0.5 && (barW / maxHp) * tickStep >= 5.0) {
        float hpAtPx = u * maxHp;
        float pxPerHp = barW / maxHp;
        if (hpAtPx > tickStep * 0.25 && hpAtPx < maxHp - tickStep * 0.25) {
          float majIdx = hpAtPx / majorStep;
          float distMajPx = abs(majIdx - floor(majIdx + 0.5)) * majorStep * pxPerHp;
          float tickIdx = hpAtPx / tickStep;
          float distTickPx = abs(tickIdx - floor(tickIdx + 0.5)) * tickStep * pxPerHp;
          if (distMajPx < 0.9) c = mix(c, COL_BORDER, 0.78);
          else if (distTickPx < 0.5) c = mix(c, COL_BORDER, 0.58);
        }
      }
      if (hitFlash > 0.001) {
        c = mix(c, vec3(1.0), hitFlash * 0.92);
      }
      outCol = vec4(c, a);
    }
    if (outCol.a <= 0.004) discard;
    gl_FragColor = vec4(outCol.rgb, outCol.a * unitAlpha);
  }

  void main() {
    float unitAlpha = vExtra.x;
    if (unitAlpha <= 0.001) discard;

    float hpRatio = clamp(vBarData.x, 0.0, 1.0);
    float ghostRatio = clamp(vBarData.y, 0.0, 1.0);
    float mpRatio = clamp(vBarData.z, 0.0, 1.0);
    float shieldRatio = max(0.0, vBarData.w);

    float lvlFloat = clamp(floor(vMeta.x + 0.5), 1.0, 99.0);
    float team = vMeta.y;
    float flags = vMeta.z;
    float maxHp = max(1.0, vMeta.w);

    float hideMana = hasFlag(flags, 2.0);
    float isMinion = hasFlag(flags, 4.0);
    float showXp = hasFlag(flags, 8.0);

    float hitFlash = clamp(vAnim.x, 0.0, 1.0);
    float healAlpha = clamp(vAnim.y, 0.0, 1.0);
    float healStart = clamp(vAnim.z, 0.0, 1.0);
    float levelPop = clamp(vAnim.w, 0.0, 1.0);
    float healEnd = clamp(vExtra.w, 0.0, 1.0);

    float tickStep = max(1.0, vExtra.y);
    float majorStep = max(tickStep, vExtra.z);

    if (isMinion > 0.5) {
      renderMinionBar(unitAlpha, hpRatio, ghostRatio, team, maxHp, hitFlash, healAlpha, healStart, healEnd, tickStep, majorStep);
      return;
    }

    // Ornate Winged-Gold Hero Overhead Bar (mapped 1:1 to UI/thanh_hp.html 820x220 layout)
    float frameW = 160.0;
    float frameH = 42.93; // 160 * (220 / 820)
    float uFrame = (vPx.x + frameW * 0.5) / frameW;
    float vTopDown = 1.0 - (vPx.y - 4.0) / frameH;
    float viewX = uFrame * 820.0;
    float viewY = vTopDown * 220.0;

    bool isEnemyPalette = team >= 1.5;
    float backRow = isEnemyPalette ? 2.0 : 0.0;
    float frontRow = isEnemyPalette ? 3.0 : 1.0;

    // 1) Back Layer (wisps + gold outer chassis + dark steel recess)
    vec4 outCol = sampleFrameRow(backRow, uFrame, vTopDown);

    // 2) Live Skewed HP Fill inside polygon (212,86)-(734,86)-(708,132)-(192,132)
    if (viewY >= 86.0 && viewY <= 132.0) {
      float sy = clamp((viewY - 86.0) / 46.0, 0.0, 1.0);
      float hpLeft = mix(212.0, 192.0, sy);
      float hpRight = mix(734.0, 708.0, sy);
      if (viewX >= hpLeft && viewX <= hpRight) {
        float u = clamp((viewX - hpLeft) / (hpRight - hpLeft), 0.0, 1.0);
        vec3 c = vec3(0.035, 0.075, 0.102);
        float a = 0.96;

        // Damage ghost trail (#fef08a)
        if (u <= ghostRatio && u > hpRatio) {
          c = COL_GHOST;
          a = 0.9;
        }

        // Main gradient HP fill
        if (u <= hpRatio) {
          c = getHeroHpGrad(team, u);
          if (hpRatio < 0.30 && hpRatio > 0.0) {
            float pulse = 0.5 + 0.5 * sin(uTime * 7.8539816);
            c = mix(c, COL_LOW_PULSE, pulse * 0.48);
          }
          a = 1.0;
        }

        // Glossy glass sheen highlight (top half bright, bottom lip slightly shaded)
        float sheen = sy < 0.42
          ? mix(0.46, 0.10, sy / 0.42)
          : -mix(0.04, 0.28, (sy - 0.42) / 0.58);
        c = sheen >= 0.0 ? mix(c, vec3(1.0), sheen) : c * (1.0 + sheen);

        // Heal sweep flash
        if (healAlpha > 0.001 && u >= healStart && u <= healEnd) {
          c = mix(c, COL_HEAL, healAlpha * 0.88);
          a = 1.0;
        }

        // Golden shield overlay
        if (shieldRatio > 0.001) {
          float shStart = (hpRatio + shieldRatio <= 1.0)
            ? hpRatio
            : max(0.0, 1.0 - shieldRatio);
          float shEnd = min(1.0, shStart + shieldRatio);
          if (u >= shStart && u <= shEnd) {
            c = mix(c, COL_SHIELD, 0.94);
            a = 1.0;
          }
        }

        // Skewed diagonal segment dividers matching UI/thanh_hp.html
        float segCount = maxHp <= 150.0 ? 5.0 : (maxHp <= 250.0 ? 6.0 : (maxHp <= 500.0 ? 7.0 : 8.0));
        float segPos = u * segCount;
        float distSeg = abs(segPos - floor(segPos + 0.5));
        if (u > 0.03 && u < 0.97) {
          float pxDist = distSeg * (hpRight - hpLeft) / segCount;
          if (pxDist < 2.2) {
            c = mix(c, vec3(0.027, 0.078, 0.055), 0.85);
          } else if (pxDist < 4.0 && segPos > floor(segPos + 0.5)) {
            c = mix(c, vec3(1.0), 0.22);
          }
        }

        // Hit flash white
        if (hitFlash > 0.001) {
          c = mix(c, vec3(1.0), hitFlash * 0.9);
          a = 1.0;
        }

        outCol = alphaOver(outCol, vec4(c, a));
      }
    }

    // 3) Live Skewed Mana Bar with animated plasma wave (self only)
    if (viewY >= 141.0 && viewY <= 158.0) {
      float my = clamp((viewY - 141.0) / 17.0, 0.0, 1.0);
      float mpLeft = mix(196.0, 186.0, my);
      float mpRight = mix(686.0, 676.0, my);
      if (viewX >= mpLeft && viewX <= mpRight) {
        float u = clamp((viewX - mpLeft) / (mpRight - mpLeft), 0.0, 1.0);
        vec3 mc = vec3(0.027, 0.075, 0.102);
        if (hideMana < 0.5 && u <= mpRatio) {
          vec3 m0 = vec3(0.024, 0.463, 0.612); // #06769c
          vec3 m1 = vec3(0.133, 0.835, 0.969); // #22d5f7
          vec3 m2 = vec3(0.678, 0.965, 1.000); // #adf6ff
          mc = u < 0.5 ? mix(m0, m1, u * 2.0) : mix(m1, m2, (u - 0.5) * 2.0);
          // Flowing plasma highlight wave
          float wavePos = fract(uTime * 0.36) * 1.6 - 0.3;
          float wave = smoothstep(0.22, 0.0, abs(u - wavePos));
          mc = mix(mc, vec3(1.0), wave * 0.55);
          // Top crisp rim line
          if (my < 0.24) mc = mix(mc, vec3(0.88, 0.98, 1.0), 0.6);
        }
        outCol = alphaOver(outCol, vec4(mc, 0.96));
      }
    }

    // 3b) Training XP Bar (2px gold #f5c542 directly beneath chassis bottom lip, self only)
    if (showXp > 0.5 && viewY >= ${(XP_BAR_TOP_VIEW - 1.5).toFixed(2)} && viewY <= ${(XP_BAR_BOTTOM_VIEW + 1.5).toFixed(2)}) {
      float xy = clamp((viewY - ${XP_BAR_TOP_VIEW.toFixed(2)}) / ${(XP_BAR_BOTTOM_VIEW - XP_BAR_TOP_VIEW).toFixed(2)}, 0.0, 1.0);
      float xpLeft = mix(186.0, 181.0, xy);
      float xpRight = mix(680.0, 675.0, xy);
      if (viewX >= xpLeft - 2.0 && viewX <= xpRight + 2.0) {
        bool insideXp =
          viewY >= ${XP_BAR_TOP_VIEW.toFixed(2)} &&
          viewY <= ${XP_BAR_BOTTOM_VIEW.toFixed(2)} &&
          viewX >= xpLeft &&
          viewX <= xpRight;
        if (!insideXp) {
          outCol = alphaOver(outCol, vec4(COL_BORDER, 0.92));
        } else {
          float ux = clamp((viewX - xpLeft) / (xpRight - xpLeft), 0.0, 1.0);
          vec3 xc = vec3(0.035, 0.055, 0.075);
          if (ux <= clamp(vXpRatio, 0.0, 1.0)) {
            xc = COL_GOLD;
            if (xy < 0.3) xc = mix(xc, vec3(1.0, 0.96, 0.78), 0.45);
          }
          outCol = alphaOver(outCol, vec4(xc, 0.96));
        }
      }
    }

    // 4) Dynamic Hero Nameplate & Role Badges
    vec4 nameSample = sampleNameRow(clamp(floor(vHeroIdx + 0.5), 0.0, ${(HERO_ORDER.length - 1).toFixed(1)}), uFrame, viewY);
    outCol = alphaOver(outCol, nameSample);

    // 5) Front Ornate Gold Layer (winged medallion orb, cracks, sculpted wings, 4 studs)
    vec4 frontSample = sampleFrameRow(frontRow, uFrame, vTopDown);
    outCol = alphaOver(outCol, frontSample);

    // 6) Level-up gold glow burst behind digit
    vec2 medalCenter = vec2(132.0, 112.0);
    float badgeScale = 1.0;
    float dMedal = length(vec2(viewX, viewY) - medalCenter);
    if (showXp > 0.5) {
      // 'training': levelPop là tiến trình 0->1 của actor.levelUpTimer (nghỉ = 1.0 -> badgeScale = 1.0, không tia/glow)
      float rem = clamp(1.0 - levelPop, 0.0, 1.0);
      float easeOut = rem * rem * rem;
      badgeScale = 1.0 + ${LEVEL_UP_POP_SCALE_BONUS.toFixed(2)} * easeOut;
      if (levelPop >= 0.0 && levelPop < 0.999 && dMedal <= 98.0) {
        float ang = atan(viewY - medalCenter.y, viewX - medalCenter.x);
        float rays = pow(max(0.0, cos(ang * 8.0)), 4.0);
        float halo = smoothstep(88.0, 42.0, dMedal) * 0.68;
        float rayGlow = smoothstep(98.0, 48.0, dMedal) * rays * 0.55;
        outCol = alphaOver(outCol, vec4(COL_GOLD, (halo + rayGlow) * easeOut));
      }
    } else {
      // 'pve'/'pvp': giữ nguyên 100% hiệu ứng cũ (swordLevel)
      float popBell = sin(levelPop * 3.14159265);
      badgeScale = 1.0 + 0.28 * popBell;
      if (levelPop > 0.001 && dMedal <= 88.0) {
        float glow = smoothstep(88.0, 42.0, dMedal) * popBell * 0.72;
        outCol = alphaOver(outCol, vec4(COL_GOLD, glow));
      }
    }

    // 7) Crisp Embossed Gold Serif Level Numeral centered in medallion
    vec2 rel = (vec2(viewX, viewY) - medalCenter) / badgeScale;
    if (abs(rel.x) <= 44.0 && abs(rel.y) <= 44.0) {
      vec4 digitTex = vec4(0.0);
      if (lvlFloat < 9.5) {
        vec2 uv1 = vec2(rel.x / 66.0 + 0.5, 0.5 - rel.y / 72.0);
        digitTex = sampleDigitCell(lvlFloat, uv1);
      } else {
        float tens = floor(lvlFloat * 0.1 + 0.001);
        float ones = floor(lvlFloat - tens * 10.0 + 0.5);
        vec2 uvT = vec2((rel.x + 17.0) / 42.0 + 0.5, 0.5 - rel.y / 62.0);
        vec2 uvO = vec2((rel.x - 17.0) / 42.0 + 0.5, 0.5 - rel.y / 62.0);
        vec4 dt = sampleDigitCell(tens, uvT);
        vec4 do_ = sampleDigitCell(ones, uvO);
        digitTex = dt.a >= do_.a ? dt : do_;
      }
      outCol = alphaOver(outCol, digitTex);
    }

    if (outCol.a <= 0.004) discard;
    gl_FragColor = vec4(outCol.rgb, outCol.a * unitAlpha);
  }
`;

export class UnitBars {
  public readonly mesh: THREE.InstancedMesh;
  private readonly parent: THREE.Object3D;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly digitAtlas: THREE.CanvasTexture;
  private readonly frameAtlas: THREE.CanvasTexture;
  private readonly nameAtlas: THREE.CanvasTexture;

  // Pre-allocated InstancedBufferAttribute arrays
  private readonly anchorArr = new Float32Array(MAX_UNIT_BAR_SLOTS * 3);
  private readonly barDataArr = new Float32Array(MAX_UNIT_BAR_SLOTS * 4);
  private readonly metaArr = new Float32Array(MAX_UNIT_BAR_SLOTS * 4);
  private readonly animArr = new Float32Array(MAX_UNIT_BAR_SLOTS * 4);
  private readonly extraArr = new Float32Array(MAX_UNIT_BAR_SLOTS * 4);
  private readonly heroIdxArr = new Float32Array(MAX_UNIT_BAR_SLOTS);
  private readonly xpRatioArr = new Float32Array(MAX_UNIT_BAR_SLOTS);

  private readonly anchorAttr: THREE.InstancedBufferAttribute;
  private readonly barDataAttr: THREE.InstancedBufferAttribute;
  private readonly metaAttr: THREE.InstancedBufferAttribute;
  private readonly animAttr: THREE.InstancedBufferAttribute;
  private readonly extraAttr: THREE.InstancedBufferAttribute;
  private readonly heroIdxAttr: THREE.InstancedBufferAttribute;
  private readonly xpRatioAttr: THREE.InstancedBufferAttribute;

  // Pooled state trackers (zero steady-state GC)
  private readonly trackers: UnitBarTracker[] = [];
  private readonly keyToSlot = new Map<number, number>();
  private seenStamp = 0;
  private lastInstanceCount = 0;

  // Reusable math scratchpad (zero allocation in render loop)
  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly tmpSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
  private readonly tmp3D = { x: 0, z: 0 };
  private disposed = false;

  constructor(parent: THREE.Object3D) {
    this.parent = parent;
    for (let i = 0; i < MAX_UNIT_BAR_SLOTS; i++) {
      this.trackers.push(createTracker());
    }

    this.digitAtlas = createDigitAtlasTexture();
    this.frameAtlas = createOrnateFrameAtlasTexture();
    this.nameAtlas = createHeroNameAtlasTexture();
    this.geometry = new THREE.PlaneGeometry(1, 1);

    this.anchorAttr = new THREE.InstancedBufferAttribute(this.anchorArr, 3);
    this.barDataAttr = new THREE.InstancedBufferAttribute(this.barDataArr, 4);
    this.metaAttr = new THREE.InstancedBufferAttribute(this.metaArr, 4);
    this.animAttr = new THREE.InstancedBufferAttribute(this.animArr, 4);
    this.extraAttr = new THREE.InstancedBufferAttribute(this.extraArr, 4);
    this.heroIdxAttr = new THREE.InstancedBufferAttribute(this.heroIdxArr, 1);
    this.xpRatioAttr = new THREE.InstancedBufferAttribute(this.xpRatioArr, 1);

    this.anchorAttr.setUsage(THREE.DynamicDrawUsage);
    this.barDataAttr.setUsage(THREE.DynamicDrawUsage);
    this.metaAttr.setUsage(THREE.DynamicDrawUsage);
    this.animAttr.setUsage(THREE.DynamicDrawUsage);
    this.extraAttr.setUsage(THREE.DynamicDrawUsage);
    this.heroIdxAttr.setUsage(THREE.DynamicDrawUsage);
    this.xpRatioAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('aAnchor', this.anchorAttr);
    this.geometry.setAttribute('aBarData', this.barDataAttr);
    this.geometry.setAttribute('aMeta', this.metaAttr);
    this.geometry.setAttribute('aAnim', this.animAttr);
    this.geometry.setAttribute('aExtra', this.extraAttr);
    this.geometry.setAttribute('aHeroIdx', this.heroIdxAttr);
    this.geometry.setAttribute('aXpRatio', this.xpRatioAttr);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uViewport: { value: new THREE.Vector2(1280, 720) },
        uScale: { value: 1.0 },
        uTime: { value: 0.0 },
        uDigitAtlas: { value: this.digitAtlas },
        uFrameAtlas: { value: this.frameAtlas },
        uNameAtlas: { value: this.nameAtlas },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_UNIT_BAR_SLOTS);
    this.mesh.name = 'MOBA_UnitBars';
    this.mesh.renderOrder = UNIT_BAR_RENDER_ORDER;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;

    // Initialize instance matrices to identity once (positions come from aAnchor in shader).
    const identity = new THREE.Matrix4();
    for (let i = 0; i < MAX_UNIT_BAR_SLOTS; i++) {
      this.mesh.setMatrixAt(i, identity);
    }
    this.mesh.instanceMatrix.needsUpdate = true;

    this.parent.add(this.mesh);
  }

  private getOrAcquireTracker(key: number): UnitBarTracker | null {
    const existingIdx = this.keyToSlot.get(key);
    if (existingIdx !== undefined) {
      const tr = this.trackers[existingIdx];
      tr.seenStamp = this.seenStamp;
      return tr;
    }
    for (let i = 0; i < MAX_UNIT_BAR_SLOTS; i++) {
      const tr = this.trackers[i];
      if (!tr.active) {
        tr.key = key;
        tr.seenStamp = this.seenStamp;
        this.keyToSlot.set(key, i);
        return tr;
      }
    }
    return null;
  }

  private isInFrustum(x: number, y: number, z: number, radius: number): boolean {
    this.tmpSphere.center.set(x, y, z);
    this.tmpSphere.radius = radius;
    return this.frustum.intersectsSphere(this.tmpSphere);
  }

  private writeInstance(
    slot: number,
    ax: number,
    ay: number,
    az: number,
    hpRatio: number,
    ghostRatio: number,
    mpRatio: number,
    shieldRatio: number,
    level: number,
    team: number,
    flags: number,
    maxHp: number,
    hitFlash: number,
    healAlpha: number,
    healStart: number,
    levelPop: number,
    alpha: number,
    tickStep: number,
    majorStep: number,
    healEnd: number,
    heroIdx = 0,
    xpRatio = 0
  ): number {
    let dirtyMask = 0;
    const i3 = slot * 3;
    if (
      Math.abs(this.anchorArr[i3] - ax) > 1e-4 ||
      Math.abs(this.anchorArr[i3 + 1] - ay) > 1e-4 ||
      Math.abs(this.anchorArr[i3 + 2] - az) > 1e-4
    ) {
      this.anchorArr[i3] = ax;
      this.anchorArr[i3 + 1] = ay;
      this.anchorArr[i3 + 2] = az;
      dirtyMask |= 1;
    }

    const i4 = slot * 4;
    if (
      Math.abs(this.barDataArr[i4] - hpRatio) > 1e-4 ||
      Math.abs(this.barDataArr[i4 + 1] - ghostRatio) > 1e-4 ||
      Math.abs(this.barDataArr[i4 + 2] - mpRatio) > 1e-4 ||
      Math.abs(this.barDataArr[i4 + 3] - shieldRatio) > 1e-4
    ) {
      this.barDataArr[i4] = hpRatio;
      this.barDataArr[i4 + 1] = ghostRatio;
      this.barDataArr[i4 + 2] = mpRatio;
      this.barDataArr[i4 + 3] = shieldRatio;
      dirtyMask |= 2;
    }

    if (
      this.metaArr[i4] !== level ||
      this.metaArr[i4 + 1] !== team ||
      this.metaArr[i4 + 2] !== flags ||
      this.metaArr[i4 + 3] !== maxHp
    ) {
      this.metaArr[i4] = level;
      this.metaArr[i4 + 1] = team;
      this.metaArr[i4 + 2] = flags;
      this.metaArr[i4 + 3] = maxHp;
      dirtyMask |= 4;
    }

    if (
      Math.abs(this.animArr[i4] - hitFlash) > 1e-4 ||
      Math.abs(this.animArr[i4 + 1] - healAlpha) > 1e-4 ||
      Math.abs(this.animArr[i4 + 2] - healStart) > 1e-4 ||
      Math.abs(this.animArr[i4 + 3] - levelPop) > 1e-4
    ) {
      this.animArr[i4] = hitFlash;
      this.animArr[i4 + 1] = healAlpha;
      this.animArr[i4 + 2] = healStart;
      this.animArr[i4 + 3] = levelPop;
      dirtyMask |= 8;
    }

    if (
      Math.abs(this.extraArr[i4] - alpha) > 1e-4 ||
      this.extraArr[i4 + 1] !== tickStep ||
      this.extraArr[i4 + 2] !== majorStep ||
      Math.abs(this.extraArr[i4 + 3] - healEnd) > 1e-4
    ) {
      this.extraArr[i4] = alpha;
      this.extraArr[i4 + 1] = tickStep;
      this.extraArr[i4 + 2] = majorStep;
      this.extraArr[i4 + 3] = healEnd;
      dirtyMask |= 16;
    }

    if (this.heroIdxArr[slot] !== heroIdx) {
      this.heroIdxArr[slot] = heroIdx;
      dirtyMask |= 32;
    }

    if (Math.abs(this.xpRatioArr[slot] - xpRatio) > 1e-4) {
      this.xpRatioArr[slot] = xpRatio;
      dirtyMask |= 64;
    }

    return dirtyMask;
  }

  private pushHeroActor(
    actor: ActorSnapshot,
    isSelf: boolean,
    world2DTo3D: (x2d: number, y2d: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3d: number, z3d: number) => number,
    dt: number,
    simTime: number,
    outSlot: number,
    visualScale = 1.0
  ): { slot: number; dirtyMask: number } {
    const key = isSelf ? KEY_PLAYER : KEY_BOT;
    const tr = this.getOrAcquireTracker(key);
    if (!tr) return { slot: outSlot, dirtyMask: 0 };

    const isKO = actor.animState === 'ko' || actor.hp <= 0;
    const displayLevel = getDisplayLevel(actor);

    stepUnitBarTracker(tr, {
      entityId: actor.id,
      hp: actor.hp,
      maxHp: actor.maxHp,
      level: displayLevel,
      isKO,
      isMinionAutoHide: false,
      dt,
    });

    if (tr.alpha <= 0.001 || (!isSelf && actor.kakashiVanishActive)) {
      return { slot: outSlot, dirtyMask: 0 };
    }

    world2DTo3D(actor.x, actor.y, this.tmp3D);
    const groundY = resolveGroundY(this.tmp3D.x, this.tmp3D.z);
    const scaleSpec = HERO_SPRITE_SCALE_CONFIG[actor.heroId];
    const flightLift =
      actor.heroId === 'doraemon' && actor.doraemonFlightActive
        ? 0.52 + 0.09 * Math.sin(simTime * 11)
        : 0;
    const isLuffyGear5Visual =
      actor.heroId === 'luffy' && actor.luffyGear5Active && actor.luffyGear5WhiteBlend > 0.05;
    const gear5Lift = isLuffyGear5Visual ? actor.luffyGear5LiftMeters : 0;
    const spriteTopOffset = (1 - scaleSpec.anchorY) * scaleSpec.heightMeters;
    const doraBarClearance =
      actor.heroId === 'doraemon'
        ? actor.doraemonFlightActive
          ? 2.45
          : 0.72
        : 0;
    const anchorY =
      groundY +
      (flightLift + (actor.spriteLiftMeters || 0) + gear5Lift + spriteTopOffset + doraBarClearance) *
        visualScale;

    // Enemy bot: only show bar when inside camera frustum
    if (!isSelf && !this.isInFrustum(this.tmp3D.x, anchorY, this.tmp3D.z, 2.2)) {
      return { slot: outSlot, dirtyMask: 0 };
    }

    const safeMaxHp = Math.max(1, actor.maxHp);
    const shieldRatio = Math.max(0, actor.shield) / safeMaxHp;
    const mpRatio =
      isSelf && actor.maxMana > 0
        ? THREE.MathUtils.clamp(actor.mana / actor.maxMana, 0, 1)
        : 0;
    const ticks = computeTickStep(safeMaxHp);
    const hasXpFields =
      isSelf && actor.xp !== undefined && actor.xpToNext !== undefined;
    const xpRatio = hasXpFields
      ? computeXpRatio(actor.xp!, actor.xpToNext!)
      : 0;
    const team = isSelf ? TEAM_SELF : TEAM_ENEMY;
    const flags = isSelf
      ? FLAG_IS_SELF | (hasXpFields ? FLAG_SHOW_XP : 0)
      : FLAG_HIDE_MANA;
    const heroIdx = resolveHeroBarIndex(actor.heroId);
    const vfxSeconds = getBalance().globals.levelUpVfxSeconds;
    const levelPop =
      hasXpFields && actor.levelUpTimer !== undefined
        ? computeTrainingLevelPop(actor.levelUpTimer, vfxSeconds)
        : tr.levelPopTimer > 0
          ? 1.0 - tr.levelPopTimer / LEVEL_POP_SECONDS
          : 0;

    const dirtyMask = this.writeInstance(
      outSlot,
      this.tmp3D.x,
      anchorY,
      this.tmp3D.z,
      tr.hpRatio,
      tr.ghostRatio,
      mpRatio,
      shieldRatio,
      tr.level,
      team,
      flags,
      safeMaxHp,
      tr.hitFlashTimer > 0 ? tr.hitFlashTimer / HIT_FLASH_SECONDS : 0,
      tr.healAlpha,
      tr.healStartRatio,
      levelPop,
      tr.alpha,
      ticks.step,
      ticks.majorStep,
      tr.healEndRatio,
      heroIdx,
      xpRatio
    );

    return { slot: outSlot + 1, dirtyMask };
  }

  public update(
    snap: GameWorldSnapshot,
    camera: THREE.PerspectiveCamera,
    world2DTo3D: (x2d: number, y2d: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3d: number, z3d: number) => number,
    viewportW: number,
    viewportH: number,
    dt: number,
    simTime: number,
    zoomScale: number,
    visualScale = 1.0
  ): void {
    if (this.disposed) return;

    this.material.uniforms.uViewport.value.set(
      Math.max(1, viewportW),
      Math.max(1, viewportH)
    );
    const barVisualScale = visualScale < 1 ? Math.max(0.62, visualScale * 1.3) : 1.0;
    this.material.uniforms.uScale.value = computeZoomBarScale(zoomScale) * barVisualScale;
    this.material.uniforms.uTime.value = simTime;

    // Update camera frustum once per frame (zero allocations)
    this.projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    this.seenStamp = (this.seenStamp + 1) | 0;
    let instanceCount = 0;
    let dirtyMask = 0;

    // Hide all unit bars during title/lobby screen
    if (snap.phase !== 'title') {
      // 1) Self (player)
      {
        const res = this.pushHeroActor(
          snap.player,
          true,
          world2DTo3D,
          resolveGroundY,
          dt,
          simTime,
          instanceCount,
          visualScale
        );
        instanceCount = res.slot;
        dirtyMask |= res.dirtyMask;
      }

      // 2) Bot (enemy hero)
      if (snap.bot) {
        const res = this.pushHeroActor(
          snap.bot,
          false,
          world2DTo3D,
          resolveGroundY,
          dt,
          simTime,
          instanceCount,
          visualScale
        );
        instanceCount = res.slot;
        dirtyMask |= res.dirtyMask;
      }

      // 2b) Extra heroes in multi-hero modes (e.g. 3v3 allies & enemies)
      for (let hi = 0; hi < snap.heroes.length && instanceCount < MAX_UNIT_BAR_SLOTS; hi++) {
        const h = snap.heroes[hi];
        if (h.id === snap.player.id || (snap.bot && h.id === snap.bot.id)) continue;
        const res = this.pushHeroActor(
          h,
          h.team !== 'red',
          world2DTo3D,
          resolveGroundY,
          dt,
          simTime,
          instanceCount,
          visualScale
        );
        instanceCount = res.slot;
        dirtyMask |= res.dirtyMask;
      }

      // 2b) Extra heroes in multi-hero modes (e.g. 3v3 allies & enemies)
      for (let hi = 0; hi < snap.heroes.length && instanceCount < MAX_UNIT_BAR_SLOTS; hi++) {
        const h = snap.heroes[hi];
        if (h.id === snap.player.id || (snap.bot && h.id === snap.bot.id)) continue;
        const res = this.pushHeroActor(
          h,
          h.team !== 'red',
          world2DTo3D,
          resolveGroundY,
          dt,
          simTime,
          instanceCount
        );
        instanceCount = res.slot;
        dirtyMask |= res.dirtyMask;
      }

      // 3) Naruto clones (small 40x5 bar, always visible, colored by owner)
      const narutoScale = HERO_SPRITE_SCALE_CONFIG.naruto;
      for (let i = 0; i < snap.narutoClones.length && instanceCount < MAX_UNIT_BAR_SLOTS; i++) {
        const clone = snap.narutoClones[i];
        if (clone.life <= 0) continue;
        const tr = this.getOrAcquireTracker(KEY_CLONE_BASE + clone.id);
        if (!tr) continue;

        const isKO = clone.animState === 'ko' || clone.hp <= 0;
        stepUnitBarTracker(tr, {
          entityId: clone.id,
          hp: clone.hp,
          maxHp: clone.maxHp,
          level: 1,
          isKO,
          isMinionAutoHide: false,
          dt,
        });
        if (tr.alpha <= 0.001) continue;

        world2DTo3D(clone.x, clone.y, this.tmp3D);
        const groundY = resolveGroundY(this.tmp3D.x, this.tmp3D.z);
        const anchorY = groundY + (1 - narutoScale.anchorY) * narutoScale.heightMeters * visualScale;
        const isEnemyClone = clone.owner === 'bot';
        if (isEnemyClone && !this.isInFrustum(this.tmp3D.x, anchorY, this.tmp3D.z, 2.0)) {
          continue;
        }
        const safeMaxHp = Math.max(1, clone.maxHp);
        const ticks = computeTickStep(safeMaxHp, 5);

        dirtyMask |= this.writeInstance(
          instanceCount,
          this.tmp3D.x,
          anchorY,
          this.tmp3D.z,
          tr.hpRatio,
          tr.ghostRatio,
          0,
          0,
          1,
          isEnemyClone ? TEAM_ENEMY : TEAM_ALLY,
          FLAG_HIDE_MANA | FLAG_IS_MINION,
          safeMaxHp,
          tr.hitFlashTimer > 0 ? tr.hitFlashTimer / HIT_FLASH_SECONDS : 0,
          tr.healAlpha,
          tr.healStartRatio,
          0,
          tr.alpha,
          ticks.step,
          ticks.majorStep,
          tr.healEndRatio
        );
        instanceCount++;
      }

      // 4) Enemies (dummy = always visible red 40x5; minions = amber 40x5 shown on hit, auto-hide after 3s full HP)
      for (let i = 0; i < snap.enemies.length && instanceCount < MAX_UNIT_BAR_SLOTS; i++) {
        const en = snap.enemies[i];
        const isDummy = en.kind === 'dummy';
        const isKO = en.animState === 'ko' || en.hp <= 0;
        const tr = this.getOrAcquireTracker(KEY_ENEMY_BASE + en.id);
        if (!tr) continue;

        stepUnitBarTracker(tr, {
          entityId: en.id,
          hp: en.hp,
          maxHp: en.maxHp,
          level: 1,
          isKO,
          isMinionAutoHide: !isDummy,
          dt,
        });
        if (tr.alpha <= 0.001) continue;

        world2DTo3D(en.x, en.y, this.tmp3D);
        const groundY = resolveGroundY(this.tmp3D.x, this.tmp3D.z);
        const spriteSize = getEnemySpriteHeight(en.kind) * visualScale;
        const anchorY = groundY + (isDummy ? spriteSize * 0.90 : spriteSize * (1 - ENEMY_ANCHOR_Y));
        if (!this.isInFrustum(this.tmp3D.x, anchorY, this.tmp3D.z, 1.8)) {
          continue;
        }

        const safeMaxHp = Math.max(1, en.maxHp);
        const ticks = computeTickStep(safeMaxHp, 5);

        dirtyMask |= this.writeInstance(
          instanceCount,
          this.tmp3D.x,
          anchorY,
          this.tmp3D.z,
          tr.hpRatio,
          tr.ghostRatio,
          0,
          0,
          1,
          isDummy ? TEAM_ENEMY : TEAM_MINION,
          FLAG_HIDE_MANA | FLAG_IS_MINION,
          safeMaxHp,
          tr.hitFlashTimer > 0 ? tr.hitFlashTimer / HIT_FLASH_SECONDS : 0,
          tr.healAlpha,
          tr.healStartRatio,
          0,
          tr.alpha,
          ticks.step,
          ticks.majorStep,
          tr.healEndRatio
        );
        instanceCount++;
      }
    }

    // Reclaim pooled tracker slots no longer present in the snapshot
    for (let i = 0; i < MAX_UNIT_BAR_SLOTS; i++) {
      const tr = this.trackers[i];
      if (tr.active && tr.seenStamp !== this.seenStamp) {
        this.keyToSlot.delete(tr.key);
        tr.active = false;
        tr.key = 0;
        tr.entityId = -1;
      }
    }

    if (dirtyMask & 1) this.anchorAttr.needsUpdate = true;
    if (dirtyMask & 2) this.barDataAttr.needsUpdate = true;
    if (dirtyMask & 4) this.metaAttr.needsUpdate = true;
    if (dirtyMask & 8) this.animAttr.needsUpdate = true;
    if (dirtyMask & 16) this.extraAttr.needsUpdate = true;
    if (dirtyMask & 32) this.heroIdxAttr.needsUpdate = true;
    if (dirtyMask & 64) this.xpRatioAttr.needsUpdate = true;

    this.mesh.count = instanceCount;
    this.mesh.visible = instanceCount > 0;
    this.lastInstanceCount = instanceCount;
  }

  public getActiveCount(): number {
    return this.lastInstanceCount;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.parent.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
    this.digitAtlas.dispose();
    this.frameAtlas.dispose();
    this.nameAtlas.dispose();
    this.keyToSlot.clear();
  }
}
