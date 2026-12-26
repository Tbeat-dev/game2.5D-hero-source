import {
  ARCHETYPE_CONFIG,
  BALANCE,
  HERO_ARCHETYPE_BY_ID,
  HERO_UNIT_TO_WORLD,
} from '../../heroes.config.js';
import type { GameMode, HeroId } from './types';

export { ARCHETYPE_CONFIG, BALANCE, HERO_ARCHETYPE_BY_ID, HERO_UNIT_TO_WORLD };

export type BasicAttackArchetype = keyof typeof ARCHETYPE_CONFIG;
export type SkillKey = 'q' | 'e' | 'r';
export type TrainingDummyType = 'standard' | 'tank' | 'mobile';
export type CcType = 'stun' | 'root' | 'silence' | 'slow' | 'knockback';
export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type NonDummyEnemyKind = 'slime' | 'skeleton' | 'acolyte';

export interface HeroSkillBalance {
  /** Hồi chiêu gốc (giây). */
  cooldown: number;
  /** Số lần tích trữ tối đa (lượt). */
  maxCharges: number;
  /** Thời gian hồi mỗi tích trữ (giây; 0 nếu không dùng tích trữ). */
  rechargeInterval: number;
  /** Chi phí năng lượng (MP). */
  manaCost: number;
  /** Hệ số sát thương (% của skillBaseDamage / power; 0 nếu chưa tách sang config). */
  damageMultiplierPct: number;
  /** Tầm thi triển / tầm hiệu lực (world px, 14 px = 1m). */
  range: number;
  /** Thời lượng hiệu ứng/buff/debuff chính (giây; 0 nếu tức thời). */
  duration: number;
  /** % sát thương thưởng thêm mỗi cấp kỹ năng (mặc định 0%). */
  bonusPerLevelPct: number;
  /** Có chịu tác động giảm hồi chiêu (CDR) không (mặc định true). */
  affectedByCdr: boolean;
}

export interface HeroBalanceConfig {
  /** Máu tối đa gốc ở PvE / Training (HP). PvP nhân thêm globals.pvpHpMultiplier. */
  maxHp: number;
  /** Năng lượng tối đa gốc (MP). */
  maxMana: number;
  /** Tốc độ hồi năng lượng mỗi giây ở PvE / Training (MP/giây). Kakashi = 0. */
  manaRegen: number;
  /** Tốc độ hồi năng lượng mỗi giây ở PvP (MP/giây). Kakashi = 0. */
  manaRegenPvp: number;
  /** Tốc độ hồi máu tự nhiên mỗi giây (HP/giây). Mặc định 0 để giữ nguyên hành vi cũ. */
  hpRegen: number;
  /** Tốc độ di chuyển gốc (world px/giây). Hiện engine.ts:6475 dùng chung 117.5. */
  moveSpeed: number;
  /** Sát thương gốc cho KỸ NĂNG (rules.ts:180–187, giữ TÁCH khỏi basicAttackDamage). */
  skillBaseDamage: number;
  /** Nhóm đòn đánh thường tham chiếu heroes.config.js (basicAttackDamage đọc từ ARCHETYPE_CONFIG). */
  basicAttackArchetype: BasicAttackArchetype;
  /** Tầm đánh thường quy chiếu (world px = ARCHETYPE_CONFIG.range * HERO_UNIT_TO_WORLD). */
  attackRange: number;
  /** Tốc độ đánh cơ bản (đòn/giây, đọc từ ARCHETYPE_CONFIG.attackSpeed). */
  attackSpeed: number;
  /** Thông số kỹ năng Q / E / R. */
  skills: Record<SkillKey, HeroSkillBalance>;
}

export interface SummonerSpellBalance {
  /** Hồi chiêu gốc (giây). */
  cooldown: number;
  /** Tầm thi triển (world px; 0 nếu tự thân). */
  range: number;
  /** Phép bổ trợ luôn có affectedByCdr = false. */
  affectedByCdr: boolean;
  /** Mã phím mặc định tham chiếu keybindings.ts (Hồi phục = KeyC, Tốc biến = KeyF). */
  keyDefault: string;
}

