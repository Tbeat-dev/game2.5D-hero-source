import type { HeroId, TankId } from '../catalog/tanks/catalog';
import type { ZoroSkinId } from '../catalog/zoroCatalog';
import type { ActorComboRuntime } from './combos/types';
import type { MobaAutoAttackRuntime } from './basicAutoAttack/types';

export type { HeroId, TankId, ZoroSkinId };
import type { ControllerKind, UnitTeam } from './units';

export type { ControllerKind, UnitTeam };

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
export type GameMode = 'pvp' | 'training';
export type WaveState = 'idle' | 'wave_active' | 'rest' | 'boss_ready' | 'boss_active' | 'cleared';
export type BossPhase = 1 | 2 | 3;
export type BossTelegraphShape = 'circle' | 'line';
export type LootKind = 'exp' | 'gold' | 'heal' | 'buff';
export type LootBuffKind = 'haste' | 'damage';

export function isPveLike(mode: GameMode): boolean {
  return mode === 'training';
}

export type EnemyKind = 'slime' | 'skeleton' | 'acolyte' | 'dummy';
export type EnemyAIState = 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'ko';
export type EnemyArchetype = 'melee' | 'ranged' | 'fast' | 'tank' | 'elite' | 'boss';
export type EnemyAiState = 'spawn' | 'idle' | 'chase' | 'attack' | 'take_damage' | 'death';
export type ChestReward = 'heal' | 'sword';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'pillar' | 'wall' | 'tree' | 'obelisk';
}

