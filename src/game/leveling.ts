import { getBalance } from './balance.config';
import { getLevelDamageMultiplier, getStat } from './stats';
import type { GameMode, HeroId } from './types';

export interface LevelableActor {
  heroId: HeroId;
  level: number;
  xp: number;
  levelUpTimer?: number;
  hp: number;
  maxHp: number;
  baseMaxHp?: number;
  ghostHp?: number;
  mana: number;
  maxMana: number;
  baseMaxMana?: number;
  tenacityPct?: number;
  levelDamageMult?: number;
}

export interface LevelSnapshotFields {
  level: number | undefined;
  xp: number | undefined;
  xpToNext: number | undefined;
  levelUpTimer: number | undefined;
}

export interface XpSourceLike {
  xpGranted?: boolean;
}

export interface GrantXpOptions {
  mode: GameMode;
  source?: XpSourceLike;
}

export interface GrantXpResult {
  gained: number;
  leveledUp: boolean;
  levelsGained: number;
  level: number;
  xp: number;
  xpToNext: number;
}

export function isLevelingEnabled(mode: GameMode): boolean {
  return getBalance().leveling.enabledModes.includes(mode);
}

export function getLevel(actor: Partial<Pick<LevelableActor, 'level'>>): number {
  const maxLevel = getBalance().leveling.maxLevel;
  const raw = typeof actor.level === 'number' && Number.isFinite(actor.level)
    ? Math.floor(actor.level)
    : 1;
  return Math.max(1, Math.min(maxLevel, raw));
}

export function getXp(actor: Partial<Pick<LevelableActor, 'xp'>>): number {
  return typeof actor.xp === 'number' && Number.isFinite(actor.xp) && actor.xp > 0
    ? actor.xp
    : 0;
}

/** XP cần để lên cấp tiếp theo (0 nếu đã đạt maxLevel). */
export function xpToNext(level: number): number {
  const cfg = getBalance().leveling;
  const safeLvl = typeof level === 'number' && Number.isFinite(level) ? Math.floor(level) : 1;
  if (safeLvl >= cfg.maxLevel) return 0;
  const lvl = Math.max(1, safeLvl);
  return cfg.xpBase + cfg.xpPerLevel * (lvl - 1);
}

/**
 * Áp dụng chỉ số theo cấp độ (maxHp, maxMana, tenacityPct) và GIỮ NGUYÊN tỉ lệ HP/MP khi lên cấp.
 * Không làm gì nếu mode không nằm trong leveling.enabledModes.
 */
export function applyLevelStats(
  actor: LevelableActor,
  nextLevel: number,
  mode: GameMode = 'training'
): boolean {
  if (!isLevelingEnabled(mode)) {
    return false;
  }

  const maxLevel = getBalance().leveling.maxLevel;
  const clampedLevel = Math.max(
    1,
    Math.min(maxLevel, Number.isFinite(nextLevel) ? Math.floor(nextLevel) : 1)
  );

  const prevMaxHp = actor.maxHp > 0 ? actor.maxHp : 1;
  const prevMaxMana = actor.maxMana > 0 ? actor.maxMana : 1;
  const hpRatio = Math.max(0, Math.min(1, actor.hp / prevMaxHp));
  const manaRatio = Math.max(0, Math.min(1, actor.mana / prevMaxMana));

  const nextMaxHp = Math.round(
    getStat(actor, 'maxHp', clampedLevel, {
      isPvp: mode === 'pvp',
      baseOverride: actor.baseMaxHp,
    })
  );
  const nextMaxMana = Math.round(
    getStat(actor, 'maxMana', clampedLevel, {
      isPvp: mode === 'pvp',
      baseOverride: actor.baseMaxMana,
    })
  );

  actor.level = clampedLevel;
  actor.maxHp = nextMaxHp;
  actor.hp = Math.round(nextMaxHp * hpRatio);
  if (typeof actor.ghostHp === 'number') {
    actor.ghostHp = Math.max(actor.hp, Math.min(nextMaxHp, actor.ghostHp));
  }
  actor.maxMana = nextMaxMana;
  actor.mana = Math.round(nextMaxMana * manaRatio);
  actor.tenacityPct = getStat(
    { heroId: actor.heroId, level: clampedLevel },
    'tenacity',
    clampedLevel
  );
  actor.levelDamageMult = getLevelDamageMultiplier(clampedLevel);

  return true;
}

/**
 * Hệ số sát thương theo cấp độ có kiểm tra chế độ:
 * - 'pve' và 'pvp' (mode tắt leveling): LUÔN trả về 1 với mọi cấp.
 * - 'training' (mode bật leveling): cấp 1 = 1, cấp 15 = 1.56.
 */
export function getModeLevelDamageMult(mode: GameMode, level = 1): number {
  if (!isLevelingEnabled(mode)) {
    return 1;
  }
  return getLevelDamageMultiplier(level);
}

/**
 * Hệ số hồi mana theo cấp độ có kiểm tra chế độ:
 * - 'pve' và 'pvp' (mode tắt leveling): LUÔN trả về 1 với mọi cấp.
 * - 'training' (mode bật leveling): cấp 1 = 1, cấp 15 = 1 + (perLevelPct.manaRegen / 100) * 14 (= 1.42 mặc định).
 */
export function getModeLevelManaRegenMult(mode: GameMode, level = 1): number {
  if (!isLevelingEnabled(mode)) {
    return 1;
  }
  const cfg = getBalance();
  const lvl = getLevel({ level });
  const pct = cfg.stats.perLevelPct.manaRegen;
  return 1 + (pct / 100) * (lvl - 1);
}