export interface LevelingBalanceConfig {
  /** Danh sách chế độ bật hệ thống XP & cấp độ. Mặc định chỉ ['training']. */
  enabledModes: GameMode[];
  /** Cấp độ tối đa. */
  maxLevel: number;
  /** XP cần để lên từ cấp 1 -> 2 (XP). */
  xpBase: number;
  /** XP tăng thêm cho mỗi cấp kế tiếp (XP). Công thức: xpBase + xpPerLevel * (level - 1). */
  xpPerLevel: number;
  /** % sát thương chung tăng thêm mỗi cấp (4% -> levelDamageMult = 1 + 0.04 * (level - 1)). */
  levelDamagePerLevelPct: number;
  /** Có khóa Q/E/R theo cấp độ không (mặc định false). */
  SKILL_GATING: boolean;
  /** Bảng cấp mở khóa Q/E/R nếu bật SKILL_GATING. */
  skillUnlockLevels: Record<SkillKey, number>;
}

export interface XpRewardsConfig {
  /** XP khi hạ hình nhân tiêu chuẩn (XP). */
  dummyStandard: number;
  /** XP khi hạ hình nhân đỡ đòn (XP). */
  dummyTank: number;
  /** XP khi hạ hình nhân di động (XP). */
  dummyMobile: number;
  /** XP khi hạ slime (XP). */
  slime: number;
  /** XP khi hạ skeleton (XP). */
  skeleton: number;
  /** XP khi hạ acolyte (XP). */
  acolyte: number;
  /** XP mặc định cho quái khác (XP). */
  enemyDefault: number;
  /** XP khi hạ bot PvP (XP). */
  bot: number;
}

export interface TrainingDummySpec {
  /** Máu tối đa của hình nhân (HP). */
  maxHp: number;
  /** % giảm sát thương nhận vào (0–85%). */
  damageReductionPct: number;
  /**
   * Biên độ tuần tra ngang theo đơn vị config (unit).
   * Quy đổi: 1 unit = HERO_UNIT_TO_WORLD = 42 world px, nên 6 unit = 252 px.
   */
  patrolDistanceUnits: number;
  /** Tốc độ tuần tra (world px/giây). */
  patrolSpeed: number;
  /** Thời gian chờ hồi sinh sau khi bị KO (giây). */
  respawnSeconds: number;
  /** Lượng XP thưởng mỗi lần hạ gục (XP). */
  xpReward: number;
}

export interface TrainingDummiesConfig {
  types: Record<TrainingDummyType, TrainingDummySpec>;
  /** Số lượng hình nhân mặc định trong Trường Luyện Tập. */
  defaultLayout: Record<TrainingDummyType, number>;
  /** Thời gian bất tử sau khi hồi sinh (giây). */
  respawnInvulnSeconds: number;
  /** Thời gian hiệu ứng fade-in khi xuất hiện lại (giây). */
  respawnFadeInSeconds: number;
}

export interface EnemyKindBalance {
  /** Máu tối đa gốc ở đợt 1 (HP). */
  maxHp: number;
  /** Sát thương mỗi đòn đánh (DMG). */
  damage: number;
  /** Tốc độ di chuyển gốc ở đợt 1 (world px/giây). */
  speed: number;
  /** Tốc độ tăng thêm mỗi đợt (world px/giây). */
  speedPerWave: number;
  /** Tầm phát hiện mục tiêu (world px). */
  aggroRange: number;
  /** Tầm tấn công (world px). */
  attackRange: number;
}

export interface WavesBalanceConfig {
  /** Tổng số đợt quái PvE. */
  maxWaves: number;
  /** Hệ số tăng HP mỗi đợt (0.18 = +18%/đợt). */
  waveHpScalePerWave: number;
  /** Số quái mỗi đợt theo thứ tự [đợt 1, đợt 2, đợt 3]. */
  enemyCounts: number[];
  /** Thời gian nghỉ giữa các đợt (giây). */
  interWaveDelaySeconds: number;
}

export interface BotDifficultySpec {
  /** Hệ số nhân máu tối đa của bot. */
  hpMult: number;
  /** Hệ số nhân sát thương của bot. */
  damageMult: number;
  /** Chu kỳ suy nghĩ tung chiêu của bot (giây; nhỏ hơn = phản ứng nhanh hơn). */
  skillThinkIntervalSeconds: number;
  /** Chu kỳ đổi hướng né/di chuyển ngang của bot (giây). */
  strafeSwitchIntervalSeconds: number;
}

