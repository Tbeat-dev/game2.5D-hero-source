import { getBalance, type CcType } from './balance.config';
import type { HeroId } from './types';

export type StatName =
  | 'maxHp'
  | 'maxMana'
  | 'attackDamage'
  | 'hpRegen'
  | 'manaRegen'
  | 'attackSpeed'
  | 'moveSpeed'
  | 'tenacity'
  | 'cooldownReduction'
  | 'damageReduction';

export interface StatActorLike {
  heroId: HeroId;
  level?: number;
  baseDamage?: number;
  /** % thưởng giảm hồi chiêu cộng thêm (nếu có). */
  cdrPct?: number;
  /** % thưởng kháng hiệu ứng cộng thêm (nếu có). */
  tenacityPct?: number;
  /** % thưởng tốc đánh cộng thêm (nếu có). */
  attackSpeedBonusPct?: number;
  /** % thưởng tốc chạy cộng thêm (nếu có). */
  moveSpeedBonusPct?: number;
  /** Tỉ lệ giảm sát thương tạm thời (0..1) hoặc % nếu truyền qua getStat. */
  damageReduction?: number;
}

export interface StatCalcOptions {
  /** Override base value thay vì đọc từ hero config. */
  baseOverride?: number;
  /** Hệ số % thưởng cộng dồn trước khi chặn trần (ví dụ 20 = +20%). */
  bonusPct?: number;
  /** Chế độ PvP dùng manaRegenPvp và pvpHpMultiplier. */
  isPvp?: boolean;
  /** Có nhân hệ số globals tương ứng (damageMultiplier / manaRegenScale) sau khi chặn trần không. */
  applyGlobalMultiplier?: boolean;
}

export interface CooldownOptions {
  /** Tổng % giảm hồi chiêu (0..100). Sẽ bị chặn trần tại caps.cooldownReductionPct. */
  cdrPct?: number;
  /** Kỹ năng có chịu tác động giảm hồi chiêu không (mặc định true). */
  affectedByCdr?: boolean;
  /** Override hệ số cooldownScale toàn cục nếu cần test thuần. */
  cooldownScale?: number;
}

export interface CcDurationTarget {
  /** Kháng hiệu ứng hiện tại (%) của mục tiêu. Mặc định 0 nếu không có. */
  tenacityPct?: number;
  /** Thời gian miễn nhiễm CC còn lại (giây), chỉ có tác dụng khi ccImmunityAfterSeconds > 0. */
  ccImmunityTimer?: number;
}

export interface CcDurationOptions {
  /** Override % tenacity thay vì đọc từ target. */
  tenacityPct?: number;
  /** Override cờ miễn nhiễm CC. */
  isImmune?: boolean;
}