/**
 * Tỉ lệ tốc đánh cộng thêm theo cấp độ (dạng thập phân cho mobaAutoAttack, ví dụ 0.28 = +28%):
 * - 'pve' và 'pvp' (mode tắt leveling): LUÔN trả về 0 với mọi cấp.
 * - 'training' (mode bật leveling): cấp 1 = 0, cấp 15 = 0.28, kẹp trong [0, caps.attackSpeedBonusPct / 100].
 */
export function getModeLevelAttackSpeedBonusRatio(mode: GameMode, level = 1): number {
  if (!isLevelingEnabled(mode)) {
    return 0;
  }
  const cfg = getBalance();
  const lvl = getLevel({ level });
  const bonusPct = (cfg.stats.perLevelPct.attackSpeed / 100) * (lvl - 1);
  const maxRatio = Math.max(0, cfg.stats.caps.attackSpeedBonusPct / 100);
  return Math.max(0, Math.min(maxRatio, bonusPct));
}

/**
 * Hệ số tổng tốc đánh (gồm cả buff sẵn có `existingBonusPct` tính theo %):
 * - 'pve' và 'pvp' (mode tắt leveling): LUÔN trả về `1 + max(0, existingBonusPct) / 100` (không thêm bonus cấp độ).
 * - 'training' (mode bật leveling): cộng `existingBonusPct` với bonus % theo cấp, kẹp tổng bonus tại `caps.attackSpeedBonusPct`.
 */
export function getModeLevelAttackSpeedMult(
  mode: GameMode,
  level = 1,
  existingBonusPct = 0
): number {
  const safeExisting = Number.isFinite(existingBonusPct) && existingBonusPct > 0 ? existingBonusPct : 0;
  if (!isLevelingEnabled(mode)) {
    return 1 + safeExisting / 100;
  }
  const cfg = getBalance();
  const lvl = getLevel({ level });
  const levelBonusPct = cfg.stats.perLevelPct.attackSpeed * (lvl - 1);
  const capPct = Math.max(0, cfg.stats.caps.attackSpeedBonusPct);
  const totalBonusPct = Math.max(0, Math.min(capPct, safeExisting + levelBonusPct));
  return 1 + totalBonusPct / 100;
}

/**
 * Tạo 4 trường snapshot cấp độ đọc-only:
 * - Mode tắt leveling ('pve'/'pvp'): cả 4 trường là undefined.
 * - Mode bật leveling ('training'): trả giá trị thật từ actor.
 */
export function buildLevelSnapshotFields(
  mode: GameMode,
  actor: Partial<Pick<LevelableActor, 'level' | 'xp' | 'levelUpTimer'>>
): LevelSnapshotFields {
  if (!isLevelingEnabled(mode)) {
    return {
      level: undefined,
      xp: undefined,
      xpToNext: undefined,
      levelUpTimer: undefined,
    };
  }
  const lvl = getLevel(actor);
  return {
    level: lvl,
    xp: getXp(actor),
    xpToNext: xpToNext(lvl),
    levelUpTimer:
      typeof actor.levelUpTimer === 'number' && Number.isFinite(actor.levelUpTimer) && actor.levelUpTimer > 0
        ? actor.levelUpTimer
        : 0,
  };
}

/**
 * Cộng XP cho actor trong chế độ bật leveling (mặc định chỉ 'training').
 * Nếu truyền source, chỉ cộng 1 lần duy nhất cho mỗi lần chết (cờ source.xpGranted).
 */
export function grantXp(
  actor: LevelableActor,
  amount: number,
  opts: GrantXpOptions
): GrantXpResult {
  const startLevel = getLevel(actor);
  const startXp = getXp(actor);

  if (!isLevelingEnabled(opts.mode)) {
    return {
      gained: 0,
      leveledUp: false,
      levelsGained: 0,
      level: startLevel,
      xp: startXp,
      xpToNext: xpToNext(startLevel),
    };
  }

  if (opts.source?.xpGranted) {
    return {
      gained: 0,
      leveledUp: false,
      levelsGained: 0,
      level: startLevel,
      xp: startXp,
      xpToNext: xpToNext(startLevel),
    };
  }

  const safeAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0
    ? amount
    : 0;
  if (safeAmount <= 0) {
    return {
      gained: 0,
      leveledUp: false,
      levelsGained: 0,
      level: startLevel,
      xp: startXp,
      xpToNext: xpToNext(startLevel),
    };
  }

  if (opts.source) {
    opts.source.xpGranted = true;
  }

  const cfg = getBalance();
  const maxLevel = cfg.leveling.maxLevel;
  if (startLevel >= maxLevel) {
    actor.level = maxLevel;
    actor.xp = 0;
    return {
      gained: 0,
      leveledUp: false,
      levelsGained: 0,
      level: maxLevel,
      xp: 0,
      xpToNext: 0,
    };
  }

  let curLevel = startLevel;
  let curXp = startXp + safeAmount;
  let levelsGained = 0;

  while (curLevel < maxLevel) {
    const needed = xpToNext(curLevel);
    if (needed <= 0 || curXp < needed) break;
    curXp -= needed;
    curLevel += 1;
    levelsGained += 1;
  }

  if (curLevel >= maxLevel) {
    curLevel = maxLevel;
    curXp = 0;
  }

  actor.xp = curXp;
  if (levelsGained > 0) {
    applyLevelStats(actor, curLevel, opts.mode);
    actor.levelUpTimer = cfg.globals.levelUpVfxSeconds;
  } else {
    actor.level = curLevel;
  }

  return {
    gained: safeAmount,
    leveledUp: levelsGained > 0,
    levelsGained,
    level: curLevel,
    xp: curXp,
    xpToNext: xpToNext(curLevel),
  };
}