export interface StatsPerLevelPct {
  /** % tăng máu tối đa mỗi cấp. */
  maxHp: number;
  /** % tăng mana tối đa mỗi cấp. */
  maxMana: number;
  /** % tăng sát thương chung mỗi cấp. */
  attackDamage: number;
  /** % tăng hồi máu mỗi cấp. */
  hpRegen: number;
  /** % tăng hồi mana mỗi cấp. */
  manaRegen: number;
  /** % tăng tốc đánh mỗi cấp. */
  attackSpeed: number;
  /** % tăng kháng hiệu ứng (tenacity) mỗi cấp. */
  tenacity: number;
  /** % tăng giảm hồi chiêu (CDR) mỗi cấp. */
  cooldownReduction: number;
  /** % tăng tốc chạy mỗi cấp. */
  moveSpeed: number;
}

export interface StatsCapsConfig {
  /** Trần giảm hồi chiêu (%). */
  cooldownReductionPct: number;
  /** Trần kháng hiệu ứng (%). */
  tenacityPct: number;
  /** Trần thưởng tốc đánh (%). */
  attackSpeedBonusPct: number;
  /** Trần thưởng tốc chạy (%). */
  moveSpeedBonusPct: number;
  /** Trần giảm sát thương nhận vào (%). Giữ 85 theo rules.ts:818 & engine.ts:8838. */
  damageReductionPct: number;
  /** Hồi chiêu tối thiểu sau CDR (giây). Kỹ năng thấp nhất hiện là Zoro E = 1.5s. */
  minCooldownSeconds: number;
  /** Thời gian miễn nhiễm CC sau khi hết chuỗi CC (giây; 0 = tắt). */
  ccImmunityAfterSeconds: number;
}

export interface CcTypeSpec {
  /** Thời lượng cơ sở tham chiếu (giây). */
  baseDuration: number;
  /** Có bị giảm bởi chỉ số kháng hiệu ứng (tenacity) không. */
  affectedByTenacity: boolean;
}

export interface GlobalsBalanceConfig {
  /** Hệ số nhân sát thương toàn cục (áp sau khi cộng % và chặn trần). */
  damageMultiplier: number;
  /** Hệ số nhân hồi chiêu toàn cục (1 = giữ nguyên). */
  cooldownScale: number;
  /** Hệ số nhân hồi mana toàn cục (1 = giữ nguyên). */
  manaRegenScale: number;
  /** Thời gian bất tử khi hồi sinh (giây). */
  respawnInvulnSeconds: number;
  /** Thời gian hiệu ứng lên cấp (giây). */
  levelUpVfxSeconds: number;
  /** Hệ số nhân HP cho chế độ PvP (rules.ts:22). */
  pvpHpMultiplier: number;
}

export interface BalanceConfig {
  heroes: Record<HeroId, HeroBalanceConfig>;
  summonerSpells: {
    heal: SummonerSpellBalance;
    flash: SummonerSpellBalance;
  };
  leveling: LevelingBalanceConfig;
  xpRewards: XpRewardsConfig;
  trainingDummies: TrainingDummiesConfig;
  enemies: Record<NonDummyEnemyKind, EnemyKindBalance>;
  waves: WavesBalanceConfig;
  bot: Record<BotDifficulty, BotDifficultySpec>;
  globals: GlobalsBalanceConfig;
  stats: {
    perLevelPct: StatsPerLevelPct;
    caps: StatsCapsConfig;
  };
  ccTypes: Record<CcType, CcTypeSpec>;
}

const DEFAULT_MOVE_SPEED = 117.5; // world px/giây (engine.ts:6475)
const DEFAULT_MANA_REGEN_PVE = 11; // MP/giây (engine.ts:6305)
const DEFAULT_MANA_REGEN_PVP = 13; // MP/giây (engine.ts:6305)

function makeSkill(
  cooldown: number,
  manaCost: number,
  range: number,
  opts?: Partial<HeroSkillBalance>
): HeroSkillBalance {
  return {
    cooldown,
    maxCharges: opts?.maxCharges ?? 1,
    rechargeInterval: opts?.rechargeInterval ?? 0,
    manaCost,
    damageMultiplierPct: opts?.damageMultiplierPct ?? 0,
    range,
    duration: opts?.duration ?? 0,
    bonusPerLevelPct: opts?.bonusPerLevelPct ?? 0,
    affectedByCdr: opts?.affectedByCdr ?? true,
  };
}