export interface WaterPool {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface Brazier {
  x: number;
  y: number;
  radius: number;
  phase: number;
}

export interface GrassTuft {
  x: number;
  y: number;
  blades: number;
  height: number;
  phase: number;
  tint: number;
}

export interface Firefly {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  color: string;
}

export interface Chest {
  id: string;
  x: number;
  y: number;
  opened: boolean;
  openAnim: number;
  reward: ChestReward;
  label: string;
}

export interface AfterImage {
  x: number;
  y: number;
  facingAngle: number;
  alpha: number;
  tint: string;
  heroId?: HeroId;
  zoroSkin?: ZoroSkinId;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  comboStep: number;
  life: number;
  maxLife: number;
  swordLevel: number;
  color?: string;
}

export interface SpriteEffect {
  id: number;
  anim: string;
  tankId?: TankId;
  x: number;
  y: number;
  angle: number;
  scale: number;
  elapsed: number;
  playbackRate?: number;
  loop?: boolean;
  attachToPlayer?: boolean;
  attachOwner?: 'player' | 'bot';
  attachTag?: string;
  attachCloneId?: number;
  attachProjectileId?: number;
  attachZoneId?: number;
  maxDuration?: number;
  isSpherical?: boolean;
  flipY?: boolean;
  tiltRad?: number;
  elevationMeters?: number;
}

export interface ZoneEffect {
  id: number;
  kind:
    | 'thorField'
    | 'thorStrikeCue'
    | 'chopperAura'
    | 'narutoVortex'
    | 'kakashiKamui'
    | 'kakashiWood'
    | 'doraemonTrap'
    | 'doraemonSpaceCue'
    | 'doraemonPortal'
    | 'sasukeSusanooRing'
    | 'sasukeIndraCue'
    | 'sasukeDecoy'
    | 'kurumiTimeField'
    | 'shadowField';
  owner?: 'player' | 'bot';
  ownerActorId?: number;
  x: number;
  y: number;
  facingAngle?: number;
  radius: number;
  delay: number;
  life: number;
  maxLife: number;
  detonated: boolean;
  damage: number;
  power: number;
  tickTimer: number;
  ticksLeft: number;
}

export interface DelayedEvent {
  id: number;
  remaining: number;
  owner?: 'player' | 'bot';
  ownerActorId?: number;
  kind: 'apocBurstShot' | 'kakashiThunder' | 'luffyGatlingWave' | 'luffyGear5RockImpact';
  dirX: number;
  dirY: number;
  power: number;
}

export interface ForcedMotion {
  vx: number;
  vy: number;
  remaining: number;
  kind:
    | 'pandaRoll'
    | 'narutoDash'
    | 'narutoRetreat'
    | 'kakashiDash'
    | 'luffyPush'
    | 'sasukeDash'
    | 'assassinDash'
    | 'dodge'
    | 'kurumiDash'
    | 'thachRoll'
    | 'shadowDash';
  power: number;
  hitIds: Set<number>;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  speed: number;
  radius: number;
  damage: number;
  powerSnapshot?: number;
  fromPlayer: boolean;
  ownerActorId?: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  pierce?: boolean;
  hitIds?: Set<number>;
  throughWalls?: boolean;
  stopOnWalls?: boolean;
  slowDuration?: number;
  slowPct?: number;
  stunDuration?: number;
  knockbackDist?: number;
  explosionRadius?: number;
  targetX?: number;
  targetY?: number;
  passThroughUnits?: boolean;
  appliesOniMark?: boolean;
  appliesThorPassive?: boolean;
  trueDmgMissingPct?: number;
  homingTargetId?: number;
  chainCount?: number;
  chainMax?: number;
  pelletBudget?: Map<number, number>;
  pelletCap?: number;
  isApocMissile?: boolean;
  isPandaBasic?: boolean;
  isZoroBasic?: boolean;
  isNarutoBasic?: boolean;
  isNarutoEnhanced?: boolean;
  isNarutoShuriken?: boolean;
  isKakashiQShot?: boolean;
  isKakashiThirdQShot?: boolean;
  isDoraemonSpaceOrb?: boolean;
  isKurumiBasic?: boolean;
  isKurumiBeam?: boolean;
  isKurumiCritBeam?: boolean;
  isKurumiRShot?: boolean;
  isThachSpaceArrow?: boolean;
  isThachQArrow?: boolean;
  isShadowBasic?: boolean;
  isShadowEmpoweredOrb?: boolean;
  shadowBounceCount?: number;
  shadowBounceMax?: number;
  isDoraemonPortalShot?: boolean;
  doraemonCueZoneId?: number;
  appliesAmaterasu?: boolean;
  amaterasuForm?: boolean;
  isBasicAttack?: boolean;
  isCrit?: boolean;
  maxRange?: number;
  isSkill?: boolean;
  zoroSkin?: ZoroSkinId;
  tankId?: TankId;
  bulletUrl?: string;
  bulletCols?: number;
  bulletFrameWidth?: number;
  bulletFrameHeight?: number;
  bulletFps?: number;
  bulletRenderWidth?: number;
  bulletRenderHeight?: number;
  impactAnim?: string;
  impactAnimScale?: number;
  isSpherical?: boolean;
  elapsed: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  glow: boolean;
}

export interface Player {
  id: number;
  isBot?: boolean;
  team?: UnitTeam | 'player' | 'bot';
  controllerKind?: ControllerKind;
  heroId: HeroId;
  tankId?: TankId;
  zoroSkin: ZoroSkinId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  shield: number;
  shieldTimer: number;
  shieldSource?: 'chopperPassive' | 'pandaQ' | 'luffyR';
  chopperShieldReturnTimer: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  baseMaxHp?: number;
  baseMaxMana?: number;
  level?: number;
  xp?: number;
  levelUpTimer?: number;
  levelDamageMult?: number;
  tenacityPct?: number;
  swordLevel: number;
  baseDamage: number;
  facingAngle: number;
  walkDist: number;
  moveAnimTime: number;
  isMoving: boolean;
  squashX: number;
  squashY: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  dashSealedTimer: number;
  iframeTimer: number;
  hitFlashTimer: number;
  whiteFlashTimer: number;
  spriteTiltRad: number;
  spriteLiftMeters: number;
  attackTimer: number;
  spriteAttackTimer?: number;
  attackCooldown: number;
  comboStep: number;
  comboResetTimer: number;
  comboChainWindowTimer: number;
  comboRuntime: ActorComboRuntime | null;
  mobaAutoAttack?: MobaAutoAttackRuntime | null;
  skillCooldown: number;
  attackBuffered: boolean;
  attackBufferTimer: number;
  dashBuffered: boolean;
  dashBufferTimer: number;
  afterImageTick: number;