export interface CcMutableTarget extends CcDurationTarget {
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  slowTimer: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function safeLevel(level?: number): number {
  const maxLevel = getBalance().leveling.maxLevel;
  const raw = typeof level === 'number' && Number.isFinite(level) ? Math.floor(level) : 1;
  return clamp(raw, 1, Math.max(1, maxLevel));
}

/**
 * Hệ số sát thương chung theo cấp độ: 1 + 0.04 * (level - 1).
 * Áp dụng chung cho cả skillBaseDamage và basicAttackDamage. Cấp 1 = 1.
 */
export function getLevelDamageMultiplier(level = 1): number {
  const cfg = getBalance().leveling;
  const lvl = safeLevel(level);
  if (lvl <= 1) return 1;
  return 1 + (cfg.levelDamagePerLevelPct / 100) * (lvl - 1);
}

/**
 * Tính chỉ số theo đúng thứ tự:
 * chỉ số gốc -> nhân hệ số theo cấp -> cộng dồn % thưởng -> chặn trần -> nhân hệ số toàn cục.
 */
export function getStat(
  actor: StatActorLike,
  statName: StatName,
  level = actor.level ?? 1,
  opts?: StatCalcOptions
): number {
  const cfg = getBalance();
  const hero = cfg.heroes[actor.heroId];
  const lvl = safeLevel(level);
  const deltaLvl = lvl - 1;
  const perLvl = cfg.stats.perLevelPct;
  const caps = cfg.stats.caps;
  const bonusPct = Number.isFinite(opts?.bonusPct) ? (opts!.bonusPct as number) : 0;
  const applyGlobal = opts?.applyGlobalMultiplier ?? true;

  switch (statName) {
    case 'maxHp': {
      const base =
        opts?.baseOverride ??
        (opts?.isPvp ? hero.maxHp * cfg.globals.pvpHpMultiplier : hero.maxHp);
      const scaled = base * (1 + (perLvl.maxHp / 100) * deltaLvl);
      return scaled * Math.max(0, 1 + bonusPct / 100);
    }
    case 'maxMana': {
      const base = opts?.baseOverride ?? hero.maxMana;
      const scaled = base * (1 + (perLvl.maxMana / 100) * deltaLvl);
      return scaled * Math.max(0, 1 + bonusPct / 100);
    }
    case 'attackDamage': {
      const base = opts?.baseOverride ?? actor.baseDamage ?? hero.skillBaseDamage;
      const scaled = base * getLevelDamageMultiplier(lvl);
      const withBonus = scaled * Math.max(0, 1 + bonusPct / 100);
      return applyGlobal ? withBonus * cfg.globals.damageMultiplier : withBonus;
    }
    case 'hpRegen': {
      const base = opts?.baseOverride ?? hero.hpRegen;
      const scaled = base * (1 + (perLvl.hpRegen / 100) * deltaLvl);
      return scaled * Math.max(0, 1 + bonusPct / 100);
    }
    case 'manaRegen': {
      const base = opts?.baseOverride ?? (opts?.isPvp ? hero.manaRegenPvp : hero.manaRegen);
      const scaled = base * (1 + (perLvl.manaRegen / 100) * deltaLvl);
      const withBonus = scaled * Math.max(0, 1 + bonusPct / 100);
      return applyGlobal ? withBonus * cfg.globals.manaRegenScale : withBonus;
    }
    case 'attackSpeed': {
      const base = opts?.baseOverride ?? hero.attackSpeed;
      const totalBonusPct = clamp(
        perLvl.attackSpeed * deltaLvl + (actor.attackSpeedBonusPct ?? 0) + bonusPct,
        -99,
        caps.attackSpeedBonusPct
      );
      return base * (1 + totalBonusPct / 100);
    }
    case 'moveSpeed': {
      const base = opts?.baseOverride ?? hero.moveSpeed;
      const totalBonusPct = clamp(
        perLvl.moveSpeed * deltaLvl + (actor.moveSpeedBonusPct ?? 0) + bonusPct,
        -99,
        caps.moveSpeedBonusPct
      );
      return base * (1 + totalBonusPct / 100);
    }
    case 'tenacity': {
      const base = opts?.baseOverride ?? 0;
      const totalPct = base + perLvl.tenacity * deltaLvl + (actor.tenacityPct ?? 0) + bonusPct;
      return clamp(totalPct, 0, caps.tenacityPct);
    }
    case 'cooldownReduction': {
      const base = opts?.baseOverride ?? 0;
      const totalPct = base + perLvl.cooldownReduction * deltaLvl + (actor.cdrPct ?? 0) + bonusPct;
      return clamp(totalPct, 0, caps.cooldownReductionPct);
    }
    case 'damageReduction': {
      const base = opts?.baseOverride ?? (actor.damageReduction ?? 0) * 100;
      return clamp(base + bonusPct, 0, caps.damageReductionPct);
    }
  }
}

/**
 * Tính thời gian hồi chiêu sau CDR và cooldownScale toàn cục:
 * sàn = Math.min(baseCd, caps.minCooldownSeconds)
 * kếtQuả = Math.max(sàn, baseCd * (1 - cdrClamped) * globals.cooldownScale)
 * Skill có baseCd < 0.5s không bao giờ bị làm chậm; cdr = 0 & scale = 1 trả đúng baseCd.
 */
export function computeCooldown(baseCd: number, opts?: CooldownOptions): number {
  if (!Number.isFinite(baseCd) || baseCd <= 0) return 0;
  const cfg = getBalance();
  const affectedByCdr = opts?.affectedByCdr ?? true;
  const cdrPct = affectedByCdr ? opts?.cdrPct ?? 0 : 0;
  const maxCdrRatio = clamp(cfg.stats.caps.cooldownReductionPct / 100, 0, 0.99);
  const cdrClamped = Number.isFinite(cdrPct) ? clamp(cdrPct / 100, 0, maxCdrRatio) : 0;
  const cooldownScale = opts?.cooldownScale ?? cfg.globals.cooldownScale;
  const safeScale = Number.isFinite(cooldownScale) && cooldownScale >= 0 ? cooldownScale : 1;

  if (cdrClamped === 0 && safeScale === 1) {
    return baseCd;
  }

  const floor = Math.min(baseCd, cfg.stats.caps.minCooldownSeconds);
  return Math.max(floor, baseCd * (1 - cdrClamped) * safeScale);
}

/**
 * Tính sát thương nhận vào sau giảm sát thương:
 * rawDamage * (1 - min(dr, caps.damageReductionPct / 100)).
 * KHÔNG làm tròn, KHÔNG kẹp sàn >= 1, KHÔNG nhân globals.damageMultiplier.
 * (damageMultiplier toàn cục chỉ áp một lần ở phía sát thương gây ra.)
 */
export function computeDamageTaken(rawDamage: number, damageReduction = 0): number {
  if (!Number.isFinite(rawDamage)) return 0;
  const maxDrRatio = clamp(getBalance().stats.caps.damageReductionPct / 100, 0, 1);
  const safeDr = Number.isFinite(damageReduction) ? clamp(damageReduction, 0, maxDrRatio) : 0;
  if (safeDr === 0) {
    return rawDamage;
  }
  return rawDamage * (1 - safeDr);
}

/**
 * Hàm thuần: tính thời lượng khống chế sau tenacity và miễn nhiễm CC.
 * KHÔNG ghi vào target. knockback luôn trả đúng baseDuration.
 * Khi tenacity = 0 trả đúng baseDuration.
 */
export function ccDuration(
  target: CcDurationTarget | null | undefined,
  type: CcType,
  baseDuration: number,
  opts?: CcDurationOptions
): number {
  if (!Number.isFinite(baseDuration) || baseDuration <= 0) return 0;
  const cfg = getBalance();
  const spec = cfg.ccTypes[type];
  if (!spec || !spec.affectedByTenacity) {
    return baseDuration;
  }

  if (cfg.stats.caps.ccImmunityAfterSeconds > 0) {
    const immune = opts?.isImmune ?? ((target?.ccImmunityTimer ?? 0) > 0);
    if (immune) return 0;
  }

  const rawTenacity = opts?.tenacityPct ?? target?.tenacityPct ?? 0;
  const safeTenacityPct = Number.isFinite(rawTenacity)
    ? clamp(rawTenacity, 0, cfg.stats.caps.tenacityPct)
    : 0;

  if (safeTenacityPct === 0) {
    return baseDuration;
  }
  return baseDuration * (1 - safeTenacityPct / 100);
}

/**
 * Hàm tiện lợi cho code mới: gọi ccDuration rồi cập nhật timer tương ứng trên target.
 * (Các điểm gọi cũ ở 2C sẽ dùng trực tiếp ccDuration và giữ nguyên kiểu gán = / Math.max.)
 */
export function applyCc(
  target: CcMutableTarget,
  type: CcType,
  baseDuration: number,
  opts?: CcDurationOptions
): number {
  const effective = ccDuration(target, type, baseDuration, opts);
  if (effective <= 0) return 0;

  switch (type) {
    case 'stun':
      target.stunTimer = Math.max(target.stunTimer, effective);
      break;
    case 'root':
      target.rootTimer = Math.max(target.rootTimer, effective);
      break;
    case 'silence':
      target.silenceTimer = Math.max(target.silenceTimer, effective);
      break;
    case 'slow':
      target.slowTimer = Math.max(target.slowTimer, effective);
      break;
    case 'knockback':
      break;
  }
  return effective;
}

/**
 * Hard stat caps & diminishing-return curves for Roguelite mode only.
 * Does NOT affect PvP or Training modes.
 */
export const ROGUELITE_STAT_CAPS = {
  cdrMax: 0.45,
  moveSpeedBonusMax: 0.5,
  critChanceMax: 0.75,
  extraProjectilesMax: 4,
  attackSpeedBonusMax: 1.0,
  rangeAoeBonusMax: 0.6,
  critDamageBonusMax: 1.5,
  damageBonusHardCap: 1.8,
  maxHpBonusHardCap: 1.8,
} as const;

/**
 * Applies smooth diminishing returns: raw / (1 + k * raw), clamped to hardCap.
 * Guarantees early picks feel impactful while preventing infinite runaway scaling.
 */
export function computeDiminishingBonus(
  rawBonus: number,
  diminishingFactor: number,
  hardCap: number
): number {
  if (!Number.isFinite(rawBonus) || rawBonus <= 0) return 0;
  const effective = rawBonus / (1 + Math.max(0, diminishingFactor) * rawBonus);
  return Math.min(hardCap, effective);
}

export interface RogueliteRawModifiers {
  rawDamageBonus: number;
  rawMaxHpBonus: number;
  moveSpeedBonus: number;
  cdr: number;
  rangeAoeBonus: number;
  critChance: number;
  critDamageBonus: number;
  extraProjectiles: number;
  attackSpeedBonus: number;
}

export interface RogueliteComputedStats {
  damageMult: number;
  maxHpMult: number;
  moveSpeedBonus: number;
  cdr: number;
  rangeAoeBonus: number;
  critChance: number;
  critDamageMult: number;
  extraProjectiles: number;
  attackSpeedBonus: number;
}

export const ROGUELITE_BASE_CRIT_MULT = 1.6;

export function computeRogueliteStats(mods: RogueliteRawModifiers): RogueliteComputedStats {
  const dmgBonus = computeDiminishingBonus(
    mods.rawDamageBonus,
    0.32,
    ROGUELITE_STAT_CAPS.damageBonusHardCap
  );
  const hpBonus = computeDiminishingBonus(
    mods.rawMaxHpBonus,
    0.35,
    ROGUELITE_STAT_CAPS.maxHpBonusHardCap
  );
  return {
    damageMult: 1 + dmgBonus,
    maxHpMult: 1 + hpBonus,
    moveSpeedBonus: clamp(mods.moveSpeedBonus, 0, ROGUELITE_STAT_CAPS.moveSpeedBonusMax),
    cdr: clamp(mods.cdr, 0, ROGUELITE_STAT_CAPS.cdrMax),
    rangeAoeBonus: clamp(mods.rangeAoeBonus, 0, ROGUELITE_STAT_CAPS.rangeAoeBonusMax),
    critChance: clamp(mods.critChance, 0, ROGUELITE_STAT_CAPS.critChanceMax),
    critDamageMult:
      ROGUELITE_BASE_CRIT_MULT +
      clamp(mods.critDamageBonus, 0, ROGUELITE_STAT_CAPS.critDamageBonusMax),
    extraProjectiles: Math.max(
      0,
      Math.min(ROGUELITE_STAT_CAPS.extraProjectilesMax, Math.floor(mods.extraProjectiles))
    ),
    attackSpeedBonus: clamp(mods.attackSpeedBonus, 0, ROGUELITE_STAT_CAPS.attackSpeedBonusMax),
  };
}