function makeHero(
  heroId: HeroId,
  maxHp: number,
  maxMana: number,
  skillBaseDamage: number,
  skills: Record<SkillKey, HeroSkillBalance>,
  manaRegen = DEFAULT_MANA_REGEN_PVE,
  manaRegenPvp = DEFAULT_MANA_REGEN_PVP
): HeroBalanceConfig {
  const archetype = HERO_ARCHETYPE_BY_ID[heroId] as BasicAttackArchetype;
  const archSpec = ARCHETYPE_CONFIG[archetype];
  return {
    maxHp,
    maxMana,
    manaRegen,
    manaRegenPvp,
    hpRegen: 0,
    moveSpeed: DEFAULT_MOVE_SPEED,
    skillBaseDamage,
    basicAttackArchetype: archetype,
    attackRange: archSpec.range * HERO_UNIT_TO_WORLD,
    attackSpeed: archSpec.attackSpeed,
    skills,
  };
}

function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (!Object.isFrozen(value)) {
    Object.freeze(value);
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

function deepClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepClone(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>)) {
    out[key] = deepClone((value as Record<string, unknown>)[key]);
  }
  return out as T;
}

const VALID_GAME_MODES = new Set<GameMode>(['pvp', 'training']);
const FORBIDDEN_PATH_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Nguồn số liệu mặc định gốc — đóng băng sâu, KHÔNG BAO GIỜ bị sửa lúc chạy.
 * Mọi giá trị ở cấp 1 khớp chính xác giá trị đang chạy trong rules.ts / engine.ts / keybindings.ts.
 */