  // Q / E / R cooldowns & multi-charges
  qCd: number;
  qMaxCd: number;
  qCharges: number;
  qMaxCharges: number;
  qRechargeTimer: number;
  qRechargeInterval: number;
  eCd: number;
  eMaxCd: number;
  eCharges: number;
  eMaxCharges: number;
  eRechargeTimer: number;
  eRechargeInterval: number;
  rCd: number;
  rMaxCd: number;
  rCharges: number;
  rMaxCharges: number;
  rRechargeTimer: number;
  rRechargeInterval: number;

  // Summoner spells (Heal & Flash)
  healCd: number;
  healMaxCd: number;
  flashCd: number;
  flashMaxCd: number;

  windupTimer: number;
  windupSlot: 'q' | 'e' | 'r' | null;
  windupAimX: number;
  windupAimY: number;
  windupTargetId?: number;
  speedBoostTimer: number;
  speedBoostPct: number;
  damageReduction: number;
  damageReductionTimer: number;
  forcedMotion: ForcedMotion | null;

  // Zoro
  scatterShots: number;
  parryTimer: number;
  reflectCharges: number;
  reflectWindowTimer: number;

  // Apocalypse
  apocReloadTimer: number;
  apocBurstReady: boolean;
  apocCastBurstCount: number;
  apocAspdBoostTimer: number;
  apocPassiveCd: number;
  apocHealTicks: number;
  apocHealTickTimer: number;

  // Chopper & Panda auras
  chopperAura: { remaining: number; tickTimer: number; power: number } | null;
  pandaAura: { remaining: number; tickTimer: number; power: number } | null;

  // Naruto
  narutoShots: number;
  narutoQBuffTimer: number;
  narutoNineTailsTimer: number;
  narutoEnergyTimer: number;
  narutoEMarkTimer: number;
  narutoCloneStacks: number;
  narutoCloneMarkTimer: number;

  // Kakashi
  kakashiQShots: number;
  kakashiQBuffTimer: number;
  kakashiBorrowedHeroId: HeroId | null;
  kakashiEmpowerTimer: number;
  kakashiVanishTimer: number;
  kakashiPassiveStacks: number;
  kakashiPassiveTimer: number;
  kakashiSubCd: number;
  kakashiStealthTimer: number;
  kakashiEnergyTimer: number;

  // Doraemon
  doraemonFlightTimer: number;
  doraemonPassiveCd: number;
  doraemonPortalTimer: number;
  doraemonPortalOwnerId?: number;
  doraemonPortalPower?: number;
  doraemonTrapHealCd: number;
  doraemonTrapTickCd: number;
  doraemonEMarkTimer: number;
  doraemonSpaceMarkTimer: number;
  amaterasuAttackerId?: number;

  // Luffy
  luffyPassiveCd: number;
  luffyChannelTimer: number;
  luffyChannelAngle: number;
  luffyGear5Active: boolean;
  luffyGear5Elapsed: number;
  luffyGear5StartX: number;
  luffyGear5StartY: number;
  luffyGear5TargetX: number;
  luffyGear5TargetY: number;
  luffyGear5Power: number;
  luffyGear5Impacted: boolean;

  // Sasuke
  sasukeSusanooTimer: number;
  sasukeIndraReadyTimer: number;
  sasukeCounterStanceTimer: number;
  sasukeCounterMarkTimer: number;
  sasukeCounterTargetId: number;
  sasukeStealthTimer: number;
  sasukeWardCount: number;
  sasukeWardTimer: number;
  sasukeEnergyTimer: number;
  sasukeEMarkTimer: number;
  amaterasuTimer: number;
  amaterasuTickTimer: number;
  amaterasuSpreadTimer: number;
  amaterasuChainEnd: number;
  amaterasuPower: number;
  amaterasuOwner?: 'player' | 'bot';
  amaterasuForm: boolean;