export const DEFAULT_BALANCE_CONFIG: BalanceConfig = deepFreeze<BalanceConfig>({
  heroes: {
    zoro: makeHero('zoro', 120, 120, 24, {
      // rules.ts:114,202–206 | engine.ts:3758,3784,5074,5078,5646,5650 | skillTargeting.ts:99–103
      q: makeSkill(10, 25, 212, { damageMultiplierPct: 207, duration: 2.0 }),
      e: makeSkill(1.5, 20, 212, {
        maxCharges: 3,
        rechargeInterval: 10,
        damageMultiplierPct: 322,
        duration: 2.0,
      }),
      r: makeSkill(10, 35, 212, { damageMultiplierPct: 150, duration: 2.0 }),
    }),
    apocalypse: makeHero('apocalypse', 110, 120, 22, {
      q: makeSkill(6, 25, 210),
      e: makeSkill(8, 40, 210),
      r: makeSkill(25, 35, 210),
    }),
    chopper: makeHero('chopper', 120, 140, 22, {
      q: makeSkill(6, 25, 210),
      e: makeSkill(4, 30, 210, { maxCharges: 2, rechargeInterval: 8 }),
      r: makeSkill(25, 35, 210, { duration: 6.0 }),
    }),
    panda: makeHero('panda', 135, 120, 24, {
      q: makeSkill(8, 25, 192),
      e: makeSkill(6, 40, 212),
      r: makeSkill(20, 35, 212, { duration: 5.0 }),
    }),
    thor: makeHero('thor', 110, 150, 23, {
      q: makeSkill(3, 20, 210, { maxCharges: 2, rechargeInterval: 6 }),
      e: makeSkill(8, 45, 210),
      r: makeSkill(25, 35, 210),
    }),
    naruto: makeHero('naruto', 115, 100, 25, {
      q: makeSkill(5, 25, 140),
      e: makeSkill(8, 25, 212),
      r: makeSkill(25, 50, 212),
    }),
    kakashi: makeHero(
      'kakashi',
      100,
      150,
      24,
      {
        q: makeSkill(7, 10, 212),
        e: makeSkill(8, 25, 212),
        r: makeSkill(30, 75, 192),
      },
      0, // engine.ts:6304 — Kakashi không hồi mana tự nhiên
      0
    ),
    doraemon: makeHero('doraemon', 110, 150, 22, {
      q: makeSkill(8, 25, 210),
      e: makeSkill(8, 35, 210),
      r: makeSkill(25, 60, 210),
    }),
    luffy: makeHero('luffy', 135, 120, 24, {
      q: makeSkill(8, 25, 212),
      e: makeSkill(10, 40, 212),
      r: makeSkill(10, 40, 420),
    }),
    sasuke: makeHero('sasuke', 110, 100, 24, {
      q: makeSkill(6, 0, 212),
      e: makeSkill(8, 0, 120),
      r: makeSkill(20, 100, 192),
    }),
    kurumi: makeHero('kurumi', 108, 130, 24, {
      q: makeSkill(6, 20, 210, { damageMultiplierPct: 225, duration: 2.0 }),
      e: makeSkill(8, 30, 210, { damageMultiplierPct: 207, duration: 8.0 }),
      r: makeSkill(30, 55, 210, { damageMultiplierPct: 100, duration: 3.0 }),
    }),
    thanhgiong: makeHero('thanhgiong', 120, 120, 24, {
      q: makeSkill(8, 25, 210, { damageMultiplierPct: 225, duration: 1.8 }),
      e: makeSkill(8, 25, 210, { duration: 2.0 }),
      r: makeSkill(30, 50, 0, { duration: 8.0 }),
    }),
    shadowblade: makeHero(
      'shadowblade',
      108,
      100,
      24,
      {
        q: makeSkill(3, 0, 210, { damageMultiplierPct: 197, maxCharges: 2, rechargeInterval: 8 }),
        e: makeSkill(10, 0, 216, { damageMultiplierPct: 150, duration: 3.0 }),
        r: makeSkill(25, 0, 260, { damageMultiplierPct: 319, duration: 3.0 }),
      },
      0, // Shadowblade passively drains -5 MP/s inside engine.ts
      0
    ),
  },
  summonerSpells: {
    heal: {
      cooldown: 60, // keybindings.ts:20
      range: 0,
      affectedByCdr: false,
      keyDefault: 'KeyC', // keybindings.ts:33
    },
    flash: {
      cooldown: 120, // keybindings.ts:21
      range: 212, // keybindings.ts:22
      affectedByCdr: false,
      keyDefault: 'KeyF', // keybindings.ts:34
    },
  },
  leveling: {
    enabledModes: ['training'],
    maxLevel: 15,
    xpBase: 100,
    xpPerLevel: 50,
    levelDamagePerLevelPct: 4, // 1 + 0.04 * (level - 1)
    SKILL_GATING: false,
    skillUnlockLevels: {
      q: 1,
      e: 1,
      r: 1,
    },
  },
  xpRewards: {
    dummyStandard: 20,
    dummyTank: 60,
    dummyMobile: 40,
    slime: 15,
    skeleton: 20,
    acolyte: 20,
    enemyDefault: 25,
    bot: 150,
  },
  trainingDummies: {
    types: {
      standard: {
        maxHp: 500, // HP
        damageReductionPct: 0, // %
        patrolDistanceUnits: 0, // unit (0 px)
        patrolSpeed: 0, // world px/giây
        respawnSeconds: 3, // giây
        xpReward: 20, // XP
      },
      tank: {
        maxHp: 3000, // HP
        damageReductionPct: 30, // %
        patrolDistanceUnits: 0, // unit (0 px)
        patrolSpeed: 0, // world px/giây
        respawnSeconds: 5, // giây
        xpReward: 60, // XP
      },
      mobile: {
        maxHp: 800, // HP
        damageReductionPct: 0, // %
        // 1 unit = HERO_UNIT_TO_WORLD = 42 world px, nên 6 unit = 252 px.
        patrolDistanceUnits: 6,
        patrolSpeed: 65, // world px/giây
        respawnSeconds: 4, // giây
        xpReward: 40, // XP
      },
    },
    defaultLayout: {
      standard: 3,
      tank: 2,
      mobile: 1,
    },
    respawnInvulnSeconds: 0.5, // giây
    respawnFadeInSeconds: 0.35, // giây
  },
  enemies: {
    // rules.ts:1573–1669
    slime: {
      maxHp: 46, // HP
      damage: 14, // DMG
      speed: 78, // world px/giây
      speedPerWave: 8, // world px/giây mỗi đợt
      aggroRange: 270, // world px
      attackRange: 105, // world px
    },
    skeleton: {
      maxHp: 76, // HP
      damage: 20, // DMG
      speed: 102, // world px/giây
      speedPerWave: 8, // world px/giây mỗi đợt
      aggroRange: 330, // world px
      attackRange: 54, // world px
    },
    acolyte: {
      maxHp: 58, // HP
      damage: 16, // DMG
      speed: 86, // world px/giây
      speedPerWave: 6, // world px/giây mỗi đợt
      aggroRange: 380, // world px
      attackRange: 275, // world px
    },
  },
  waves: {
    maxWaves: 3, // rules.ts:19
    waveHpScalePerWave: 0.18, // rules.ts:1544
    enemyCounts: [5, 6, 7], // rules.ts:1672–1702
    interWaveDelaySeconds: 0, // giây
  },
  bot: {
    easy: {
      hpMult: 0.85,
      damageMult: 0.75,
      skillThinkIntervalSeconds: 0.85, // giây
      strafeSwitchIntervalSeconds: 1.8, // giây
    },
    medium: {
      hpMult: 1, // mặc định khớp engine.ts:1067
      damageMult: 1,
      skillThinkIntervalSeconds: 0.45, // engine.ts:1067
      strafeSwitchIntervalSeconds: 1.4, // engine.ts:1067
    },
    hard: {
      hpMult: 1.2,
      damageMult: 1.15,
      skillThinkIntervalSeconds: 0.25, // giây
      strafeSwitchIntervalSeconds: 0.9, // giây
    },
  },
  globals: {
    damageMultiplier: 1,
    cooldownScale: 1,
    manaRegenScale: 1,
    respawnInvulnSeconds: 0.5, // giây
    levelUpVfxSeconds: 0.6, // giây
    pvpHpMultiplier: 4, // rules.ts:22
  },
  stats: {
    perLevelPct: {
      maxHp: 8,
      maxMana: 5,
      attackDamage: 4,
      hpRegen: 4, // chưa có tác dụng vì gốc = 0
      manaRegen: 3,
      attackSpeed: 2,
      tenacity: 1,
      cooldownReduction: 0,
      moveSpeed: 0,
    },
    caps: {
      cooldownReductionPct: 40, // %
      tenacityPct: 60, // %
      attackSpeedBonusPct: 100, // %
      moveSpeedBonusPct: 60, // %
      damageReductionPct: 85, // % — rules.ts:818 & engine.ts:8838
      minCooldownSeconds: 0.5, // giây — thấp nhất hiện có: Zoro E = 1.5s
      ccImmunityAfterSeconds: 0, // giây
    },
  },
  ccTypes: {
    stun: { baseDuration: 1.0, affectedByTenacity: true },
    root: { baseDuration: 1.5, affectedByTenacity: true },
    silence: { baseDuration: 1.5, affectedByTenacity: true },
    slow: { baseDuration: 2.0, affectedByTenacity: true },
    knockback: { baseDuration: 0.25, affectedByTenacity: false },
  },
});

/** Bản sao đang chạy trong phiên — chỉ sửa thông qua setBalanceOverride / resetBalanceOverrides. */
export const BALANCE_CONFIG: BalanceConfig = deepClone(DEFAULT_BALANCE_CONFIG);

export interface BalanceValidationResult {
  valid: boolean;
  warnings: string[];
}

function isValidNumber(value: unknown, allowNegative = false): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    (allowNegative ? true : value >= 0)
  );
}

function validateValueAgainstTemplate(
  target: Record<string, unknown>,
  template: Record<string, unknown>,
  prefix: string,
  warnings: string[]
): void {
  for (const key of Object.keys(template)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const defVal = template[key];
    const curVal = target[key];

    if (typeof defVal === 'number') {
      if (!isValidNumber(curVal, false)) {
        const msg = `[balance.config] Trường '${path}' không hợp lệ (${String(curVal)}), dùng mặc định ${defVal}.`;
        warnings.push(msg);
        console.warn(msg);
        target[key] = defVal;
      }
    } else if (typeof defVal === 'boolean') {
      if (typeof curVal !== 'boolean') {
        const msg = `[balance.config] Trường '${path}' sai kiểu (${String(curVal)}), dùng mặc định ${String(defVal)}.`;
        warnings.push(msg);
        console.warn(msg);
        target[key] = defVal;
      }
    } else if (typeof defVal === 'string') {
      if (typeof curVal !== 'string' || curVal.trim().length === 0) {
        const msg = `[balance.config] Trường '${path}' sai kiểu (${String(curVal)}), dùng mặc định '${defVal}'.`;
        warnings.push(msg);
        console.warn(msg);
        target[key] = defVal;
      }
    } else if (Array.isArray(defVal)) {
      if (!Array.isArray(curVal)) {
        const msg = `[balance.config] Trường '${path}' phải là mảng, dùng mặc định.`;
        warnings.push(msg);
        console.warn(msg);
        target[key] = deepClone(defVal);
      } else if (path === 'leveling.enabledModes') {
        const validModes = curVal.filter(
          (item): item is GameMode =>
            typeof item === 'string' && VALID_GAME_MODES.has(item as GameMode)
        );
        if (validModes.length !== curVal.length) {
          const msg = `[balance.config] Trường '${path}' chứa mode không hợp lệ, dùng mặc định.`;
          warnings.push(msg);
          console.warn(msg);
          target[key] = deepClone(defVal);
        }
      } else if (defVal.every((x) => typeof x === 'number')) {
        if (!curVal.every((x) => isValidNumber(x, false))) {
          const msg = `[balance.config] Trường '${path}' chứa số âm/NaN, dùng mặc định.`;
          warnings.push(msg);
          console.warn(msg);
          target[key] = deepClone(defVal);
        }
      }
    } else if (defVal !== null && typeof defVal === 'object') {
      if (curVal === null || typeof curVal !== 'object' || Array.isArray(curVal)) {
        const msg = `[balance.config] Trường '${path}' bị thiếu hoặc sai cấu trúc, dùng mặc định.`;
        warnings.push(msg);
        console.warn(msg);
        target[key] = deepClone(defVal);
      } else {
        validateValueAgainstTemplate(
          curVal as Record<string, unknown>,
          defVal as Record<string, unknown>,
          path,
          warnings
        );
      }
    }
  }
}