  // Kurumi (10000095)
  kurumiComboCount: number;
  kurumiComboTimer: number;
  kurumiEmpoweredBeam: number; // 0 = none, 1 = 370210 (225%), 2 = 370220 (450% crit + heal)
  kurumiEmpoweredTimer: number;

  // Thạch Sanh (10000063, id 'thanhgiong')
  thachSpaceTimer: number;

  // Shadowblade (10000108)
  shadowEmpoweredTimer: number;
  shadowBasicBlockTimer: number;
  shadowUntargetableTimer: number;
  shadowEnergyDrainTimer: number;

  // PvP debuffs & marks
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  slowTimer: number;
  slowPct: number;
  oniMarkTimer: number;
  thorMarkStacks: number;
  thorMarkTimer: number;
  thorMarkImmunityTimer: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  team?: UnitTeam;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  xpGranted?: boolean;
  dummyType?: 'standard' | 'tank' | 'mobile';
  dummyRespawnTimer?: number;
  dummyInvulnTimer?: number;
  dummyFadeInTimer?: number;
  dummyDamageReductionPct?: number;
  dummyXpReward?: number;
  dummyRespawnSeconds?: number;
  dummyPatrolHalfRange?: number;
  dummyPatrolSpeed?: number;
  dummyPatrolDir?: 1 | -1;
  speed: number;
  damage: number;
  aggroRange: number;
  attackRange: number;
  homeX: number;
  homeY: number;
  patrolAngle: number;
  patrolTimer: number;
  aiState: EnemyAIState;
  stateTimer: number;
  aimAngle: number;
  hitFlashTimer: number;
  whiteFlashTimer: number;
  koTimer: number;
  squashX: number;
  squashY: number;
  walkDist: number;
  didDealAttackDamage: boolean;
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  slowTimer: number;
  slowPct: number;
  oniMarkTimer: number;
  thorMarkStacks: number;
  thorMarkTimer: number;
  thorMarkImmunityTimer: number;
  narutoEMarkTimer: number;
  narutoCloneStacks: number;
  narutoCloneMarkTimer: number;
  doraemonTrapTickCd: number;
  doraemonEMarkTimer: number;
  doraemonSpaceMarkTimer: number;
  amaterasuTimer: number;
  amaterasuTickTimer: number;
  amaterasuSpreadTimer: number;
  amaterasuChainEnd: number;
  amaterasuPower: number;
  amaterasuForm: boolean;
  sasukeEMarkTimer: number;
  luffyPushVx: number;
  luffyPushVy: number;
  luffyPushRemaining: number;
  isDummy?: boolean;
  idleRegenTimer?: number;
  // Roguelite Phase 3 optional fields
  archetype?: EnemyArchetype;
  rogueliteState?: EnemyAiState;
  attackPhase?: 'windup' | 'active' | 'recovery';
  attackCooldown?: number;
  telegraphRadius?: number;
  telegraphProgress?: number;
  telegraphX?: number;
  telegraphY?: number;
  lungeDirX?: number;
  lungeDirY?: number;
  deathHandled?: boolean;
  isElite?: boolean;
  eliteSkillCd?: number;
  eliteUseFanNext?: boolean;
  knockbackResist?: number;
  stunResist?: number;
  strafeSign?: 1 | -1;
  scaleMult?: number;
  bossPhase?: BossPhase;
  rogueliteDormant?: boolean;
  roguelitePackId?: string;
}

export interface BotHudSnapshot {
  heroId: HeroId;
  zoroSkin: ZoroSkinId;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  stunned: boolean;
  rooted: boolean;
  silenced: boolean;
  auraActive: boolean;
  parryActive: boolean;
  sasukeSusanoo?: boolean;
  sasukeWards?: number;
}

export interface RogueliteActiveBuffHud {
  kind: LootBuffKind;
  remaining: number;
  label: string;
}

export type UpgradeRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type RogueliteUpgradeId =
  | 'dmg_boost'
  | 'max_hp'
  | 'instant_heal'
  | 'shield_boost'
  | 'move_speed'
  | 'cdr'
  | 'range_aoe'
  | 'crit_chance'
  | 'crit_damage'
  | 'extra_projectiles'
  | 'attack_speed'
  | 'gold_bounty';

export interface RogueliteUpgradeChoice {
  id: RogueliteUpgradeId;
  rarity: UpgradeRarity;
  name: string;
  description: string;
  iconKey: string;
  value: number;
}

export interface RogueliteLevelUpModalHud {
  level: number;
  pendingCount: number;
  choices: readonly RogueliteUpgradeChoice[];
  gold?: number;
  rerollCost?: number;
  rerollCount?: number;
  minRarity?: UpgradeRarity;
}

export interface RogueliteStatsHud {
  damageMult: number;
  maxHpMult: number;
  moveSpeedBonusPct: number;
  cdrPct: number;
  rangeAoeBonusPct: number;
  critChancePct: number;
  critDamageMult: number;
  extraProjectiles: number;
  attackSpeedBonusPct: number;
  totalUpgradesPicked: number;
}

export interface BossTelegraphSnapshot {
  active: boolean;
  id: number;
  shape: BossTelegraphShape;
  x: number;
  y: number;
  radius: number;
  endX: number;
  endY: number;
  width: number;
  progress: number;
  phase: BossPhase;
  color: string;
}

export interface BossHudState {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  stagger?: number;
  maxStagger?: number;
  staggerBroken?: boolean;
}

export interface RogueliteRunSummary {
  runGold: number;
  totalGold: number;
  bestWave: number;
  bestClearTimeSec: number | null;
  totalClears: number;
  totalRuns: number;
  victory: boolean;
}

export interface RogueliteHudState {
  wave: number;
  totalWaves: number;
  waveState: WaveState;
  remainingEnemies: number;
  restTimer: number;
  bannerText: string;
  level: number;
  exp: number;
  expToNext: number;
  pendingLevelUps: number;
  gold: number;
  activeBuff?: RogueliteActiveBuffHud;
  combo?: number;
  overdrive?: number;
  overdriveActive?: boolean;
  overdriveRemaining?: number;
}

export interface RogueliteSkillLocksHud {
  q: boolean;
  e: boolean;
  r: boolean;
  unlockWave: {
    q: number;
    e: number;
    r: number;
  };
  unlockLabel?: {
    q: string;
    e: string;
    r: string;
  };
}

export type QuestItemKind = 'chest' | 'shrine' | 'pack' | 'portal' | 'wave' | 'boss';

export interface QuestItem {
  id: string;
  kind: QuestItemKind;
  label: string;
  current: number;
  target: number;
  done: boolean;
  isOptional: boolean;
  distM: number;
  x: number;
  y: number;
  pinned: boolean;
}

export interface RogueliteStageHudState {
  stage: number;
  totalStages: number;
  stageType: 'explore' | 'combat' | 'boss';
  biome: string;
  objectiveText: string;
  portalOpen: boolean;
  fadeAlpha: number;
  quests?: QuestItem[];
  currentZone?: { id: string; label: string; version: number };
}

export interface StageObjectSnapshotItem {
  kind: 'chest' | 'shrine' | 'portal' | 'waypoint';
  id: string;
  label: string;
  subKind: string;
  x: number;
  y: number;
  radius: number;
  active: boolean;
  completed: boolean;
  locked: boolean;
  progress: number;
}

export interface StageCompassSnapshot {
  kind: 'chest' | 'shrine' | 'guard_pack' | 'portal';
  id: string;
  label: string;
  x: number;
  y: number;
  distance: number;
  angle: number;
}

export type CitadelNpcId = 'blacksmith' | 'alchemist' | 'runemaster';
export type VillageNpcId = CitadelNpcId | 'merchant';

export interface HubHudMaterialCounts {
  wood: number;
  rice: number;
  herb: number;
  ore: number;
  resin: number;
}

export interface HubHudSeedCounts {
  rice: number;
  herb: number;
}

export interface HubHudFarmPlot {
  id: string;
  crop: 'rice' | 'herb' | null;
  stage: number;
  progressSec: number;
}

export interface HubHudLumberNode {
  id: string;
  hp: number;
  maxHp: number;
  regrowSec: number;
  isSpiritTree?: boolean;
}

export interface HubHudOreNode {
  id: string;
  hp: number;
  maxHp: number;
  regrowSec: number;
}

export interface HubHudVillageWaypoint {
  id: 'plaza' | 'logging' | 'market';
  label: string;
  districtId: string;
  x: number;
  y: number;
  unlocked: boolean;
}

export interface HubHudState {
  inHub: boolean;
  metaGold: number;
  nearbyNpcId: CitadelNpcId | null;
  activeNpcModal: CitadelNpcId | null;
  potionBelt: string[];
  activePotionBuffTimer: number;
  bonusDmgPct: number;
  bonusFlatDmg: number;
  nearExpeditionGate?: boolean;
  materials?: HubHudMaterialCounts;
  seeds?: HubHudSeedCounts;
  farmPlots?: HubHudFarmPlot[];
  lumberNodes?: HubHudLumberNode[];
  oreNodes?: HubHudOreNode[];
  nearbyFarmPlotId?: string | null;
  nearbyTreeId?: string | null;
  nearbyOreId?: string | null;
  nearbyVillageNpcId?: VillageNpcId | null;
  activeVillageNpcModal?: VillageNpcId | null;
  mealBuffActive?: boolean;
  currentDistrictId?: string;
  currentDistrictName?: string;
  villageWaypoints?: HubHudVillageWaypoint[];
  onRoadBuff?: boolean;
}

export interface HubSnapshotNpc {
  id: CitadelNpcId;
  label: string;
  x: number;
  y: number;
  interactRadius: number;
  colliderRadius: number;
  rotation: number;
  color: string;
  modelUrl?: string;
}

export interface VillageSnapshotNpc {
  id: VillageNpcId;
  label: string;
  x: number;
  y: number;
  interactRadius: number;
  colliderRadius: number;
  rotation: number;
  color: string;
  modelUrl?: string;
}

export interface HubSnapshotState {
  inHub: boolean;
  width: number;
  height: number;
  fountain: { x: number; y: number; radius: number; modelUrl?: string };
  npcs: readonly HubSnapshotNpc[];
  merchant?: VillageSnapshotNpc;
  farmPlots?: readonly { id: string; tier?: 1 | 2 | 3; x: number; y: number; interactRadius: number }[];
  lumberTrees?: readonly {
    id: string;
    x: number;
    y: number;
    colliderRadius: number;
    interactRadius: number;
    maxHp: number;
    isSpiritTree?: boolean;
  }[];
  oreNodes?: readonly {
    id: string;
    x: number;
    y: number;
    colliderRadius: number;
    interactRadius: number;
    maxHp: number;
  }[];
  trainingDummies?: readonly {
    id: string;
    label: string;
    x: number;
    y: number;
    radius: number;
    maxHp: number;
  }[];
  villageWaypoints?: readonly {
    id: 'plaza' | 'logging' | 'market';
    label: string;
    districtId: string;
    x: number;
    y: number;
    unlocked?: boolean;
  }[];
  expeditionGate: {
    id: string;
    label: string;
    x: number;
    y: number;
    interactRadius: number;
    rotation: number;
    color: string;
    accentColor: string;
    modelUrl?: string;
  };
}

export interface HUDState {
  phase: GamePhase;
  mode: GameMode;
  heroId: HeroId;
  zoroSkin: ZoroSkinId;
  botHeroId: HeroId;
  bot: BotHudSnapshot | null;
  teamAlive?: { blue: number; red: number };
  hp: number;
  maxHp: number;
  shield: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  swordLevel: number;
  wave: number;
  maxWaves: number;
  enemiesRemaining: number;
  kills: number;
  chestsOpened: number;
  totalChests: number;
  elapsedSeconds: number;
  muted: boolean;
  bannerText: string;
  nearbyChestLabel: string;
  qCd: number;
  qMaxCd: number;
  qCharges: number;
  qMaxCharges: number;
  qRechargeTimer: number;
  eCd: number;
  eMaxCd: number;
  eCharges: number;
  eMaxCharges: number;
  eRechargeTimer: number;
  rCd: number;
  rMaxCd: number;
  rCharges: number;
  rMaxCharges: number;
  rRechargeTimer: number;
  healCd: number;
  healMaxCd: number;
  flashCd: number;
  flashMaxCd: number;
  dodgeCd?: number;
  dodgeMaxCd?: number;
  scatterShots: number;
  parryActive: boolean;
  reflectCharges: number;
  apocBurstReady: boolean;
  apocCastBurstCount: number;
  auraActive: boolean;
  narutoShots: number;
  narutoCloneActive: boolean;
  narutoCloneTimer: number;
  narutoNineTailsActive: boolean;
  kakashiQShots: number;
  kakashiBorrowedHeroId: HeroId | null;
  kakashiCopyReady: boolean;
  kakashiEmpowerActive: boolean;
  kakashiStacks: number;
  kakashiKamuiActive: boolean;
  doraemonFlightActive: boolean;
  doraemonPortalActive: boolean;
  luffyChanneling: boolean;
  luffyGear5Active: boolean;
  sasukeSusanooActive: boolean;
  sasukeIndraReady: boolean;
  sasukeCounterStanceActive: boolean;
  sasukeCounterReady: boolean;
  sasukeStealthActive: boolean;
  sasukeWards: number;
  silenceActive: boolean;
  rootActive: boolean;
  aimingSlot: 'q' | 'e' | 'r' | null;
  aimCanceled: boolean;
  skillLocks?: RogueliteSkillLocksHud;
  roguelite?: RogueliteHudState;
  stageHud?: RogueliteStageHudState;
  hubHud?: HubHudState;
  juiceHud?: JuiceHudState;
  levelUpModal?: RogueliteLevelUpModalHud;
  rogueliteStats?: RogueliteStatsHud;
  bossHud?: BossHudState;
  rogueliteSummary?: RogueliteRunSummary;
  shopAvailable?: boolean;
  shopOpen?: boolean;
  shopHud?: ShopHudState;
  pendingBloodPact?: PendingBloodPactHud | null;
  activeSynergies?: SynergyHudItem[];
}

export interface ShopItemHud {
  id: 'holy_water' | 'energy_shield' | 'dmg_stone' | 'upgrade_chest';
  name: string;
  shortDesc: string;
  cost: number;
  purchased: boolean;
  minRarity?: 'rare' | 'epic';
}

export interface ShopHudState {
  stage: number | null;
  available: boolean;
  open: boolean;
  gold: number;
  items: ShopItemHud[];
}

export interface PendingBloodPactHud {
  shrineId: string;
  label: string;
  hpCostPct: number;
  currentHp: number;
  nextHp: number;
}

export interface SynergyHudItem {
  id: string;
  name: string;
  shortDesc: string;
}

export interface JuiceHudState {
  combo: number;
  comboTimer: number;
  overdrive: number;
  overdriveActiveTimer: number;
  levelUpRerollCost: number;
  runGold: number;
}

export interface WorldData {
  width: number;
  height: number;
  obstacles: Obstacle[];
  waterPools: WaterPool[];
  braziers: Brazier[];
  grass: GrassTuft[];
  fireflies: Firefly[];
  flagstones: { x: number; y: number; w: number; h: number; shade: number }[];
}