/**
 * Kiểm tra config lúc khởi động: nếu thiếu trường, sai kiểu, âm, hoặc NaN/Infinity
 * thì in cảnh báo rõ tên trường và khôi phục về mặc định (không throw).
 */
export function validateBalanceConfig(
  config: BalanceConfig = BALANCE_CONFIG,
  defaults: BalanceConfig = DEFAULT_BALANCE_CONFIG
): BalanceValidationResult {
  const warnings: string[] = [];
  if (!config || typeof config !== 'object') {
    const msg = '[balance.config] Config gốc bị thiếu hoặc sai kiểu, không thể kiểm tra.';
    warnings.push(msg);
    console.warn(msg);
    return { valid: false, warnings };
  }
  validateValueAgainstTemplate(
    config as unknown as Record<string, unknown>,
    defaults as unknown as Record<string, unknown>,
    '',
    warnings
  );
  return { valid: warnings.length === 0, warnings };
}

/** Đọc bản config đang chạy trong phiên. */
export function getBalance(): BalanceConfig {
  return BALANCE_CONFIG;
}

/**
 * Chỉnh một trường trong bản chạy theo đường dẫn chấm (ví dụ: 'globals.damageMultiplier').
 * Chỉ có hiệu lực trong phiên chơi, KHÔNG sửa DEFAULT_BALANCE_CONFIG hay file gốc.
 * Nếu path không tồn tại hoặc giá trị sai kiểu / âm / NaN thì in cảnh báo, giữ nguyên giá trị cũ và trả về false.
 */
export function setBalanceOverride(path: string, value: unknown): boolean {
  if (typeof path !== 'string' || path.trim().length === 0) {
    console.warn(`[balance.config] Đường dẫn override không hợp lệ: '${String(path)}'.`);
    return false;
  }
  const parts = path.split('.');
  if (parts.some((part) => !part || FORBIDDEN_PATH_KEYS.has(part))) {
    console.warn(`[balance.config] Từ chối đường dẫn override không an toàn: '${path}'.`);
    return false;
  }

  let defCursor: unknown = DEFAULT_BALANCE_CONFIG;
  let runCursor: unknown = BALANCE_CONFIG;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (
      defCursor === null ||
      typeof defCursor !== 'object' ||
      runCursor === null ||
      typeof runCursor !== 'object' ||
      !Object.prototype.hasOwnProperty.call(defCursor, key)
    ) {
      console.warn(`[balance.config] Không tìm thấy đường dẫn override '${path}'.`);
      return false;
    }
    defCursor = (defCursor as Record<string, unknown>)[key];
    runCursor = (runCursor as Record<string, unknown>)[key];
  }

  const leaf = parts[parts.length - 1];
  if (
    defCursor === null ||
    typeof defCursor !== 'object' ||
    runCursor === null ||
    typeof runCursor !== 'object' ||
    !Object.prototype.hasOwnProperty.call(defCursor, leaf)
  ) {
    console.warn(`[balance.config] Không tìm thấy trường override '${path}'.`);
    return false;
  }

  const defLeaf = (defCursor as Record<string, unknown>)[leaf];
  const runObj = runCursor as Record<string, unknown>;

  if (typeof defLeaf === 'number') {
    if (!isValidNumber(value, false)) {
      console.warn(
        `[balance.config] Override '${path}' bị từ chối: cần số >= 0 hữu hạn, nhận ${String(value)}. Giữ nguyên giá trị cũ.`
      );
      return false;
    }
    runObj[leaf] = value;
    return true;
  }

  if (typeof defLeaf === 'boolean') {
    if (typeof value !== 'boolean') {
      console.warn(
        `[balance.config] Override '${path}' bị từ chối: cần boolean, nhận ${String(value)}. Giữ nguyên giá trị cũ.`
      );
      return false;
    }
    runObj[leaf] = value;
    return true;
  }

  if (typeof defLeaf === 'string') {
    if (typeof value !== 'string' || value.trim().length === 0) {
      console.warn(
        `[balance.config] Override '${path}' bị từ chối: cần chuỗi không rỗng, nhận ${String(value)}. Giữ nguyên giá trị cũ.`
      );
      return false;
    }
    runObj[leaf] = value;
    return true;
  }

  if (Array.isArray(defLeaf)) {
    if (!Array.isArray(value)) {
      console.warn(
        `[balance.config] Override '${path}' bị từ chối: cần mảng. Giữ nguyên giá trị cũ.`
      );
      return false;
    }
    if (path === 'leveling.enabledModes') {
      const valid = value.every(
        (item) => typeof item === 'string' && VALID_GAME_MODES.has(item as GameMode)
      );
      if (!valid) {
        console.warn(
          `[balance.config] Override '${path}' bị từ chối: chứa chế độ chơi không hợp lệ. Giữ nguyên giá trị cũ.`
        );
        return false;
      }
    } else if (defLeaf.every((item) => typeof item === 'number')) {
      if (!value.every((item) => isValidNumber(item, false))) {
        console.warn(
          `[balance.config] Override '${path}' bị từ chối: mảng chứa số âm/NaN. Giữ nguyên giá trị cũ.`
        );
        return false;
      }
    }
    runObj[leaf] = deepClone(value);
    return true;
  }

  console.warn(
    `[balance.config] Override '${path}' bị từ chối: chỉ hỗ trợ chỉnh giá trị lá (number/boolean/string/array).`
  );
  return false;
}

/** Khôi phục toàn bộ BALANCE_CONFIG về bản mặc định DEFAULT_BALANCE_CONFIG. */
export function resetBalanceOverrides(): BalanceConfig {
  const fresh = deepClone(DEFAULT_BALANCE_CONFIG);
  for (const key of Object.keys(fresh) as Array<keyof BalanceConfig>) {
    (BALANCE_CONFIG as unknown as Record<string, unknown>)[key] = fresh[key];
  }
  return BALANCE_CONFIG;
}

/** Xuất JSON của bản config đang chạy để dán lại vào file cấu hình. */
export function exportBalanceJson(): string {
  return JSON.stringify(BALANCE_CONFIG, null, 2);
}

/** Quy đổi biên độ tuần tra hình nhân di động từ unit sang world px. */
export function getMobileDummyPatrolDistancePx(
  config: BalanceConfig = BALANCE_CONFIG
): number {
  return config.trainingDummies.types.mobile.patrolDistanceUnits * HERO_UNIT_TO_WORLD;
}

/** Hằng số riêng cho chế độ Roguelite PvE (giữ nguyên DEFAULT_BALANCE_CONFIG để không đổi hành vi pvp/training). */
export const ROGUELITE_BALANCE_CONSTANTS = deepFreeze({
  maxWaves: 8,
  restSecondsBetweenWaves: 10,
  maxLootItems: 120,
  lootMagnetRadius: 175,
  lootPickupRadius: 26,
  lootBuffDurationSec: 7,
  hasteBuffSpeedPct: 0.28,
  damageBuffMult: 1.25,
  levelUpHealPct: 0.15,
  xpBase: 90,
  xpPerLevel: 45,
  maxLevel: 15,
});
