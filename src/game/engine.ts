import { getTankCatalog, resolveTankAnim } from '../catalog/tanks/catalog';
import { globalPerfMetrics } from './perfMetrics';
import {
  HERO_VOICE_CATALOG,
  hasHeroVoice,
  pickHeroVoiceUrl,
  type HeroVoiceEvent,
} from '../catalog/voiceCatalog';
import { getHeroSpriteAttackDuration } from './tankSpriteCatalog';
import { getHeroSpec } from '../catalog/tanks/registry';
import { ZORO_SKINS } from '../catalog/zoroCatalog';
import { SoundFX } from './audio';
import { resolveIncomingFighterHitReaction } from './damageHitLogic';
import { DefaultBotController, createDefaultBotBrainState, type BotController } from './ai/botController';
import { getModeRules, getWorldBounds, type GameModeRules } from './modes';
import { controllerOf, isHostile, teamOf, type ControllerKind, type UnitTeam } from './units';
import { createNoopAudioSink, type InputFrame, type InputSource, type PlatformAdapter, ScriptedInputSource } from './platform';
import { createRng, type SeededRng } from './rng';
import { GameRenderer } from './renderer';
import { SpatialCircleGrid, type WorldBounds2D } from './collision3d';
import {
  DEFAULT_RING_FADE_IN_SEC,
  DEFAULT_RING_FADE_OUT_SEC,
  DEFAULT_SILVER_RING_COLOR,
  DEFAULT_SILVER_RING_OPACITY,
  evaluateRingLifecycle,
  resolveSkillCastRingOptions,
  shouldSpawnCastRingForSkill,
  type SkillRangeRingOptions,
} from '../render3d/ornateRingAtlas';
import { MAX_SKILL_CAST_RINGS, type SkillCastRingSnapshot } from '../render3d/SkillRangeRing3D';
import {
  LUFFY_GEAR5_CAST_RANGE,
  LUFFY_GEAR5_CRATER_DURATION,
  LUFFY_GEAR5_DAMAGE_MULT,
  LUFFY_GEAR5_DIVE_END,
  LUFFY_GEAR5_IMPACT_RADIUS,
  LUFFY_GEAR5_KNOCKBACK_IMPULSE,
  LUFFY_GEAR5_SHIELD_SEC,
  LUFFY_GEAR5_STUN_SEC,
  LUFFY_GEAR5_TOTAL_DURATION,
  computeLuffyGear5Kinematics,
  computeLuffyGear5OutwardVector,
  type LuffyGear5CraterState,
  type LuffyGear5Phase,
} from './luffyGear5';
import {
  activateSasukeCounter,
  advanceSpriteEffectLifetime,
  applyAmaterasuIgnite,
  applyChestReward,
  applyDoraemonMark,
  applyLuffyECooldownReset,
  applyLuffyPhysicalMitigation,
  applyNarutoBasicHitPassive,
  applyNarutoCloneStack,
  applyPlayerDamageWithShield,
  applyThorMarkToEnemy,
  applyThorMarkToTarget,
  breakSasukeStealthToWards,
  buildWorldData,
  clamp,
  combineMovementInputs,
  computeApocMissileDamage,
  computeBlinkDestination,
  computeKakashiSkillPassiveTrueDamage,
  computeLuffyPushCollisionDamage,
  computeNarutoEnhancedShotDamage,
  computeObstacleSafeDestination,
  consumeSasukeWard,
  createInitialChests,
  createInitialPlayer,
  createPvpBot,
  createTrainingDummy,
  endDoraemonFlight,
  getDoraemonTrapLineAngle,
  getKakashiEffectivePower,
  getKakashiSkillMultiplier,
  getPlayerPower,
  getRpgEffectiveSkillCost,
  getShadowbladeEnergyBonusPct,
  grantKakashiMasteryStack,
  grantSasukeWards,
  isMeleeDuelistHero,
  isPointInCone,
  isPointInStrip,
  isTargetInMeleeArc,
  lerp,
  MAX_WAVES,
  type PvpBotBrainState,
  resolveCircleObstacles,
  findKakashiCopyTarget,
  resolveMovementFacingAngle,
  resolvePassiveBasicAttackOverride,
  segmentIntersectsObstacle,
  stepEnemyAI,
  stepPvpBotDecision,
  triggerDoraemonDamageSpeedBoost,
  triggerDoraemonFlightPassive,
  triggerZoroOniMarkHit,
  tryTriggerLuffyLastStandPassive,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './rules';
import {
  DEFAULT_KEY_BINDINGS,
  DODGE_COOLDOWN_SEC,
  DODGE_DASH_DISTANCE,
  DODGE_DASH_DURATION_SEC,
  DODGE_IFRAME_SEC,
  FLASH_SPELL_RANGE,
  formatKeyCodeLabel,
  SECONDARY_BASIC_ATTACK_CODES,
  SECONDARY_DODGE_CODES,
  SECONDARY_MOVE_CODES,
  type KeyBindings,
} from './keybindings';
import { getAdaptedHeroSkills, resolveMissingClipFallback } from './skillAdapter';
import { NARUTO_Q_RING_LOOP_FRAMES } from '../render3d/narutoVfx';
import {
  BASIC_ATTACK_RING_HOLD_SEC,
  clampAimPointToRange,
  computeBasicAttackRingAlpha,
  createEmptySkillAimState,
  findTargetedEnemyIds,
  getEffectiveSkillTargetConfig,
  resolveJoystickAimTarget,
  resolveEffectiveBasicAttackRange,
  resolveSmartCastTarget,
  SMART_CAST_THRESHOLD_MS,
  type SkillAimState,
  type SkillSlot,
  type TargetableUnit,
} from './skillTargeting';
import {
  computeAssassinDashDistance,
  consumeApocalypseBurstState,
  isKakashiEmpoweredActive,
  isNarutoQShotsActive,
  isZoroScatterActive,
  resolveActorBasicAttackStats,
  resolveHeroBasicAttackStats,
  resolveHeroIdForSwitchHotkey,
  rollBasicAttackDamage,
  selectBasicAttackTarget,
  selectConeHitTargets,
  shouldAssassinDash,
  type BasicAttackTargetCandidate,
  type HeroArchetypeId,
  type ResolvedBasicAttackStats,
} from './basicAttack';
import {
  NARUTO_CLONE_DAMAGE_RATIO,
  NARUTO_CLONE_DURATION_SEC,
  NARUTO_CLONE_E_BLAST_RADIUS_PX,
  NARUTO_CLONE_E_CONTACT_PAD_PX,
  NARUTO_CLONE_E_POWER_MULT,
  NARUTO_CLONE_E_PULL_DIST_PX,
  NARUTO_CLONE_E_RANGE_PX,
  NARUTO_CLONE_E_RETREAT_PX,
  createNarutoCloneEDashMotion,
  createNarutoCloneState,
  resolveNarutoCloneAnimState,
  resolveNarutoCloneEAimAngle,
  stepNarutoCloneSunAI,
  type NarutoCloneForcedMotion,
  type NarutoCloneState,
} from './narutoClone';
import { resolveMeleeSakugaComboVfx } from '../render3d/sakugaVfx';
import {
  ATLAS_FX_MAX_QUADS,
  computeAtlasLayerDuration,
  normalizeOpacityCurve,
  type ActiveAtlasFx,
  type AtlasFxLayerSpec,
  type AtlasFxSnapshotItem,
} from '../render3d/atlasFx';
import {
  MOBA_WHITE_FLASH_SEC,
  buildPixelSlashLayersForComboStep,
  cancelMobaAutoAttackForSkill,
  computeAttackTiming,
  computeEdgeToEdgeDistanceWorld,
  createMobaAutoAttackRuntime,
  emitMobaOnHit,
  getMobaBasicAttackHeroData,
  isMobaBasicAttackEnabledForHero,
  isPixelSlashHeroId,
  mobaMetersToWorld,
  mobaWorldToMeters,
  scaleAtlasLayerForCycle,
  stepMobaAutoAttack,
  type MobaAutoAttackDebugSnapshot,
  type MobaAutoAttackEvents,
  type MobaAutoAttackRuntime,
  type MobaTargetCandidate,
} from './basicAutoAttack';
import {
  COMBO_CHAIN_END_GRACE_SEC,
  COMBO_INPUT_BUFFER_SEC,
  canCancelComboStep,
  canQueueNextComboStep,
  computeComboKnockbackVector,
  evaluateComboPose,
  getResolvedComboStep,
  selectComboAutoFaceTarget,
  selectComboHitTargets,
} from './combos';
import {
  isComboHeroId,
  type ComboHeroId,
  type ComboStepIndex,
  type ResolvedComboStep,
} from './combos/types';
import {
  BALANCE_CONFIG,
  getBalance,
  ROGUELITE_BALANCE_CONSTANTS,
  resetBalanceOverrides,
  setBalanceOverride,
  validateBalanceConfig,
} from './balance.config';
import {
  applyLevelStats,
  buildLevelSnapshotFields,
  getModeLevelAttackSpeedBonusRatio,
  getModeLevelAttackSpeedMult,
  getModeLevelDamageMult,
  getModeLevelManaRegenMult,
  grantXp,
  isLevelingEnabled,
  xpToNext,
  type LevelableActor,
} from './leveling';
import {
  buildDefaultTrainingDummies,
  createTrainingDummyUnit,
  getTrainingDummyFadeAlpha,
  markTrainingDummyKo,
  resolveTrainingDummyIncomingDamage,
  respawnTrainingDummy,
  stepTrainingDummy,
  type TrainingDummyType,
} from './trainingDummies';
import {
  computeDisplayedCdrAndTenacity,
  computeDisplayedSkillCooldowns,
  computeTrainingDps,
  pruneDamageLog,
  type DamageLogEntry,
  type TrainingDebugStatsSnapshot,
} from './trainingDebug';
import {
  ccDuration,
  getLevelDamageMultiplier,
  getStat,
  ROGUELITE_BASE_CRIT_MULT,
  ROGUELITE_STAT_CAPS,
  type RogueliteComputedStats,
} from './stats';
import {
  isPveLike,
  type AfterImage,
  type BossHudState,
  type BossPhase,
  type BossTelegraphSnapshot,
  type Chest,
  type CitadelNpcId,
  type VillageNpcId,
  type DelayedEvent,
  type Enemy,
  type EnemyAiState,
  type EnemyArchetype,
  type FloatingText,
  type GameMode,
  type GamePhase,
  type HeroId,
  type HubSnapshotState,
  type HUDState,
  type Obstacle,
  type Particle,
  type Player,
  type Projectile,
  type QuestItem,
  type RogueliteRunSummary,
  type RogueliteUpgradeChoice,
  type SlashEffect,
  type SpriteEffect,
  type StageCompassSnapshot,
  type StageObjectSnapshotItem,
  type WorldData,
  type ZoneEffect,
  type ZoroSkinId,
} from './types';
import { findNearestSafeSpot2D } from './collision3d';

const PARTICLE_POOL_SIZE = 420;
const ZORO_Q_VFX_Y_OFFSET = 12;
const EMPTY_TELEGRAPHS_SNAPSHOT: readonly BossTelegraphSnapshot[] = [];

export interface EngineCallbacks {
  onHudChange: (hud: HUDState) => void;
  onEnemyDropLoot?: (payload: {
    enemyId: number;
    archetype: EnemyArchetype;
    x: number;
    y: number;
    isElite: boolean;
  }) => void;
  onRogueliteLevelUp?: (payload: {
    level: number;
    pendingLevelUps: number;
  }) => void;
  onMeterRefs?: {
    hpFill: () => HTMLDivElement | null;
    hpGhost: () => HTMLDivElement | null;
    manaFill: () => HTMLDivElement | null;
  };
}

export type SnapshotAnimState = 'idle' | 'running' | 'attack' | 'hit' | 'ko';

export interface ActorSnapshot {
  id: number;
  isBot: boolean;
  team?: UnitTeam;
  controllerKind?: ControllerKind;
  heroId: HeroId;
  tankId: Player['tankId'];
  zoroSkin: ZoroSkinId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  facingAngle: number;
  aimAngle: number;
  walkDist: number;
  moveAnimTime: number;
  isMoving: boolean;
  animState: SnapshotAnimState;
  attackProgress: number;
  attackTimer: number;
  attackDuration: number;
  flashTimer: number;
  whiteFlash: boolean;
  spriteTiltRad: number;
  spriteLiftMeters: number;
  dashTimer: number;
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  iframeTimer: number;
  parryActive: boolean;
  auraActive: boolean;
  doraemonFlightActive: boolean;
  doraemonPortalActive: boolean;
  luffyChanneling: boolean;
  luffyGear5Active: boolean;
  luffyGear5Phase: LuffyGear5Phase;
  luffyGear5Elapsed: number;
  luffyGear5LiftMeters: number;
  luffyGear5FistScale: number;
  luffyGear5ArmPullback: number;
  luffyGear5WhiteBlend: number;
  luffyGear5ChakraIntensity: number;
  luffyGear5CartoonTiltRad: number;
  luffyGear5VortexIntensity: number;
  luffyGear5FistVisible: boolean;
  luffyGear5AimAngle: number;
  luffyGear5TargetX: number;
  luffyGear5TargetY: number;
  sasukeSusanooActive: boolean;
  sasukeStealthActive: boolean;
  sasukeCounterStanceActive: boolean;
  sasukeWards: number;
  sasukeCounterTargetId: number;
  sasukeCounterMarkTimer: number;
  sasukeEMarkTimer: number;
  amaterasuTimer: number;
  kakashiStealthActive: boolean;
  kakashiVanishActive: boolean;
  kakashiStasisActive: boolean;
  squashX: number;
  squashY: number;
  swordLevel: number;
  level?: number;
  xp?: number;
  xpToNext?: number;
  levelUpTimer?: number;
  basicAttackRange: number;
  basicAttackRingAlpha: number;
  basicAttackArchetype: HeroArchetypeId;
  basicAttackType: 'projectile' | 'cone';
  basicAttackConeDeg: number;
  basicAttackDashRange: number;
  basicAttackWidth: number;
}

const VOICE_AUDIBLE_DISTANCE = 820;
const SKILL_AUDIO_AUDIBLE_DISTANCE = 1080;

export interface EnemySnapshot {
  id: number;
  kind: Enemy['kind'];
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  aimAngle: number;
  walkDist: number;
  animState: SnapshotAnimState;
  attackProgress: number;
  flashTimer: number;
  whiteFlash: boolean;
  koTimer: number;
  squashX: number;
  squashY: number;
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  amaterasuTimer: number;
  sasukeEMarkTimer: number;
  stasisActive: boolean;
  fadeAlpha?: number;
  archetype?: EnemyArchetype;
  rogueliteState?: EnemyAiState;
  attackPhase?: 'windup' | 'active' | 'recovery';
  isElite?: boolean;
  telegraphRadius?: number;
  telegraphProgress?: number;
  telegraphX?: number;
  telegraphY?: number;
  bossPhase?: BossPhase;
}

export interface ProjectileSnapshot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  color: string;
  coreColor: string;
  elapsed: number;
  life: number;
  maxLife: number;
  isApocMissile: boolean;
  isPandaBasic: boolean;
  isZoroBasic: boolean;
  hasTrueDmgMissingPct: boolean;
  zoroSkin: ZoroSkinId | undefined;
  tankId: Player['tankId'];
  bulletUrl: string | undefined;
  bulletCols: number | undefined;
  bulletFrameWidth: number | undefined;
  bulletFrameHeight: number | undefined;
  bulletFps: number | undefined;
  bulletRenderWidth: number | undefined;
  bulletRenderHeight: number | undefined;
  isSpherical: boolean;
  isThachSpaceArrow?: boolean;
  isThachQArrow?: boolean;
}

export interface SlashSnapshot {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  comboStep: number;
  life: number;
  maxLife: number;
  swordLevel: number;
  color: string | undefined;
}

export interface AfterImageSnapshot {
  x: number;
  y: number;
  facingAngle: number;
  alpha: number;
  tint: string;
  heroId?: HeroId;
  zoroSkin?: ZoroSkinId;
}

export interface SpriteEffectSnapshot {
  id: number;
  anim: string;
  tankId: Player['tankId'];
  x: number;
  y: number;
  angle: number;
  scale: number;
  elapsed: number;
  loop: boolean;
  isSpherical: boolean;
  flipY?: boolean;
  tiltRad?: number;
  elevationMeters?: number;
}

export interface LuffyGear5CraterSnapshot {
  id: number;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
}

export interface ZoneSnapshot {
  id: number;
  kind: ZoneEffect['kind'];
  owner?: 'player' | 'bot';
  x: number;
  y: number;
  facingAngle?: number;
  radius: number;
  delay: number;
  life: number;
  maxLife: number;
  detonated: boolean;
}

export interface ChestSnapshot {
  id: string;
  x: number;
  y: number;
  opened: boolean;
  openAnim: number;
  reward: Chest['reward'];
}

export interface ParticleSnapshot {
  x: number;
  y: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  glow: boolean;
}

export interface FloatingTextSnapshot {
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface ShadowLinkSnapshot {
  id: number;
  owner: 'player' | 'bot';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

export interface NarutoCloneSnapshot {
  id: number;
  owner: 'player' | 'bot';
  heroId: 'naruto' | 'kurumi' | 'shadowblade';
  x: number;
  y: number;
  facingAngle: number;
  walkDist: number;
  moveAnimTime: number;
  isMoving: boolean;
  animState: SnapshotAnimState;
  attackProgress: number;
  hp: number;
  maxHp: number;
  hitFlashTimer: number;
  life: number;
  maxLife: number;
  squashX: number;
  squashY: number;
  nineTailsActive: boolean;
}

export interface GameWorldSnapshot {
  simTime: number;
  phase: GamePhase;
  mode: GameMode;
  wave: number;
  cameraX: number;
  cameraY: number;
  shakeTrauma: number;
  mouseWorldX: number;
  mouseWorldY: number;
  player: ActorSnapshot;
  bot: ActorSnapshot | null;
  heroes: readonly ActorSnapshot[];
  narutoClones: readonly NarutoCloneSnapshot[];
  shadowLinks?: readonly ShadowLinkSnapshot[];
  enemies: readonly EnemySnapshot[];
  projectiles: readonly ProjectileSnapshot[];
  slashes: readonly SlashSnapshot[];
  afterImages: readonly AfterImageSnapshot[];
  spriteEffects: readonly SpriteEffectSnapshot[];
  zones: readonly ZoneSnapshot[];
  chests: readonly ChestSnapshot[];
  particles: readonly ParticleSnapshot[];
  floatingTexts: readonly FloatingTextSnapshot[];
  atlasFx: readonly AtlasFxSnapshotItem[];
  skillAim: Readonly<SkillAimState>;
  castRings: readonly SkillCastRingSnapshot[];
  luffyGear5Craters: readonly LuffyGear5CraterSnapshot[];
  telegraphs?: readonly BossTelegraphSnapshot[];
  stageObjects?: readonly StageObjectSnapshotItem[];
  compassTarget?: StageCompassSnapshot | null;
  hubState?: HubSnapshotState;
}

interface PooledSkillCastRing {
  active: boolean;
  owner: 'player' | 'bot' | 'custom';
  slot: SkillSlot | null;
  followCaster: boolean;
  x: number;
  y: number;
  radius: number;
  baseOpacity: number;
  opacity: number;
  scaleMultiplier: number;
  color: number;
  variant: number;
  age: number;
  holdDuration: number;
  fadeInDuration: number;
  fadeOutDuration: number;
  rotation: number;
  rotationSpeed: number;
}

export interface External3DCircle {
  x: number;
  y: number;
  radius: number;
}

export interface External3DCollisionConfig {
  enabled: boolean;
  obstacles: Obstacle[];
  circles: External3DCircle[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  isWaterAt2D?: (x2d: number, y2d: number) => boolean;
}

export interface MinimapMarker {
  nx: number;
  ny: number;
}

export interface MinimapShrineMarker extends MinimapMarker {
  completed: boolean;
}

export interface MinimapPortalMarker extends MinimapMarker {
  open: boolean;
}

export interface MinimapCompassMarker extends MinimapMarker {
  kind: 'chest' | 'shrine' | 'guard_pack' | 'portal';
}

export interface MinimapWaypointMarker extends MinimapMarker {
  id: string;
  label: string;
  zoneId: string;
  unlocked: boolean;
}

export interface MinimapState {
  playerX: number;
  playerY: number;
  playerFacing: number;
  bot: MinimapMarker | null;
  enemies: MinimapMarker[];
  chests: MinimapMarker[];
  shrines?: MinimapShrineMarker[];
  waypoints?: MinimapWaypointMarker[];
  guardPacks?: MinimapMarker[];
  portal?: MinimapPortalMarker | null;
  compassTarget?: MinimapCompassMarker | null;
  worldWidth?: number;
  worldHeight?: number;
}

export interface GameEngineOptions {
  seed?: number;
  vfxSeed?: number;
  adapter?: PlatformAdapter;
}

export interface HeadlessEngineOptions {
  seed?: number;
  vfxSeed?: number;
  mode?: GameMode;
  hero?: HeroId;
  zoroSkin?: ZoroSkinId;
  botHero?: HeroId;
  input?: InputSource;
  autoStart?: boolean;
  onHudChange?: (hud: HUDState) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement | null;
  private ctx: CanvasRenderingContext2D | null;
  private renderer: GameRenderer | null;
  private sfx: SoundFX;
  private callbacks: EngineCallbacks;
  private adapter: PlatformAdapter;
  private isBrowser: boolean;
  private inputSource: InputSource | null;
  private rng: SeededRng;
  private vfxRng: SeededRng;
  private initialSeed: number;
  private frameCounter = 0;

  private rafId: number | null = null;
  private yieldTimerId: number | null = null;
  private lastTimestamp = 0;
  private simTime = 0;
  private elapsedRunSeconds = 0;
  private resizeObserver: ResizeObserver | null = null;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  private phase: GamePhase = 'title';
  private mode: GameMode = 'training';
  private selectedHero: HeroId = 'zoro';
  private selectedSkin: ZoroSkinId = '593';
  private selectedBotHero: HeroId = 'apocalypse';
  private world: WorldData;
  private actors: Player[] = [];
  private legacyBot: Player | null = null;
  private botController: DefaultBotController = new DefaultBotController();
  private get player(): Player {
    return this.actors[0];
  }
  private set player(p: Player) {
    if (this.actors.length === 0) {
      this.actors.push(p);
    } else {
      this.actors[0] = p;
    }
  }
  private get bot(): Player | null {
    return this.legacyBot;
  }
  private set bot(b: Player | null) {
    this.legacyBot = b;
    if (this.actors.length <= 2) {
      const primary = this.actors[0];
      if (!primary) return;
      this.actors = b ? [primary, b] : [primary];
    }
  }
  private get botBrain(): PvpBotBrainState {
    return this.botController.getBrain(this.legacyBot?.id ?? 2);
  }
  private set botBrain(state: PvpBotBrainState) {
    this.botController.setBrain(this.legacyBot?.id ?? 2, state);
  }
  private enemies: Enemy[] = [];
  private chests: Chest[] = [];
  private projectiles: Projectile[] = [];
  private slashes: SlashEffect[] = [];
  private afterImages: AfterImage[] = [];
  private spriteEffects: SpriteEffect[] = [];
  private atlasFx: ActiveAtlasFx[] = [];
  private zones: ZoneEffect[] = [];
  private narutoClones: NarutoCloneState[] = [];
  private narutoFocusTargetByOwner: Record<'player' | 'bot', { id: number; timer: number }> = {
    player: { id: 0, timer: 0 },
    bot: { id: 0, timer: 0 },
  };
  private kurumiClones: Array<{
    id: number;
    owner: 'player' | 'bot';
    ownerActorId: number;
    x: number;
    y: number;
    radius: number;
    hp: number;
    maxHp: number;
    damage: number;
    life: number;
    spawnDelay: number;
    attackTimer: number;
    facingAngle: number;
  }> = [];
  private shadowClones: Array<{
    id: number;
    owner: 'player' | 'bot';
    ownerActorId: number;
    x: number;
    y: number;
    radius: number;
    hp: number;
    maxHp: number;
    damage: number;
    life: number;
    maxLife: number;
    spawnDelay: number;
    attackTimer: number;
    attackAnimTimer: number;
    facingAngle: number;
    walkDist: number;
    isMoving: boolean;
    isFollowing: boolean;
    slotIndex: number;
    animState: SnapshotAnimState;
  }> = [];
  private shadowLinks: Array<{
    id: number;
    owner: 'player' | 'bot';
    ownerActorId: number;
    targetId: number;
    targetIsFighter: boolean;
    power: number;
    life: number;
    tickTimer: number;
  }> = [];
  private shadowAssistTimers: Map<number, number> = new Map();
  private delayedEvents: DelayedEvent[] = [];
  private floatingTexts: FloatingText[] = [];
  private particles: Particle[] = [];
  private particleCursor = 0;

  private nextId = 100;
  private wave = 1;
  private kills = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private screenShakeEnabled = false;
  private cameraX = 900;
  private cameraY = 720;
  private defeatDelayTimer = 0;

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private keyBindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  private inputPaused = false;
  private mouseScreenX = 640;
  private mouseScreenY = 360;
  private mouseWorldX = 900;
  private mouseWorldY = 720;
  private hudSyncAccum = 0;
  private lastHudSignature = '';

  // 3D HD-2D bridge state (zero-GC pools + optional aim/collision overrides)
  private externalAimActive = false;
  private externalAimX = 900;
  private externalAimY = 720;
  private externalCamYaw = 0;
  private externalRenderActive = false;
  private base2DObstacles: Obstacle[] = [];
  private external3DConfig: External3DCollisionConfig | null = null;
  private historyBounds: WorldBounds2D | null = null;
  private historyRestoreHero: { heroId: HeroId; zoroSkin: ZoroSkinId } | null = null;
  private externalCircleGrid = new SpatialCircleGrid(140);
  private readonly default2DBounds: WorldBounds2D = {
    minX: 0,
    maxX: WORLD_WIDTH,
    minY: 0,
    maxY: WORLD_HEIGHT,
  };
  private playerAttackPeak = 0;
  private botAttackPeak = 0;
  private idleStillTime = 0;
  private nextIdleVoiceDelay = 8.0;
  private voiceVariantCounters = new Map<string, number>();
  private mobileBasicAttackHeld = false;
  private mobileBasicJustPressed = false;
  private mouseBasicAttackHeld = false;
  private mouseBasicJustPressed = false;
  private playerBasicPressedTick = false;
  private playerBasicHeldTick = false;
  private mobaDebugVisible = false;
  private trainingDamageLog: DamageLogEntry[] = [];
  private trainingMaxCdrActive = false;
  private trainingMaxTenacityActive = false;
  private mobileMoveX = 0;
  private mobileMoveY = 0;
  private hudWantsHeal = false;
  private hudWantsFlash = false;
  private hudWantsDodge = false;
  private basicAttackRingTimer = 0;
  private playerBasicAttackDisplayRange = 163.8;
  private pendingBasicAttacks: Array<{
    id: number;
    owner: 'player' | 'bot';
    ownerActorId?: number;
    remaining: number;
    heroId: HeroId;
    angle: number;
    targetId: number | null;
    stats: ResolvedBasicAttackStats;
    mode: 'normal' | 'narutoQ' | 'kakashiEmpower';
  }> = [];

  private readonly snapshotPlayerObj: ActorSnapshot = {
    id: 1,
    isBot: false,
    heroId: 'zoro',
    tankId: undefined,
    zoroSkin: '593',
    x: 900,
    y: 720,
    vx: 0,
    vy: 0,
    radius: 15,
    hp: 120,
    maxHp: 120,
    shield: 0,
    mana: 100,
    maxMana: 100,
    facingAngle: Math.PI * 0.5,
    aimAngle: Math.PI * 0.5,
    walkDist: 0,
    moveAnimTime: 0,
    isMoving: false,
    animState: 'idle',
    attackProgress: 0,
    attackTimer: 0,
    attackDuration: 0.24,
    flashTimer: 0,
    whiteFlash: false,
    spriteTiltRad: 0,
    spriteLiftMeters: 0,
    dashTimer: 0,
    stunTimer: 0,
    rootTimer: 0,
    silenceTimer: 0,
    iframeTimer: 0,
    parryActive: false,
    auraActive: false,
    doraemonFlightActive: false,
    doraemonPortalActive: false,
    luffyChanneling: false,
    luffyGear5Active: false,
    luffyGear5Phase: 'inactive',
    luffyGear5Elapsed: 0,
    luffyGear5LiftMeters: 0,
    luffyGear5FistScale: 0,
    luffyGear5ArmPullback: 0,
    luffyGear5WhiteBlend: 0,
    luffyGear5ChakraIntensity: 0,
    luffyGear5CartoonTiltRad: 0,
    luffyGear5VortexIntensity: 0,
    luffyGear5FistVisible: false,
    luffyGear5AimAngle: 0,
    luffyGear5TargetX: 0,
    luffyGear5TargetY: 0,
    sasukeSusanooActive: false,
    sasukeStealthActive: false,
    sasukeCounterStanceActive: false,
    sasukeWards: 0,
    sasukeCounterTargetId: 0,
    sasukeCounterMarkTimer: 0,
    sasukeEMarkTimer: 0,
    amaterasuTimer: 0,
    kakashiStealthActive: false,
    kakashiVanishActive: false,
    kakashiStasisActive: false,
    squashX: 1,
    squashY: 1,
    swordLevel: 1,
    basicAttackRange: 163.8,
    basicAttackRingAlpha: 0,
    basicAttackArchetype: 'fighter',
    basicAttackType: 'cone',
    basicAttackConeDeg: 120,
    basicAttackDashRange: 0,
    basicAttackWidth: 0,
  };
  private readonly snapshotBotObj: ActorSnapshot = {
    id: 2,
    isBot: true,
    heroId: 'apocalypse',
    tankId: '10000072',
    zoroSkin: '593',
    x: 1220,
    y: 685,
    vx: 0,
    vy: 0,
    radius: 18,
    hp: 440,
    maxHp: 440,
    shield: 0,
    mana: 100,
    maxMana: 100,
    facingAngle: Math.PI,
    aimAngle: Math.PI,
    walkDist: 0,
    moveAnimTime: 0,
    isMoving: false,
    animState: 'idle',
    attackProgress: 0,
    attackTimer: 0,
    attackDuration: 0.24,
    flashTimer: 0,
    whiteFlash: false,
    spriteTiltRad: 0,
    spriteLiftMeters: 0,
    dashTimer: 0,
    stunTimer: 0,
    rootTimer: 0,
    silenceTimer: 0,
    iframeTimer: 0,
    parryActive: false,
    auraActive: false,
    doraemonFlightActive: false,
    doraemonPortalActive: false,
    luffyChanneling: false,
    luffyGear5Active: false,
    luffyGear5Phase: 'inactive',
    luffyGear5Elapsed: 0,
    luffyGear5LiftMeters: 0,
    luffyGear5FistScale: 0,
    luffyGear5ArmPullback: 0,
    luffyGear5WhiteBlend: 0,
    luffyGear5ChakraIntensity: 0,
    luffyGear5CartoonTiltRad: 0,
    luffyGear5VortexIntensity: 0,
    luffyGear5FistVisible: false,
    luffyGear5AimAngle: 0,
    luffyGear5TargetX: 0,
    luffyGear5TargetY: 0,
    sasukeSusanooActive: false,
    sasukeStealthActive: false,
    sasukeCounterStanceActive: false,
    sasukeWards: 0,
    sasukeCounterTargetId: 0,
    sasukeCounterMarkTimer: 0,
    sasukeEMarkTimer: 0,
    amaterasuTimer: 0,
    kakashiStealthActive: false,
    kakashiVanishActive: false,
    kakashiStasisActive: false,
    squashX: 1,
    squashY: 1,
    swordLevel: 1,
    basicAttackRange: 210,
    basicAttackRingAlpha: 0,
    basicAttackArchetype: 'marksman',
    basicAttackType: 'projectile',
    basicAttackConeDeg: 0,
    basicAttackDashRange: 0,
    basicAttackWidth: 12.6,
  };
  private readonly snapshotHeroPool: ActorSnapshot[] = [];
  private readonly snapshotHeroesOut: ActorSnapshot[] = [];
  private readonly snapshotEnemyPool: EnemySnapshot[] = [];
  private readonly snapshotEnemiesOut: EnemySnapshot[] = [];
  private readonly snapshotProjPool: ProjectileSnapshot[] = [];
  private readonly snapshotProjsOut: ProjectileSnapshot[] = [];
  private readonly snapshotSlashPool: SlashSnapshot[] = [];
  private readonly snapshotSlashesOut: SlashSnapshot[] = [];
  private readonly snapshotAfterPool: AfterImageSnapshot[] = [];
  private readonly snapshotAftersOut: AfterImageSnapshot[] = [];
  private readonly snapshotSfxPool: SpriteEffectSnapshot[] = [];
  private readonly snapshotSfxsOut: SpriteEffectSnapshot[] = [];
  private readonly snapshotZonePool: ZoneSnapshot[] = [];
  private readonly snapshotZonesOut: ZoneSnapshot[] = [];
  private readonly snapshotChestPool: ChestSnapshot[] = [];
  private readonly snapshotChestsOut: ChestSnapshot[] = [];
  private readonly snapshotParticlePool: ParticleSnapshot[] = [];
  private readonly snapshotParticlesOut: ParticleSnapshot[] = [];
  private readonly snapshotFloatPool: FloatingTextSnapshot[] = [];
  private readonly snapshotFloatsOut: FloatingTextSnapshot[] = [];
  private readonly snapshotAtlasFxPool: AtlasFxSnapshotItem[] = [];
  private readonly snapshotAtlasFxOut: AtlasFxSnapshotItem[] = [];
  private readonly snapshotClonePool: NarutoCloneSnapshot[] = [];
  private readonly snapshotClonesOut: NarutoCloneSnapshot[] = [];
  private readonly snapshotShadowLinkPool: ShadowLinkSnapshot[] = [];
  private readonly snapshotShadowLinksOut: ShadowLinkSnapshot[] = [];
  private luffyGear5Craters: LuffyGear5CraterState[] = [];
  private readonly snapshotGear5CraterPool: LuffyGear5CraterSnapshot[] = [];
  private readonly snapshotGear5CratersOut: LuffyGear5CraterSnapshot[] = [];
  private skillAimState: SkillAimState = createEmptySkillAimState();
  private skillAimStartMs = 0;
  private skillAimTouchNormX = 0;
  private skillAimTouchNormY = 0;
  private skillAimSuppressedCodes = new Set<string>();
  private readonly reusableTargetUnits: TargetableUnit[] = [];
  private readonly snapshotSkillAimObj: SkillAimState = createEmptySkillAimState();
  private readonly skillCastRingPool: PooledSkillCastRing[] = [];
  private readonly snapshotCastRingPool: SkillCastRingSnapshot[] = [];
  private readonly snapshotCastRingsOut: SkillCastRingSnapshot[] = [];
  private lastCastRingDatasetCount = -1;
  private readonly stageObjectsOut: StageObjectSnapshotItem[] = [];
  private readonly _snapshot: GameWorldSnapshot = {
    simTime: 0,
    phase: 'title',
    mode: 'training',
    wave: 1,
    cameraX: 900,
    cameraY: 720,
    shakeTrauma: 0,
    mouseWorldX: 900,
    mouseWorldY: 720,
    player: this.snapshotPlayerObj,
    bot: null,
    heroes: this.snapshotHeroesOut,
    narutoClones: this.snapshotClonesOut,
    shadowLinks: this.snapshotShadowLinksOut,
    enemies: this.snapshotEnemiesOut,
    projectiles: this.snapshotProjsOut,
    slashes: this.snapshotSlashesOut,
    afterImages: this.snapshotAftersOut,
    spriteEffects: this.snapshotSfxsOut,
    zones: this.snapshotZonesOut,
    chests: this.snapshotChestsOut,
    particles: this.snapshotParticlesOut,
    floatingTexts: this.snapshotFloatsOut,
    atlasFx: this.snapshotAtlasFxOut,
    skillAim: this.snapshotSkillAimObj,
    castRings: this.snapshotCastRingsOut,
    luffyGear5Craters: this.snapshotGear5CratersOut,
    telegraphs: EMPTY_TELEGRAPHS_SNAPSHOT,
    stageObjects: this.stageObjectsOut,
    compassTarget: null,
  };

  constructor(
    canvas: HTMLCanvasElement | null,
    callbacks: EngineCallbacks,
    options?: GameEngineOptions
  ) {
    const adapter = options?.adapter ?? {};
    this.adapter = adapter;
    this.canvas = canvas ?? adapter.canvas ?? null;
    this.isBrowser =
      adapter.isBrowser ?? (this.canvas !== null && typeof window !== 'undefined' && typeof document !== 'undefined');
    this.inputSource = adapter.input ?? null;
    const seed = options?.seed ?? 123456789;
    this.initialSeed = seed >>> 0;
    this.rng = createRng(this.initialSeed);
    this.vfxRng = createRng((options?.vfxSeed ?? (this.initialSeed ^ 0x9e3779b9)) >>> 0);

    if (this.canvas && this.isBrowser) {
      const context = this.canvas.getContext('2d', { alpha: false });
      if (!context) {
        throw new Error('Canvas 2D context unavailable');
      }
      this.ctx = context;
      this.renderer = new GameRenderer();
    } else {
      this.ctx = null;
      this.renderer = null;
    }

    this.sfx = adapter.audio ?? (this.isBrowser ? new SoundFX() : createNoopAudioSink());
    this.callbacks = callbacks;

    validateBalanceConfig(BALANCE_CONFIG);
    this.world = buildWorldData();
    this.base2DObstacles = this.world.obstacles;
    this.player = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
    this.chests = [];
    this.enemies = [];

    for (let i = 0; i < MAX_SKILL_CAST_RINGS; i++) {
      this.skillCastRingPool.push({
        active: false,
        owner: 'player',
        slot: null,
        followCaster: true,
        x: 0,
        y: 0,
        radius: 120,
        baseOpacity: DEFAULT_SILVER_RING_OPACITY,
        opacity: 0,
        scaleMultiplier: 1,
        color: DEFAULT_SILVER_RING_COLOR,
        variant: 0,
        age: 0,
        holdDuration: 0.45,
        fadeInDuration: DEFAULT_RING_FADE_IN_SEC,
        fadeOutDuration: DEFAULT_RING_FADE_OUT_SEC,
        rotation: 0,
        rotationSpeed: 0.2,
      });
      this.snapshotCastRingPool.push({
        active: false,
        x: 0,
        y: 0,
        radius: 120,
        opacity: 0,
        scaleMultiplier: 1,
        color: DEFAULT_SILVER_RING_COLOR,
        variant: 0,
        rotation: 0,
      });
    }

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        color: '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: 1,
        drag: 0.9,
        glow: false,
      });
    }

    if (this.isBrowser) {
      this.bindEvents();
    }
    this.syncBodyState('title');
    this.emitHud(true);
  }

  public getSeed(): number {
    return this.initialSeed;
  }

  public getRngState(): number {
    return this.rng.getState();
  }

  public setRngState(state: number): void {
    this.rng.setState(state);
  }

  public getFrameCount(): number {
    return this.frameCounter;
  }

  public setInputSource(source: InputSource | null): void {
    this.inputSource = source;
  }

  public step(dt: number, inputOverride?: InputFrame | null): void {
    const polled = inputOverride !== undefined ? inputOverride : this.inputSource?.poll(this.frameCounter) ?? null;
    if (polled) {
      this.applyInputFrame(polled);
    }
    this.tick(dt);
    this.frameCounter++;
  }

  public applyInputFrame(frame: InputFrame): void {
    if (frame.keys !== undefined) {
      this.keysHeld.clear();
      for (const code of frame.keys) {
        this.keysHeld.add(code);
      }
    }
    if (frame.pressed) {
      for (const code of frame.pressed) {
        const slot = this.resolveSkillSlotForCode(code);
        if (slot && this.phase === 'playing') {
          if (this.beginSkillAim(slot, 'keyboard')) {
            this.commitSkillAimCast(slot, true);
          }
        } else {
          this.justPressed.add(code);
        }
      }
    }
    if (typeof frame.aimX === 'number' && typeof frame.aimY === 'number') {
      this.mouseWorldX = frame.aimX;
      this.mouseWorldY = frame.aimY;
      this.externalAimActive = true;
      this.externalAimX = frame.aimX;
      this.externalAimY = frame.aimY;
    }
    if (frame.wantsBasic !== undefined) {
      this.mobileBasicAttackHeld = frame.wantsBasic;
    }
    if (typeof frame.mobileMoveX === 'number' && typeof frame.mobileMoveY === 'number') {
      this.mobileMoveX = clamp(frame.mobileMoveX, -1, 1);
      this.mobileMoveY = clamp(frame.mobileMoveY, -1, 1);
    }
  }

  public setHeroSelection(
    heroId: HeroId,
    zoroSkin?: ZoroSkinId,
    mode?: GameMode,
    botHero?: HeroId
  ): void {
    const heroChanged = this.selectedHero !== heroId;
    this.selectedHero = heroId;
    if (zoroSkin) {
      this.selectedSkin = zoroSkin;
    }
    if (mode) {
      this.mode = mode;
    }
    if (botHero) {
      this.selectedBotHero = botHero;
    }
    if (this.phase === 'title') {
      const nextPlayer = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
      this.actors = [nextPlayer];
      this.bot = this.isPvpCombat ? this.createConfiguredBot() : null;
      this.enemies = [];
      if (heroChanged) {
        this.playActorVoice(this.player, 'idle', { priority: 2 });
      }
      this.emitHud(true);
    }
  }

  private createConfiguredBot(): Player {
    const botSkin: ZoroSkinId =
      this.selectedBotHero === 'zoro' &&
      this.selectedHero === 'zoro' &&
      this.selectedSkin === '593'
        ? '10642'
        : '593';
    const b = createPvpBot(this.selectedBotHero, botSkin);
    b.team = 'red';
    b.controllerKind = 'bot';
    return b;
  }

  private getModeRules(): GameModeRules {
    return getModeRules(this.mode);
  }

  private getArenaBounds(): WorldBounds2D {
    return getWorldBounds(this.mode);
  }

  public getActiveBoundsSnapshot(): WorldBounds2D {
    return { ...this.getActiveWorldBounds() };
  }

  private get isPvpCombat(): boolean {
    return this.getModeRules().features.pvpCombat;
  }

  private get isTrainingMode(): boolean {
    return this.getModeRules().features.trainingArena;
  }

  private get isRogueliteMode(): boolean {
    return false;
  }

  private get isHistoryMode(): boolean {
    return false;
  }

  public getModeRulesInfo(): GameModeRules {
    return this.getModeRules();
  }

  public getHeroes(): readonly Player[] {
    return this.actors;
  }

  public getActorById(id: number): Player | null {
    for (const a of this.actors) {
      if (a.id === id) return a;
    }
    return null;
  }

  public getHumanActor(): Player | null {
    for (const a of this.actors) {
      if (controllerOf(a) === 'human') return a;
    }
    return this.actors[0] ?? null;
  }

  public isMultiHeroMode(): boolean {
    return this.actors.length > 2;
  }

  public hostilesNear(
    actor: Player,
    radius: number,
    filter?: (candidate: Player) => boolean
  ): Player[] {
    const out: Player[] = [];
    for (const candidate of this.actors) {
      if (candidate.id === actor.id || candidate.hp <= 0) continue;
      if (!isHostile(actor, candidate)) continue;
      if (Math.hypot(candidate.x - actor.x, candidate.y - actor.y) > radius + candidate.radius) {
        continue;
      }
      if (filter && !filter(candidate)) continue;
      out.push(candidate);
    }
    return out;
  }

  public nearestHostile(
    actor: Player,
    filter?: (candidate: Player) => boolean
  ): Player | null {
    let best: Player | null = null;
    let bestDist = Infinity;
    for (const candidate of this.actors) {
      if (candidate.id === actor.id || candidate.hp <= 0) continue;
      if (!isHostile(actor, candidate)) continue;
      if (filter && !filter(candidate)) continue;
      const d = Math.hypot(candidate.x - actor.x, candidate.y - actor.y);
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    return best;
  }

  public primaryOpponent(actor: Player): Player | null {
    if (this.isMultiHeroMode()) {
      return this.nearestHostile(actor);
    }
    if (!this.isPvpCombat) return null;
    if (actor.isBot) {
      return this.player.hp > 0 ? this.player : null;
    }
    return this.bot && this.bot.hp > 0 ? this.bot : null;
  }

  public setBotController(controller: DefaultBotController): void {
    this.botController = controller;
  }

  public getBotController(): BotController {
    return this.botController;
  }

  public configureSandboxActors(
    specs: Array<{
      heroId: HeroId;
      team: UnitTeam;
      controllerKind: ControllerKind;
      x: number;
      y: number;
      zoroSkin?: ZoroSkinId;
    }>
  ): Player[] {
    const built: Player[] = [];
    this.botController.reset();
    let idSeq = 1;
    for (const s of specs) {
      const actor =
        s.team === 'red'
          ? createPvpBot(s.heroId, s.zoroSkin ?? '593')
          : createInitialPlayer(s.heroId, s.zoroSkin ?? '593', 'pvp');
      actor.id = idSeq++;
      actor.isBot = s.controllerKind === 'bot';
      actor.team = s.team;
      actor.controllerKind = s.controllerKind;
      actor.x = s.x;
      actor.y = s.y;
      built.push(actor);
    }
    this.actors = built;
    this.legacyBot = built.find((a) => isHostile(built[0], a)) ?? null;
    this.enemies = [];
    this.projectiles = [];
    this.zones = [];
    this.phase = 'playing';
    return built;
  }

  public castActorSkill(
    actorId: number,
    slot: SkillSlot,
    aimX: number,
    aimY: number
  ): boolean {
    const actor = this.getActorById(actorId);
    if (!actor || actor.hp <= 0) return false;
    const prevProjLen = this.projectiles.length;
    const prevZoneLen = this.zones.length;
    const ok =
      slot === 'q'
        ? this.tryActorCastQ(actor, aimX, aimY)
        : slot === 'e'
          ? this.tryActorCastE(actor, aimX, aimY)
          : this.tryActorCastR(actor, aimX, aimY);
    this.tagSpawnedOwner(actor, prevProjLen, prevZoneLen);
    return ok;
  }

  private tagSpawnedOwner(actor: Player, prevProjLen: number, prevZoneLen: number): void {
    for (let i = prevProjLen; i < this.projectiles.length; i++) {
      this.projectiles[i].ownerActorId = actor.id;
    }
    for (let i = prevZoneLen; i < this.zones.length; i++) {
      this.zones[i].ownerActorId = actor.id;
    }
  }

  private resolveZoneOwnerActor(z: ZoneEffect): Player | null {
    if (z.ownerActorId !== undefined) {
      const byId = this.getActorById(z.ownerActorId);
      if (byId) return byId;
    }
    return z.owner === 'bot' ? this.bot : this.player;
  }

  private resolveProjectileOwnerActor(proj: Projectile): Player | null {
    if (proj.ownerActorId !== undefined) {
      const byId = this.getActorById(proj.ownerActorId);
      if (byId) return byId;
    }
    return proj.fromPlayer ? this.player : this.bot;
  }

  private getHostileFighters(attacker: Player | null): Player[] {
    if (!attacker) return [];
    if (this.isMultiHeroMode()) {
      const out: Player[] = [];
      for (const candidate of this.actors) {
        if (candidate.id === attacker.id || candidate.hp <= 0 || !isHostile(attacker, candidate)) continue;
        out.push(candidate);
      }
      return out;
    }
    const opp = this.getOpponentFighter(attacker);
    return opp && opp.hp > 0 ? [opp] : [];
  }

  private getAllyFighters(actor: Player | null, includeSelf = true): Player[] {
    if (!actor) return [];
    if (this.isMultiHeroMode()) {
      const out: Player[] = [];
      for (const candidate of this.actors) {
        if (candidate.hp <= 0 || isHostile(actor, candidate)) continue;
        if (!includeSelf && candidate.id === actor.id) continue;
        out.push(candidate);
      }
      return out;
    }
    return includeSelf && actor.hp > 0 ? [actor] : [];
  }

  private pickAimedHostileInRange(
    attacker: Player,
    aimX: number,
    aimY: number,
    maxRange: number
  ): Player | null {
    let best: Player | null = null;
    let bestAimDist = Infinity;
    for (const candidate of this.getHostileFighters(attacker)) {
      if (Math.hypot(candidate.x - attacker.x, candidate.y - attacker.y) > maxRange + candidate.radius) continue;
      const dAim = Math.hypot(candidate.x - aimX, candidate.y - aimY);
      if (dAim < bestAimDist) {
        bestAimDist = dAim;
        best = candidate;
      }
    }
    return best;
  }

  private resolveDelayedEventActor(ev: DelayedEvent): Player | null {
    if (ev.ownerActorId !== undefined) {
      const byId = this.getActorById(ev.ownerActorId);
      if (byId) return byId;
    }
    return ev.owner === 'bot' ? this.bot : this.player;
  }

  private resolveCloneMasterActor(clone: NarutoCloneState): Player | null {
    if (clone.ownerActorId !== undefined) {
      const byId = this.getActorById(clone.ownerActorId);
      if (byId) return byId;
    }
    return clone.owner === 'bot' ? this.bot : this.player;
  }

  public stepExternalFrame(dt: number): void {
    const clamped = Math.min(Math.max(dt, 0.0001), 0.05);
    this.tick(clamped);
  }

  public startLoop(): void {
    this.updateCanvasSize();
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      if (!this.externalRenderActive) {
        const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
        this.tick(dt);
        this.renderFrame();
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.yieldTimerId !== null) {
      clearTimeout(this.yieldTimerId);
      this.yieldTimerId = null;
    }
    this.resizeObserver?.disconnect();
    if (typeof (this.sfx as { dispose?: () => void }).dispose === 'function') {
      (this.sfx as { dispose: () => void }).dispose();
    } else {
      this.sfx.stopAllVoices();
    }
    if (!this.isBrowser) return;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.canvas?.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas?.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousedown', this.handleWindowMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('contextmenu', this.handleWindowContextMenu);
    this.canvas?.removeEventListener('contextmenu', this.handleContextMenu);
  }

  public enqueueMatchAudioForHeroes(heroes: readonly HeroId[], playerHeroId?: HeroId): void {
    if (!this.isBrowser || !(this.sfx instanceof SoundFX)) return;
    const collectTankAudio = (id: HeroId): string[] => {
      const entry = getTankCatalog(id);
      if (!entry) return [];
      const urls: string[] = [];
      for (const s of Object.values(entry.sounds)) {
        if (s) urls.push(s);
      }
      return urls;
    };
    const collectVoices = (id: HeroId): string[] => {
      const set = HERO_VOICE_CATALOG[id];
      if (!set) return [];
      const urls: string[] = [];
      for (const list of Object.values(set)) {
        for (const u of list) {
          if (u) urls.push(u);
        }
      }
      return urls;
    };

    const primary = playerHeroId ?? heroes[0];
    const playerCoreUrls = primary ? collectTankAudio(primary) : [];
    const playerVoiceUrls = primary ? collectVoices(primary) : [];
    const otherSfxUrls: string[] = [];
    const otherVoiceUrls: string[] = [];
    for (let i = 0; i < heroes.length; i++) {
      const h = heroes[i];
      if (h === primary) continue;
      otherSfxUrls.push(...collectTankAudio(h));
      otherVoiceUrls.push(...collectVoices(h));
    }
    this.sfx.preloadMatchSounds({
      playerCoreUrls,
      playerVoiceUrls,
      otherSfxUrls,
      otherVoiceUrls,
    });
  }

  public getAudioDecodeStats() {
    if (this.sfx instanceof SoundFX) {
      return this.sfx.getDecodeStats();
    }
    return null;
  }

  public startNewGame(
    heroId?: HeroId,
    zoroSkin?: ZoroSkinId,
    mode?: GameMode,
    botHero?: HeroId
  ): void {
    if (heroId) this.selectedHero = heroId;
    if (zoroSkin) this.selectedSkin = zoroSkin;
    if (mode) this.mode = mode;
    if (botHero) this.selectedBotHero = botHero;
    if (this.isBrowser && this.sfx instanceof SoundFX) {
      const matchHeroes: HeroId[] = [this.selectedHero];
      if (this.isPvpCombat && this.selectedBotHero && this.selectedBotHero !== this.selectedHero) {
        matchHeroes.push(this.selectedBotHero);
      }
      this.enqueueMatchAudioForHeroes(matchHeroes, this.selectedHero);
    }

    this.clearInputs();
    this.world = buildWorldData();
    this.base2DObstacles = this.world.obstacles;
    if (this.external3DConfig?.enabled) {
      this.world.obstacles = this.external3DConfig.obstacles;
      if (
        !this.isRogueliteMode &&
        (this.external3DConfig.bounds.maxX > WORLD_WIDTH ||
          this.external3DConfig.bounds.maxY > WORLD_HEIGHT)
      ) {
        this.external3DConfig = {
          ...this.external3DConfig,
          bounds: {
            minX: 48,
            maxX: WORLD_WIDTH - 48,
            minY: 48,
            maxY: WORLD_HEIGHT - 48,
          },
        };
      }
    }
    this.playerAttackPeak = 0;
    this.botAttackPeak = 0;
    const initialPlayer = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
    this.actors = [initialPlayer];
    this.legacyBot = null;
    this.resolveEntityWorld(this.player, this.player.radius);
    this.chests = [];
    this.botAttackPeak = 0;
    this.trainingDamageLog = [];
    this.trainingMaxCdrActive = false;
    this.trainingMaxTenacityActive = false;
    this.wave = 1;
    this.nextId = 100;
    if (this.isPvpCombat) {
      this.botController.reset();
      this.bot = this.createConfiguredBot();
      this.resolveEntityWorld(this.bot, this.bot.radius);
      this.botBrain = createDefaultBotBrainState();
      this.enemies = [];
    } else {
      this.botController.reset();
      this.bot = null;
      this.botBrain = createDefaultBotBrainState();
      this.enemies = [];
      this.chests = [];
    }
    this.projectiles = [];
    this.slashes = [];
    this.afterImages = [];
    this.spriteEffects = [];
    this.atlasFx = [];
    this.zones = [];
    this.luffyGear5Craters = [];
    this.narutoClones = [];
    this.kurumiClones = [];
    this.shadowClones = [];
    this.shadowLinks = [];
    this.shadowAssistTimers.clear();
    this.narutoFocusTargetByOwner = {
      player: { id: 0, timer: 0 },
      bot: { id: 0, timer: 0 },
    };
    this.delayedEvents = [];
    this.pendingBasicAttacks = [];
    this.floatingTexts = [];
    this.playerBasicAttackDisplayRange = this.getActorDisplayBasicAttackRange(this.player);
    this.resetSkillCastRings();
    for (const p of this.particles) p.active = false;
    this.kills = 0;
    this.elapsedRunSeconds = 0;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.defeatDelayTimer = 0;
    this.idleStillTime = 0;
    this.nextIdleVoiceDelay = 8.0;
    this.sfx.stopAllVoices();
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
    if (this.isPvpCombat) {
      const pName = getHeroSpec(this.selectedHero).name;
      const bName = getHeroSpec(this.selectedBotHero).name;
      this.setBanner(`PvP 1v1 — ${pName} vs Bot ${bName}`, 3.0);
    } else {
      this.setBanner('Trường Luyện Tập — Sân Tập Rỗng', 2.8);
    }
    this.clearInputs();
    this.phase = 'playing';
    this.syncBodyState('playing');
    if (this.adapter.blurActive) {
      this.adapter.blurActive();
    } else if (this.isBrowser && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (this.adapter.focusCanvas) {
      this.adapter.focusCanvas();
    } else if (this.isBrowser) {
      this.canvas?.focus();
    }
    this.playActorVoice(this.player, 'idle', { priority: 2 });
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.clearInputs();
      this.phase = 'paused';
      this.syncBodyState('paused');
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.clearInputs();
      this.phase = 'playing';
      this.syncBodyState('playing');
      if (this.adapter.focusCanvas) {
        this.adapter.focusCanvas();
      } else if (this.isBrowser) {
        this.canvas?.focus();
      }
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.world = buildWorldData();
    this.base2DObstacles = this.world.obstacles;
    if (this.external3DConfig?.enabled) {
      this.world.obstacles = this.external3DConfig.obstacles;
    }
    this.playerAttackPeak = 0;
    this.botAttackPeak = 0;
    const titlePlayer = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
    this.actors = [titlePlayer];
    this.bot = this.isPvpCombat ? this.createConfiguredBot() : null;
    this.chests = [];
    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.afterImages = [];
    this.spriteEffects = [];
    this.atlasFx = [];
    this.zones = [];
    this.luffyGear5Craters = [];
    this.narutoClones = [];
    this.kurumiClones = [];
    this.shadowClones = [];
    this.shadowLinks = [];
    this.shadowAssistTimers.clear();
    this.narutoFocusTargetByOwner = {
      player: { id: 0, timer: 0 },
      bot: { id: 0, timer: 0 },
    };
    this.delayedEvents = [];
    this.pendingBasicAttacks = [];
    this.floatingTexts = [];
    this.playerBasicAttackDisplayRange = this.getActorDisplayBasicAttackRange(this.player);
    this.resetSkillCastRings();
    this.idleStillTime = 0;
    this.sfx.stopAllVoices();
    this.phase = 'title';
    this.syncBodyState('title');
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.sfx.toggleMute();
    this.emitHud(true);
  }

  private setBodyDataset(key: string, value: string | null): void {
    if (this.adapter.setBodyDataset) {
      this.adapter.setBodyDataset(key, value);
      return;
    }
    if (!this.isBrowser || typeof document === 'undefined') return;
    if (value === null) {
      delete document.body.dataset[key];
    } else {
      document.body.dataset[key] = value;
    }
  }

  private syncBodyState(phase: GamePhase): void {
    if (phase === 'victory' || phase === 'gameover') {
      this.setBodyDataset('state', 'gameover');
    } else {
      this.setBodyDataset('state', phase);
    }
  }

  private setBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private bindEvents(): void {
    if (!this.isBrowser || !this.canvas) return;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(this.canvas);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousedown', this.handleWindowMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleWindowContextMenu);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private updateCanvasSize(): void {
    if (!this.canvas || !this.ctx || !this.isBrowser) return;
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(320, Math.round(rect.width));
    this.viewH = Math.max(240, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas ? this.canvas.getBoundingClientRect() : { left: 0, top: 0 };
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const camLeft = this.cameraX - this.viewW * 0.5;
    const camTop = this.cameraY - this.viewH * 0.5;
    return {
      x: camLeft + sx,
      y: camTop + sy,
    };
  }

  private clearInputs = (): void => {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.skillAimSuppressedCodes.clear();
    this.mobileBasicAttackHeld = false;
    this.mobileBasicJustPressed = false;
    this.mouseBasicAttackHeld = false;
    this.mouseBasicJustPressed = false;
    this.playerBasicPressedTick = false;
    this.playerBasicHeldTick = false;
    this.mobileMoveX = 0;
    this.mobileMoveY = 0;
    this.hudWantsHeal = false;
    this.hudWantsFlash = false;
    this.hudWantsDodge = false;
    this.basicAttackRingTimer = 0;
    this.cancelSkillAim();
  };

  private handleVisibility = (): void => {
    const hidden = this.adapter.isDocumentHidden
      ? this.adapter.isDocumentHidden()
      : typeof document !== 'undefined' && document.hidden;
    if (hidden) {
      this.clearInputs();
    }
  };

  public setMobileMoveVector(x: number, y: number): void {
    if (this.inputPaused || this.phase !== 'playing' || this.isRogueliteUpgradeModalOpen()) {
      this.mobileMoveX = 0;
      this.mobileMoveY = 0;
      return;
    }
    const sx = Number.isFinite(x) ? x : 0;
    const sy = Number.isFinite(y) ? y : 0;
    const mag = Math.hypot(sx, sy);
    if (mag > 1) {
      this.mobileMoveX = sx / mag;
      this.mobileMoveY = sy / mag;
    } else {
      this.mobileMoveX = sx;
      this.mobileMoveY = sy;
    }
  }

  public triggerHudHeal(): void {
    if (this.inputPaused || this.phase !== 'playing' || this.isRogueliteUpgradeModalOpen()) return;
    this.hudWantsHeal = true;
  }

  public triggerHudFlash(): void {
    if (this.inputPaused || this.phase !== 'playing' || this.isRogueliteUpgradeModalOpen()) return;
    this.hudWantsFlash = true;
  }

  public triggerHudDodge(): void {
    if (this.inputPaused || this.phase !== 'playing' || this.isRogueliteUpgradeModalOpen()) return;
    this.hudWantsDodge = true;
  }

  public getMinimapState(): MinimapState {
    const bounds = this.getActiveWorldBounds();
    const bw = Math.max(1, bounds.maxX - bounds.minX);
    const bh = Math.max(1, bounds.maxY - bounds.minY);
    const worldWidth = bounds.minX + bounds.maxX;
    const worldHeight = bounds.minY + bounds.maxY;
    const enemies: MinimapMarker[] = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (en.aiState === 'ko' || en.hp <= 0) continue;
      enemies.push({
        nx: clamp((en.x - bounds.minX) / bw, 0, 1),
        ny: clamp((en.y - bounds.minY) / bh, 0, 1),
      });
    }
    const chests: MinimapMarker[] = [];
    const shrines: MinimapShrineMarker[] = [];
    const waypoints: MinimapWaypointMarker[] = [];
    const guardPacks: MinimapMarker[] = [];
    let portal: MinimapPortalMarker | null = null;
    let compassTarget: MinimapCompassMarker | null = null;
    for (let i = 0; i < this.chests.length; i++) {
      const ch = this.chests[i];
      if (ch.opened) continue;
      chests.push({
        nx: clamp((ch.x - bounds.minX) / bw, 0, 1),
        ny: clamp((ch.y - bounds.minY) / bh, 0, 1),
      });
    }
    if (this.isMultiHeroMode()) {
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i];
        if (a.hp <= 0 || a.kakashiVanishTimer || a.team !== 'red') continue;
        enemies.push({
          nx: clamp((a.x - bounds.minX) / bw, 0, 1),
          ny: clamp((a.y - bounds.minY) / bh, 0, 1),
        });
      }
      return {
        playerX: clamp((this.player.x - bounds.minX) / bw, 0, 1),
        playerY: clamp((this.player.y - bounds.minY) / bh, 0, 1),
        playerFacing: this.player.facingAngle,
        bot: null,
        enemies,
        chests,
        shrines,
        waypoints,
        guardPacks,
        portal,
        compassTarget,
        worldWidth,
        worldHeight,
      };
    }
    const bot =
      this.getModeRules().features.bots && this.bot && this.bot.hp > 0 && !this.bot.kakashiVanishTimer
        ? {
            nx: clamp((this.bot.x - bounds.minX) / bw, 0, 1),
            ny: clamp((this.bot.y - bounds.minY) / bh, 0, 1),
          }
        : null;
    return {
      playerX: clamp((this.player.x - bounds.minX) / bw, 0, 1),
      playerY: clamp((this.player.y - bounds.minY) / bh, 0, 1),
      playerFacing: this.player.facingAngle,
      bot,
      enemies,
      chests,
      shrines,
      waypoints,
      guardPacks,
      portal,
      compassTarget,
      worldWidth,
      worldHeight,
    };
  }

  public setMobileBasicAttackHeld(held: boolean): void {
    if (this.inputPaused || this.phase !== 'playing' || this.isRogueliteUpgradeModalOpen()) {
      this.mobileBasicAttackHeld = false;
      return;
    }
    const wasHeld = this.mobileBasicAttackHeld;
    this.mobileBasicAttackHeld = held;
    if (held) {
      if (!wasHeld) {
        this.mobileBasicJustPressed = true;
        if (!isMobaBasicAttackEnabledForHero(this.player.heroId)) {
          this.player.attackBuffered = true;
          this.player.attackBufferTimer = COMBO_INPUT_BUFFER_SEC;
          const rt = this.player.comboRuntime;
          if (rt && canQueueNextComboStep(rt.elapsed, rt.duration)) {
            rt.queuedNext = true;
            this.player.attackBuffered = false;
          }
        }
      }
      this.playerBasicAttackDisplayRange = this.getActorDisplayBasicAttackRange(this.player);
      this.basicAttackRingTimer = Math.max(this.basicAttackRingTimer, BASIC_ATTACK_RING_HOLD_SEC);
    }
  }

  public getMobaDebugVisible(): boolean {
    return this.mobaDebugVisible;
  }

  public toggleMobaBasicDebug(force?: boolean): boolean {
    this.mobaDebugVisible = typeof force === 'boolean' ? force : !this.mobaDebugVisible;
    return this.mobaDebugVisible;
  }

  private spawnPracticeDummy(id = 1): Enemy {
    return createTrainingDummy(id);
  }

  private spawnPracticeDummies(startId = 1): Enemy[] {
    if (this.isTrainingMode) {
      return buildDefaultTrainingDummies(startId);
    }
    return [this.spawnPracticeDummy(startId)];
  }

  private grantActorXp(actor: Player, amount: number, source?: { xpGranted?: boolean }): boolean {
    if (!isLevelingEnabled(this.mode)) return false;
    const res = grantXp(
      actor as Player & { level: number; xp: number },
      amount,
      { mode: this.mode, source }
    );
    if (res.leveledUp) {
      actor.levelDamageMult = getLevelDamageMultiplier(res.level);
      this.spawnFloatingText(actor.x, actor.y - 48, `LÊN CẤP ${res.level}!`, '#f5c542', 1.2);
    }
    return res.gained > 0;
  }

  public debugGrantXp(amount: number): boolean {
    if (!isLevelingEnabled(this.mode)) return false;
    const granted = this.grantActorXp(this.player, amount);
    if (granted) {
      this.emitHud(true);
    }
    return granted;
  }

  public debugLevelUpOne(): boolean {
    if (!isLevelingEnabled(this.mode)) return false;
    const lvl = this.player.level ?? 1;
    const needed = xpToNext(lvl);
    if (needed <= 0) return false;
    const delta = Math.max(1, needed - (this.player.xp ?? 0));
    return this.debugGrantXp(delta);
  }

  public debugResetPlayerLevel(): boolean {
    if (!isLevelingEnabled(this.mode)) return false;
    const p = this.player;
    p.xp = 0;
    p.levelUpTimer = 0;
    applyLevelStats(p as LevelableActor, 1, this.mode);
    p.hp = p.maxHp;
    p.ghostHp = p.maxHp;
    p.mana = p.maxMana;
    if (this.trainingMaxTenacityActive) {
      p.tenacityPct = getBalance().stats.caps.tenacityPct;
    }
    this.spawnFloatingText(p.x, p.y - 44, 'VỀ CẤP 1', '#f5c542', 1.0);
    this.emitHud(true);
    return true;
  }

  public debugRespawnAllDummies(): void {
    if (!this.isTrainingMode) return;
    for (const en of this.enemies) {
      if (en.isDummy || en.kind === 'dummy') {
        respawnTrainingDummy(en);
        this.spawnBurst(en.x, en.y, 10, '#93c5fd', 35, 140, 2.6, true);
      }
    }
    this.emitHud(true);
  }

  public debugAddDummyAtAim(type: TrainingDummyType): void {
    if (!this.isTrainingMode) return;
    const hasAim =
      Math.hypot(this.mouseWorldX - this.player.x, this.mouseWorldY - this.player.y) > 20;
    const rawX = hasAim ? this.mouseWorldX : this.player.x + Math.cos(this.player.facingAngle) * 120;
    const rawY = hasAim ? this.mouseWorldY : this.player.y + Math.sin(this.player.facingAngle) * 120;
    const dummy = createTrainingDummyUnit(this.nextId++, type, rawX, rawY);
    this.resolveEntityWorld(dummy, dummy.radius);
    dummy.homeX = dummy.x;
    dummy.homeY = dummy.y;
    this.enemies.push(dummy);
    this.spawnBurst(dummy.x, dummy.y, 12, '#fbbf24', 45, 160, 2.8, true);
    this.emitHud(true);
  }

  public debugRemoveNearestDummy(): boolean {
    if (!this.isTrainingMode) return false;
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (!(en.isDummy || en.kind === 'dummy')) continue;
      const d = Math.hypot(en.x - this.player.x, en.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) return false;
    const [removed] = this.enemies.splice(bestIdx, 1);
    this.spawnBurst(removed.x, removed.y, 10, '#f87171', 35, 130, 2.5, true);
    this.emitHud(true);
    return true;
  }

  private getEffectiveActorLevelDamageMult(
    actor: Pick<Player, 'isBot' | 'level' | 'levelDamageMult'>
  ): number {
    if (actor.isBot) return 1;
    return getModeLevelDamageMult(this.mode, actor.level ?? 1);
  }

  public isRogueliteUpgradeModalOpen(): boolean {
    return false;
  }

  public isStageShopOpen(): boolean {
    return false;
  }

  public isBloodPactModalOpen(): boolean {
    return false;
  }

  private isAnyBlockingRogueliteModalOpen(): boolean {
    return false;
  }

  private pushZone(zone: ZoneEffect): void {
    this.zones.push(zone);
  }

  private pushPlayerProjectile(proj: Projectile, _spreadRad = 0.14, _addExtras = true): void {
    this.projectiles.push(proj);
  }

  private isPlayerSkillUnlocked(_slot: SkillSlot): boolean {
    return true;
  }

  public debugFullRestorePlayer(): void {
    if (!this.isTrainingMode) return;
    const p = this.player;
    p.hp = p.maxHp;
    p.ghostHp = p.maxHp;
    p.mana = p.maxMana;
    p.stunTimer = 0;
    p.rootTimer = 0;
    p.silenceTimer = 0;
    p.slowTimer = 0;
    p.slowPct = 0;
    this.spawnFloatingText(p.x, p.y - 42, 'HỒI ĐẦY HP/MP', '#4ade80', 1.0);
    this.emitHud(true);
  }

  public debugResetSkillCooldowns(): void {
    if (!this.isTrainingMode) return;
    const p = this.player;
    p.qCd = 0;
    p.eCd = 0;
    p.rCd = 0;
    p.healCd = 0;
    p.flashCd = 0;
    this.spawnFloatingText(p.x, p.y - 42, 'ĐẶT LẠI HỒI CHIÊU', '#38bdf8', 1.0);
    this.emitHud(true);
  }

  public debugToggleMaxCdr(): boolean {
    if (!this.isTrainingMode) return false;
    this.trainingMaxCdrActive = !this.trainingMaxCdrActive;
    return this.trainingMaxCdrActive;
  }

  public debugToggleMaxTenacity(): boolean {
    if (!this.isTrainingMode) return false;
    this.trainingMaxTenacityActive = !this.trainingMaxTenacityActive;
    const p = this.player;
    p.tenacityPct = this.trainingMaxTenacityActive
      ? getBalance().stats.caps.tenacityPct
      : getStat({ heroId: p.heroId, level: p.level ?? 1 }, 'tenacity', p.level ?? 1);
    return this.trainingMaxTenacityActive;
  }

  public debugApplySelfCc(type: 'stun' | 'slow' | 'silence', baseDuration = 2): number {
    if (!this.isTrainingMode) return 0;
    const p = this.player;
    const effTenacity = this.trainingMaxTenacityActive
      ? getBalance().stats.caps.tenacityPct
      : getStat({ heroId: p.heroId, level: p.level ?? 1 }, 'tenacity', p.level ?? 1);
    p.tenacityPct = effTenacity;
    const dur = this.effectiveFighterCc(p, type, baseDuration);
    if (type === 'stun') {
      p.stunTimer = Math.max(p.stunTimer, dur);
      this.spawnFloatingText(p.x, p.y - 46, `CHOÁNG ${dur.toFixed(2)}s`, '#facc15', 1.0);
    } else if (type === 'slow') {
      p.slowTimer = Math.max(p.slowTimer, dur);
      p.slowPct = Math.max(p.slowPct, 0.45);
      this.spawnFloatingText(p.x, p.y - 46, `LÀM CHẬM ${dur.toFixed(2)}s`, '#60a5fa', 1.0);
    } else {
      p.silenceTimer = Math.max(p.silenceTimer, dur);
      this.spawnFloatingText(p.x, p.y - 46, `CÂM LẶNG ${dur.toFixed(2)}s`, '#e879f9', 1.0);
    }
    this.emitHud(true);
    return dur;
  }

  private effectiveFighterCc(
    target: Player,
    type: 'stun' | 'root' | 'silence' | 'slow',
    baseDuration: number
  ): number {
    if (!isLevelingEnabled(this.mode) || target.isBot) {
      return ccDuration(target, type, baseDuration, { tenacityPct: 0 });
    }
    return ccDuration(target, type, baseDuration);
  }

  private syncTrainingDummiesToBalance(): void {
    const cfg = getBalance().trainingDummies.types;
    for (const en of this.enemies) {
      if (!en.dummyType) continue;
      const spec = cfg[en.dummyType];
      en.maxHp = spec.maxHp;
      en.hp = en.aiState === 'ko' ? 0 : Math.min(en.maxHp, en.hp > 0 ? en.maxHp : spec.maxHp);
      en.dummyDamageReductionPct = spec.damageReductionPct;
      en.dummyRespawnSeconds = spec.respawnSeconds;
      en.dummyXpReward = spec.xpReward;
    }
  }

  public debugApplyBalanceOverride(path: string, value: number): void {
    if (!this.isTrainingMode) return;
    setBalanceOverride(path, value);
    if (path.startsWith('trainingDummies.types.')) {
      this.syncTrainingDummiesToBalance();
    }
    this.emitHud(true);
  }

  public debugResetBalanceOverrides(): void {
    if (!this.isTrainingMode) return;
    resetBalanceOverrides();
    this.syncTrainingDummiesToBalance();
    this.emitHud(true);
  }

  public getTrainingDebugStatsSnapshot(): TrainingDebugStatsSnapshot | null {
    if (!this.isTrainingMode) return null;
    const p = this.player;
    const cfg = getBalance();
    const level = p.level ?? 1;
    const baseStats = computeDisplayedCdrAndTenacity(
      { heroId: p.heroId, level },
      level,
      this.trainingMaxCdrActive,
      this.trainingMaxTenacityActive
    );
    const cdrPct = baseStats.cdrPct;
    const cdrCapPct = baseStats.cdrCapPct;
    const tenacityPct = baseStats.tenacityPct;
    const tenacityCapPct = baseStats.tenacityCapPct;
    const cds = computeDisplayedSkillCooldowns(p.qMaxCd, p.eMaxCd, p.rMaxCd, cdrPct);
    this.trainingDamageLog = pruneDamageLog(this.trainingDamageLog, this.simTime);
    const dps5s = computeTrainingDps(this.trainingDamageLog, this.simTime);
    const dummyCount = this.enemies.filter((e) => e.isDummy || e.kind === 'dummy').length;

    return {
      level,
      xp: p.xp ?? 0,
      xpToNext: xpToNext(level),
      ad: Math.round(getPlayerPower(p)),
      maxHp: Math.round(p.maxHp),
      maxMana: Math.round(p.maxMana),
      cdrPct,
      cdrCapPct,
      maxCdrActive: this.trainingMaxCdrActive,
      tenacityPct,
      tenacityCapPct,
      maxTenacityActive: this.trainingMaxTenacityActive,
      qMaxCd: cds.qMaxCd,
      eMaxCd: cds.eMaxCd,
      rMaxCd: cds.rMaxCd,
      qCd: p.qCd,
      eCd: p.eCd,
      rCd: p.rCd,
      dps5s,
      dummyCount,
      activeEnemyCount: 0,
      damageMultiplier: cfg.globals.damageMultiplier,
      cooldownScale: cfg.globals.cooldownScale,
      standardDummyMaxHp: cfg.trainingDummies.types.standard.maxHp,
      tankDummyMaxHp: cfg.trainingDummies.types.tank.maxHp,
      mobileDummyMaxHp: cfg.trainingDummies.types.mobile.maxHp,
    };
  }

  public setMobaDebugAS(asOverride: number | null, bonusASOverride: number | null): void {
    const p = this.player;
    if (!isMobaBasicAttackEnabledForHero(p.heroId)) return;
    if (!p.mobaAutoAttack) {
      p.mobaAutoAttack = createMobaAutoAttackRuntime(p.heroId);
    }
    p.mobaAutoAttack.debugASOverride = asOverride;
    p.mobaAutoAttack.debugBonusASOverride = bonusASOverride;
  }

  public getMobaAutoAttackDebugSnapshot(): MobaAutoAttackDebugSnapshot | null {
    const p = this.player;
    if (!isMobaBasicAttackEnabledForHero(p.heroId)) {
      return {
        enabled: false,
        heroId: p.heroId,
        state: 'idle',
        attackAS: 0,
        attackCycleSec: 0,
        windupSec: 0,
        backswingSec: 0,
        cooldownRemainingSec: 0,
        stateElapsedSec: 0,
        targetId: null,
        targetDistMeters: null,
        attackRangeMeters: 0,
        attackIndex: 0,
        variantName: 'Legacy combo',
        lastHitResult: 'none',
        hitsLanded: 0,
        hitsMissed: 0,
        bonusAS: 0,
        debugASOverride: null,
      };
    }
    const heroId = p.heroId;
    const heroData = getMobaBasicAttackHeroData(heroId);
    const rt = p.mobaAutoAttack ?? createMobaAutoAttackRuntime(heroId);
    const extraBonusAS =
      isLevelingEnabled(this.mode) && !p.isBot
        ? getModeLevelAttackSpeedBonusRatio(this.mode, p.level ?? 1)
        : 0;
    const rawBonusAS = rt.bonusAS + extraBonusAS;
    const effectiveBonusAS =
      isLevelingEnabled(this.mode) && !p.isBot
        ? Math.min(getBalance().stats.caps.attackSpeedBonusPct / 100, rawBonusAS)
        : rawBonusAS;
    const timing = computeAttackTiming(
      heroData.baseAS,
      effectiveBonusAS,
      heroData.windupRatio,
      rt.debugASOverride,
      rt.debugBonusASOverride
    );
    let targetDistMeters: number | null = null;
    if (rt.targetId !== null) {
      const cands = this.collectMobaTargetCandidates(p);
      const tgt = cands.find((c) => c.id === rt.targetId);
      if (tgt) {
        const edgeWorld = computeEdgeToEdgeDistanceWorld(p.x, p.y, p.radius, tgt.x, tgt.y, tgt.radius);
        targetDistMeters = mobaWorldToMeters(edgeWorld);
      }
    }
    const variantIdx = rt.attackIndex % 4;
    return {
      enabled: true,
      heroId: p.heroId,
      state: rt.state,
      attackAS: timing.as,
      attackCycleSec: rt.state === 'windup' || rt.state === 'backswing' ? rt.attackCycleSec : timing.attackCycleSec,
      windupSec: rt.state === 'windup' || rt.state === 'backswing' ? rt.windupSec : timing.windupSec,
      backswingSec: rt.state === 'windup' || rt.state === 'backswing' ? rt.backswingSec : timing.backswingSec,
      cooldownRemainingSec: rt.cooldownRemainingSec,
      stateElapsedSec: rt.stateElapsedSec,
      targetId: rt.targetId,
      targetDistMeters,
      attackRangeMeters: heroData.attackRangeMeters,
      attackIndex: rt.attackIndex,
      variantName: heroData.variants[variantIdx].name,
      lastHitResult: rt.lastHitResult,
      hitsLanded: rt.hitsLanded,
      hitsMissed: rt.hitsMissed,
      bonusAS: rt.debugBonusASOverride ?? effectiveBonusAS,
      debugASOverride: rt.debugASOverride,
    };
  }

  private getActorDisplayBasicAttackRange(actor: Player): number {
    const baseRange =
      !actor.isBot && isMobaBasicAttackEnabledForHero(actor.heroId)
        ? mobaMetersToWorld(getMobaBasicAttackHeroData(actor.heroId).attackRangeMeters) + actor.radius
        : resolveEffectiveBasicAttackRange(actor);
    return baseRange;
  }

  public switchPlayerHero(heroId: HeroId): void {
    if (this.isRogueliteUpgradeModalOpen()) {
      return;
    }
    if (this.phase === 'title') {
      this.setHeroSelection(heroId);
      return;
    }
    if (this.phase !== 'playing' && this.phase !== 'paused') {
      return;
    }
    const prev = this.player;
    const prevHpRatio = prev.maxHp > 0 ? clamp(prev.hp / prev.maxHp, 0, 1) : 1;
    const prevManaRatio = prev.maxMana > 0 ? clamp(prev.mana / prev.maxMana, 0, 1) : 1;
    this.selectedHero = heroId;
    const fresh = createInitialPlayer(heroId, this.selectedSkin, this.mode);
    fresh.x = prev.x;
    fresh.y = prev.y;
    fresh.facingAngle = prev.facingAngle;
    if (isLevelingEnabled(this.mode)) {
      fresh.xp = prev.xp ?? 0;
      fresh.levelUpTimer = 0;
      applyLevelStats(fresh as LevelableActor, prev.level ?? 1, this.mode);
    }
    fresh.hp = prev.hp > 0 ? Math.max(1, Math.round(fresh.maxHp * prevHpRatio)) : 0;
    fresh.ghostHp = fresh.hp;
    fresh.mana = Math.round(fresh.maxMana * prevManaRatio);
    fresh.healCd = prev.healCd;
    fresh.flashCd = prev.flashCd;
    fresh.swordLevel = prev.swordLevel;

    this.player = fresh;
    this.resolveEntityWorld(this.player, this.player.radius);
    this.pendingBasicAttacks = this.pendingBasicAttacks.filter((b) => b.owner !== 'player');
    this.delayedEvents = this.delayedEvents.filter((ev) => ev.owner === 'bot');
    this.narutoClones = this.narutoClones.filter((c) => c.owner !== 'player');
    this.spriteEffects = this.spriteEffects.filter((fx) => fx.attachCloneId === undefined);
    this.atlasFx = this.atlasFx.filter((fx) => fx.owner !== 'player');
    this.playerAttackPeak = 0;
    this.cancelSkillAim();

    const stats = resolveHeroBasicAttackStats(heroId);
    fresh.mobaAutoAttack = null;
    this.mobileBasicJustPressed = false;
    this.mouseBasicJustPressed = false;
    this.playerBasicAttackDisplayRange = this.getActorDisplayBasicAttackRange(this.player);
    if (
      this.keysHeld.has('Space') ||
      this.keysHeld.has('KeyJ') ||
      this.keysHeld.has(this.keyBindings.basicAttack) ||
      this.mobileBasicAttackHeld ||
      this.mouseBasicAttackHeld
    ) {
      this.basicAttackRingTimer = BASIC_ATTACK_RING_HOLD_SEC;
    }
    const spec = getHeroSpec(heroId);
    this.spawnBurst(fresh.x, fresh.y, 16, '#3bf0e4', 55, 195, 3.2, true);
    this.spawnFloatingText(fresh.x, fresh.y - 36, `${spec.name} · ${stats.label}`, '#3bf0e4', 1.08);
    this.setBanner(`Đổi tướng: ${spec.name} (${stats.label})`, 2.0);
    this.playActorVoice(this.player, 'idle', { priority: 2 });
    this.emitHud(true);
  }

  public setKeyBindings(next: KeyBindings): void {
    this.cancelSkillAim();
    this.keyBindings = { ...next };
    this.emitHud(true);
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.clearInputs();
    }
  }

  public setHistoryBounds(bounds: WorldBounds2D | null): void {
    this.historyBounds = bounds ? { ...bounds } : null;
  }

  public cacheLobbyHeroForHistory(heroId: HeroId, zoroSkin: ZoroSkinId): void {
    if (!this.historyRestoreHero) {
      this.historyRestoreHero = { heroId, zoroSkin };
    }
  }

  public consumeHistoryRestoreHero(): { heroId: HeroId; zoroSkin: ZoroSkinId } | null {
    const saved = this.historyRestoreHero;
    this.historyRestoreHero = null;
    return saved;
  }

  public getHistorySafeSpot(x: number, y: number, radius = 24): { x: number; y: number } {
    const bounds = this.getActiveWorldBounds();
    const circles = this.external3DConfig?.enabled ? this.external3DConfig.circles : [];
    return findNearestSafeSpot2D(x, y, radius, circles, bounds);
  }

  public getHistoryPlayerState(): {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    facingAngle: number;
    heroId: HeroId;
  } {
    return {
      x: this.player.x,
      y: this.player.y,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      facingAngle: this.player.facingAngle,
      heroId: this.player.heroId,
    };
  }

  public resetHistoryPlayer(x: number, y: number, facingAngle: number): { x: number; y: number } {
    const p = this.player;
    const safe = this.getHistorySafeSpot(x, y, p.radius);
    p.x = safe.x;
    p.y = safe.y;
    p.vx = 0;
    p.vy = 0;
    p.forcedMotion = null;
    p.facingAngle = facingAngle;
    p.hp = p.maxHp;
    p.mana = p.maxMana;
    p.hitFlashTimer = 0;
    this.resolveEntityWorld(p, p.radius);
    this.cameraX = p.x;
    this.cameraY = p.y;
    this.clearInputs();
    this.emitHud(true);
    return { x: p.x, y: p.y };
  }

  public spawnHistoryPack(
    _specs: ReadonlyArray<{
      x: number;
      y: number;
      archetype?: Exclude<EnemyArchetype, 'boss'>;
      hpScale?: number;
      dmgScale?: number;
      facingAngle?: number;
    }>
  ): number[] {
    return [];
  }

  public setHistoryPackState(
    ids: readonly number[],
    state: 'feasting' | 'alert' | 'combat',
    focusPoint?: { x: number; y: number }
  ): void {
    const idSet = new Set(ids);
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (!idSet.has(en.id) || en.aiState === 'ko' || en.hp <= 0) continue;
      if (state === 'combat') {
        en.rogueliteDormant = false;
        en.rogueliteState = 'chase';
        en.aiState = 'chase';
      } else {
        en.rogueliteDormant = true;
        en.vx = 0;
        en.vy = 0;
        en.rogueliteState = 'idle';
        en.aiState = 'patrol';
        const tx = focusPoint ? focusPoint.x : this.player.x;
        const ty = focusPoint ? focusPoint.y : this.player.y;
        en.aimAngle = Math.atan2(ty - en.y, tx - en.x);
      }
    }
  }

  public clearHistoryEnemies(ids: readonly number[]): void {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    this.enemies = this.enemies.filter((en) => !idSet.has(en.id));
    this.emitHud(true);
  }

  public getHistoryEnemiesStatus(ids: readonly number[]): {
    alive: number;
    defeated: number;
    total: number;
    avgX: number;
    avgY: number;
    hasSample: boolean;
    hp: number;
    maxHp: number;
    hpRatio: number;
  } {
    const total = ids.length;
    if (total === 0) {
      return {
        alive: 0,
        defeated: 0,
        total: 0,
        avgX: 0,
        avgY: 0,
        hasSample: false,
        hp: 0,
        maxHp: 0,
        hpRatio: 1,
      };
    }
    const idSet = new Set(ids);
    let alive = 0;
    let sumX = 0;
    let sumY = 0;
    let sumHp = 0;
    let sumMaxHp = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (!idSet.has(en.id)) continue;
      sumMaxHp += Math.max(0, en.maxHp ?? 0);
      if (en.aiState !== 'ko' && en.hp > 0 && !en.deathHandled) {
        alive += 1;
        sumX += en.x;
        sumY += en.y;
        sumHp += en.hp;
      }
    }
    return {
      alive,
      defeated: Math.max(0, total - alive),
      total,
      avgX: alive > 0 ? sumX / alive : 0,
      avgY: alive > 0 ? sumY / alive : 0,
      hasSample: alive > 0,
      hp: Math.round(sumHp),
      maxHp: Math.round(sumMaxHp),
      hpRatio: sumMaxHp > 0 ? Math.max(0, Math.min(1, sumHp / sumMaxHp)) : 0,
    };
  }

  public getHistoryEnemySnapshots(ids: readonly number[]): Array<{
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    hp: number;
    maxHp: number;
    aimAngle: number;
    rogueliteState?: string;
    attackPhase?: string;
    attackProgress: number;
    flashTimer: number;
    whiteFlash: boolean;
    koTimer: number;
    isDead: boolean;
  }> {
    if (ids.length === 0) return [];
    const idSet = new Set(ids);
    const out: Array<{
      id: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      hp: number;
      maxHp: number;
      aimAngle: number;
      rogueliteState?: string;
      attackPhase?: string;
      attackProgress: number;
      flashTimer: number;
      whiteFlash: boolean;
      koTimer: number;
      isDead: boolean;
    }> = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (!idSet.has(en.id)) continue;
      out.push({
        id: en.id,
        x: en.x,
        y: en.y,
        vx: en.vx,
        vy: en.vy,
        hp: en.hp,
        maxHp: en.maxHp,
        aimAngle: en.aimAngle,
        rogueliteState: en.rogueliteState,
        attackPhase: en.attackPhase,
        attackProgress: en.telegraphProgress ?? 0,
        flashTimer: en.hitFlashTimer,
        whiteFlash: en.whiteFlashTimer > 0,
        koTimer: en.koTimer,
        isDead: en.aiState === 'ko' || en.hp <= 0 || Boolean(en.deathHandled),
      });
    }
    return out;
  }

  private resolveSkillSlotForCode(code: string): SkillSlot | null {
    if (code === this.keyBindings.skillQ) return 'q';
    if (code === this.keyBindings.skillE) return 'e';
    if (code === this.keyBindings.skillR) return 'r';
    return null;
  }

  private getKeyCodeForSkillSlot(slot: SkillSlot): string {
    if (slot === 'q') return this.keyBindings.skillQ;
    if (slot === 'e') return this.keyBindings.skillE;
    return this.keyBindings.skillR;
  }

  private collectTargetableEnemies(): TargetableUnit[] {
    const out = this.reusableTargetUnits;
    out.length = 0;
    if (this.isMultiHeroMode()) {
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i];
        if (a.id === this.player.id || a.hp <= 0 || a.kakashiVanishTimer || !isHostile(this.player, a)) continue;
        out.push({
          id: a.id,
          x: a.x,
          y: a.y,
          radius: a.radius,
          alive: true,
        });
      }
      return out;
    }
    if (this.isPvpCombat) {
      if (this.bot && this.bot.hp > 0 && !this.bot.kakashiVanishTimer) {
        out.push({
          id: this.bot.id,
          x: this.bot.x,
          y: this.bot.y,
          radius: this.bot.radius,
          alive: true,
        });
      }
      return out;
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (en.aiState === 'ko' || en.hp <= 0) continue;
      out.push({
        id: en.id,
        x: en.x,
        y: en.y,
        radius: en.radius,
        alive: true,
      });
    }
    return out;
  }

  private syncAimBodyDataset(): void {
    if (this.skillAimState.active && this.skillAimState.slot) {
      this.setBodyDataset('aiming', this.skillAimState.slot);
      this.setBodyDataset('aimType', this.skillAimState.type);
      this.setBodyDataset('aimCanceled', this.skillAimState.isCanceled ? 'true' : 'false');
    } else {
      this.setBodyDataset('aiming', null);
      this.setBodyDataset('aimType', null);
      this.setBodyDataset('aimCanceled', null);
    }
  }

  private canBeginPlayerSkillAim(slot: SkillSlot, notifyFailure = false): boolean {
    if (this.phase !== 'playing' || this.inputPaused) return false;
    const p = this.player;
    if (!this.isPlayerSkillUnlocked(slot)) {
      if (notifyFailure) {
        this.spawnFloatingText(p.x, p.y - 30, 'Kỹ năng đang khóa!', '#94a3b8', 0.9);
      }
      return false;
    }
    const isThachRollCleanse = p.heroId === 'thanhgiong' && slot === 'e';
    if (
      p.hp <= 0 ||
      (!isThachRollCleanse && (p.stunTimer > 0 || p.silenceTimer > 0)) ||
      p.windupTimer > 0 ||
      p.forcedMotion ||
      p.luffyChannelTimer > 0 ||
      (p.luffyGear5Active && p.luffyGear5Elapsed < LUFFY_GEAR5_DIVE_END) ||
      (p.comboRuntime && !canCancelComboStep(p.comboRuntime.elapsed, p.comboRuntime.duration))
    ) {
      return false;
    }

    const inKamui = this.isUnitInKamuiStasis(p.x, p.y);
    if (inKamui) {
      const activeKamui =
        p.heroId === 'kakashi' && slot === 'r'
          ? this.zones.find(
              (z) => z.kind === 'kakashiKamui' && z.owner === 'player' && !z.detonated && z.life > 0
            )
          : undefined;
      return Boolean(activeKamui && activeKamui.delay <= 0 && activeKamui.maxLife - activeKamui.life >= 0.2);
    }

    if (slot === 'q') {
      const isKakashiBorrowedCast = p.heroId === 'kakashi' && p.kakashiBorrowedHeroId !== null;
      if (!isKakashiBorrowedCast) {
        if (p.qCd > 0) return false;
        if (p.qMaxCharges > 1 && p.qCharges <= 0) return false;
      }
      if ((p.heroId === 'zoro' || p.heroId === 'sasuke') && p.rootTimer > 0) {
        if (notifyFailure) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
        return false;
      }
    } else if (slot === 'e') {
      const isSasukeCounter = p.heroId === 'sasuke' && p.sasukeCounterMarkTimer > 0;
      if (!isSasukeCounter) {
        if (p.eCd > 0) return false;
        if (p.eMaxCharges > 1 && p.eCharges <= 0) return false;
      }
      if (
        (p.heroId === 'panda' ||
          p.heroId === 'kakashi' ||
          p.heroId === 'naruto' ||
          p.heroId === 'luffy' ||
          p.heroId === 'sasuke') &&
        p.rootTimer > 0
      ) {
        if (notifyFailure) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
        return false;
      }
    } else {
      const activeKamui =
        p.heroId === 'kakashi'
          ? this.zones.find(
              (z) => z.kind === 'kakashiKamui' && z.owner === 'player' && !z.detonated && z.life > 0
            )
          : undefined;
      if (activeKamui) {
        return activeKamui.delay <= 0 && activeKamui.maxLife - activeKamui.life >= 0.2;
      }
      const isZoroReflect = p.heroId === 'zoro' && p.reflectCharges > 0;
      if (!isZoroReflect) {
        if (p.rCd > 0) return false;
        if (p.rMaxCharges > 1 && p.rCharges <= 0) return false;
      }
      if (p.heroId === 'chopper' && p.chopperAura) return false;
      if (p.heroId === 'panda' && p.pandaAura) return false;
    }

    const isZoroReflect = p.heroId === 'zoro' && slot === 'r' && p.reflectCharges > 0;
    const cost = getRpgEffectiveSkillCost(p, slot);
    if (!isZoroReflect && p.mana < cost) {
      if (notifyFailure) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
      return false;
    }

    return true;
  }

  private beginSkillAim(slot: SkillSlot, inputSource: 'keyboard' | 'touch'): boolean {
    if (this.isRogueliteUpgradeModalOpen()) {
      return false;
    }
    if (!this.canBeginPlayerSkillAim(slot, true)) {
      return false;
    }
    const config = getEffectiveSkillTargetConfig(this.player, slot);
    this.skillAimStartMs = this.simTime * 1000;
    this.skillAimTouchNormX = 0;
    this.skillAimTouchNormY = 0;
    this.skillAimState.active = true;
    this.skillAimState.slot = slot;
    this.skillAimState.type = config.type;
    this.skillAimState.castRange = config.castRange;
    this.skillAimState.width = config.width ?? 72;
    this.skillAimState.angleDeg = config.angle ?? 60;
    this.skillAimState.radius = config.radius ?? 120;
    this.skillAimState.requiresTarget = Boolean(config.requiresTarget);
    this.skillAimState.isCanceled = false;
    this.skillAimState.inputSource = inputSource;
    this.updateSkillAimGeometry();
    this.syncAimBodyDataset();
    this.emitHud(true);
    return true;
  }

  private updateSkillAimGeometry(): void {
    const aim = this.skillAimState;
    if (!aim.active || !aim.slot) return;
    if (!this.canBeginPlayerSkillAim(aim.slot, false)) {
      this.cancelSkillAim();
      return;
    }

    const p = this.player;
    const config = getEffectiveSkillTargetConfig(p, aim.slot);
    aim.type = config.type;
    aim.castRange = config.castRange;
    aim.width = config.width ?? 72;
    aim.angleDeg = config.angle ?? 60;
    aim.radius = config.radius ?? 120;
    aim.requiresTarget = Boolean(config.requiresTarget);
    aim.originX = p.x;
    aim.originY = p.y;

    if (config.type === 'self') {
      aim.targetX = p.x;
      aim.targetY = p.y;
      aim.aimAngle = p.facingAngle;
    } else if (aim.inputSource === 'touch') {
      const resolved = resolveJoystickAimTarget(
        p.x,
        p.y,
        this.skillAimTouchNormX,
        this.skillAimTouchNormY,
        config.castRange,
        p.facingAngle,
        this.externalCamYaw
      );
      aim.targetX = resolved.targetX;
      aim.targetY = resolved.targetY;
      aim.aimAngle = resolved.aimAngle;
    } else {
      const clamped = clampAimPointToRange(
        p.x,
        p.y,
        this.mouseWorldX,
        this.mouseWorldY,
        config.castRange,
        p.facingAngle
      );
      aim.targetX = clamped.targetX;
      aim.targetY = clamped.targetY;
      aim.aimAngle = clamped.aimAngle;
    }

    aim.targetedEnemyIds = findTargetedEnemyIds(aim, this.collectTargetableEnemies());
  }

  public cancelSkillAim(): void {
    if (!this.skillAimState.active) return;
    if (this.skillAimState.inputSource === 'keyboard' && this.skillAimState.slot) {
      const heldCode = this.getKeyCodeForSkillSlot(this.skillAimState.slot);
      if (this.keysHeld.has(heldCode)) {
        this.skillAimSuppressedCodes.add(heldCode);
      }
    }
    this.skillAimState.active = false;
    this.skillAimState.slot = null;
    this.skillAimState.isCanceled = false;
    this.skillAimState.targetedEnemyIds = [];
    this.skillAimTouchNormX = 0;
    this.skillAimTouchNormY = 0;
    this.syncAimBodyDataset();
    this.emitHud(true);
  }

  private commitSkillAimCast(slot: SkillSlot, useSmartCast: boolean): void {
    const aim = this.skillAimState;
    if (!aim.active || aim.slot !== slot) return;
    if (aim.isCanceled) {
      this.cancelSkillAim();
      return;
    }

    this.updateSkillAimGeometry();
    if (!aim.active || aim.slot !== slot) return;

    const p = this.player;
    const config = getEffectiveSkillTargetConfig(p, slot);
    let castX = aim.targetX;
    let castY = aim.targetY;
    let castAngle = aim.aimAngle;

    if (useSmartCast) {
      const smart = resolveSmartCastTarget(
        p.x,
        p.y,
        p.facingAngle,
        config,
        this.collectTargetableEnemies()
      );
      castX = smart.targetX;
      castY = smart.targetY;
      castAngle = smart.aimAngle;
    }

    aim.active = false;
    aim.slot = null;
    aim.isCanceled = false;
    aim.targetedEnemyIds = [];
    this.skillAimTouchNormX = 0;
    this.skillAimTouchNormY = 0;
    this.syncAimBodyDataset();

    if (config.type !== 'self') {
      p.facingAngle = castAngle;
    }

    this.executeActorSkillWithRing(p, slot, castX, castY);
    this.emitHud(true);
  }

  private resetSkillCastRings(): void {
    for (let i = 0; i < this.skillCastRingPool.length; i++) {
      this.skillCastRingPool[i].active = false;
      this.skillCastRingPool[i].opacity = 0;
    }
    if (this.lastCastRingDatasetCount !== 0) {
      this.lastCastRingDatasetCount = 0;
      this.setBodyDataset('castRings', '0');
    }
  }

  private acquireSkillCastRingSlot(): PooledSkillCastRing {
    let oldest = this.skillCastRingPool[0];
    for (let i = 0; i < this.skillCastRingPool.length; i++) {
      const slot = this.skillCastRingPool[i];
      if (!slot.active) return slot;
      if (slot.age > oldest.age) oldest = slot;
    }
    return oldest;
  }

  private isActorExecutingSkill(p: Player, slot: SkillSlot | null): boolean {
    if (p.hp <= 0) return false;
    if (p.windupTimer > 0 && (slot === null || p.windupSlot === slot)) return true;
    if (p.forcedMotion !== null) return true;
    if (p.heroId === 'luffy' && slot === 'r' && (p.luffyChannelTimer > 0 || p.luffyGear5Active)) return true;
    if (p.heroId === 'zoro' && slot === 'r' && p.parryTimer > 0) return true;
    if (p.heroId === 'kakashi' && slot === 'r' && p.kakashiVanishTimer > 0) return true;
    if (p.heroId === 'sasuke' && slot === 'e' && p.sasukeCounterStanceTimer > 0) return true;
    if (p.comboRuntime) {
      if (!canCancelComboStep(p.comboRuntime.elapsed, p.comboRuntime.duration)) return true;
    } else if (p.attackTimer > 0.04) {
      return true;
    }
    return false;
  }

  private spawnSkillCastRing(
    p: Player,
    slot: SkillSlot,
    aimX: number,
    aimY: number,
    configBeforeCast: ReturnType<typeof getEffectiveSkillTargetConfig>,
    overrides?: Partial<SkillRangeRingOptions>
  ): void {
    const base = resolveSkillCastRingOptions(p.heroId, slot, configBeforeCast);
    const radius = overrides?.radius ?? base.radius;
    const opacity = overrides?.opacity ?? base.opacity;
    const color = overrides?.color ?? base.color;
    const duration = overrides?.duration ?? base.duration;
    const fadeInDuration = overrides?.fadeInDuration ?? base.fadeInDuration;
    const fadeOutDuration = overrides?.fadeOutDuration ?? base.fadeOutDuration;
    const variant = overrides?.variant ?? base.variant;
    const placement = overrides?.placement ?? base.placement;
    const rotationSpeed = overrides?.rotationSpeed ?? base.rotationSpeed;

    let rx = p.x;
    let ry = p.y;
    let followCaster = placement === 'caster';
    if (placement === 'target') {
      const clamped = clampAimPointToRange(
        p.x,
        p.y,
        aimX,
        aimY,
        configBeforeCast.castRange,
        p.facingAngle
      );
      rx = clamped.targetX;
      ry = clamped.targetY;
      followCaster = false;
    }

    const ring = this.acquireSkillCastRingSlot();
    ring.active = true;
    ring.owner = p.isBot ? 'bot' : 'player';
    ring.slot = slot;
    ring.followCaster = followCaster;
    ring.x = rx;
    ring.y = ry;
    ring.radius = radius;
    ring.baseOpacity = opacity;
    ring.opacity = 0;
    ring.scaleMultiplier = 0.94;
    ring.color = color;
    ring.variant = variant;
    ring.age = 0;
    ring.holdDuration = duration;
    ring.fadeInDuration = fadeInDuration;
    ring.fadeOutDuration = fadeOutDuration;
    ring.rotation = p.facingAngle;
    ring.rotationSpeed = rotationSpeed;
    // Immediately sample initial fade-in frame so snapshot reflects ring presence without 1-frame delay
    const sample = evaluateRingLifecycle(
      0.016,
      ring.holdDuration,
      ring.fadeInDuration,
      ring.fadeOutDuration,
      ring.baseOpacity,
      true
    );
    ring.opacity = sample.opacity;
    ring.scaleMultiplier = sample.scaleMultiplier;
    this.syncCastRingDataset();
  }

  /**
   * Public customizable API to spawn an ornate ground skill range ring at any world coordinate.
   */
  public triggerSkillRangeRing(
    x: number,
    y: number,
    options?: Partial<SkillRangeRingOptions>
  ): void {
    const ring = this.acquireSkillCastRingSlot();
    ring.active = true;
    ring.owner = 'custom';
    ring.slot = null;
    ring.followCaster = false;
    ring.x = x;
    ring.y = y;
    ring.radius = Math.max(48, options?.radius ?? 160);
    ring.baseOpacity = options?.opacity ?? DEFAULT_SILVER_RING_OPACITY;
    ring.opacity = ring.baseOpacity * 0.25;
    ring.scaleMultiplier = 0.96;
    ring.color = options?.color ?? DEFAULT_SILVER_RING_COLOR;
    ring.variant = options?.variant ?? 0;
    ring.age = 0;
    ring.holdDuration = options?.duration ?? 0.6;
    ring.fadeInDuration = options?.fadeInDuration ?? DEFAULT_RING_FADE_IN_SEC;
    ring.fadeOutDuration = options?.fadeOutDuration ?? DEFAULT_RING_FADE_OUT_SEC;
    ring.rotation = 0;
    ring.rotationSpeed = options?.rotationSpeed ?? 0.2;
    this.syncCastRingDataset();
  }

  private executeActorSkillWithRing(
    p: Player,
    slot: SkillSlot,
    aimX: number,
    aimY: number
  ): boolean {
    if (!p.isBot && !this.isPlayerSkillUnlocked(slot)) {
      return false;
    }
    if (p.mobaAutoAttack) this.cancelActorMobaAutoAttackForSkill(p, false);
    if (p.comboRuntime) {
      if (!canCancelComboStep(p.comboRuntime.elapsed, p.comboRuntime.duration)) {
        return false;
      }
      this.cancelActorCombo(p, false);
    }
    const configBefore = getEffectiveSkillTargetConfig(p, slot);
    const prevProjLen = this.projectiles.length;
    const prevZoneLen = this.zones.length;
    const casted =
      slot === 'q'
        ? this.tryActorCastQ(p, aimX, aimY)
        : slot === 'e'
          ? this.tryActorCastE(p, aimX, aimY)
          : this.tryActorCastR(p, aimX, aimY);
    this.tagSpawnedOwner(p, prevProjLen, prevZoneLen);
    if (casted && this.isBrowser && !p.isBot) {
      globalPerfMetrics.beginSkillCast(p.heroId, slot);
    }
    if (casted && shouldSpawnCastRingForSkill(p.heroId, slot, Boolean(p.isBot))) {
      this.spawnSkillCastRing(p, slot, aimX, aimY, configBefore);
    }
    return casted;
  }

  private syncCastRingDataset(): void {
    let activeCount = 0;
    for (let i = 0; i < this.skillCastRingPool.length; i++) {
      if (this.skillCastRingPool[i].active) activeCount++;
    }
    if (activeCount !== this.lastCastRingDatasetCount) {
      this.lastCastRingDatasetCount = activeCount;
      this.setBodyDataset('castRings', String(activeCount));
    }
  }

  private updateSkillCastRings(dt: number): void {
    let activeCount = 0;
    for (let i = 0; i < this.skillCastRingPool.length; i++) {
      const ring = this.skillCastRingPool[i];
      if (!ring.active) continue;

      const actor =
        ring.owner === 'player' ? this.player : ring.owner === 'bot' ? this.bot : null;

      if (ring.followCaster && actor) {
        ring.x = actor.x;
        ring.y = actor.y;
      }

      ring.age += dt;
      ring.rotation += ring.rotationSpeed * dt;

      const stillExecuting =
        actor !== null && ring.age < 4.5 && this.isActorExecutingSkill(actor, ring.slot);
      if (stillExecuting && ring.age > ring.holdDuration) {
        // Keep ring synced until the character's skill animation/channel completes
        ring.holdDuration = ring.age;
      }

      const sample = evaluateRingLifecycle(
        ring.age,
        ring.holdDuration,
        ring.fadeInDuration,
        ring.fadeOutDuration,
        ring.baseOpacity,
        stillExecuting
      );

      if (sample.phase === 'done') {
        ring.active = false;
        ring.opacity = 0;
      } else {
        ring.opacity = sample.opacity;
        ring.scaleMultiplier = sample.scaleMultiplier;
        activeCount++;
      }
    }

    if (activeCount !== this.lastCastRingDatasetCount) {
      this.lastCastRingDatasetCount = activeCount;
      this.setBodyDataset('castRings', String(activeCount));
    }
  }

  public startTouchSkillAim(slot: SkillSlot): boolean {
    return this.beginSkillAim(slot, 'touch');
  }

  public updateTouchSkillAim(
    slot: SkillSlot,
    normX: number,
    normY: number,
    inCancelZone: boolean
  ): void {
    if (!this.skillAimState.active || this.skillAimState.slot !== slot) return;
    this.skillAimTouchNormX = normX;
    this.skillAimTouchNormY = normY;
    const prevCanceled = this.skillAimState.isCanceled;
    this.skillAimState.isCanceled = inCancelZone;
    this.updateSkillAimGeometry();
    if (prevCanceled !== inCancelZone) {
      this.syncAimBodyDataset();
      this.emitHud(true);
    }
  }

  public releaseTouchSkillAim(slot: SkillSlot, forceSmartCast = false): void {
    if (!this.skillAimState.active || this.skillAimState.slot !== slot) return;
    if (this.skillAimState.isCanceled) {
      this.cancelSkillAim();
      return;
    }
    const heldMs = this.simTime * 1000 - this.skillAimStartMs;
    const useSmart = forceSmartCast || heldMs < SMART_CAST_THRESHOLD_MS;
    this.commitSkillAimCast(slot, useSmart);
  }

  private isActionCode(code: string): boolean {
    return (
      code === this.keyBindings.moveUp ||
      code === this.keyBindings.moveDown ||
      code === this.keyBindings.moveLeft ||
      code === this.keyBindings.moveRight ||
      code === SECONDARY_MOVE_CODES.up ||
      code === SECONDARY_MOVE_CODES.down ||
      code === SECONDARY_MOVE_CODES.left ||
      code === SECONDARY_MOVE_CODES.right ||
      code === this.keyBindings.basicAttack ||
      SECONDARY_BASIC_ATTACK_CODES.includes(code) ||
      code === this.keyBindings.dodge ||
      SECONDARY_DODGE_CODES.includes(code) ||
      code === this.keyBindings.skillQ ||
      code === this.keyBindings.skillE ||
      code === this.keyBindings.skillR ||
      code === this.keyBindings.spellHeal ||
      code === this.keyBindings.spellFlash ||
      code === this.keyBindings.openChest
    );
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.inputPaused) return;
    const code = e.code;
    if (code === 'Space' || this.isActionCode(code)) {
      e.preventDefault();
    }

    if (this.phase === 'playing' && this.isAnyBlockingRogueliteModalOpen()) {
      return;
    }

    const switchHeroId = resolveHeroIdForSwitchHotkey(code);
    if (this.phase === 'title') {
      if (switchHeroId && !e.repeat) {
        e.preventDefault();
        this.setHeroSelection(switchHeroId);
        return;
      }
      if (code === 'Enter' || code === 'Space') {
        this.startNewGame();
      }
      return;
    }

    if (switchHeroId && (this.phase === 'playing' || this.phase === 'paused')) {
      e.preventDefault();
      if (!e.repeat) {
        this.switchPlayerHero(switchHeroId);
      }
      return;
    }

    if (code === 'Escape' && this.skillAimState.active) {
      e.preventDefault();
      this.cancelSkillAim();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyB' && !e.repeat && (this.phase === 'playing' || this.phase === 'paused')) {
      this.toggleMobaBasicDebug();
      return;
    }

    const skillSlot = this.resolveSkillSlotForCode(code);
    if (skillSlot && this.phase === 'playing') {
      if (!e.repeat && !this.keysHeld.has(code)) {
        this.keysHeld.add(code);
        this.skillAimSuppressedCodes.delete(code);
        this.beginSkillAim(skillSlot, 'keyboard');
      }
      return;
    }

    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
    }
    this.keysHeld.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysHeld.delete(code);

    if (this.skillAimSuppressedCodes.delete(code)) {
      return;
    }

    const skillSlot = this.resolveSkillSlotForCode(code);
    if (
      skillSlot &&
      this.skillAimState.active &&
      this.skillAimState.slot === skillSlot &&
      this.skillAimState.inputSource === 'keyboard'
    ) {
      const heldMs = this.simTime * 1000 - this.skillAimStartMs;
      this.commitSkillAimCast(skillSlot, heldMs < SMART_CAST_THRESHOLD_MS);
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas ? this.canvas.getBoundingClientRect() : { left: 0, top: 0 };
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    if (!this.externalAimActive) {
      const w = this.screenToWorld(e.clientX, e.clientY);
      this.mouseWorldX = w.x;
      this.mouseWorldY = w.y;
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.isRogueliteUpgradeModalOpen()) return;
    if (!this.externalAimActive) {
      const w = this.screenToWorld(e.clientX, e.clientY);
      this.mouseWorldX = w.x;
      this.mouseWorldY = w.y;
    }

    if (e.button === 2 && this.skillAimState.active) {
      this.cancelSkillAim();
      return;
    }

    if (e.button === 2) {
      if (this.isPlayerSkillUnlocked('e')) {
        this.justPressed.add('MouseRight');
      }
    }
  };

  private isUiMouseTarget(target: EventTarget | null): boolean {
    if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        '[data-hud-control="true"], button, [role="dialog"], [data-testid="virtual-joystick"], [data-testid="skill-joystick"], [data-testid="modal-state-backdrop"], [data-testid="training-debug-tabs"], input, select, textarea, a'
      )
    );
  }

  private handleWindowMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.isRogueliteUpgradeModalOpen()) return;
    if (e.button === 2 && this.skillAimState.active) {
      e.preventDefault();
      this.cancelSkillAim();
      return;
    }
    if (e.button === 0) {
      if (this.inputPaused || this.skillAimState.active || this.isUiMouseTarget(e.target)) {
        return;
      }
      this.mouseBasicAttackHeld = true;
      this.mouseBasicJustPressed = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseBasicAttackHeld = false;
    }
  };

  private handleWindowContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing' && this.skillAimState.active) {
      e.preventDefault();
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    glow = true,
    drag = 0.08
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.alpha = 1;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.drag = drag;
    p.glow = glow;
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    size = 3.2,
    glow = true
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = this.vfxRng.next() * Math.PI * 2;
      const spd = speedMin + this.vfxRng.next() * (speedMax - speedMin);
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        size * (0.7 + this.vfxRng.next() * 0.6),
        color,
        0.24 + this.vfxRng.next() * 0.28,
        glow,
        0.04
      );
    }
  }

  private spawnThorElectricBurst(
    x: number,
    y: number,
    intensity: 'light' | 'medium' | 'heavy'
  ): void {
    const cyanCount = intensity === 'heavy' ? 24 : intensity === 'medium' ? 12 : 6;
    const coreCount = intensity === 'heavy' ? 14 : intensity === 'medium' ? 7 : 3;
    const speedMax = intensity === 'heavy' ? 320 : intensity === 'medium' ? 220 : 145;
    const size = intensity === 'heavy' ? 4.4 : intensity === 'medium' ? 3.5 : 2.6;
    this.spawnBurst(x, y, cyanCount, '#38bdf8', 50, speedMax, size, true);
    this.spawnBurst(x, y, coreCount, '#fef08a', 35, speedMax * 0.78, size * 0.82, true);
  }

  private spawnThorLightningArc(
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return;
    const steps = Math.max(6, Math.min(16, Math.round(dist / 22)));
    const nx = -dy / dist;
    const ny = dx / dist;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const jitter = i === 0 || i === steps ? 0 : (this.vfxRng.next() - 0.5) * 26;
      const px = x1 + dx * t + nx * jitter;
      const py = y1 + dy * t + ny * jitter;
      this.spawnParticle(
        px,
        py,
        (this.vfxRng.next() - 0.5) * 40,
        (this.vfxRng.next() - 0.5) * 40,
        i % 2 === 0 ? 4.2 : 3.1,
        i % 3 === 0 ? '#fef08a' : '#7dd3fc',
        0.16 + this.vfxRng.next() * 0.1,
        true,
        0.12
      );
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    this.floatingTexts.push({
      x: x + (this.vfxRng.next() - 0.5) * 14,
      y,
      vy: -52,
      text,
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private spawnSpriteEffect(
    anim: string,
    x: number,
    y: number,
    angle = 0,
    scale = 1,
    attachToPlayer = false,
    loop = false,
    tankId?: Player['tankId'],
    attachTag?: string,
    attachOwner: 'player' | 'bot' = 'player',
    playbackRate = 1,
    attachProjectileId?: number,
    isSpherical = false,
    attachZoneId?: number,
    maxDuration?: number,
    flipY?: boolean,
    tiltRad?: number,
    attachCloneId?: number,
    elevationMeters?: number
  ): void {
    this.spriteEffects.push({
      id: this.nextId++,
      anim,
      tankId,
      x,
      y,
      angle,
      scale,
      elapsed: 0,
      playbackRate,
      loop,
      attachToPlayer,
      attachOwner,
      attachTag,
      attachProjectileId,
      attachZoneId,
      attachCloneId,
      maxDuration,
      isSpherical,
      flipY,
      tiltRad,
      elevationMeters,
    });
  }

  private getActorOwnerKey(actor: Player): 'player' | 'bot' {
    return actor.isBot ? 'bot' : 'player';
  }

  private getSpatialAudioScale(sourceX: number, sourceY: number, maxDistance: number): number {
    const distance = Math.hypot(sourceX - this.player.x, sourceY - this.player.y);
    if (distance >= maxDistance) return 0;
    const t = distance / maxDistance;
    return 1 - t * t * (3 - 2 * t);
  }

  private playSpatialClip(
    url: string | null | undefined,
    volume: number,
    source: { x: number; y: number },
    maxDistance = SKILL_AUDIO_AUDIBLE_DISTANCE
  ): void {
    const distanceScale = this.getSpatialAudioScale(source.x, source.y, maxDistance);
    if (distanceScale <= 0) return;
    this.sfx.playClip(url, volume * distanceScale);
  }

  private getActorSkillAudioScale(actor: Player): number {
    return this.getSpatialAudioScale(actor.x, actor.y, SKILL_AUDIO_AUDIBLE_DISTANCE);
  }

  private playActorOrbCast(actor: Player): void {
    this.sfx.playOrbCast(this.getActorSkillAudioScale(actor));
  }

  private triggerTankSpriteAttack(actor: Player): void {
    const duration = getHeroSpriteAttackDuration(actor.heroId);
    if (duration > 0) {
      actor.spriteAttackTimer = duration;
      if (actor.isBot) {
        this.botAttackPeak = 0;
      } else {
        this.playerAttackPeak = 0;
      }
    }
  }

  private playActorVoice(
    actor: Player,
    event: HeroVoiceEvent,
    opts?: {
      priority?: number;
      cooldownMs?: number;
      variantIndex?: number;
      volume?: number;
    }
  ): boolean {
    if (!hasHeroVoice(actor.heroId)) return false;
    const distanceScale = this.getSpatialAudioScale(actor.x, actor.y, VOICE_AUDIBLE_DISTANCE);
    if (distanceScale <= 0) return false;
    const channelKey = actor.isBot ? 'voice:bot' : 'voice:player';
    let variantIdx = opts?.variantIndex;
    if (variantIdx === undefined) {
      const counterKey = `${channelKey}:${actor.heroId}:${event}`;
      variantIdx = this.voiceVariantCounters.get(counterKey) ?? 0;
      this.voiceVariantCounters.set(counterKey, variantIdx + 1);
    }
    const url = pickHeroVoiceUrl(actor.heroId, event, variantIdx);
    return this.sfx.playVoice(channelKey, url, {
      volume: (opts?.volume ?? (actor.isBot ? 0.45 : 0.78)) * distanceScale,
      priority: opts?.priority ?? 1,
      cooldownMs: opts?.cooldownMs,
      cooldownKey: `${channelKey}:${event}`,
    });
  }

  private getOpponentFighter(actor: Player): Player | null {
    return this.primaryOpponent(actor);
  }

  private tick(dt: number): void {
    if (this.phase === 'playing' && this.isAnyBlockingRogueliteModalOpen()) {
      this.justPressed.clear();
      return;
    }
    this.simTime += dt;

    for (const ff of this.world.fireflies) {
      ff.x = ff.baseX + Math.sin(this.simTime * ff.speed + ff.phase) * 24;
      ff.y = ff.baseY + Math.cos(this.simTime * ff.speed * 0.8 + ff.phase) * 18;
    }

    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    for (const actor of this.actors) {
      if (actor.hitFlashTimer > 0) actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
      if (actor.whiteFlashTimer > 0) actor.whiteFlashTimer = Math.max(0, actor.whiteFlashTimer - dt);
    }
    for (const en of this.enemies) {
      if (en.hitFlashTimer > 0) en.hitFlashTimer = Math.max(0, en.hitFlashTimer - dt);
      if (en.whiteFlashTimer > 0) en.whiteFlashTimer = Math.max(0, en.whiteFlashTimer - dt);
    }

    if (this.phase === 'title') {
      this.cameraX = 820 + Math.cos(this.simTime * 0.16) * 155;
      this.cameraY = 710 + Math.sin(this.simTime * 0.13) * 95;
      this.justPressed.clear();
      return;
    }

    if (this.phase !== 'playing') {
      this.justPressed.clear();
      return;
    }

    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer -= dt;
      this.updateVFX(dt);
      if (this.defeatDelayTimer <= 0) {
        this.phase = 'gameover';
        this.sfx.stopAllVoices();
        this.syncBodyState('gameover');
        this.emitHud(true);
      }
      this.justPressed.clear();
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = '';
        this.emitHud(true);
      }
    }

    if (this.hitstopTimer > 0) {
      if (
        !this.inputPaused &&
        (this.justPressed.has('Space') || this.justPressed.has(this.keyBindings.basicAttack))
      ) {
        this.player.attackBuffered = true;
        this.player.attackBufferTimer = COMBO_INPUT_BUFFER_SEC;
        const rt = this.player.comboRuntime;
        if (rt && canQueueNextComboStep(rt.elapsed, rt.duration)) {
          rt.queuedNext = true;
          this.player.attackBuffered = false;
        }
      }
      this.hitstopTimer -= dt;
      this.updateVFX(dt);
      this.justPressed.clear();
      return;
    }


    this.elapsedRunSeconds += dt;
    this.updateDelayedEvents(dt);
    this.resolvePendingBasicAttacks(dt);
    this.updatePlayer(dt);
    this.updateBot(dt);
    if (this.narutoFocusTargetByOwner.player.timer > 0) {
      this.narutoFocusTargetByOwner.player.timer = Math.max(
        0,
        this.narutoFocusTargetByOwner.player.timer - dt
      );
      if (this.narutoFocusTargetByOwner.player.timer === 0) {
        this.narutoFocusTargetByOwner.player.id = 0;
      }
    }
    if (this.narutoFocusTargetByOwner.bot.timer > 0) {
      this.narutoFocusTargetByOwner.bot.timer = Math.max(
        0,
        this.narutoFocusTargetByOwner.bot.timer - dt
      );
      if (this.narutoFocusTargetByOwner.bot.timer === 0) {
        this.narutoFocusTargetByOwner.bot.id = 0;
      }
    }
    this.updateNarutoClones(dt);
    this.updateKurumiClones(dt);
    this.updateShadowClones(dt);
    this.updateShadowLinks(dt);
    this.updateChests(dt);
    this.updateEnemies(dt);
    this.updateZones(dt);
    this.updateProjectiles(dt);
    this.updateSkillCastRings(dt);
    this.updateVFX(dt);
    this.updateCamera(dt);
    this.updateDirectMeterRefs();

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this.emitHud(false);
    }

    this.justPressed.clear();
  }

  private tickActorSkillTimers(p: Player, dt: number): void {
    const owner = this.getActorOwnerKey(p);
    const sat = p.spriteAttackTimer ?? 0;
    if (sat > 0) p.spriteAttackTimer = Math.max(0, sat - dt);

    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.rootTimer > 0) p.rootTimer = Math.max(0, p.rootTimer - dt);
    if (p.silenceTimer > 0) p.silenceTimer = Math.max(0, p.silenceTimer - dt);
    if (p.doraemonTrapTickCd > 0) p.doraemonTrapTickCd = Math.max(0, p.doraemonTrapTickCd - dt);
    if (p.doraemonTrapHealCd > 0) p.doraemonTrapHealCd = Math.max(0, p.doraemonTrapHealCd - dt);
    if (p.doraemonPortalTimer > 0) {
      p.doraemonPortalTimer = Math.max(0, p.doraemonPortalTimer - dt);
      if (p.doraemonPortalTimer === 0 && p.hp > 0) {
        p.iframeTimer = Math.max(p.iframeTimer, 0.5);
        const portalOwner =
          p.doraemonPortalOwnerId !== undefined ? this.getActorById(p.doraemonPortalOwnerId) : null;
        if (portalOwner && portalOwner.id !== p.id && portalOwner.hp > 0) {
          const dest = this.computeWorldBlinkDest(
            p.x,
            p.y,
            portalOwner.x,
            portalOwner.y,
            Math.hypot(portalOwner.x - p.x, portalOwner.y - p.y),
            p.radius
          );
          p.x = dest.x;
          p.y = dest.y;
          this.resolveEntityWorld(p, p.radius);
        }
        const healPower = p.doraemonPortalPower ?? getPlayerPower(p);
        p.doraemonPortalOwnerId = undefined;
        p.doraemonPortalPower = undefined;
        const healAmt = Math.max(1, Math.round(healPower * 2.13));
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        this.spawnSpriteEffect('si_lanpangzi01', p.x, p.y, 0, 0.88, false, false, '10000080', undefined, owner);
        this.spawnBurst(p.x, p.y, 16, '#38bdf8', 55, 200, 3.4, true);
        this.spawnBurst(p.x, p.y, 10, '#e879f9', 45, 165, 2.8, true);
        this.spawnFloatingText(p.x, p.y - 34, `+${healAmt} HP · BẤT TỬ 0.5s`, '#4ade80', 1.1);
        this.sfx.playDoraemonPortal(0.82 * this.getActorSkillAudioScale(p));
      }
    }
    if (p.slowTimer > 0) {
      p.slowTimer = Math.max(0, p.slowTimer - dt);
      if (p.slowTimer === 0) p.slowPct = 0;
    }
    if (p.oniMarkTimer > 0) p.oniMarkTimer = Math.max(0, p.oniMarkTimer - dt);
    if (p.narutoEMarkTimer > 0) p.narutoEMarkTimer = Math.max(0, p.narutoEMarkTimer - dt);
    if (p.narutoCloneMarkTimer > 0) {
      p.narutoCloneMarkTimer = Math.max(0, p.narutoCloneMarkTimer - dt);
      if (p.narutoCloneMarkTimer === 0) p.narutoCloneStacks = 0;
    }
    if (p.heroId === 'naruto') {
      if (p.narutoQBuffTimer > 0) {
        p.narutoQBuffTimer = Math.max(0, p.narutoQBuffTimer - dt);
        if (p.narutoQBuffTimer === 0) p.narutoShots = 0;
      }
      if (p.narutoNineTailsTimer > 0) {
        p.narutoNineTailsTimer = Math.max(0, p.narutoNineTailsTimer - dt);
      }
      if (p.hp > 0) {
        p.narutoEnergyTimer -= dt;
        if (p.narutoEnergyTimer <= 0) {
          p.narutoEnergyTimer += 3.0;
          p.mana = Math.min(p.maxMana, p.mana + 10);
        }
      }
    }
    if (p.heroId === 'kakashi') {
      if (p.kakashiQBuffTimer > 0) {
        p.kakashiQBuffTimer = Math.max(0, p.kakashiQBuffTimer - dt);
        if (p.kakashiQBuffTimer === 0) p.kakashiQShots = 0;
      }
      if (p.kakashiEmpowerTimer > 0) {
        p.kakashiEmpowerTimer = Math.max(0, p.kakashiEmpowerTimer - dt);
      }
      if (p.kakashiVanishTimer > 0) {
        p.kakashiVanishTimer = Math.max(0, p.kakashiVanishTimer - dt);
      }
      if (p.kakashiPassiveTimer > 0) {
        p.kakashiPassiveTimer = Math.max(0, p.kakashiPassiveTimer - dt);
        if (p.kakashiPassiveTimer === 0) p.kakashiPassiveStacks = 0;
      }
      if (p.kakashiSubCd > 0) p.kakashiSubCd = Math.max(0, p.kakashiSubCd - dt);
      if (p.kakashiStealthTimer > 0) p.kakashiStealthTimer = Math.max(0, p.kakashiStealthTimer - dt);
      if (p.hp > 0) {
        p.kakashiEnergyTimer -= dt;
        if (p.kakashiEnergyTimer <= 0) {
          p.kakashiEnergyTimer += 1.0;
          p.mana = Math.min(p.maxMana, p.mana + 5);
        }
      }
    }
    if (p.heroId === 'kurumi') {
      if (p.kurumiComboTimer > 0) {
        p.kurumiComboTimer = Math.max(0, p.kurumiComboTimer - dt);
        if (p.kurumiComboTimer === 0) p.kurumiComboCount = 0;
      }
      if (p.kurumiEmpoweredTimer > 0) {
        p.kurumiEmpoweredTimer = Math.max(0, p.kurumiEmpoweredTimer - dt);
        if (p.kurumiEmpoweredTimer === 0) p.kurumiEmpoweredBeam = 0;
      }
    }
    if (p.heroId === 'thanhgiong') {
      if (p.thachSpaceTimer > 0) {
        p.thachSpaceTimer = Math.max(0, p.thachSpaceTimer - dt);
      }
    }
    if (p.heroId === 'shadowblade') {
      if (p.shadowEmpoweredTimer > 0) p.shadowEmpoweredTimer = Math.max(0, p.shadowEmpoweredTimer - dt);
      if (p.shadowBasicBlockTimer > 0) p.shadowBasicBlockTimer = Math.max(0, p.shadowBasicBlockTimer - dt);
      if (p.shadowUntargetableTimer > 0) p.shadowUntargetableTimer = Math.max(0, p.shadowUntargetableTimer - dt);
      if (p.hp > 0) {
        p.mana = Math.max(0, p.mana - 5 * dt);
      }
      for (const [tid, rem] of this.shadowAssistTimers.entries()) {
        const next = rem - dt;
        if (next <= 0) this.shadowAssistTimers.delete(tid);
        else this.shadowAssistTimers.set(tid, next);
      }
    }
    if (p.thorMarkTimer > 0) {
      p.thorMarkTimer = Math.max(0, p.thorMarkTimer - dt);
      if (p.thorMarkTimer === 0) p.thorMarkStacks = 0;
    }
    if (p.thorMarkImmunityTimer > 0) {
      p.thorMarkImmunityTimer = Math.max(0, p.thorMarkImmunityTimer - dt);
    }
    if (p.doraemonEMarkTimer > 0) {
      p.doraemonEMarkTimer = Math.max(0, p.doraemonEMarkTimer - dt);
    }
    if (p.doraemonSpaceMarkTimer > 0) {
      p.doraemonSpaceMarkTimer = Math.max(0, p.doraemonSpaceMarkTimer - dt);
    }
    if (p.heroId === 'doraemon') {
      if (p.doraemonPassiveCd > 0) p.doraemonPassiveCd = Math.max(0, p.doraemonPassiveCd - dt);
      if (p.doraemonFlightTimer > 0) p.doraemonFlightTimer = Math.max(0, p.doraemonFlightTimer - dt);
    }
    if (p.heroId === 'luffy') {
      if (p.luffyPassiveCd > 0) p.luffyPassiveCd = Math.max(0, p.luffyPassiveCd - dt);
      if (p.luffyChannelTimer > 0) {
        if (p.stunTimer > 0 || p.silenceTimer > 0 || p.hp <= 0) {
          p.luffyChannelTimer = 0;
          this.delayedEvents = this.delayedEvents.filter(
            (ev) =>
              !(
                ev.kind === 'luffyGatlingWave' &&
                (ev.ownerActorId !== undefined ? ev.ownerActorId === p.id : (ev.owner ?? 'player') === owner)
              )
          );
        } else {
          p.luffyChannelTimer = Math.max(0, p.luffyChannelTimer - dt);
        }
      }
    }
    if (p.sasukeEMarkTimer > 0) {
      p.sasukeEMarkTimer = Math.max(0, p.sasukeEMarkTimer - dt);
    }
    if (p.amaterasuTimer > 0 && p.hp > 0) {
      p.amaterasuTimer = Math.max(0, p.amaterasuTimer - dt);
      p.amaterasuChainEnd = Math.max(0, p.amaterasuChainEnd - dt);
      p.amaterasuTickTimer -= dt;
      if (p.amaterasuTickTimer <= 0) {
        p.amaterasuTickTimer += 1.0;
        const burnDmg = Math.max(1, Math.round(p.amaterasuPower * 0.75));
        const opp =
          p.amaterasuAttackerId !== undefined
            ? this.getActorById(p.amaterasuAttackerId)
            : this.isMultiHeroMode()
              ? this.nearestHostile(p)
              : this.getOpponentFighter(p);
        this.damageFighter(p, opp, burnDmg, p.x, p.y, {
          knockback: 0,
          isSkill: true,
          isPeriodic: true,
          suppressHitVfx: true,
        });
        this.spawnBurst(p.x, p.y, 7, '#9333ea', 30, 120, 2.6, true);
        this.spawnFloatingText(p.x, p.y - 30, 'THIÊN CHIẾU', '#c084fc', 0.88);
      }
    }
    if (p.heroId === 'sasuke') {
      if (p.hp > 0) {
        p.sasukeEnergyTimer -= dt;
        if (p.sasukeEnergyTimer <= 0) {
          p.sasukeEnergyTimer += 1.0;
          p.mana = Math.min(p.maxMana, p.mana + 2);
        }
      }
      if (p.sasukeSusanooTimer > 0) {
        p.sasukeSusanooTimer = Math.max(0, p.sasukeSusanooTimer - dt);
      }
      if (p.sasukeIndraReadyTimer > 0) {
        p.sasukeIndraReadyTimer = Math.max(0, p.sasukeIndraReadyTimer - dt);
        if (p.sasukeIndraReadyTimer === 0) {
          p.rCd = p.rMaxCd;
        }
      }
      if (p.sasukeCounterStanceTimer > 0) {
        p.sasukeCounterStanceTimer = Math.max(0, p.sasukeCounterStanceTimer - dt);
      }
      if (p.sasukeCounterMarkTimer > 0) {
        p.sasukeCounterMarkTimer = Math.max(0, p.sasukeCounterMarkTimer - dt);
        if (p.sasukeCounterMarkTimer === 0) {
          p.sasukeCounterTargetId = 0;
        }
      }
      if (p.sasukeStealthTimer > 0) {
        p.sasukeStealthTimer = Math.max(0, p.sasukeStealthTimer - dt);
        if (p.sasukeStealthTimer === 0 && p.hp > 0) {
          grantSasukeWards(p, 3, 3.0);
          this.spawnBurst(p.x, p.y, 14, '#a855f7', 50, 180, 3.0, true);
          this.spawnFloatingText(p.x, p.y - 34, '3 BÙA TẢ LUÂN NHÃN!', '#c084fc', 1.02);
        }
      }
      if (p.sasukeWardTimer > 0) {
        p.sasukeWardTimer = Math.max(0, p.sasukeWardTimer - dt);
        if (p.sasukeWardTimer === 0) {
          p.sasukeWardCount = 0;
        }
      }
    }

    let skillCdDt = dt;
    if (this.isTrainingMode && !p.isBot) {
      const cfg = getBalance();
      const cdrPct = this.trainingMaxCdrActive ? cfg.stats.caps.cooldownReductionPct : 0;
      const cdFactor = Math.max(0.05, (1 - cdrPct / 100) * Math.max(0.05, cfg.globals.cooldownScale));
      skillCdDt = dt / cdFactor;
    }
    if (p.qCd > 0) p.qCd = Math.max(0, p.qCd - skillCdDt);
    if (p.eCd > 0) p.eCd = Math.max(0, p.eCd - skillCdDt);
    if (p.rCd > 0) p.rCd = Math.max(0, p.rCd - skillCdDt);
    if (p.healCd > 0) p.healCd = Math.max(0, p.healCd - dt);
    if (p.flashCd > 0) p.flashCd = Math.max(0, p.flashCd - dt);

    if (p.speedBoostTimer > 0) {
      p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
      if (p.speedBoostTimer === 0) p.speedBoostPct = 0;
    }
    if (p.damageReductionTimer > 0) {
      p.damageReductionTimer = Math.max(0, p.damageReductionTimer - dt);
      if (p.damageReductionTimer === 0) p.damageReduction = 0;
    }
    if (p.levelUpTimer && p.levelUpTimer > 0) {
      p.levelUpTimer = Math.max(0, p.levelUpTimer - dt);
    }
    if (p.shieldTimer > 0) {
      p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.shieldTimer === 0 && (p.shieldSource === 'pandaQ' || p.shieldSource === 'luffyR')) {
        p.shield = 0;
        p.shieldSource = undefined;
      }
    }
    if (p.heroId === 'chopper' && p.chopperShieldReturnTimer > 0) {
      p.chopperShieldReturnTimer = Math.max(0, p.chopperShieldReturnTimer - dt);
      if (p.chopperShieldReturnTimer === 0 && p.hp > 0) {
        p.shield = Math.round(p.maxHp * 0.25);
        p.shieldTimer = 0;
        p.shieldSource = 'chopperPassive';
        this.spawnSpriteEffect('buff_xiaolimao01', p.x, p.y, 0, 0.45, true, false, '10000029', undefined, owner);
        this.spawnFloatingText(p.x, p.y - 30, `+${p.shield} Khiên`, '#8bcf76', 1);
      }
    }

    if (p.parryTimer > 0) p.parryTimer = Math.max(0, p.parryTimer - dt);
    if (p.reflectWindowTimer > 0) {
      p.reflectWindowTimer = Math.max(0, p.reflectWindowTimer - dt);
      if (p.reflectWindowTimer === 0) p.reflectCharges = 0;
    }

    // Charge recharges
    if (p.qMaxCharges > 1 && p.qCharges < p.qMaxCharges && p.qRechargeTimer > 0) {
      p.qRechargeTimer = Math.max(0, p.qRechargeTimer - dt);
      if (p.qRechargeTimer === 0) {
        p.qCharges = Math.min(p.qMaxCharges, p.qCharges + 1);
        if (p.qCharges < p.qMaxCharges) p.qRechargeTimer = p.qRechargeInterval;
      }
    }
    if (p.eMaxCharges > 1 && p.eCharges < p.eMaxCharges && p.eRechargeTimer > 0) {
      p.eRechargeTimer = Math.max(0, p.eRechargeTimer - dt);
      if (p.eRechargeTimer === 0) {
        p.eCharges = Math.min(p.eMaxCharges, p.eCharges + 1);
        if (p.eCharges < p.eMaxCharges) p.eRechargeTimer = p.eRechargeInterval;
      }
    }
    if (p.rMaxCharges > 1 && p.rCharges < p.rMaxCharges && p.rRechargeTimer > 0) {
      p.rRechargeTimer = Math.max(0, p.rRechargeTimer - dt);
      if (p.rRechargeTimer === 0) {
        p.rCharges = Math.min(p.rMaxCharges, p.rCharges + 1);
        if (p.rCharges < p.rMaxCharges) p.rRechargeTimer = p.rRechargeInterval;
      }
    }

    // Apocalypse reload & passive heal ticks
    if (p.heroId === 'apocalypse') {
      if (p.apocPassiveCd > 0) p.apocPassiveCd = Math.max(0, p.apocPassiveCd - dt);
      if (p.apocAspdBoostTimer > 0) p.apocAspdBoostTimer = Math.max(0, p.apocAspdBoostTimer - dt);
      p.apocReloadTimer -= dt;
      if (p.apocReloadTimer <= 0) {
        p.apocReloadTimer += 3.0;
        p.apocBurstReady = true;
      }
      if (p.apocHealTicks > 0) {
        p.apocHealTickTimer -= dt;
        if (p.apocHealTickTimer <= 0) {
          p.apocHealTickTimer += 1.0;
          p.apocHealTicks -= 1;
          const heal = Math.max(1, Math.round(p.maxHp * 0.04));
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.spawnFloatingText(p.x, p.y - 28, `+${heal} HP`, '#4ade80', 0.95);
        }
      }
    }

    // Chopper R Aura (6s: ticks every 0.5s healing allies in 210, 50% DR, +50% move, 25s CD when done)
    if (p.chopperAura) {
      p.chopperAura.remaining -= dt;
      p.chopperAura.tickTimer -= dt;
      if (p.chopperAura.tickTimer <= 0) {
        p.chopperAura.tickTimer += 0.5;
        if (this.isMultiHeroMode()) {
          const heal = Math.max(2, Math.round(p.chopperAura.power * 0.7));
          for (const ally of this.getAllyFighters(p, true)) {
            if (Math.hypot(ally.x - p.x, ally.y - p.y) <= 210 + ally.radius && ally.hp < ally.maxHp) {
              ally.hp = Math.min(ally.maxHp, ally.hp + heal);
              this.spawnFloatingText(ally.x, ally.y - 28, `+${heal}`, '#4ade80', 0.9);
            }
          }
        } else {
          const heal = Math.max(2, Math.round(p.chopperAura.power * 0.42));
          if (p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + heal);
            this.spawnFloatingText(p.x, p.y - 28, `+${heal}`, '#4ade80', 0.9);
          }
        }
        const cat = getTankCatalog('chopper');
        this.playSpatialClip(cat?.sounds.eBuff, 0.3, p);
      }
      if (p.chopperAura.remaining <= 0) {
        p.chopperAura = null;
        if (p.heroId === 'chopper') p.rCd = 25.0;
      }
    }

    // Panda E Aura (5s: ticks every 0.25s on nearby enemies/opponent for 0.25x power + 100% lifesteal + 50% slow 2s)
    if (p.pandaAura) {
      p.pandaAura.remaining -= dt;
      p.pandaAura.tickTimer -= dt;
      if (p.pandaAura.tickTimer <= 0) {
        p.pandaAura.tickTimer += 0.25;
        const tickDmg = Math.max(2, Math.round(p.pandaAura.power * 0.25));
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            if (Math.hypot(opp.x - p.x, opp.y - p.y) <= 192 + opp.radius) {
              opp.slowTimer = Math.max(opp.slowTimer, this.effectiveFighterCc(opp, 'slow', 2.0));
              opp.slowPct = Math.max(opp.slowPct, 0.5);
              this.damageFighter(opp, p, tickDmg, p.x, p.y, {
                knockback: 30,
                isSkill: true,
                lifesteal: 1.0,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= 192 + en.radius) {
              en.slowTimer = Math.max(en.slowTimer, 2.0);
              en.slowPct = Math.max(en.slowPct, 0.5);
              const ang = Math.atan2(en.y - p.y, en.x - p.x);
              this.damageEnemy(en, tickDmg, ang, 30, false, true, { lifesteal: 1.0 });
            }
          }
        }
      }
      if (p.pandaAura.remaining <= 0) {
        p.pandaAura = null;
        if (p.heroId === 'panda') p.rCd = 20.0;
      }
    }
  }

  private updateDelayedEvents(dt: number): void {
    const keep: DelayedEvent[] = [];
    for (const ev of this.delayedEvents) {
      ev.remaining -= dt;
      if (ev.remaining <= 0) {
        if (ev.kind === 'luffyGear5RockImpact') {
          this.spawnAtlasFxLayer(
            ev.owner ?? 'player',
            {
              id: 'luffy-g5-rock-end-ground',
              phase: 'aftermath',
              atlas: 'sakuga_rock_impact_01',
              fps: 58,
              scale: 17.2,
              offset: { up: 0.16 },
              orient: 'ground',
              blend: 'normal',
              opacity: { start: 1, peak: 1, end: 0, fadeOutRatio: 0.32 },
              scaleOverTime: { start: 0.82, end: 1.24 },
            },
            ev.dirX,
            ev.dirY,
            0,
            1
          );
          this.spawnAtlasFxLayer(
            ev.owner ?? 'player',
            {
              id: 'luffy-g5-rock-end-rise',
              phase: 'aftermath',
              atlas: 'sakuga_rock_impact_01',
              fps: 62,
              scale: 14.8,
              offset: { up: 2.0 },
              orient: 'billboard',
              blend: 'normal',
              opacity: { start: 0.96, peak: 1, end: 0, fadeOutRatio: 0.35 },
              scaleOverTime: { start: 0.84, end: 1.2 },
            },
            ev.dirX,
            ev.dirY,
            0,
            1
          );
          this.spawnAtlasFxLayer(
            ev.owner ?? 'player',
            {
              id: 'luffy-g5-cloud-after',
              phase: 'aftermath',
              atlas: 'grid:luffy_cloud_atlas',
              // Strictly frames 12..22 (cell 23 excluded due to watermark)
              frames: { start: 12, end: 22 },
              fps: 14,
              scale: 16.0,
              offset: { up: 0.22 },
              orient: 'ground',
              blend: 'normal',
              opacity: { start: 0.82, peak: 0.88, end: 0, fadeOutRatio: 0.45 },
              scaleOverTime: { start: 0.85, end: 1.25 },
            },
            ev.dirX,
            ev.dirY,
            0,
            1
          );
          this.spawnBurst(ev.dirX, ev.dirY, 18, '#a8a29e', 80, 290, 4.4, false);
          this.spawnBurst(ev.dirX, ev.dirY, 12, '#ef4444', 90, 310, 3.6, true);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.32);
          continue;
        }
        const actor = this.resolveDelayedEventActor(ev);
        if (actor && actor.hp > 0 && actor.stunTimer <= 0) {
          if (ev.kind === 'apocBurstShot') {
            const ang = Math.atan2(ev.dirY, ev.dirX);
            const prevProjLen = this.projectiles.length;
            const prevZoneLen = this.zones.length;
            this.fireApocBasicBullet(actor, ang, ev.power);
            this.tagSpawnedOwner(actor, prevProjLen, prevZoneLen);
          } else if (actor.windupTimer <= 0) {
            if (ev.kind === 'kakashiThunder') {
              this.triggerKakashiThunderStrike(actor, ev.dirX, ev.dirY, ev.power);
            } else if (ev.kind === 'luffyGatlingWave' && actor.silenceTimer <= 0) {
              this.fireLuffyGatlingWave(actor, ev.dirX, ev.dirY, ev.power);
            }
          }
        }
      } else {
        keep.push(ev);
      }
    }
    this.delayedEvents = keep;
  }

  private fireLuffyGatlingWave(actor: Player, dirX: number, dirY: number, power: number): void {
    const owner = this.getActorOwnerKey(actor);
    const ang = Math.atan2(dirY, dirX);
    const aimX = actor.x + dirX * 212;
    const aimY = actor.y + dirY * 212;
    const dmg = Math.max(1, Math.round(power * 0.91));
    actor.facingAngle = ang;
    actor.attackTimer = 0.2;
    const jitter = Math.sin(this.nextId * 1.9) * 0.12;
    this.spawnSpriteEffect(
      'fxstart_xiangpijiguanqiang',
      actor.x + dirX * 95,
      actor.y + dirY * 95,
      ang + jitter,
      1.08,
      false,
      false,
      '10000046',
      undefined,
      owner,
      0.72,
      undefined,
      true
    );
    this.spawnBurst(actor.x + dirX * 56, actor.y + dirY * 56, 12, '#ef4444', 75, 250, 3.4, true);
    this.spawnBurst(actor.x + dirX * 84, actor.y + dirY * 84, 8, '#facc15', 60, 210, 2.8, true);
    this.sfx.playLuffyGatling((actor.isBot ? 0.5 : 0.82) * this.getActorSkillAudioScale(actor));

    let anyHit = false;
    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(actor)) {
        if (isPointInCone(opp.x, opp.y, actor.x, actor.y, aimX, aimY, 212 + opp.radius, 80)) {
          anyHit = true;
          this.spawnSpriteEffect('normal_bullet_blow', opp.x, opp.y, ang, 0.88, false, false, '10000046', undefined, owner, 1, undefined, true);
          this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.85, false, false, '10000046');
          this.damageFighter(opp, actor, dmg, actor.x, actor.y, {
            knockback: 45,
            isSkill: true,
            slowDuration: 1.0,
            slowPct: 0.25,
          });
        }
      }
    } else if (!actor.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (isPointInCone(en.x, en.y, actor.x, actor.y, aimX, aimY, 212 + en.radius, 80)) {
          anyHit = true;
          en.slowTimer = Math.max(en.slowTimer, 1.0);
          en.slowPct = Math.max(en.slowPct, 0.25);
          this.spawnSpriteEffect('normal_bullet_blow', en.x, en.y, ang, 0.88, false, false, '10000046', undefined, owner, 1, undefined, true);
          this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.85, false, false, '10000046');
          this.damageEnemy(en, dmg, Math.atan2(en.y - actor.y, en.x - actor.x), 45, false, true);
        }
      }
    }
    if (anyHit) {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.16);
    }
  }

  private stepActorLuffyGear5(p: Player, dt: number): boolean {
    if (!p.luffyGear5Active) return false;
    if (p.hp <= 0) {
      p.luffyGear5Active = false;
      p.luffyGear5Elapsed = 0;
      return false;
    }

    const owner = this.getActorOwnerKey(p);
    p.luffyGear5Elapsed += dt;

    if (!p.luffyGear5Impacted && p.luffyGear5Elapsed >= LUFFY_GEAR5_DIVE_END) {
      p.luffyGear5Impacted = true;
      p.x = p.luffyGear5TargetX;
      p.y = p.luffyGear5TargetY;
      this.resolveEntityWorld(p, p.radius);
      this.triggerLuffyGear5Impact(p, owner);
    }

    if (p.luffyGear5Elapsed >= LUFFY_GEAR5_TOTAL_DURATION) {
      p.luffyGear5Active = false;
      p.luffyGear5Elapsed = 0;
      p.squashX = 1;
      p.squashY = 1;
      return false;
    }

    const kin = computeLuffyGear5Kinematics(
      true,
      p.luffyGear5Elapsed,
      p.luffyGear5StartX,
      p.luffyGear5StartY,
      p.luffyGear5TargetX,
      p.luffyGear5TargetY,
      p.facingAngle
    );

    if (kin.phase !== 'recover') {
      p.x = kin.x;
      p.y = kin.y;
      p.vx = 0;
      p.vy = 0;
      p.isMoving = false;
      p.facingAngle = kin.aimAngle;
      p.squashX = kin.cartoonSquashX;
      p.squashY = kin.cartoonSquashY;
      p.attackBuffered = false;

      if (this.vfxRng.next() < (kin.phase === 'dive' ? 0.85 : 0.45)) {
        const sparkCol =
          kin.phase === 'charge' && this.vfxRng.next() < 0.45
            ? '#dc2626'
            : this.vfxRng.next() < 0.25
              ? '#111827'
              : '#ffffff';
        this.spawnParticle(
          p.x + (this.vfxRng.next() - 0.5) * 44,
          p.y + (this.vfxRng.next() - 0.5) * 44,
          (this.vfxRng.next() - 0.5) * 90,
          (this.vfxRng.next() - 0.5) * 90,
          3.4,
          sparkCol,
          0.32,
          true,
          0.14
        );
      }
      if (kin.phase === 'dive' && this.vfxRng.next() < 0.78) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.72,
          tint: '#ffffff',
        });
      }
      return true;
    }

    // During 'recover' phase after ground impact, Luffy can immediately move or chain skills while white aura fades
    return false;
  }

  private triggerLuffyGear5Impact(p: Player, owner: 'player' | 'bot'): void {
    this.spriteEffects = this.spriteEffects.filter(
      (fx) => !(fx.attachTag === 'luffyGear5Vortex' && fx.attachOwner === owner)
    );

    const slamDmg = Math.max(1, Math.round(p.luffyGear5Power * LUFFY_GEAR5_DAMAGE_MULT));
    const slamRadius = LUFFY_GEAR5_IMPACT_RADIUS;
    const shieldAmt = Math.max(8, Math.round(p.maxHp * 0.15));

    p.shield = Math.max(p.shield, shieldAmt);
    p.shieldTimer = LUFFY_GEAR5_SHIELD_SEC;
    p.shieldSource = 'luffyR';
    this.spriteEffects = this.spriteEffects.filter(
      (fx) => !(fx.attachTag === 'luffyShield' && fx.attachOwner === owner)
    );
    this.spawnSpriteEffect(
      'sakuga_thunder_shield_01',
      p.x,
      p.y,
      0,
      0.88,
      true,
      true,
      '10000046',
      'luffyShield',
      owner,
      1,
      undefined,
      false,
      undefined,
      LUFFY_GEAR5_SHIELD_SEC
    );

    // Focused, high-impact Gear 5 detonation:
    // 1) kanaworks-sakuga-vfx thunder_impact_02 (bright core + crimson electric layer for red lightning)
    // 2) Luffy Gear 5 cloud atlas (strictly frames 0..22, last watermarked sprite 23 excluded)
    // 3) Delayed rock_impact_01 triggered right when thunder_impact_02 ends (~0.54s)
    this.spawnAtlasFxLayer(
      owner,
      {
        id: 'luffy-g5-thunder-core',
        phase: 'impact',
        atlas: 'sakuga_thunder_impact_02',
        fps: 100,
        scale: 15.6,
        offset: { up: 0.25 },
        orient: 'ground',
        tint: '#ffffff',
        blend: 'additive',
        opacity: { start: 1, peak: 1, end: 0, fadeOutRatio: 0.28 },
        scaleOverTime: { start: 0.72, end: 1.12 },
      },
      p.x,
      p.y,
      p.facingAngle,
      1
    );
    this.spawnAtlasFxLayer(
      owner,
      {
        id: 'luffy-g5-thunder-red',
        phase: 'impact',
        atlas: 'sakuga_thunder_impact_02',
        fps: 100,
        scale: 16.4,
        offset: { up: 1.85 },
        orient: 'billboard',
        tint: '#ff1f3d',
        blend: 'additive',
        opacity: { start: 0.96, peak: 1, end: 0, fadeOutRatio: 0.3 },
        scaleOverTime: { start: 0.76, end: 1.18 },
        angleOffsetRad: 0.22,
      },
      p.x,
      p.y,
      p.facingAngle,
      1
    );
    this.spawnAtlasFxLayer(
      owner,
      {
        id: 'luffy-g5-cloud-ring',
        phase: 'impact',
        atlas: 'grid:luffy_cloud_atlas',
        // Exclude last sprite (cell 23) which has a watermark
        frames: { start: 0, end: 22 },
        fps: 26,
        scale: 14.8,
        offset: { up: 0.3 },
        orient: 'ground',
        tint: '#f8fafc',
        blend: 'normal',
        opacity: { start: 0.92, peak: 0.96, end: 0, fadeOutRatio: 0.34 },
        scaleOverTime: { start: 0.56, end: 1.24 },
      },
      p.x,
      p.y,
      p.facingAngle,
      1
    );
    this.spawnAtlasFxLayer(
      owner,
      {
        id: 'luffy-g5-cloud-plume',
        phase: 'impact',
        atlas: 'grid:luffy_cloud_atlas',
        frames: { start: 8, end: 22 },
        fps: 20,
        scale: 10.6,
        offset: { up: 2.35 },
        orient: 'billboard',
        tint: '#ffffff',
        blend: 'normal',
        opacity: { start: 0.88, peak: 0.94, end: 0, fadeOutRatio: 0.36 },
        scaleOverTime: { start: 0.68, end: 1.16 },
      },
      p.x,
      p.y,
      0,
      1
    );

    // Fire rock_impact_01 right as thunder_impact_02 finishes (54 frames @ 100fps = 0.54s)
    this.delayedEvents.push({
      id: this.nextId++,
      remaining: 0.54,
      owner,
      ownerActorId: p.id,
      kind: 'luffyGear5RockImpact',
      dirX: p.x,
      dirY: p.y,
      power: slamRadius,
    });

    // Persistent 3D/2D crater with ground cracks, cloud dust, rock chunks, and surging red Conqueror's Haki lightning
    this.luffyGear5Craters.push({
      id: this.nextId++,
      x: p.x,
      y: p.y,
      radius: slamRadius,
      elapsed: 0,
      duration: LUFFY_GEAR5_CRATER_DURATION,
    });

    this.spawnBurst(p.x, p.y, 26, '#ff1f3d', 110, 410, 4.4, true);
    this.spawnBurst(p.x, p.y, 22, '#dc2626', 85, 340, 4.0, true);
    this.spawnBurst(p.x, p.y, 20, '#ffffff', 95, 360, 4.2, true);
    this.spawnBurst(p.x, p.y, 16, '#09090b', 75, 270, 3.8, false);

    this.spawnFloatingText(p.x, p.y - 46, 'BAJRANG GUN!', '#f8fafc', 1.24);
    this.spawnFloatingText(p.x, p.y - 16, `HỒI E · +${shieldAmt} KHIÊN`, '#fde68a', 0.96);
    this.sfx.playLuffyGiant((p.isBot ? 0.62 : 0.95) * this.getActorSkillAudioScale(p));

    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(p)) {
        if (Math.hypot(opp.x - p.x, opp.y - p.y) <= slamRadius + opp.radius) {
          const out = computeLuffyGear5OutwardVector(p.x, p.y, opp.x, opp.y, p.facingAngle, slamRadius);
          const dest = this.computeWorldSafeMoveDest(
            opp.x,
            opp.y,
            out.ux,
            out.uy,
            out.slideDist * 0.72,
            opp.radius
          );
          opp.x = dest.x;
          opp.y = dest.y;
          this.damageFighter(opp, p, slamDmg, p.x, p.y, {
            knockback: LUFFY_GEAR5_KNOCKBACK_IMPULSE,
            isCrit: true,
            isSkill: true,
            stunDuration: LUFFY_GEAR5_STUN_SEC,
          });
        }
      }
    } else if (!p.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - p.x, en.y - p.y) <= slamRadius + en.radius) {
          const out = computeLuffyGear5OutwardVector(p.x, p.y, en.x, en.y, p.facingAngle, slamRadius);
          const dest = this.computeWorldSafeMoveDest(en.x, en.y, out.ux, out.uy, out.slideDist, en.radius);
          en.x = dest.x;
          en.y = dest.y;
          en.stunTimer = Math.max(en.stunTimer, LUFFY_GEAR5_STUN_SEC);
          this.damageEnemy(en, slamDmg, out.angle, LUFFY_GEAR5_KNOCKBACK_IMPULSE, true, true);
        }
      }
    }

    this.hitstopTimer = Math.max(this.hitstopTimer, 0.065);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.88);
    this.emitHud(true);
  }

  private stepActorForcedMotion(p: Player, dt: number): boolean {
    const fm = p.forcedMotion;
    if (!fm) return false;
    if (p.stunTimer > 0 || p.rootTimer > 0 || this.isUnitInKamuiStasis(p.x, p.y)) {
      p.forcedMotion = null;
      return false;
    }
    const stepDt = Math.min(dt, fm.remaining);
    p.x += fm.vx * stepDt;
    p.y += fm.vy * stepDt;
    this.resolveEntityWorld(p, p.radius);
    p.isMoving = true;
    p.moveAnimTime += stepDt;
    p.walkDist += Math.hypot(fm.vx, fm.vy) * stepDt;

    if (fm.kind === 'pandaRoll') {
      const dmg = Math.round(fm.power * 1.71);
      if (this.isPvpCombat || this.isMultiHeroMode()) {
        for (const opp of this.getHostileFighters(p)) {
          if (!fm.hitIds.has(opp.id) && Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 10) {
            fm.hitIds.add(opp.id);
            opp.stunTimer = Math.max(opp.stunTimer, this.effectiveFighterCc(opp, 'stun', 1.0));
            opp.slowTimer = Math.max(opp.slowTimer, this.effectiveFighterCc(opp, 'slow', 2.0));
            opp.slowPct = Math.max(opp.slowPct, 0.5);
            this.spawnSpriteEffect('slow', opp.x, opp.y, 0, 0.42, false, false, '10000003');
            this.damageFighter(opp, p, dmg, p.x, p.y, {
              knockback: 210,
              isCrit: true,
              isSkill: true,
            });
          }
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko' || fm.hitIds.has(en.id)) continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 10) {
            fm.hitIds.add(en.id);
            en.stunTimer = Math.max(en.stunTimer, 1.0);
            en.slowTimer = Math.max(en.slowTimer, 2.0);
            en.slowPct = Math.max(en.slowPct, 0.5);
            this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.42, false, false, '10000003');
            this.damageEnemy(en, dmg, Math.atan2(fm.vy, fm.vx), 210, true, true);
          }
        }
      }
    } else if (fm.kind === 'narutoDash') {
      const spd = Math.max(1, Math.hypot(fm.vx, fm.vy));
      const ux = fm.vx / spd;
      const uy = fm.vy / spd;
      if (this.vfxRng.next() < 0.7) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.55,
          tint: '#fb923c',
        });
      }

      let contactTarget: { x: number; y: number; radius: number } | null = null;
      if (this.isPvpCombat || this.isMultiHeroMode()) {
        for (const opp of this.getHostileFighters(p)) {
          if (Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 14) {
            contactTarget = opp;
            break;
          }
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 14) {
            contactTarget = en;
            break;
          }
        }
      }

      if (contactTarget) {
        const cat = getTankCatalog('naruto');
        const blastDmg = Math.round(fm.power * 1.96);
        const blastRadius = 144;
        const owner = this.getActorOwnerKey(p);
        p.iframeTimer = Math.max(p.iframeTimer, 0.3);
        p.mana = Math.min(p.maxMana, p.mana + 25);
        p.speedBoostTimer = Math.max(p.speedBoostTimer, 2.0);
        p.speedBoostPct = Math.max(p.speedBoostPct, 0.35);

        this.spawnSpriteEffect('skill_xuanwo_r01', p.x, p.y, 0, 1.12, false, false, '10000044', undefined, owner, 1, undefined, true);
        if (!this.spriteEffects.some((fx) => fx.attachTag === 'speedBoost' && fx.attachOwner === owner)) {
          this.spawnSpriteEffect('buff_speed', p.x, p.y, 0, 0.92, true, true, '10000044', 'speedBoost', owner);
        }
        this.spawnBurst(p.x, p.y, 24, '#f97316', 75, 290, 4.2, true);
        this.spawnBurst(p.x, p.y, 16, '#fef08a', 55, 220, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 36, 'RASENGAN! +25 MP', '#fb923c', 1.15);
        this.playSpatialClip(cat?.sounds.e, p.isBot ? 0.5 : 0.72, p);

        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            const d = Math.hypot(opp.x - p.x, opp.y - p.y);
            if (d <= blastRadius + opp.radius) {
              if (d > 72) {
                const pullX = (opp.x - p.x) / d;
                const pullY = (opp.y - p.y) / d;
                const pullDest = this.computeWorldSafeMoveDest(opp.x, opp.y, -pullX, -pullY, d - 72, opp.radius);
                opp.x = pullDest.x;
                opp.y = pullDest.y;
              }
              this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.85, false, false, '10000044');
              this.damageFighter(opp, p, blastDmg, p.x, p.y, {
                knockback: 45,
                isCrit: true,
                isSkill: true,
                stunDuration: 0.6,
                slowDuration: 1.5,
                slowPct: 0.5,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - p.x, en.y - p.y);
            if (d <= blastRadius + en.radius) {
              if (d > 72) {
                const pullX = (en.x - p.x) / d;
                const pullY = (en.y - p.y) / d;
                const pullDest = this.computeWorldSafeMoveDest(en.x, en.y, -pullX, -pullY, d - 72, en.radius);
                en.x = pullDest.x;
                en.y = pullDest.y;
              }
              en.stunTimer = Math.max(en.stunTimer, 0.6);
              en.slowTimer = Math.max(en.slowTimer, 1.5);
              en.slowPct = Math.max(en.slowPct, 0.5);
              this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.85, false, false, '10000044');
              this.damageEnemy(en, blastDmg, Math.atan2(en.y - p.y, en.x - p.x), 45, true, true);
            }
          }
        }

        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.38);

        const retreatDest = this.computeWorldSafeMoveDest(p.x, p.y, -ux, -uy, 106, p.radius);
        const retreatDist = Math.hypot(retreatDest.x - p.x, retreatDest.y - p.y);
        if (retreatDist >= 12) {
          p.forcedMotion = {
            vx: ((retreatDest.x - p.x) / retreatDist) * 960,
            vy: ((retreatDest.y - p.y) / retreatDist) * 960,
            remaining: retreatDist / 960,
            kind: 'narutoRetreat',
            power: fm.power,
            hitIds: new Set(),
          };
        } else {
          p.forcedMotion = null;
        }
        return true;
      }
    } else if (fm.kind === 'narutoRetreat') {
      if (this.vfxRng.next() < 0.6) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.45,
          tint: '#fdba74',
        });
      }
    } else if (fm.kind === 'kakashiDash') {
      if (this.vfxRng.next() < 0.72) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.58,
          tint: '#38bdf8',
        });
      }

      let contactTarget: { x: number; y: number; radius: number } | null = null;
      if (this.isPvpCombat || this.isMultiHeroMode()) {
        for (const opp of this.getHostileFighters(p)) {
          if (Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 14) {
            contactTarget = opp;
            break;
          }
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 14) {
            contactTarget = en;
            break;
          }
        }
      }

      if (contactTarget) {
        const cat = getTankCatalog('kakashi');
        const owner = this.getActorOwnerKey(p);
        const blastRadius = 144;
        const blastDmg = Math.max(1, Math.round(fm.power * 1.75));
        p.forcedMotion = null;
        p.iframeTimer = Math.max(p.iframeTimer, 0.25);

        this.spawnSpriteEffect('leiqie', p.x, p.y, 0, 0.96, false, false, '10000055', undefined, owner, 1, undefined, true);
        this.spawnBurst(p.x, p.y, 24, '#38bdf8', 80, 290, 4.2, true);
        this.spawnBurst(p.x, p.y, 14, '#e0f2fe', 55, 220, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 36, 'LÔI THIẾT ĐAO!', '#38bdf8', 1.15);
        this.playSpatialClip(cat?.sounds.rProjectile, p.isBot ? 0.52 : 0.78, p);

        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            const d = Math.hypot(opp.x - p.x, opp.y - p.y);
            if (d <= blastRadius + opp.radius) {
              const pushAng = d > 1 ? Math.atan2(opp.y - p.y, opp.x - p.x) : p.facingAngle;
              if (!this.isUnitInKamuiStasis(opp.x, opp.y)) {
                const pushDest = this.computeWorldSafeMoveDest(opp.x, opp.y, Math.cos(pushAng), Math.sin(pushAng), 72, opp.radius);
                opp.x = pushDest.x;
                opp.y = pushDest.y;
              }
              this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.85, false, false, '10000055', undefined, owner, 1, undefined, true);
              this.damageFighter(opp, p, blastDmg, p.x, p.y, {
                knockback: 95,
                isCrit: true,
                isSkill: true,
                slowDuration: 2.0,
                slowPct: 0.5,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - p.x, en.y - p.y);
            if (d <= blastRadius + en.radius) {
              const pushAng = d > 1 ? Math.atan2(en.y - p.y, en.x - p.x) : p.facingAngle;
              if (!this.isUnitInKamuiStasis(en.x, en.y)) {
                const pushDest = this.computeWorldSafeMoveDest(en.x, en.y, Math.cos(pushAng), Math.sin(pushAng), 72, en.radius);
                en.x = pushDest.x;
                en.y = pushDest.y;
                en.slowTimer = Math.max(en.slowTimer, 2.0);
                en.slowPct = Math.max(en.slowPct, 0.5);
              }
              this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.85, false, false, '10000055', undefined, owner, 1, undefined, true);
              this.damageEnemy(en, blastDmg, pushAng, 95, true, true);
            }
          }
        }
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
        return true;
      }
    } else if (fm.kind === 'luffyPush') {
      if (this.vfxRng.next() < 0.72) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.6,
          tint: '#ef4444',
        });
      }
      let slamTriggered = fm.remaining - dt <= 0;
      if (!slamTriggered) {
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            if (Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 16) {
              slamTriggered = true;
              break;
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 16) {
              slamTriggered = true;
              break;
            }
          }
        }
      }

      if (slamTriggered) {
        const owner = this.getActorOwnerKey(p);
        const slamDmg = Math.max(1, Math.round(fm.power * 2.35));
        const slamRadius = 160;
        const shieldAmt = Math.max(8, Math.round(p.maxHp * 0.15));
        p.forcedMotion = null;
        p.shield = Math.max(p.shield, shieldAmt);
        p.shieldTimer = 3.0;
        p.shieldSource = 'luffyR';
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'luffyShield' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect(
          'sakuga_thunder_shield_01',
          p.x,
          p.y,
          0,
          0.88,
          true,
          true,
          '10000046',
          'luffyShield',
          owner,
          1,
          undefined,
          false,
          undefined,
          3.0
        );
        this.spawnSpriteEffect('fxstart_xiangpijuquan', p.x + Math.cos(p.facingAngle) * 84, p.y + Math.sin(p.facingAngle) * 84, p.facingAngle, 1.32, false, false, '10000046', undefined, owner, 0.65, undefined, true);
        this.spawnSpriteEffect('slow01', p.x, p.y, 0, 1.38, false, false, '10000046');
        this.spawnSpriteEffect('normal_bullet_blow', p.x, p.y, 0, 1.15, false, false, '10000046', undefined, owner, 1, undefined, true);
        this.spawnBurst(p.x, p.y, 16, '#cfaeff', 68, 235, 3.4, true);
        this.spawnBurst(p.x, p.y, 18, '#facc15', 85, 290, 4.0, true);
        this.spawnBurst(p.x, p.y, 14, '#ef4444', 65, 240, 3.4, true);
        this.spawnFloatingText(p.x, p.y - 38, `CỰ NHÂN! +${shieldAmt} KHIÊN`, '#facc15', 1.15);
        this.sfx.playLuffyGiant((p.isBot ? 0.56 : 0.88) * this.getActorSkillAudioScale(p));

        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            if (Math.hypot(opp.x - p.x, opp.y - p.y) <= slamRadius + opp.radius) {
              this.damageFighter(opp, p, slamDmg, p.x, p.y, {
                knockback: 220,
                isCrit: true,
                isSkill: true,
                stunDuration: 1.0,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= slamRadius + en.radius) {
              en.stunTimer = Math.max(en.stunTimer, 1.0);
              this.damageEnemy(en, slamDmg, Math.atan2(en.y - p.y, en.x - p.x), 220, true, true);
            }
          }
        }
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.44);
        return true;
      }
    } else if (fm.kind === 'sasukeDash') {
      if (this.vfxRng.next() < 0.72) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.62,
          tint: '#6366f1',
        });
      }
      const owner = this.getActorOwnerKey(p);
      const dmg = Math.max(1, Math.round(fm.power * 2.06));
      const susanooForm = p.sasukeSusanooTimer > 0;
      const healAmt = Math.max(4, Math.round(fm.power * 1.0));

      if (this.isPvpCombat || this.isMultiHeroMode()) {
        for (const opp of this.getHostileFighters(p)) {
          if (!fm.hitIds.has(opp.id) && Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 28) {
            fm.hitIds.add(opp.id);
            const hadEMark = opp.sasukeEMarkTimer > 0;
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            p.mana = Math.min(p.maxMana, p.mana + 20);
            this.spawnSpriteEffect('skill_zuozhu05', opp.x, opp.y, p.facingAngle, 0.88, false, false, '10000093', undefined, owner, 1, undefined, true);
            this.spawnSpriteEffect('buff_zuozhu03', opp.x, opp.y, 0, 0.72, false, false, '10000093', undefined, owner);
            if (!hadEMark) {
              this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.78, false, false, '10000093');
            }
            this.spawnFloatingText(
              p.x,
              p.y - 34,
              hadEMark ? `TÊ LIỆT 1s! +${healAmt} HP · +20 MP` : `+${healAmt} HP · +20 MP`,
              '#38bdf8',
              1.05
            );
            this.damageFighter(opp, p, dmg, p.x, p.y, {
              knockback: hadEMark ? 80 : 120,
              isCrit: true,
              isSkill: true,
              stunDuration: hadEMark ? 1.0 : undefined,
              slowDuration: hadEMark ? undefined : 1.5,
              slowPct: hadEMark ? undefined : 0.4,
              appliesAmaterasu: true,
              amaterasuForm: susanooForm,
            });
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
            this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
          }
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko' || fm.hitIds.has(en.id)) continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 28) {
            fm.hitIds.add(en.id);
            const hadEMark = en.sasukeEMarkTimer > 0;
            if (hadEMark) {
              en.stunTimer = Math.max(en.stunTimer, 1.0);
            } else {
              en.slowTimer = Math.max(en.slowTimer, 1.5);
              en.slowPct = Math.max(en.slowPct, 0.4);
            }
            if (fm.hitIds.size === 1) {
              p.hp = Math.min(p.maxHp, p.hp + healAmt);
              p.mana = Math.min(p.maxMana, p.mana + 20);
              this.spawnFloatingText(
                p.x,
                p.y - 34,
                hadEMark ? `TÊ LIỆT 1s! +${healAmt} HP · +20 MP` : `+${healAmt} HP · +20 MP`,
                '#38bdf8',
                1.05
              );
            }
            this.spawnSpriteEffect('skill_zuozhu05', en.x, en.y, p.facingAngle, 0.88, false, false, '10000093', undefined, owner, 1, undefined, true);
            this.spawnSpriteEffect('buff_zuozhu03', en.x, en.y, 0, 0.72, false, false, '10000093', undefined, owner);
            if (!hadEMark) {
              this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.78, false, false, '10000093');
            }
            this.damageEnemy(en, dmg, Math.atan2(fm.vy, fm.vx), hadEMark ? 80 : 120, true, true, {
              appliesAmaterasu: true,
              amaterasuForm: susanooForm,
              amaterasuPower: fm.power,
            });
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
            this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
          }
        }
      }
    } else if (fm.kind === 'assassinDash') {
      if (this.vfxRng.next() < 0.78) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.52,
          tint: p.heroId === 'sasuke' ? '#a855f7' : p.heroId === 'kakashi' ? '#38bdf8' : '#f97316',
        });
      }
    } else if (fm.kind === 'dodge') {
      if (this.vfxRng.next() < 0.65) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.45,
          tint: '#38bdf8',
        });
      }
    }

    fm.remaining -= dt;
    if (fm.remaining <= 0) {
      if (fm.kind === 'shadowDash') {
        this.detonateShadowbladeR(p, fm.power);
      }
      p.forcedMotion = null;
    }
    return true;
  }

  private resolveActorWindup(p: Player, dt: number): void {
    if (p.windupTimer <= 0 || !p.windupSlot) return;
    if (
      p.stunTimer > 0 ||
      p.silenceTimer > 0 ||
      (p.heroId === 'zoro' && p.windupSlot === 'q' && p.rootTimer > 0)
    ) {
      if (p.heroId === 'naruto' && p.windupSlot === 'r') {
        p.rCd = 5.0;
      }
      p.windupTimer = 0;
      p.windupSlot = null;
      p.windupTargetId = undefined;
      return;
    }
    p.windupTimer -= dt;
    if (p.windupTimer > 0) return;

    const slot = p.windupSlot;
    const aimX = p.windupAimX;
    const aimY = p.windupAimY;
    const targetId = p.windupTargetId;
    p.windupTimer = 0;
    p.windupSlot = null;
    p.windupTargetId = undefined;

    const owner = this.getActorOwnerKey(p);
    const fromPlayer = !p.isBot;
    const power = getPlayerPower(p);
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    if (p.heroId === 'kurumi' && slot === 'r') {
      const cat = getTankCatalog('kurumi');
      const rb = cat?.skillBullets.r;
      const bounds = this.getActiveWorldBounds();
      const targetDist = Math.min(210, Math.hypot(aimX - p.x, aimY - p.y));
      const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 42, bounds.maxX - 42);
      const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 42, bounds.maxY - 42);
      const rSpeed = 980;
      const dist = Math.hypot(tx - p.x, ty - p.y);
      this.pushPlayerProjectile({
        id: this.nextId++,
        x: p.x + Math.cos(aimAngle) * 16,
        y: p.y + Math.sin(aimAngle) * 16,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(aimAngle) * rSpeed,
        vy: Math.sin(aimAngle) * rSpeed,
        speed: rSpeed,
        radius: 16,
        damage: 0,
        fromPlayer,
        isSkill: true,
        isKurumiRShot: true,
        throughWalls: true,
        passThroughUnits: true,
        targetX: tx,
        targetY: ty,
        maxRange: Math.max(10, dist),
        life: Math.max(0.05, dist / rSpeed),
        maxLife: Math.max(0.05, dist / rSpeed),
        color: '#f43f5e',
        coreColor: '#fde047',
        tankId: p.tankId,
        bulletUrl: rb?.url,
        bulletCols: rb?.frameCount,
        bulletFrameWidth: rb?.frameWidth,
        bulletFrameHeight: rb?.frameHeight,
        bulletFps: rb?.fps,
        bulletRenderWidth: rb?.renderWidth,
        bulletRenderHeight: rb?.renderHeight,
        elapsed: 0,
      }, 0, true);
      this.spawnKurumiTimeField(p, owner, tx, ty, power);
      this.spawnBurst(p.x, p.y, 16, '#f43f5e', 65, 220, 3.4, true);
      return;
    }

    if (p.heroId === 'shadowblade' && slot === 'q') {
      const cat = getTankCatalog('shadowblade');
      const dest = this.computeWorldBlinkDest(p.x, p.y, aimX, aimY, 240, p.radius);
      this.afterImages.push({
        x: p.x,
        y: p.y,
        facingAngle: aimAngle,
        alpha: 0.72,
        tint: '#a78bfa',
      });
      p.x = dest.x;
      p.y = dest.y;
      p.facingAngle = aimAngle;
      p.shadowEmpoweredTimer = 5.0;
      p.speedBoostTimer = Math.max(p.speedBoostTimer, 1.5);
      p.speedBoostPct = Math.max(p.speedBoostPct, 0.2);
      p.attackCooldown = 0;
      const blinkAng = Math.atan2(dest.y - p.y, dest.x - p.x);
      this.spawnSpriteEffect('skill_yingren_e02', p.x, p.y, blinkAng, 0.72, false, false, '10000108', undefined, owner, 1.35);
      this.spawnSpriteEffect('skill_yingren_e01', dest.x, dest.y, aimAngle, 1.05, false, false, '10000108', undefined, owner, 1.2);
      this.spawnSpriteEffect('buff_yingren_e01', dest.x, dest.y, 0, 0.9, true, false, '10000108', 'shadow_q_buff', owner, 1.0, undefined, false, undefined, 1.2);
      this.spawnBurst(dest.x, dest.y, 16, '#a78bfa', 65, 230, 3.2, true);
      this.playSpatialClip(cat?.sounds.q, p.isBot ? 0.5 : 0.78, p);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
      return;
    }

    if (p.heroId === 'shadowblade' && slot === 'r') {
      const cat = getTankCatalog('shadowblade');
      const bounds = this.getActiveWorldBounds();
      const targetDist = Math.min(260, Math.hypot(aimX - p.x, aimY - p.y));
      const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 36, bounds.maxX - 36);
      const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 36, bounds.maxY - 36);
      const dashDx = tx - p.x;
      const dashDy = ty - p.y;
      const dashDist = Math.hypot(dashDx, dashDy);
      const dashSpeed = 960;
      const dashDur = Math.max(0.08, dashDist / dashSpeed);
      p.iframeTimer = Math.max(p.iframeTimer, dashDur + 0.1);
      p.shadowUntargetableTimer = Math.max(p.shadowUntargetableTimer, dashDur + 0.08);
      p.forcedMotion = {
        kind: 'shadowDash',
        vx: dashDist > 1 ? (dashDx / dashDist) * dashSpeed : 0,
        vy: dashDist > 1 ? (dashDy / dashDist) * dashSpeed : 0,
        remaining: dashDur,
        power,
        hitIds: new Set<number>(),
      };
      this.playSpatialClip(cat?.sounds.rProjectile, p.isBot ? 0.55 : 0.85, p);
      this.spawnBurst(p.x, p.y, 18, '#6366f1', 70, 240, 3.5, true);
      return;
    }

    if (p.heroId === 'zoro' && slot === 'q') {
      const cat = getTankCatalog('zoro')!;
      const startX = p.x;
      const startY = p.y;
      const dest = this.computeWorldBlinkDest(startX, startY, aimX, aimY, 212, p.radius);
      const dashAngle = Math.atan2(dest.y - startY, dest.x - startX);
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        this.afterImages.push({
          x: lerp(startX, dest.x, t),
          y: lerp(startY, dest.y, t),
          facingAngle: dashAngle,
          alpha: 0.65,
          tint: ZORO_SKINS[p.zoroSkin].accentColor,
        });
      }
      p.x = dest.x;
      p.y = dest.y;
      const qVfxY = dest.y - ZORO_Q_VFX_Y_OFFSET;
      p.facingAngle = dashAngle;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      p.iframeTimer = Math.max(p.iframeTimer, 0.16);
      p.scatterShots = 3;
      p.speedBoostTimer = 2.0;
      p.speedBoostPct = 0.25;
      if (!p.isBot) {
        this.playerBasicAttackDisplayRange = resolveEffectiveBasicAttackRange(p);
      }

      const qDmg = Math.round(power * 2.07);
      let anyHit = false;
      if (this.isPvpCombat || this.isMultiHeroMode()) {
        for (const opp of this.getHostileFighters(p)) {
          if (isPointInStrip(opp.x, opp.y, startX, startY, dest.x, dest.y, 212, 78 + opp.radius)) {
            if (
              this.damageFighter(opp, p, qDmg, startX, startY, {
                knockback: 140,
                isCrit: true,
                isSkill: true,
                slowDuration: 1.8,
                slowPct: 0.5,
                appliesOniMark: true,
              })
            ) {
              anyHit = true;
            }
          }
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (isPointInStrip(en.x, en.y, startX, startY, dest.x, dest.y, 212, 78 + en.radius)) {
            anyHit = true;
            en.slowTimer = Math.max(en.slowTimer, 1.8);
            en.slowPct = Math.max(en.slowPct, 0.5);
            en.oniMarkTimer = 3.0;
            this.damageEnemy(en, qDmg, dashAngle, 140, true, true);
          }
        }
      }
      if (anyHit) this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);

      this.spawnSpriteEffect(
        'skill_suolong02',
        dest.x,
        qVfxY,
        dashAngle,
        1.38,
        false,
        false,
        '10000077',
        undefined,
        owner,
        1,
        undefined,
        false
      );
      this.spawnSpriteEffect(
        'buff_suolong01',
        dest.x,
        qVfxY,
        0,
        1.14,
        true,
        true,
        '10000077',
        'zoroScatter',
        owner,
        1,
        undefined,
        false
      );
      this.spawnBurst(dest.x, qVfxY, 16, ZORO_SKINS[p.zoroSkin].accentColor, 60, 220, 3.5, true);
      this.playSpatialClip(cat.sounds.q, 0.65, p);
      this.playActorVoice(p, 'skillQ', { priority: 2, cooldownMs: 300 });
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
      this.emitHud(true);
      return;
    }

    if (p.heroId === 'apocalypse') {
      const cat = getTankCatalog('apocalypse')!;
      p.facingAngle = aimAngle;
      p.attackTimer = 0.24;
      p.apocCastBurstCount = 2;
      this.triggerTankSpriteAttack(p);
      p.apocAspdBoostTimer = 2.0;

      if (slot === 'q') {
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        const endX = p.x + dirX * 210;
        const endY = p.y + dirY * 210;
        const qDmg = Math.round(power * 1.5);
        p.speedBoostTimer = 2.0;
        p.speedBoostPct = 0.5;
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            const relX = opp.x - p.x;
            const relY = opp.y - p.y;
            const along = relX * dirX + relY * dirY;
            if (
              along >= -opp.radius &&
              isPointInStrip(opp.x, opp.y, p.x, p.y, endX, endY, 210, 42 + opp.radius)
            ) {
              this.spawnSpriteEffect(
                'tianqi02_blow',
                opp.x,
                opp.y,
                aimAngle,
                0.58,
                false,
                false,
                '10000072',
                undefined,
                owner,
                1,
                undefined,
                true
              );
              this.spawnBurst(opp.x, opp.y, 12, '#38bdf8', 55, 220, 3.2, true);
              this.damageFighter(opp, p, qDmg, p.x, p.y, { knockback: 150, isSkill: true });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const relX = en.x - p.x;
            const relY = en.y - p.y;
            const along = relX * dirX + relY * dirY;
            if (
              along >= -en.radius &&
              isPointInStrip(en.x, en.y, p.x, p.y, endX, endY, 210, 42 + en.radius)
            ) {
              this.spawnSpriteEffect(
                'tianqi02_blow',
                en.x,
                en.y,
                aimAngle,
                0.58,
                false,
                false,
                '10000072',
                undefined,
                owner,
                1,
                undefined,
                true
              );
              this.spawnBurst(en.x, en.y, 10, '#38bdf8', 50, 200, 3.0, true);
              this.damageEnemy(en, qDmg, aimAngle, 150, false, true);
            }
          }
        }
        this.spawnSpriteEffect(
          'skill_tianqi03',
          p.x + dirX * 22,
          p.y + dirY * 22,
          aimAngle,
          0.48,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.15,
          undefined,
          true
        );
        this.spawnSpriteEffect(
          'skill_tianqi01',
          p.x + dirX * 16,
          p.y + dirY * 16,
          aimAngle,
          0.48,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.05,
          undefined,
          true
        );
        this.spawnSpriteEffect(
          'tianqi02_blow',
          p.x + dirX * 105,
          p.y + dirY * 105,
          aimAngle,
          0.46,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.15,
          undefined,
          true
        );
        this.spawnSpriteEffect(
          'tianqi02_blow',
          p.x + dirX * 200,
          p.y + dirY * 200,
          aimAngle,
          0.56,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.1,
          undefined,
          true
        );
        for (let step = 40; step <= 200; step += 40) {
          const bx = p.x + dirX * step;
          const by = p.y + dirY * step;
          this.spawnBurst(bx, by, 4, '#38bdf8', 35, 150, 2.8, true);
          this.spawnBurst(bx, by, 2, '#e0f2fe', 25, 110, 2.2, true);
        }
        this.spawnSpriteEffect('buff_tianqi03', p.x, p.y, 0, 0.52, true, false, '10000072', undefined, owner);
        this.playSpatialClip(cat.sounds.q, 0.6, p);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.26);
      } else if (slot === 'r') {
        const sb = cat.skillBullets.r!;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        this.pushPlayerProjectile({
          id: this.nextId++,
          x: p.x + dirX * 20,
          y: p.y + dirY * 20,
          startX: p.x,
          startY: p.y,
          vx: dirX * 1050,
          vy: dirY * 1050,
          speed: 1050,
          radius: 15,
          damage: Math.round(power * 2.03),
          powerSnapshot: power,
          fromPlayer,
          maxRange: 210,
          life: 210 / 1050,
          maxLife: 210 / 1050,
          color: '#ef4444',
          coreColor: '#ffe4e6',
          isSkill: true,
          isApocMissile: true,
          stunDuration: 0.5,
          explosionRadius: 120,
          throughWalls: true,
          tankId: '10000072',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 0.82,
          bulletRenderHeight: sb.renderHeight * 0.82,
          impactAnim: 'si_tianqi01_blow',
          impactAnimScale: 0.42,
          elapsed: 0,
        });
        this.spawnSpriteEffect('skill_tianqi02', p.x, p.y, aimAngle, 0.65, false, false, '10000072', undefined, owner, 1.05);
        this.spawnSpriteEffect('tianqi02_blow', p.x + dirX * 24, p.y + dirY * 24, aimAngle, 0.48, false, false, '10000072', undefined, owner, 1.2);
        this.spawnBurst(p.x + dirX * 24, p.y + dirY * 24, 10, '#38bdf8', 50, 190, 3.0, true);
        this.spawnBurst(p.x + dirX * 24, p.y + dirY * 24, 8, '#f97316', 40, 170, 2.8, true);
        this.playSpatialClip(cat.sounds.r, 0.65, p);
      } else if (slot === 'e') {
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            if (isPointInCone(opp.x, opp.y, p.x, p.y, aimX, aimY, 210 + opp.radius, 30)) {
              const px = opp.x - p.x;
              const py = opp.y - p.y;
              const dist = Math.max(1, Math.hypot(px, py));
              const dest = this.computeWorldSafeMoveDest(
                opp.x,
                opp.y,
                px / dist,
                py / dist,
                120,
                opp.radius
              );
              opp.x = dest.x;
              opp.y = dest.y;
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (isPointInCone(en.x, en.y, p.x, p.y, aimX, aimY, 210 + en.radius, 30)) {
              const px = en.x - p.x;
              const py = en.y - p.y;
              const dist = Math.max(1, Math.hypot(px, py));
              const dest = this.computeWorldSafeMoveDest(
                en.x,
                en.y,
                px / dist,
                py / dist,
                120,
                en.radius
              );
              en.x = dest.x;
              en.y = dest.y;
            }
          }
        }
        const sb = cat.skillBullets.e!;
        const pelletBudget = new Map<number, number>();
        const pelletCap = Math.round(power * 2.5);
        const pelletDmg = Math.round(power * 1.6);
        for (const deg of [-15, -7.5, 0, 7.5, 15]) {
          const dir = aimAngle + (deg * Math.PI) / 180;
          this.pushPlayerProjectile({
            id: this.nextId++,
            x: p.x + Math.cos(dir) * 18,
            y: p.y + Math.sin(dir) * 18,
            startX: p.x,
            startY: p.y,
            vx: Math.cos(dir) * 857,
            vy: Math.sin(dir) * 857,
            speed: 857,
            radius: 11,
            damage: pelletDmg,
            fromPlayer,
            maxRange: 210,
            life: 210 / 857,
            maxLife: 210 / 857,
            color: '#fbbf24',
            coreColor: '#ffffff',
            slowDuration: 2.0,
            slowPct: 0.5,
            throughWalls: true,
            pelletBudget,
            pelletCap,
            tankId: '10000072',
            bulletUrl: sb.url,
            bulletCols: sb.frameCount,
            bulletFrameWidth: sb.frameWidth,
            bulletFrameHeight: sb.frameHeight,
            bulletFps: sb.fps,
            bulletRenderWidth: sb.renderWidth * 0.8,
            bulletRenderHeight: sb.renderHeight * 0.8,
            impactAnim: 'tianqi02_blow',
            impactAnimScale: 0.56,
            elapsed: 0,
          }, 0.08, deg === 0);
        }
        this.spawnSpriteEffect('skill_tianqi02', p.x, p.y, aimAngle, 0.72, false, false, '10000072', undefined, owner, 1.05);
        this.spawnSpriteEffect('skill_tianqi03', p.x + dirX * 26, p.y + dirY * 26, aimAngle, 0.64, false, false, '10000072', undefined, owner, 1.1);
        for (const deg of [-15, 0, 15]) {
          const coneAng = aimAngle + (deg * Math.PI) / 180;
          this.spawnSpriteEffect(
            'tianqi02_blow',
            p.x + Math.cos(coneAng) * 85,
            p.y + Math.sin(coneAng) * 85,
            coneAng,
            0.54,
            false,
            false,
            '10000072',
            undefined,
            owner,
            1.15
          );
        }
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 16, '#fbbf24', 80, 260, 3.6, true);
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 12, '#38bdf8', 70, 230, 3.2, true);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.38);
      }
      return;
    }

    if (p.heroId === 'panda') {
      const cat = getTankCatalog('panda')!;
      if (slot === 'q') {
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.15));
        p.shieldTimer = 4.0;
        p.shieldSource = 'pandaQ';

        const qDmg = Math.round(power * 1.57);
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            const dist = Math.hypot(opp.x - p.x, opp.y - p.y);
            if (dist <= 192 + opp.radius) {
              if (dist > 72) {
                const ux = (opp.x - p.x) / dist;
                const uy = (opp.y - p.y) / dist;
                const pullDest = this.computeWorldSafeMoveDest(
                  opp.x,
                  opp.y,
                  -ux,
                  -uy,
                  dist - 72,
                  opp.radius
                );
                opp.x = pullDest.x;
                opp.y = pullDest.y;
              }
              const landed = this.damageFighter(opp, p, qDmg, p.x, p.y, {
                knockback: 40,
                isSkill: true,
                stunDuration: 0.5,
              });
              if (landed) {
                this.spawnSpriteEffect('slow', opp.x, opp.y, 0, 0.78, false, false, '10000003');
              }
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const dist = Math.hypot(en.x - p.x, en.y - p.y);
            if (dist <= 192 + en.radius) {
              if (dist > 72) {
                const ux = (en.x - p.x) / dist;
                const uy = (en.y - p.y) / dist;
                const pullDest = this.computeWorldSafeMoveDest(
                  en.x,
                  en.y,
                  -ux,
                  -uy,
                  dist - 72,
                  en.radius
                );
                en.x = pullDest.x;
                en.y = pullDest.y;
              }
              en.stunTimer = Math.max(en.stunTimer, 0.5);
              this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.78, false, false, '10000003');
              this.damageEnemy(en, qDmg, Math.atan2(en.y - p.y, en.x - p.x), 40, false, true);
            }
          }
        }
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'pandaShield' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('skill_xiongmao01', p.x, p.y, 0, 0.86, false, false, '10000003');
        this.spawnSpriteEffect(
          'sakuga_poison_shield_01',
          p.x,
          p.y,
          0,
          0.92,
          true,
          true,
          '10000003',
          'pandaShield',
          owner,
          1,
          undefined,
          false,
          undefined,
          4.0
        );
        this.spawnBurst(p.x, p.y, 14, '#d9f5c1', 50, 175, 3.2, true);
        this.spawnBurst(p.x, p.y, 16, '#93e24d', 62, 215, 3.4, true);
        this.playSpatialClip(cat.sounds.q, 0.65, p);
        return;
      }

      if (slot === 'r') {
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          const opp = this.isMultiHeroMode()
            ? (targetId !== undefined ? this.getActorById(targetId) : null) ??
              this.pickAimedHostileInRange(p, aimX, aimY, 212)
            : this.getOpponentFighter(p);
          if (!opp || opp.hp <= 0 || !isHostile(p, opp) || Math.hypot(opp.x - p.x, opp.y - p.y) > 212 + opp.radius) {
            p.rCd = 20;
            return;
          }
          const dest = { x: opp.x, y: opp.y };
          this.resolveEntityWorld(dest, p.radius);
          p.x = dest.x;
          p.y = dest.y;
          p.facingAngle = aimAngle;
          p.attackTimer = 0.24;
          this.triggerTankSpriteAttack(p);
          p.pandaAura = { remaining: 5.0, tickTimer: 0.25, power };
          p.rCd = 25.0;

          const dmg = Math.round(power * 2.33);
          this.damageFighter(opp, p, dmg, p.x, p.y, {
            knockback: 90,
            isCrit: true,
            isSkill: true,
            lifesteal: 1.0,
            slowDuration: 2.0,
            slowPct: 0.5,
          });
          this.spawnSpriteEffect('blow_xiongmao_k', opp.x, opp.y, 0, 0.88, false, false, '10000003', undefined, owner, 1, undefined, true);
          this.spawnSpriteEffect('buff_xiongmao02', p.x, p.y, 0, 0.92, true, true, '10000003', 'pandaAura', owner);
          this.playSpatialClip(cat.sounds.r, 0.65, p);
          return;
        }

        const target = this.enemies.find(
          (e) => e.id === targetId && e.aiState !== 'ko' && Math.hypot(e.x - p.x, e.y - p.y) <= 212 + e.radius
        );
        if (!target) {
          p.rCd = 20;
          return;
        }
        const dest = { x: target.x, y: target.y };
        this.resolveEntityWorld(dest, p.radius);
        p.x = dest.x;
        p.y = dest.y;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.pandaAura = { remaining: 5.0, tickTimer: 0.25, power };
        p.rCd = 25.0;

        const dmg = Math.round(power * 2.33);
        target.slowTimer = Math.max(target.slowTimer, 2.0);
        target.slowPct = Math.max(target.slowPct, 0.5);
        this.damageEnemy(target, dmg, aimAngle, 90, true, true, { lifesteal: 1.0 });
        this.spawnSpriteEffect('blow_xiongmao_k', target.x, target.y, 0, 0.88, false, false, '10000003', undefined, owner, 1, undefined, true);
        this.spawnSpriteEffect('buff_xiongmao02', p.x, p.y, 0, 0.92, true, true, '10000003', 'pandaAura', owner);
        this.playSpatialClip(cat.sounds.r, 0.65, p);
        return;
      }
    }

    if (p.heroId === 'thor' && slot === 'r') {
      const cat = getTankCatalog('thor')!;
      const sb = cat.skillBullets.r!;
      const bounds = this.getActiveWorldBounds();
      const rawDist = Math.hypot(aimX - p.x, aimY - p.y);
      const targetDist = clamp(rawDist, 28, 210);
      const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 40, bounds.maxX - 40);
      const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 40, bounds.maxY - 40);
      const finalAimAngle = Math.atan2(ty - p.y, tx - p.x);
      p.facingAngle = finalAimAngle;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      const muzzleOffset = Math.min(20, Math.hypot(tx - p.x, ty - p.y) * 0.45);
      const muzzleX = p.x + Math.cos(finalAimAngle) * muzzleOffset;
      const muzzleY = p.y + Math.sin(finalAimAngle) * muzzleOffset;
      const flightDist = Math.max(12, Math.hypot(tx - muzzleX, ty - muzzleY));
      const flightAngle = Math.atan2(ty - muzzleY, tx - muzzleX);
      const flightTime = flightDist / 900;
      this.spawnThorElectricBurst(muzzleX, muzzleY, 'medium');
      this.pushPlayerProjectile({
        id: this.nextId++,
        x: muzzleX,
        y: muzzleY,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(flightAngle) * 900,
        vy: Math.sin(flightAngle) * 900,
        speed: 900,
        radius: 17,
        damage: Math.round(power * 1.7),
        powerSnapshot: power,
        fromPlayer,
        life: flightTime,
        maxLife: flightTime,
        targetX: tx,
        targetY: ty,
        passThroughUnits: true,
        color: '#60a5fa',
        coreColor: '#ffffff',
        explosionRadius: 192,
        appliesThorPassive: true,
        throughWalls: true,
        tankId: '10000039',
        bulletUrl: sb.url,
        bulletCols: sb.frameCount,
        bulletFrameWidth: sb.frameWidth,
        bulletFrameHeight: sb.frameHeight,
        bulletFps: sb.fps,
        bulletRenderWidth: sb.renderWidth * 1.65,
        bulletRenderHeight: sb.renderHeight * 1.65,
        impactAnim: 'normal_bullet_blow02',
        impactAnimScale: 0.95,
        elapsed: 0,
      });
      this.playSpatialClip(cat.sounds.r, p.isBot ? 0.25 : 0.38, p);
      this.sfx.playThorHammerThrow((p.isBot ? 0.22 : 0.36) * this.getActorSkillAudioScale(p));
      return;
    }

    if (p.heroId === 'naruto' && slot === 'r') {
      const cat = getTankCatalog('naruto')!;
      const sb = cat.skillBullets.r!;
      const bounds = this.getActiveWorldBounds();
      const rawDist = Math.hypot(aimX - p.x, aimY - p.y);
      const targetDist = clamp(rawDist, 48, 212);
      const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 40, bounds.maxX - 40);
      const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 40, bounds.maxY - 40);
      const finalAimAngle = Math.atan2(ty - p.y, tx - p.x);
      p.facingAngle = finalAimAngle;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      const muzzleX = p.x + Math.cos(finalAimAngle) * 20;
      const muzzleY = p.y + Math.sin(finalAimAngle) * 20;
      const flightDist = Math.max(12, Math.hypot(tx - muzzleX, ty - muzzleY));
      const flightAngle = Math.atan2(ty - muzzleY, tx - muzzleX);
      const speed = 760;
      const flightTime = flightDist / speed;
      this.pushPlayerProjectile({
        id: this.nextId++,
        x: muzzleX,
        y: muzzleY,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(flightAngle) * speed,
        vy: Math.sin(flightAngle) * speed,
        speed,
        radius: 22,
        damage: Math.round(power * 3.5),
        powerSnapshot: power,
        fromPlayer,
        life: flightTime,
        maxLife: flightTime,
        targetX: tx,
        targetY: ty,
        color: '#f97316',
        coreColor: '#fef08a',
        explosionRadius: 144,
        throughWalls: true,
        isNarutoShuriken: true,
        tankId: '10000044',
        bulletUrl: sb.url,
        bulletCols: sb.frameCount,
        bulletFrameWidth: sb.frameWidth,
        bulletFrameHeight: sb.frameHeight,
        bulletFps: sb.fps,
        bulletRenderWidth: sb.renderWidth * 0.75,
        bulletRenderHeight: sb.renderHeight * 0.75,
        impactAnim: 'skill_xuanwo_k01',
        impactAnimScale: 0.95,
        elapsed: 0,
      });
      this.playSpatialClip(cat.sounds.r, p.isBot ? 0.5 : 0.75, p);
      this.spawnBurst(muzzleX, muzzleY, 12, '#fb923c', 55, 190, 3.2, true);
      return;
    }

    if (p.heroId === 'sasuke' && slot === 'q') {
      const dest = this.computeWorldSafeMoveDest(
        p.x,
        p.y,
        Math.cos(aimAngle),
        Math.sin(aimAngle),
        212,
        p.radius
      );
      const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
      if (dist < 10) return;
      p.qCd = p.qMaxCd;
      p.facingAngle = aimAngle;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      p.iframeTimer = Math.max(p.iframeTimer, 0.14);
      p.forcedMotion = {
        vx: ((dest.x - p.x) / dist) * 1020,
        vy: ((dest.y - p.y) / dist) * 1020,
        remaining: dist / 1020,
        kind: 'sasukeDash',
        power,
        hitIds: new Set(),
      };
      this.spawnSpriteEffect('skill_zuozhu05', p.x, p.y, aimAngle, 0.88, false, false, '10000093', undefined, owner, 1, undefined, true);
      this.spawnSpriteEffect('buff_speed', p.x, p.y, 0, 0.72, true, false, '10000093', undefined, owner);
      this.spawnBurst(p.x, p.y, 16, '#38bdf8', 65, 220, 3.2, true);
      this.spawnFloatingText(p.x, p.y - 34, 'LÔI ĐỘN · CHIDORI!', '#38bdf8', 1.08);
      this.playSpatialClip(getTankCatalog('sasuke')?.sounds.q, p.isBot ? 0.55 : 0.85, p);
      this.sfx.playSasukeChidori((p.isBot ? 0.55 : 0.88) * this.getActorSkillAudioScale(p));
    }
  }

  private fireApocBasicBullet(p: Player, angle: number, power: number): void {
    const cat = getTankCatalog('apocalypse')!;
    const bb = cat.basicBullet;
    const dmg = Math.round(power * 1.5);
    const launchX = p.x + Math.cos(angle) * 20;
    const launchY = p.y + Math.sin(angle) * 20;
    this.spawnBurst(launchX, launchY, 5, '#e58253', 35, 130, 2.4, true);
    this.pushPlayerProjectile({
      id: this.nextId++,
      x: launchX,
      y: launchY,
      startX: p.x,
      startY: p.y,
      vx: Math.cos(angle) * 900,
      vy: Math.sin(angle) * 900,
      speed: 900,
      radius: 9,
      damage: dmg,
      isBasicAttack: true,
      maxRange: 210,
      fromPlayer: !p.isBot,
      life: 210 / 900,
      maxLife: 210 / 900,
      color: '#e58253',
      coreColor: '#fff7ed',
      tankId: '10000072',
      bulletUrl: bb.url,
      bulletCols: bb.frameCount,
      bulletFrameWidth: bb.frameWidth,
      bulletFrameHeight: bb.frameHeight,
      bulletFps: bb.fps,
      bulletRenderWidth: bb.renderWidth * 0.82,
      bulletRenderHeight: bb.renderHeight * 0.82,
      impactAnim: 'tianqi03_blow',
      impactAnimScale: 0.44,
      isSpherical: true,
      elapsed: 0,
    });
    this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.28 : 0.42, p);
  }

  private tryActorCastQ(p: Player, aimX: number, aimY: number): boolean {
    if (!p.isBot && !this.isPlayerSkillUnlocked('q')) return false;
    if (p.stunTimer > 0 || p.silenceTimer > 0 || p.windupTimer > 0 || p.forcedMotion) {
      return false;
    }
    const isKakashiBorrowedCast = p.heroId === 'kakashi' && p.kakashiBorrowedHeroId !== null;
    if (p.qCd > 0 && !isKakashiBorrowedCast) {
      return false;
    }
    if (p.heroId === 'zoro' && p.rootTimer > 0) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
      return false;
    }
    if (p.heroId === 'sasuke' && p.rootTimer > 0) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
      return false;
    }
    const cost = getRpgEffectiveSkillCost(p, 'q');
    if (p.mana < cost) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
      return false;
    }

    const owner = this.getActorOwnerKey(p);
    const fromPlayer = !p.isBot;
    const power = p.heroId === 'kakashi' ? getKakashiEffectivePower(p) : getPlayerPower(p);

    switch (p.heroId) {
      case 'zoro': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.facingAngle = Math.atan2(aimY - p.y, aimX - p.x);
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.windupTimer = 0.05;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'apocalypse': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.facingAngle = Math.atan2(aimY - p.y, aimX - p.x);
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'kurumi': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        const qAng = Math.atan2(aimY - p.y, aimX - p.x);
        const dirX = Math.cos(qAng);
        const dirY = Math.sin(qAng);
        p.facingAngle = qAng;
        p.attackTimer = 0.2;
        this.triggerTankSpriteAttack(p);
        // Dash forward (~150 units, speed 960)
        const dashDist = 150;
        const dashDur = dashDist / 960;
        p.forcedMotion = {
          kind: 'kurumiDash',
          vx: dirX * 960,
          vy: dirY * 960,
          remaining: dashDur,
          power,
          hitIds: new Set<number>(),
        };
        // Consume combo at 2 stacks for 3rd empowered crit beam (370220)
        if (p.kurumiComboCount >= 2) {
          p.kurumiEmpoweredBeam = 2;
          p.kurumiComboCount = 0;
          p.kurumiComboTimer = 0;
        } else {
          p.kurumiEmpoweredBeam = 1;
        }
        p.kurumiEmpoweredTimer = 6.0;
        p.attackCooldown = 0; // reset basic attack immediately
        p.speedBoostTimer = Math.max(p.speedBoostTimer, 2.0);
        p.speedBoostPct = Math.max(p.speedBoostPct, 0.35);
        // Active clones also fire empowered beam (370211)
        for (const clone of this.kurumiClones) {
          if (clone.owner === owner && clone.hp > 0 && clone.life > 0 && clone.spawnDelay <= 0) {
            this.fireKurumiBeam(clone.x, clone.y, qAng, clone.damage * 2.25, p, owner, false, true);
          }
        }
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: qAng,
          alpha: 0.65,
          tint: '#f43f5e',
        });
        this.spawnSpriteEffect('buff_kuangsane2', p.x, p.y, 0, 0.9, true, false, '10000095', 'kurumi_q_buff', owner, 1.0, undefined, false, undefined, 1.2);
        this.spawnBurst(p.x, p.y, 14, '#f43f5e', 65, 220, 3.2, true);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.16);
        return true;
      }
      case 'thanhgiong': {
        const cat = getTankCatalog('thanhgiong');
        const qb = cat?.skillBullets.q;
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        const qAng = Math.atan2(aimY - p.y, aimX - p.x);
        const dirX = Math.cos(qAng);
        const dirY = Math.sin(qAng);
        p.facingAngle = qAng;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        // 5-arrow fan volley (-15°, -7.5°, 0°, +7.5°, +15°), shared cap 225% power
        const pelletBudget = new Map<number, number>();
        const pelletCap = Math.round(power * 2.25);
        const pelletDmg = Math.round(power * 1.5);
        for (const deg of [-15, -7.5, 0, 7.5, 15]) {
          const dir = qAng + (deg * Math.PI) / 180;
          this.pushPlayerProjectile({
            id: this.nextId++,
            x: p.x + Math.cos(dir) * 18,
            y: p.y + Math.sin(dir) * 18,
            startX: p.x,
            startY: p.y,
            vx: Math.cos(dir) * 900,
            vy: Math.sin(dir) * 900,
            speed: 900,
            radius: 11,
            damage: pelletDmg,
            fromPlayer,
            isSkill: true,
            isThachQArrow: true,
            maxRange: 210,
            life: 210 / 900,
            maxLife: 210 / 900,
            color: '#f59e0b',
            coreColor: '#fef08a',
            slowDuration: 1.8,
            slowPct: 0.4,
            pelletBudget,
            pelletCap,
            tankId: p.tankId,
            bulletUrl: qb?.url,
            bulletCols: qb?.frameCount,
            bulletFrameWidth: qb?.frameWidth,
            bulletFrameHeight: qb?.frameHeight,
            bulletFps: qb?.fps,
            bulletRenderWidth: qb?.renderWidth,
            bulletRenderHeight: qb?.renderHeight,
            elapsed: 0,
          }, 0.06, deg === 0);
        }
        this.playSpatialClip(cat?.sounds.q, p.isBot ? 0.5 : 0.78, p);
        this.spawnSpriteEffect('skill_houyi03', p.x + dirX * 26, p.y + dirY * 26, qAng, 0.95, false, false, '10000063', undefined, owner, 1.2);
        this.spawnBurst(p.x + dirX * 24, p.y + dirY * 24, 16, '#fbbf24', 75, 250, 3.4, true);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
        return true;
      }
      case 'shadowblade': {
        if (!isKakashiBorrowedCast && p.qCharges <= 0) return false;
        if (!isKakashiBorrowedCast) {
          p.qCd = p.qMaxCd;
          p.qCharges = Math.max(0, p.qCharges - 1);
          if (p.qRechargeTimer <= 0) p.qRechargeTimer = p.qRechargeInterval;
        }
        p.facingAngle = Math.atan2(aimY - p.y, aimX - p.x);
        p.attackTimer = 0.16;
        p.windupTimer = 0.1;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'chopper': {
        const cat = getTankCatalog('chopper')!;
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        const healAmt = Math.round(power * 2.4);
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        p.speedBoostTimer = 3.0;
        p.speedBoostPct = 0.5;
        this.spawnSpriteEffect('fxstart_huifu', p.x, p.y, 0, 1.28, true, false, '10000029', undefined, owner, 0.8);
        this.spawnSpriteEffect('buff_speed', p.x, p.y, 0, 1.25, true, true, '10000029', 'speedBoost', owner);
        this.spawnFloatingText(p.x, p.y - 34, `+${healAmt} HP`, '#4ade80', 1.1);
        this.playSpatialClip(cat.sounds.q, 0.6, p);
        this.playActorVoice(p, 'skillQ', { priority: 2, cooldownMs: 300 });
        return true;
      }
      case 'panda': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.windupTimer = 0.1;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'thor': {
        if (p.qCharges <= 0) return false;
        let bestTarget: { id: number; x: number; y: number } | null = null;
        if (this.isMultiHeroMode()) {
          bestTarget = this.pickAimedHostileInRange(p, aimX, aimY, 210);
        } else if (this.isPvpCombat) {
          const opp = this.getOpponentFighter(p);
          if (opp && Math.hypot(opp.x - p.x, opp.y - p.y) <= 210 + opp.radius) {
            bestTarget = opp;
          }
        } else if (!p.isBot) {
          let bestDist = Infinity;
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) > 210 + en.radius) continue;
            const dAim = Math.hypot(en.x - aimX, en.y - aimY);
            if (dAim < bestDist) {
              bestDist = dAim;
              bestTarget = en;
            }
          }
        }
        if (!bestTarget) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Cần mục tiêu!', '#60a5fa', 0.9);
          return false;
        }
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.qCharges = Math.max(0, p.qCharges - 1);
        if (p.qRechargeTimer <= 0) p.qRechargeTimer = p.qRechargeInterval;

        const cat = getTankCatalog('thor')!;
        const sb = cat.skillBullets.q!;
        const ang = Math.atan2(bestTarget.y - p.y, bestTarget.x - p.x);
        p.facingAngle = ang;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        const qMuzzleX = p.x + Math.cos(ang) * 20;
        const qMuzzleY = p.y + Math.sin(ang) * 20;
        this.spawnThorElectricBurst(qMuzzleX, qMuzzleY, 'medium');
        this.pushPlayerProjectile({
          id: this.nextId++,
          x: qMuzzleX,
          y: qMuzzleY,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(ang) * 900,
          vy: Math.sin(ang) * 900,
          speed: 900,
          radius: 13,
          damage: Math.round(power * 1.93),
          powerSnapshot: power,
          fromPlayer,
          life: 1.5,
          maxLife: 1.5,
          color: '#38bdf8',
          coreColor: '#ffffff',
          homingTargetId: bestTarget.id,
          appliesThorPassive: true,
          chainCount: 1,
          chainMax: 5,
          hitIds: new Set<number>(),
          ownerActorId: p.id,
          throughWalls: true,
          tankId: '10000039',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 1.48,
          bulletRenderHeight: sb.renderHeight * 1.48,
          impactAnim: 'normal_bullet_blow02',
          impactAnimScale: 0.85,
          isSpherical: true,
          elapsed: 0,
        });
        this.playSpatialClip(cat.sounds.q, 0.62, p);
        return true;
      }
      case 'kakashi': {
        const cat = getTankCatalog('kakashi')!;
        if (p.kakashiBorrowedHeroId !== null) {
          const borrowedId = p.kakashiBorrowedHeroId;
          const executed = this.executeHeroESkill(p, borrowedId, aimX, aimY, power, true);
          if (!executed) return false;
          this.breakKakashiStealth(p);
          p.kakashiBorrowedHeroId = null;
          this.grantKakashiEmpower(p);
          this.emitHud(true);
          return true;
        }

        const copyTarget = findKakashiCopyTarget(
          p,
          this.mode,
          aimX,
          aimY,
          this.isMultiHeroMode()
            ? this.pickAimedHostileInRange(p, aimX, aimY, 212)
            : this.isPvpCombat
              ? this.getOpponentFighter(p)
              : null,
          !p.isBot ? this.enemies : []
        );

        if (!copyTarget) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Cần mục tiêu ở gần (tầm 212)!', '#fbbf24', 0.95);
          return false;
        }

        const copiedHero = copyTarget.heroId;
        const copyX = copyTarget.x;
        const copyY = copyTarget.y;
        this.breakKakashiStealth(p);

        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.kakashiBorrowedHeroId = copiedHero;
        p.facingAngle = Math.atan2(copyY - p.y, copyX - p.x);
        p.attackTimer = 0.2;
        this.triggerTankSpriteAttack(p);
        this.grantKakashiEmpower(p);
        this.spawnSpriteEffect('fxstart_xielunyan', p.x, p.y, 0, 0.86, true, false, '10000055', undefined, owner, 1.2, undefined, true);
        this.spawnSpriteEffect('fxstart_xielunyan', copyX, copyY, 0, 0.72, false, false, '10000055', undefined, owner, 1.25, undefined, true);
        this.spawnBurst(copyX, copyY, 14, '#ef4444', 45, 175, 3.2, true);
        this.spawnBurst(p.x, p.y, 12, '#38bdf8', 45, 165, 2.8, true);
        const copiedSpec = getHeroSpec(copiedHero);
        this.spawnFloatingText(p.x, p.y - 34, `SAO CHÉP: ${copiedSpec.skills.e.shortName}!`, '#ef4444', 1.08);
        this.playSpatialClip(cat.sounds.q, p.isBot ? 0.45 : 0.68, p);
        this.emitHud(true);
        return true;
      }
      case 'doraemon': {
        endDoraemonFlight(p);
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
        const barrierAngle = getDoraemonTrapLineAngle(aimAngle);
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        const bounds = this.getActiveWorldBounds();
        const dist = Math.min(210, Math.hypot(aimX - p.x, aimY - p.y));
        const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
        const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
        this.pushZone({
          id: this.nextId++,
          kind: 'doraemonTrap',
          owner,
          x: tx,
          y: ty,
          facingAngle: barrierAngle,
          radius: 84,
          delay: 0.5,
          life: 3.0,
          maxLife: 3.0,
          detonated: false,
          damage: Math.max(2, Math.round(power * 0.5)),
          power,
          tickTimer: 0.25,
          ticksLeft: 12,
        });
        const cosA = Math.cos(barrierAngle);
        const sinA = Math.sin(barrierAngle);
        for (let k = -4; k <= 4; k++) {
          const offset = k * 18;
          this.spawnBurst(tx + cosA * offset, ty + sinA * offset, 2, '#38bdf8', 25, 95, 2.4, true);
        }
        this.playSpatialClip(getTankCatalog('doraemon')?.sounds.q, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playDoraemonTrap((p.isBot ? 0.55 : 0.82) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'luffy': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        const endX = p.x + dirX * 212;
        const endY = p.y + dirY * 212;
        const dmg = Math.max(1, Math.round(power * 1.24));
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        this.spawnSpriteEffect('fxstart_xiangpijuquan', p.x + dirX * 90, p.y + dirY * 90, aimAngle, 0.92, false, false, '10000046', undefined, owner, 0.52, undefined, true);
        this.spawnSpriteEffect('normal_bullet_blow', p.x + dirX * 165, p.y + dirY * 165, aimAngle, 0.92, false, false, '10000046', undefined, owner, 0.85, undefined, true);
        for (let step = 45; step <= 205; step += 45) {
          this.spawnBurst(p.x + dirX * step, p.y + dirY * step, 6, '#f97316', 50, 170, 3.0, true);
        }
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            const along = (opp.x - p.x) * dirX + (opp.y - p.y) * dirY;
            if (along >= -opp.radius && isPointInStrip(opp.x, opp.y, p.x, p.y, endX, endY, 212, 44 + opp.radius)) {
              const oldX = opp.x;
              const oldY = opp.y;
              const dest = this.computeWorldSafeMoveDest(opp.x, opp.y, dirX, dirY, 140, opp.radius);
              const moved = Math.hypot(dest.x - oldX, dest.y - oldY);
              opp.x = dest.x;
              opp.y = dest.y;
              this.spawnSpriteEffect('normal_bullet_blow', opp.x, opp.y, aimAngle, 0.92, false, false, '10000046', undefined, owner, 1, undefined, true);
              const wallSlam = moved < 115;
              const bonus = wallSlam ? computeLuffyPushCollisionDamage(opp.maxHp) : 0;
              if (wallSlam) {
                this.spawnBurst(opp.x, opp.y, 16, '#facc15', 60, 220, 3.4, true);
                this.spawnFloatingText(opp.x, opp.y - 36, 'VA TƯỜNG! CHOÁNG!', '#facc15', 1.1);
              }
              this.damageFighter(opp, p, dmg + bonus, p.x, p.y, {
                knockback: 90,
                isCrit: wallSlam,
                isSkill: true,
                stunDuration: wallSlam ? 1.0 : 0,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const along = (en.x - p.x) * dirX + (en.y - p.y) * dirY;
            if (along >= -en.radius && isPointInStrip(en.x, en.y, p.x, p.y, endX, endY, 212, 44 + en.radius)) {
              en.luffyPushVx = dirX * 960;
              en.luffyPushVy = dirY * 960;
              en.luffyPushRemaining = 140 / 960;
              this.spawnSpriteEffect('normal_bullet_blow', en.x, en.y, aimAngle, 0.92, false, false, '10000046', undefined, owner, 1, undefined, true);
              this.damageEnemy(en, dmg, aimAngle, 90, false, true);
            }
          }
        }
        this.playSpatialClip(getTankCatalog('luffy')?.sounds.q, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playLuffyPunch((p.isBot ? 0.6 : 0.95) * this.getActorSkillAudioScale(p));
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
        return true;
      }
      case 'sasuke': {
        this.handleSasukeOffensiveAction(p);
        const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          212,
          p.radius
        );
        if (Math.hypot(dest.x - p.x, dest.y - p.y) < 10) return false;
        p.mana -= cost;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.windupTimer = 0.1;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        this.spawnSpriteEffect('buff_zuozhu04', p.x, p.y, 0, 0.58, false, false, '10000093', undefined, owner, 1.5);
        this.spawnBurst(p.x, p.y, 10, '#38bdf8', 40, 150, 2.8, true);
        return true;
      }
      case 'naruto':
      default: {
        const cat = getTankCatalog('naruto')!;
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.narutoShots = 0;
        p.narutoQBuffTimer = 0;
        p.attackTimer = 0.2;
        this.triggerTankSpriteAttack(p);

        const isSameCasterClone = (c: NarutoCloneState) =>
          this.isMultiHeroMode() ? c.ownerActorId === p.id : c.owner === owner;
        for (const oldClone of this.narutoClones) {
          if (isSameCasterClone(oldClone)) {
            this.spawnNarutoWhiteSmoke(oldClone.x, oldClone.y);
          }
        }
        const removedCloneIds = new Set(
          this.narutoClones.filter(isSameCasterClone).map((c) => c.id)
        );
        if (removedCloneIds.size > 0) {
          this.narutoClones = this.narutoClones.filter((c) => !isSameCasterClone(c));
          this.spriteEffects = this.spriteEffects.filter(
            (fx) => fx.attachCloneId === undefined || !removedCloneIds.has(fx.attachCloneId)
          );
        }

        // Sun MLBB mechanism: clone spawns right at Naruto's cast position in white ninja smoke,
        // while Naruto agilely steps slightly forward along aim direction
        const originX = p.x;
        const originY = p.y;
        const castAngle = Math.atan2(aimY - p.y, aimX - p.x);
        p.facingAngle = castAngle;
        const stepDest = this.computeWorldSafeMoveDest(
          originX,
          originY,
          Math.cos(castAngle),
          Math.sin(castAngle),
          36,
          p.radius
        );
        p.x = stepDest.x;
        p.y = stepDest.y;
        this.resolveEntityWorld(p, p.radius);

        const clone = createNarutoCloneState(
          this.nextId++,
          owner,
          p,
          originX,
          originY,
          NARUTO_CLONE_DURATION_SEC
        );
        clone.ownerActorId = p.id;
        clone.facingAngle = castAngle;
        this.narutoClones.push(clone);

        this.spawnNarutoWhiteSmoke(clone.x, clone.y);
        this.spawnNarutoWhiteSmoke(p.x, p.y, 0.75);
        this.spawnFloatingText(clone.x, clone.y - 34, 'ẢNH PHÂN THÂN!', '#f8fafc', 1.05);
        this.playSpatialClip(cat.sounds.q, p.isBot ? 0.45 : 0.68, p);
        this.emitHud(true);
        return true;
      }
    }
  }

  private tryActorCastE(p: Player, aimX: number, aimY: number): boolean {
    if (!p.isBot && !this.isPlayerSkillUnlocked('e')) return false;
    const isThachCleanse = p.heroId === 'thanhgiong';
    if ((!isThachCleanse && (p.stunTimer > 0 || p.silenceTimer > 0)) || p.windupTimer > 0 || p.forcedMotion) {
      return false;
    }
    if (
      (p.heroId === 'panda' ||
        p.heroId === 'kakashi' ||
        p.heroId === 'naruto' ||
        p.heroId === 'luffy' ||
        p.heroId === 'sasuke') &&
      p.rootTimer > 0
    ) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
      return false;
    }
    const owner = this.getActorOwnerKey(p);
    const power = p.heroId === 'kakashi' ? getKakashiEffectivePower(p) : getPlayerPower(p);
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    if (p.heroId === 'sasuke' && p.sasukeCounterMarkTimer > 0) {
      const markedId = p.sasukeCounterTargetId;
      p.sasukeStealthTimer = 0;
      p.sasukeCounterMarkTimer = 0;
      p.sasukeCounterTargetId = 0;
      p.eCd = p.eMaxCd;
      const startX = p.x;
      const startY = p.y;

      let markedPos: { x: number; y: number } | null = null;
      if (this.isPvpCombat || this.isMultiHeroMode()) {
        const hostiles = this.getHostileFighters(p);
        const opp =
          (markedId !== 0 ? hostiles.find((h) => h.id === markedId && Math.hypot(h.x - startX, h.y - startY) <= 212) : undefined) ??
          hostiles.find((h) => Math.hypot(h.x - startX, h.y - startY) <= 212);
        if (opp) {
          markedPos = { x: opp.x, y: opp.y };
        }
      } else if (!p.isBot) {
        const directTarget = this.enemies.find(
          (en) => en.aiState !== 'ko' && en.id === markedId && Math.hypot(en.x - startX, en.y - startY) <= 212
        );
        let fallbackTarget = directTarget;
        if (!fallbackTarget) {
          let bestDist = 212;
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - startX, en.y - startY);
            if (d <= bestDist) {
              bestDist = d;
              fallbackTarget = en;
            }
          }
        }
        if (fallbackTarget) {
          markedPos = { x: fallbackTarget.x, y: fallbackTarget.y };
        }
      }

      let desiredX = aimX;
      let desiredY = aimY;
      const maxBlink = 212;
      if (markedPos) {
        const toTargetX = markedPos.x - startX;
        const toTargetY = markedPos.y - startY;
        const toTargetLen = Math.hypot(toTargetX, toTargetY);
        const dirX = toTargetLen > 1 ? toTargetX / toTargetLen : Math.cos(aimAngle);
        const dirY = toTargetLen > 1 ? toTargetY / toTargetLen : Math.sin(aimAngle);
        desiredX = markedPos.x + dirX * 72;
        desiredY = markedPos.y + dirY * 72;
      }

      const dest = this.computeWorldBlinkDest(startX, startY, desiredX, desiredY, maxBlink, p.radius);
      const blinkAng = markedPos
        ? Math.atan2(markedPos.y - dest.y, markedPos.x - dest.x)
        : Math.hypot(dest.x - startX, dest.y - startY) > 1
          ? Math.atan2(dest.y - startY, dest.x - startX)
          : aimAngle;
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        this.afterImages.push({
          x: lerp(startX, dest.x, t),
          y: lerp(startY, dest.y, t),
          facingAngle: blinkAng,
          alpha: 0.68,
          tint: '#c084fc',
        });
      }
      p.x = dest.x;
      p.y = dest.y;
      p.facingAngle = blinkAng;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      p.iframeTimer = Math.max(p.iframeTimer, 0.2);
      grantSasukeWards(p, 3, 3.0);
      p.speedBoostPct = Math.max(p.speedBoostPct, 0.5);
      p.speedBoostTimer = Math.max(p.speedBoostTimer, 3.0);
      p.mana = Math.min(p.maxMana, p.mana + 30);

      const slashDmg = Math.max(1, Math.round(power * 2.0));
      const susanooForm = p.sasukeSusanooTimer > 0;
      this.spawnSpriteEffect('skill_zuozhu01', dest.x, dest.y, blinkAng, 0.98, false, false, '10000093', undefined, owner, 1, undefined, true);
      this.spawnSpriteEffect('skill_zuozhu05', dest.x, dest.y, blinkAng, 1.0, false, false, '10000093', undefined, owner, 1, undefined, true);
      this.spawnSpriteEffect('buff_speed', dest.x, dest.y, 0, 0.85, false, false, '10000093', undefined, owner);
      this.spawnBurst(dest.x, dest.y, 22, '#c084fc', 65, 240, 3.8, true);
      this.spawnFloatingText(dest.x, dest.y - 36, 'THUẤN THÂN TRẢM! +30 MP', '#c084fc', 1.12);
      this.playSpatialClip(getTankCatalog('sasuke')?.sounds.e, p.isBot ? 0.42 : 0.68, p);
      this.sfx.playSasukeChidori((p.isBot ? 0.56 : 0.9) * this.getActorSkillAudioScale(p));

      if (this.isPvpCombat || this.isMultiHeroMode()) {
        for (const opp of this.getHostileFighters(p)) {
          if (Math.hypot(opp.x - dest.x, opp.y - dest.y) <= 144 + opp.radius) {
            this.spawnSpriteEffect('buff_zuozhu03', opp.x, opp.y, 0, 0.72, false, false, '10000093', undefined, owner);
            this.damageFighter(opp, p, slashDmg, dest.x, dest.y, {
              knockback: 110,
              isCrit: true,
              isSkill: true,
              stunDuration: 1.0,
              appliesAmaterasu: true,
              amaterasuForm: susanooForm,
            });
          }
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (Math.hypot(en.x - dest.x, en.y - dest.y) <= 144 + en.radius) {
            en.stunTimer = Math.max(en.stunTimer, 1.0);
            this.spawnSpriteEffect('buff_zuozhu03', en.x, en.y, 0, 0.72, false, false, '10000093', undefined, owner);
            this.damageEnemy(en, slashDmg, Math.atan2(en.y - dest.y, en.x - dest.x), 110, true, true, {
              appliesAmaterasu: true,
              amaterasuForm: susanooForm,
              amaterasuPower: power,
            });
          }
        }
      }
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
      return true;
    }

    if (p.eCd > 0) {
      return false;
    }
    const cost = getRpgEffectiveSkillCost(p, 'e');
    if (p.mana < cost) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
      return false;
    }

    if (p.heroId === 'apocalypse') {
      p.mana -= cost;
      p.eCd = p.eMaxCd;
      p.facingAngle = aimAngle;
      p.attackTimer = 0.24;
      p.windupTimer = 0.1;
      p.windupSlot = 'e';
      p.windupAimX = aimX;
      p.windupAimY = aimY;
      return true;
    }

    return this.executeHeroESkill(p, p.heroId, aimX, aimY, power, false, cost);
  }

  private executeHeroESkill(
    p: Player,
    sourceHeroId: HeroId,
    aimX: number,
    aimY: number,
    power: number,
    isKakashiBorrowed: boolean,
    manaCost = 0
  ): boolean {
    const owner = this.getActorOwnerKey(p);
    const fromPlayer = !p.isBot;
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    switch (sourceHeroId) {
      case 'zoro': {
        if (!isKakashiBorrowed && p.eCharges <= 0) return false;
        const cat = getTankCatalog('zoro')!;
        const skin = ZORO_SKINS[p.zoroSkin];
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
          p.eCharges = Math.max(0, p.eCharges - 1);
          if (p.eRechargeTimer <= 0) p.eRechargeTimer = p.eRechargeInterval;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);

        this.pushPlayerProjectile({
          id: this.nextId++,
          x: p.x + Math.cos(aimAngle) * 24,
          y: p.y + Math.sin(aimAngle) * 24,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(aimAngle) * 800,
          vy: Math.sin(aimAngle) * 800,
          speed: 800,
          radius: 68,
          damage: Math.round(power * 3.22),
          fromPlayer,
          pierce: true,
          hitIds: new Set(),
          life: 212 / 800,
          maxLife: 212 / 800,
          color: skin.accentColor,
          coreColor: '#ffffff',
          slowDuration: 2.0,
          slowPct: 0.5,
          isSkill: true,
          appliesOniMark: !isKakashiBorrowed,
          trueDmgMissingPct: isKakashiBorrowed ? 0 : 0.05,
          throughWalls: true,
          zoroSkin: p.zoroSkin,
          tankId: '10000077',
          elapsed: 0,
        });

        this.spawnSpriteEffect(
          'skill_suolong03',
          p.x + Math.cos(aimAngle) * 16,
          p.y + Math.sin(aimAngle) * 16,
          aimAngle,
          1.34,
          false,
          false,
          '10000077',
          undefined,
          owner,
          1,
          undefined,
          false
        );
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        if (!isKakashiBorrowed) {
          this.playActorVoice(p, 'skillE', { priority: 2, cooldownMs: 250 });
        }
        return true;
      }
      case 'apocalypse': {
        const cat = getTankCatalog('apocalypse')!;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            if (isPointInCone(opp.x, opp.y, p.x, p.y, aimX, aimY, 210 + opp.radius, 30)) {
              const px = opp.x - p.x;
              const py = opp.y - p.y;
              const dist = Math.max(1, Math.hypot(px, py));
              const dest = this.computeWorldSafeMoveDest(opp.x, opp.y, px / dist, py / dist, 120, opp.radius);
              opp.x = dest.x;
              opp.y = dest.y;
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (isPointInCone(en.x, en.y, p.x, p.y, aimX, aimY, 210 + en.radius, 30)) {
              const px = en.x - p.x;
              const py = en.y - p.y;
              const dist = Math.max(1, Math.hypot(px, py));
              const dest = this.computeWorldSafeMoveDest(en.x, en.y, px / dist, py / dist, 120, en.radius);
              en.x = dest.x;
              en.y = dest.y;
            }
          }
        }
        const sb = cat.skillBullets.e!;
        const pelletBudget = new Map<number, number>();
        const pelletCap = Math.round(power * 2.5);
        const pelletDmg = Math.round(power * 1.6);
        for (const deg of [-15, -7.5, 0, 7.5, 15]) {
          const dir = aimAngle + (deg * Math.PI) / 180;
          this.pushPlayerProjectile({
            id: this.nextId++,
            x: p.x + Math.cos(dir) * 18,
            y: p.y + Math.sin(dir) * 18,
            startX: p.x,
            startY: p.y,
            vx: Math.cos(dir) * 857,
            vy: Math.sin(dir) * 857,
            speed: 857,
            radius: 11,
            damage: pelletDmg,
            fromPlayer,
            isSkill: true,
            maxRange: 210,
            life: 210 / 857,
            maxLife: 210 / 857,
            color: '#fbbf24',
            coreColor: '#ffffff',
            slowDuration: 2.0,
            slowPct: 0.5,
            throughWalls: true,
            pelletBudget,
            pelletCap,
            tankId: '10000072',
            bulletUrl: sb.url,
            bulletCols: sb.frameCount,
            bulletFrameWidth: sb.frameWidth,
            bulletFrameHeight: sb.frameHeight,
            bulletFps: sb.fps,
            bulletRenderWidth: sb.renderWidth * 0.8,
            bulletRenderHeight: sb.renderHeight * 0.8,
            impactAnim: 'tianqi02_blow',
            impactAnimScale: 0.56,
            elapsed: 0,
          }, 0.08, deg === 0);
        }
        this.spawnSpriteEffect('skill_tianqi02', p.x, p.y, aimAngle, 0.72, false, false, '10000072', undefined, owner, 1.05);
        this.spawnSpriteEffect('skill_tianqi03', p.x + dirX * 26, p.y + dirY * 26, aimAngle, 0.64, false, false, '10000072', undefined, owner, 1.1);
        for (const deg of [-15, 0, 15]) {
          const coneAng = aimAngle + (deg * Math.PI) / 180;
          this.spawnSpriteEffect(
            'tianqi02_blow',
            p.x + Math.cos(coneAng) * 85,
            p.y + Math.sin(coneAng) * 85,
            coneAng,
            0.54,
            false,
            false,
            '10000072',
            undefined,
            owner,
            1.15
          );
        }
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 16, '#fbbf24', 80, 260, 3.6, true);
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 12, '#38bdf8', 70, 230, 3.2, true);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.32);
        return true;
      }
      case 'kurumi': {
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        const bounds = this.getActiveWorldBounds();
        const targetDist = Math.min(210, Math.hypot(aimX - p.x, aimY - p.y));
        const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 36, bounds.maxX - 36);
        const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 36, bounds.maxY - 36);
        p.facingAngle = aimAngle;
        p.attackTimer = 0.22;
        this.triggerTankSpriteAttack(p);
        this.spawnKurumiClone(p, owner, tx, ty, power);
        this.spawnSpriteEffect('si_kuangsank', tx, ty, 0, 1.05, false, false, '10000095', undefined, owner, 1.15);
        this.spawnSpriteEffect('buff_kuangsane', tx, ty, 0, 1.15, false, false, '10000095', undefined, owner, 1.0, undefined, false, undefined, 1.3);
        this.spawnBurst(tx, ty, 18, '#c084fc', 60, 210, 3.2, true);
        this.spawnFloatingText(tx, ty - 28, 'PHÂN THÂN!', '#c084fc', 0.95);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.22);
        return true;
      }
      case 'thanhgiong': {
        const cat = getTankCatalog('thanhgiong');
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        // Tactical Roll: cleanse ALL hard CC & slow, immediately reset Q CD
        p.stunTimer = 0;
        p.rootTimer = 0;
        p.silenceTimer = 0;
        p.slowTimer = 0;
        p.slowPct = 0;
        p.qCd = 0;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        p.facingAngle = aimAngle;
        p.attackTimer = 0.2;
        this.triggerTankSpriteAttack(p);
        const rollDist = 264;
        const rollSpeed = 720;
        p.forcedMotion = {
          kind: 'thachRoll',
          vx: dirX * rollSpeed,
          vy: dirY * rollSpeed,
          remaining: rollDist / rollSpeed,
          power,
          hitIds: new Set<number>(),
        };
        p.speedBoostTimer = Math.max(p.speedBoostTimer, 2.0);
        p.speedBoostPct = Math.max(p.speedBoostPct, 0.35);
        this.playSpatialClip(cat?.sounds.e, p.isBot ? 0.5 : 0.78, p);
        this.spawnSpriteEffect('buff_houyi011', p.x, p.y, aimAngle, 0.95, true, false, '10000063', 'thach_e_roll', owner, 1.2, undefined, false, undefined, 0.5);
        this.spawnBurst(p.x, p.y, 16, '#fbbf24', 65, 220, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 32, 'GIẢI KHỐNG · HỒI Q!', '#fbbf24', 0.95);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.2);
        return true;
      }
      case 'shadowblade': {
        if (!isKakashiBorrowed) {
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.22;
        const eDmg = Math.round(power * 1.5);
        // Match visual skill_yingren_r01 circle (content 332px * 1.98 * 0.45 / 2 ≈ 148px)
        const radius = 148;
        let hitAny = false;
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            if (Math.hypot(opp.x - p.x, opp.y - p.y) <= radius + opp.radius * 0.35) {
              const landed = this.damageFighter(opp, p, eDmg, p.x, p.y, { isSkill: true });
              if (!landed) continue;
              hitAny = true;
              this.shadowAssistTimers.set(opp.id, 5.0);
              this.spawnSpriteEffect('buff_yingren_r03', opp.x, opp.y, 0, 0.9, false, true, '10000108', undefined, owner, 1.0, undefined, false, undefined, 3.0);
              this.shadowLinks.push({
                id: this.nextId++,
                owner,
                ownerActorId: p.id,
                targetId: opp.id,
                targetIsFighter: true,
                power,
                life: 3.0,
                tickTimer: 1.0,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= radius + en.radius * 0.35) {
              const prevHp = en.hp;
              const wasAlive = !en.deathHandled;
              this.damageEnemy(en, eDmg, Math.atan2(en.y - p.y, en.x - p.x), 20, false, true);
              if (wasAlive && en.hp >= prevHp && !en.deathHandled) continue;
              hitAny = true;
              this.shadowAssistTimers.set(en.id, 5.0);
              if (!en.deathHandled && en.hp > 0) {
                this.spawnSpriteEffect('buff_yingren_r03', en.x, en.y, 0, 0.9, false, true, '10000108', undefined, owner, 1.0, undefined, false, undefined, 3.0);
                this.shadowLinks.push({
                  id: this.nextId++,
                  owner,
                  ownerActorId: p.id,
                  targetId: en.id,
                  targetIsFighter: false,
                  power,
                  life: 3.0,
                  tickTimer: 1.0,
                });
              }
            }
          }
        }
        if (hitAny) {
          p.shadowBasicBlockTimer = Math.max(p.shadowBasicBlockTimer, 1.5);
          this.playSpatialClip(getTankCatalog('shadowblade')?.sounds.eBuff, p.isBot ? 0.45 : 0.72, p);
          this.spawnSpriteEffect('buff_yingren_r01', p.x, p.y, 0, 0.45, true, false, '10000108', 'shadow_e_shield', owner, 1.0, undefined, false, undefined, 1.5);
          this.spawnFloatingText(p.x, p.y - 34, 'ẢNH LIÊN · CHẶN ĐÒN!', '#a78bfa', 0.95);
        }
        this.playSpatialClip(getTankCatalog('shadowblade')?.sounds.e, p.isBot ? 0.5 : 0.8, p);
        this.spawnSpriteEffect('skill_yingren_r01', p.x, p.y, 0, 1.98, false, false, '10000108', undefined, owner, 1.1);
        this.spawnBurst(p.x, p.y, 22, '#7c3aed', 70, 240, 3.4, true);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
        return true;
      }
      case 'chopper': {
        if (!isKakashiBorrowed && p.eCharges <= 0) return false;
        this.triggerTankSpriteAttack(p);
        const cat = getTankCatalog('chopper')!;
        const sb = cat.skillBullets.e!;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
          p.eCharges = Math.max(0, p.eCharges - 1);
          if (p.eRechargeTimer <= 0) p.eRechargeTimer = p.eRechargeInterval;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;

        const projId = this.nextId++;
        this.pushPlayerProjectile({
          id: projId,
          x: p.x + dirX * 44,
          y: p.y + dirY * 44,
          startX: p.x,
          startY: p.y,
          vx: dirX * 480,
          vy: dirY * 480,
          speed: 480,
          radius: 76,
          damage: Math.round(power * 2.26),
          fromPlayer,
          pierce: true,
          hitIds: new Set(),
          life: 210 / 480,
          maxLife: 210 / 480,
          color: '#34d399',
          coreColor: '#ffffff',
          slowDuration: 2.0,
          slowPct: 0.4,
          knockbackDist: 140,
          stopOnWalls: true,
          isSkill: true,
          isSpherical: true,
          tankId: '10000029',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: 196,
          bulletRenderHeight: 196,
          impactAnim: 'skill_xiaolimao01',
          impactAnimScale: 1.08,
          elapsed: 0,
        });
        this.spawnSpriteEffect(
          'buff_xiaolimao01',
          p.x + dirX * 44,
          p.y + dirY * 44,
          0,
          1.42,
          false,
          true,
          '10000029',
          undefined,
          owner,
          1.25,
          projId
        );
        this.spawnSpriteEffect(
          'skill_xiaolimao01',
          p.x + dirX * 52,
          p.y + dirY * 52,
          aimAngle,
          1.15,
          false,
          false,
          '10000029',
          undefined,
          owner,
          0.75,
          undefined,
          true
        );
        this.spawnSpriteEffect(
          'slow01',
          p.x + dirX * 44,
          p.y + dirY * 44,
          0,
          1.38,
          false,
          false,
          '10000029',
          undefined,
          owner,
          1.15
        );
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 14, '#f472b6', 60, 210, 3.6, true);
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 10, '#34d399', 50, 180, 3.2, true);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
        if (!isKakashiBorrowed) {
          this.playActorVoice(p, 'skillE', { priority: 2, cooldownMs: 250 });
        }
        return true;
      }
      case 'panda': {
        const cat = getTankCatalog('panda')!;
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          212,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (dist < 10) return false;
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.iframeTimer = Math.max(p.iframeTimer, dist / 720);
        p.forcedMotion = {
          vx: ((dest.x - p.x) / dist) * 720,
          vy: ((dest.y - p.y) / dist) * 720,
          remaining: dist / 720,
          kind: 'pandaRoll',
          power,
          hitIds: new Set(),
        };
        this.spawnSpriteEffect('buff_xiongmao03', p.x, p.y, 0, 0.96, true, true, '10000003', 'pandaRoll', owner, 1, undefined, true);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        return true;
      }
      case 'thor': {
        const bounds = this.getActiveWorldBounds();
        const dist = Math.min(210, Math.hypot(aimX - p.x, aimY - p.y));
        const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
        const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        this.spawnSpriteEffect('normal_bullet_blow02', p.x, p.y - 8, aimAngle, 0.85, false, false, '10000039', undefined, owner, 1.15);
        this.spawnSpriteEffect('slow01', tx, ty, 0, 1.15, false, false, '10000039', undefined, owner, 1.15);
        this.spawnThorElectricBurst(p.x, p.y - 8, 'medium');
        this.spawnThorElectricBurst(tx, ty, 'medium');
        this.pushZone({
          id: this.nextId++,
          kind: 'thorStrikeCue',
          owner,
          x: tx,
          y: ty,
          radius: 120,
          delay: 0.6,
          life: 0.55,
          maxLife: 0.55,
          detonated: false,
          damage: Math.round(power * 2.29),
          power,
          tickTimer: 0,
          ticksLeft: 0,
        });
        this.playSpatialClip(getTankCatalog('thor')?.sounds.e, p.isBot ? 0.24 : 0.38, p);
        this.sfx.playThorRCast((p.isBot ? 0.22 : 0.36) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'kakashi': {
        const cat = getTankCatalog('kakashi')!;
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          212,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (dist < 10) return false;
        this.breakKakashiStealth(p);
        const effPower = getKakashiEffectivePower(p);
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.iframeTimer = Math.max(p.iframeTimer, dist / 760);
        p.forcedMotion = {
          vx: ((dest.x - p.x) / dist) * 760,
          vy: ((dest.y - p.y) / dist) * 760,
          remaining: dist / 760,
          kind: 'kakashiDash',
          power: effPower,
          hitIds: new Set(),
        };
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'kakashiDash' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('buff_leiqie', p.x, p.y, aimAngle, 0.9, true, true, '10000055', 'kakashiDash', owner, 1.2, undefined, true);
        this.spawnSpriteEffect('buff_tishenshu', p.x, p.y, 0, 0.78, true, false, '10000055', undefined, owner, 1, undefined, true);
        this.grantKakashiEmpower(p);
        this.spawnBurst(p.x, p.y, 16, '#38bdf8', 65, 220, 3.4, true);
        this.spawnFloatingText(p.x, p.y - 34, 'LÔI THIẾT ĐAO!', '#38bdf8', 1.15);
        this.playSpatialClip(cat.sounds.e, p.isBot ? 0.45 : 0.72, p);
        return true;
      }
      case 'doraemon': {
        if (!isKakashiBorrowed) {
          endDoraemonFlight(p);
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        const dest = this.computeWorldBlinkDest(p.x, p.y, aimX, aimY, 210, p.radius);
        const flyDist = Math.hypot(dest.x - p.x, dest.y - p.y);
        const speed = 820;
        const flyLife = Math.max(0.08, flyDist / speed);
        const cat = getTankCatalog('doraemon')!;
        const sb = cat.skillBullets.e!;
        const dirX = flyDist > 1 ? (dest.x - p.x) / flyDist : Math.cos(aimAngle);
        const dirY = flyDist > 1 ? (dest.y - p.y) / flyDist : Math.sin(aimAngle);
        this.pushPlayerProjectile({
          id: this.nextId++,
          x: p.x + dirX * 18,
          y: p.y + dirY * 18,
          startX: p.x,
          startY: p.y,
          vx: dirX * speed,
          vy: dirY * speed,
          speed,
          radius: 18,
          damage: 0,
          powerSnapshot: power,
          fromPlayer,
          isSkill: true,
          life: flyLife,
          maxLife: flyLife,
          color: '#e879f9',
          coreColor: '#ffffff',
          throughWalls: true,
          passThroughUnits: true,
          targetX: dest.x,
          targetY: dest.y,
          isDoraemonPortalShot: true,
          tankId: '10000080',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 1.1,
          bulletRenderHeight: sb.renderHeight * 1.1,
          isSpherical: true,
          elapsed: 0,
        });
        this.spawnBurst(p.x + dirX * 18, p.y + dirY * 18, 12, '#e879f9', 45, 160, 3.0, true);
        this.playSpatialClip(cat.sounds.e, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playDoraemonPortal((p.isBot ? 0.5 : 0.78) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'luffy': {
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          212,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        if (dist >= 12) {
          p.iframeTimer = Math.max(p.iframeTimer, dist / 860);
          p.forcedMotion = {
            vx: ((dest.x - p.x) / dist) * 860,
            vy: ((dest.y - p.y) / dist) * 860,
            remaining: dist / 860,
            kind: 'luffyPush',
            power,
            hitIds: new Set(),
          };
        } else {
          p.forcedMotion = {
            vx: 0,
            vy: 0,
            remaining: 0.04,
            kind: 'luffyPush',
            power,
            hitIds: new Set(),
          };
        }
        this.spawnSpriteEffect('normal_bullet_blow', p.x, p.y, aimAngle, 0.95, false, false, '10000046', undefined, owner, 1, undefined, true);
        this.spawnSpriteEffect('fxstart_xiangpijuquan', p.x + Math.cos(aimAngle) * 76, p.y + Math.sin(aimAngle) * 76, aimAngle, 1.05, false, false, '10000046', undefined, owner, 0.65, undefined, true);
        this.spawnBurst(p.x, p.y, 16, '#facc15', 60, 210, 3.6, true);
        this.playSpatialClip(getTankCatalog('luffy')?.sounds.e, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playLuffyGiant((p.isBot ? 0.45 : 0.7) * this.getActorSkillAudioScale(p));
        this.emitHud(true);
        return true;
      }
      case 'sasuke': {
        if (!isKakashiBorrowed) {
          this.handleSasukeOffensiveAction(p);
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.sasukeCounterStanceTimer = 4.0;
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'sasukeCounter' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('buff_zuozhu01', p.x, p.y, 0, 0.94, true, true, '10000093', 'sasukeCounter', owner, 1, undefined, false, undefined, 4.0);
        this.spawnBurst(p.x, p.y, 16, '#c084fc', 50, 185, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 34, 'THUẤN THÂN THUẬT!', '#c084fc', 1.1);
        this.playSpatialClip(getTankCatalog('sasuke')?.sounds.e, p.isBot ? 0.55 : 0.85, p);
        this.sfx.playSasukeCounter((p.isBot ? 0.5 : 0.82) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'naruto':
      default: {
        const cat = getTankCatalog('naruto')!;
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          212,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (dist < 10) return false;
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.iframeTimer = Math.max(p.iframeTimer, dist / 960);
        p.forcedMotion = {
          vx: ((dest.x - p.x) / dist) * 960,
          vy: ((dest.y - p.y) / dist) * 960,
          remaining: dist / 960,
          kind: 'narutoDash',
          power,
          hitIds: new Set(),
        };
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'narutoDash' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect(
          'buff_xuanwo_r01',
          p.x,
          p.y,
          aimAngle,
          0.85,
          true,
          true,
          '10000044',
          'narutoDash',
          owner,
          1,
          undefined,
          true
        );
        this.playSpatialClip(cat.sounds.e, p.isBot ? 0.4 : 0.6, p);
        this.spawnBurst(p.x, p.y, 12, '#f97316', 55, 200, 3.2, true);
        for (const clone of this.narutoClones) {
          const belongs = this.isMultiHeroMode() ? clone.ownerActorId === p.id : clone.owner === owner;
          if (belongs && clone.hp > 0 && clone.life > 0) {
            this.triggerNarutoCloneE(clone, p, aimX, aimY, aimAngle, power);
          }
        }
        return true;
      }
    }
  }

  private tryActorCastR(p: Player, aimX: number, aimY: number): boolean {
    if (!p.isBot && !this.isPlayerSkillUnlocked('r')) return false;
    if (p.stunTimer > 0 || p.silenceTimer > 0 || p.windupTimer > 0 || p.forcedMotion) return false;
    const owner = this.getActorOwnerKey(p);
    const activeKamui =
      p.heroId === 'kakashi'
        ? this.zones.find((z) => z.kind === 'kakashiKamui' && z.owner === owner && !z.detonated && z.life > 0)
        : undefined;

    if (activeKamui) {
      // Allow manual recast to cancel Kamui without dealing expiry blast damage (must be open >= 0.2s)
      if (activeKamui.delay > 0 || activeKamui.maxLife - activeKamui.life < 0.2) {
        return false;
      }
      activeKamui.detonated = true;
      activeKamui.life = 0;
      this.zones = this.zones.filter((z) => z.id !== activeKamui.id);
      this.spriteEffects = this.spriteEffects.filter((fx) => fx.attachZoneId !== activeKamui.id);
      this.spawnBurst(activeKamui.x, activeKamui.y, 18, '#818cf8', 50, 190, 3.2, true);
      this.spawnFloatingText(p.x, p.y - 34, 'ĐÓNG KAMUI!', '#818cf8', 1.05);
      this.emitHud(true);
      return true;
    }

    const fromPlayer = !p.isBot;
    const cost = getRpgEffectiveSkillCost(p, 'r');
    const power = p.heroId === 'kakashi' ? getKakashiEffectivePower(p) : getPlayerPower(p);
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    if (p.heroId === 'zoro') {
      const cat = getTankCatalog('zoro')!;
      if (p.reflectCharges > 0) {
        p.reflectCharges = Math.max(0, p.reflectCharges - 1);
        if (p.reflectCharges === 0) p.reflectWindowTimer = 0;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        this.pushPlayerProjectile({
          id: this.nextId++,
          x: p.x + Math.cos(aimAngle) * 26,
          y: p.y + Math.sin(aimAngle) * 26,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(aimAngle) * 860,
          vy: Math.sin(aimAngle) * 860,
          speed: 860,
          radius: 72,
          damage: Math.round(power * 1.5),
          fromPlayer,
          pierce: true,
          hitIds: new Set(),
          life: 212 / 860,
          maxLife: 212 / 860,
          color: '#ffd166',
          coreColor: '#ffffff',
          appliesOniMark: true,
          throughWalls: true,
          zoroSkin: p.zoroSkin,
          tankId: '10000077',
          elapsed: 0,
        });

        this.spawnSpriteEffect(
          'skill_suolong05',
          p.x,
          p.y,
          0,
          1.16,
          false,
          false,
          '10000077',
          undefined,
          owner,
          1,
          undefined,
          false
        );
        this.playSpatialClip(cat.sounds.rProjectile, 0.68, p);
        this.playActorVoice(p, 'skillR', { priority: 2, variantIndex: 1 });
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
        return true;
      }
      if (p.rCd > 0) return false;
      if (p.mana < cost) {
        if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
        return false;
      }
      p.mana -= cost;
      p.rCd = p.rMaxCd;
      p.facingAngle = aimAngle;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      p.parryTimer = 2.0;
      this.spawnSpriteEffect(
        'skill_suolong04',
        p.x,
        p.y,
        0,
        1.06,
        true,
        true,
        '10000077',
        'zoroParry',
        owner,
        1,
        undefined,
        false
      );
      this.playSpatialClip(cat.sounds.r, 0.68, p);
      this.playActorVoice(p, 'skillR', { priority: 2, variantIndex: 0 });
      this.spawnFloatingText(p.x, p.y - 34, 'ĐỠ ĐÒN TAM ĐAO!', '#fbbf24', 1.1);
      return true;
    }

    if (p.rCd > 0) return false;
    if (p.mana < cost) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
      return false;
    }

    switch (p.heroId) {
      case 'apocalypse': {
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'r';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'kurumi': {
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.28;
        this.triggerTankSpriteAttack(p);
        p.windupTimer = 0.05;
        p.windupSlot = 'r';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'thanhgiong': {
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.28;
        this.triggerTankSpriteAttack(p);
        // Immediately heal 25% Max HP & enter 10s Xuyen Tam Tien (Cuong Bao Thu): +25% speed, +25% ATK, -25% dmg taken, piercing arrows
        const healAmt = Math.max(1, Math.round(p.maxHp * 0.25));
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        p.thachSpaceTimer = 10.0;
        p.speedBoostTimer = Math.max(p.speedBoostTimer, 10.0);
        p.speedBoostPct = Math.max(p.speedBoostPct, 0.25);
        p.damageReduction = Math.max(p.damageReduction, 0.25);
        p.damageReductionTimer = Math.max(p.damageReductionTimer, 10.0);
        this.playSpatialClip(getTankCatalog('thanhgiong')?.sounds.r, p.isBot ? 0.55 : 0.85, p);
        this.spawnSpriteEffect('buff_houyi03', p.x, p.y, 0, 1.35, true, true, '10000063', 'thach_r_aura', owner, 1.0, undefined, false, undefined, 10.0);
        this.spawnSpriteEffect('skill_houyi03', p.x, p.y, 0, 1.15, false, false, '10000063', undefined, owner, 1.0);
        this.spawnBurst(p.x, p.y, 24, '#fbbf24', 80, 270, 3.8, true);
        this.spawnFloatingText(p.x, p.y - 36, `+${healAmt} HP · XUYÊN TÂM 10s!`, '#fbbf24', 1.05);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
        return true;
      }
      case 'shadowblade': {
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.3;
        // 0.5s untargetable + damage-immune + CC-immune windup -> dash -> explosion + shadowField
        p.iframeTimer = Math.max(p.iframeTimer, 0.55);
        p.shadowUntargetableTimer = Math.max(p.shadowUntargetableTimer, 0.55);
        p.stunTimer = 0;
        p.rootTimer = 0;
        p.silenceTimer = 0;
        p.windupTimer = 0.5;
        p.windupSlot = 'r';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        this.playSpatialClip(getTankCatalog('shadowblade')?.sounds.r, p.isBot ? 0.55 : 0.85, p);
        const rWarnDist = Math.min(260, Math.hypot(aimX - p.x, aimY - p.y));
        const rWarnX = p.x + Math.cos(aimAngle) * rWarnDist;
        const rWarnY = p.y + Math.sin(aimAngle) * rWarnDist;
        this.spawnSpriteEffect('si_yingren_k01', rWarnX, rWarnY, 0, 2.3, false, false, '10000108', undefined, owner, 1.15, undefined, false, undefined, 0.85);
        this.spawnSpriteEffect('buff_yingren_k01', p.x, p.y, aimAngle, 0.9, true, false, '10000108', 'shadow_r_dash', owner, 1.0, undefined, false, undefined, 0.8);
        this.spawnBurst(p.x, p.y, 18, '#6366f1', 55, 200, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 34, 'HẮC ẢNH!', '#a78bfa', 1.05);
        return true;
      }
      case 'chopper': {
        if (p.chopperAura) return false;
        const cat = getTankCatalog('chopper')!;
        p.mana -= cost;
        p.rCd = 6.0;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.chopperAura = { remaining: 6.0, tickTimer: 0.5, power };
        p.damageReduction = Math.max(p.damageReduction, 0.5);
        p.damageReductionTimer = Math.max(p.damageReductionTimer, 6.0);
        p.speedBoostTimer = Math.max(p.speedBoostTimer, 6.0);
        p.speedBoostPct = Math.max(p.speedBoostPct, 0.5);
        this.pushZone({
          id: this.nextId++,
          kind: 'chopperAura',
          owner,
          x: p.x,
          y: p.y,
          radius: 210,
          delay: 0,
          life: 6.0,
          maxLife: 6.0,
          detonated: true,
          damage: 0,
          power,
          tickTimer: 0.5,
          ticksLeft: 0,
        });
        this.spawnSpriteEffect('skill_xiaolimao02', p.x, p.y, 0, 0.72, true, false, '10000029', undefined, owner);
        this.spawnSpriteEffect('buff_xiaolimao02', p.x, p.y, 0, 0.85, true, true, '10000029', 'chopperAura', owner);
        this.playSpatialClip(cat.sounds.r, 0.65, p);
        this.playActorVoice(p, 'skillR', { priority: 2, cooldownMs: 300 });
        return true;
      }
      case 'panda': {
        if (p.pandaAura) return false;
        let target: { id: number; x: number; y: number } | null = null;
        if (this.isMultiHeroMode()) {
          target = this.pickAimedHostileInRange(p, aimX, aimY, 212);
        } else if (this.isPvpCombat) {
          const opp = this.getOpponentFighter(p);
          if (opp && Math.hypot(opp.x - p.x, opp.y - p.y) <= 212 + opp.radius) {
            target = opp;
          }
        } else if (!p.isBot) {
          let bestDist = Infinity;
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) > 212 + en.radius) continue;
            const dAim = Math.hypot(en.x - aimX, en.y - aimY);
            if (dAim < bestDist) {
              bestDist = dAim;
              target = en;
            }
          }
        }
        if (!target) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Cần mục tiêu gần!', '#f59e0b', 0.9);
          return false;
        }
        p.mana -= cost;
        p.rCd = 5.1;
        p.facingAngle = Math.atan2(target.y - p.y, target.x - p.x);
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.windupTimer = 0.1;
        p.windupSlot = 'r';
        p.windupAimX = target.x;
        p.windupAimY = target.y;
        p.windupTargetId = target.id;
        return true;
      }
      case 'thor': {
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.windupTimer = 0.15;
        p.windupSlot = 'r';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'kakashi': {
        this.breakKakashiStealth(p);
        const cat = getTankCatalog('kakashi')!;
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        const kamuiZoneId = this.nextId++;
        this.spawnSpriteEffect('si_fuzhirenzhe_k01', p.x, p.y, 0, 1.05, false, false, '10000055', undefined, owner, 1, undefined, true);
        this.pushZone({
          id: kamuiZoneId,
          kind: 'kakashiKamui',
          owner,
          x: p.x,
          y: p.y,
          radius: 192,
          delay: 0.25,
          life: 3.0,
          maxLife: 3.0,
          detonated: false,
          damage: 0,
          power,
          tickTimer: 1.0,
          ticksLeft: 3,
        });
        this.grantKakashiEmpower(p);
        this.spawnBurst(p.x, p.y, 20, '#818cf8', 55, 220, 3.6, true);
        this.spawnFloatingText(p.x, p.y - 36, 'KHÔNG GIAN THẦN UY!', '#818cf8', 1.12);
        this.playSpatialClip(cat.sounds.r, p.isBot ? 0.5 : 0.82, p);
        return true;
      }
      case 'doraemon': {
        endDoraemonFlight(p);
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        const bounds = this.getActiveWorldBounds();
        const dist = Math.min(210, Math.max(40, Math.hypot(aimX - p.x, aimY - p.y)));
        const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
        const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
        const flyDist = Math.hypot(tx - p.x, ty - p.y);
        const speed = 760;
        const flyLife = Math.max(0.08, flyDist / speed);
        const cueId = this.nextId++;
        this.pushZone({
          id: cueId,
          kind: 'doraemonSpaceCue',
          owner,
          x: tx,
          y: ty,
          radius: 168,
          delay: 0,
          life: flyLife + 0.3,
          maxLife: flyLife + 0.3,
          detonated: false,
          damage: 0,
          power,
          tickTimer: 0,
          ticksLeft: 0,
        });
        const cat = getTankCatalog('doraemon')!;
        const sb = cat.skillBullets.r!;
        this.pushPlayerProjectile({
          id: this.nextId++,
          x: p.x + Math.cos(aimAngle) * 20,
          y: p.y + Math.sin(aimAngle) * 20,
          startX: p.x,
          startY: p.y,
          vx: ((tx - p.x) / Math.max(1, flyDist)) * speed,
          vy: ((ty - p.y) / Math.max(1, flyDist)) * speed,
          speed,
          radius: 22,
          damage: Math.round(power * 3.35),
          powerSnapshot: power,
          fromPlayer,
          life: flyLife,
          maxLife: flyLife,
          color: '#818cf8',
          coreColor: '#e0f2fe',
          isSkill: true,
          throughWalls: true,
          passThroughUnits: true,
          targetX: tx,
          targetY: ty,
          isDoraemonSpaceOrb: true,
          doraemonCueZoneId: cueId,
          tankId: '10000080',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 1.15,
          bulletRenderHeight: sb.renderHeight * 1.15,
          isSpherical: true,
          elapsed: 0,
        });
        this.spawnBurst(p.x + Math.cos(aimAngle) * 20, p.y + Math.sin(aimAngle) * 20, 12, '#818cf8', 45, 160, 3.0, true);
        this.playSpatialClip(cat.sounds.r, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playDoraemonSpace((p.isBot ? 0.5 : 0.78) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'luffy': {
        const clamped = clampAimPointToRange(
          p.x,
          p.y,
          aimX,
          aimY,
          LUFFY_GEAR5_CAST_RANGE,
          p.facingAngle
        );
        const safeTarget = this.computeWorldBlinkDest(
          p.x,
          p.y,
          clamped.targetX,
          clamped.targetY,
          LUFFY_GEAR5_CAST_RANGE,
          p.radius
        );
        const dxTarget = safeTarget.x - p.x;
        const dyTarget = safeTarget.y - p.y;
        const resolvedAngle = Math.hypot(dxTarget, dyTarget) > 1 ? Math.atan2(dyTarget, dxTarget) : clamped.aimAngle;

        p.mana -= cost;
        p.rCd = p.rMaxCd;
        applyLuffyECooldownReset(p);
        p.luffyChannelTimer = 0;
        this.delayedEvents = this.delayedEvents.filter(
          (ev) =>
            !(
              ev.kind === 'luffyGatlingWave' &&
              (ev.ownerActorId !== undefined ? ev.ownerActorId === p.id : (ev.owner ?? 'player') === owner)
            )
        );
        p.forcedMotion = null;

        p.luffyGear5Active = true;
        p.luffyGear5Elapsed = 0;
        p.luffyGear5StartX = p.x;
        p.luffyGear5StartY = p.y;
        p.luffyGear5TargetX = safeTarget.x;
        p.luffyGear5TargetY = safeTarget.y;
        p.luffyGear5Power = power;
        p.luffyGear5Impacted = false;

        p.facingAngle = resolvedAngle;
        p.attackTimer = 0.28;
        p.iframeTimer = Math.max(p.iframeTimer, LUFFY_GEAR5_DIVE_END + 0.12);

        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'luffyGear5Vortex' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('slow01', p.x, p.y, 0, 1.15, false, false, '10000046');
        this.spawnSpriteEffect(
          'sakuga_wind_vortex_01',
          p.x,
          p.y,
          resolvedAngle,
          0.95,
          true,
          true,
          undefined,
          'luffyGear5Vortex',
          owner,
          1.15,
          undefined,
          false,
          undefined,
          LUFFY_GEAR5_DIVE_END + 0.05,
          false,
          undefined,
          undefined,
          2.2
        );
        this.spawnBurst(p.x, p.y, 24, '#ffffff', 65, 230, 4.0, true);
        this.spawnBurst(p.x, p.y, 12, '#dc2626', 50, 180, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 36, 'GEAR 5 · HỒI E!', '#f8fafc', 1.18);
        this.playSpatialClip(getTankCatalog('luffy')?.sounds.r, p.isBot ? 0.52 : 0.82, p);
        this.sfx.playLuffyGiant((p.isBot ? 0.48 : 0.72) * this.getActorSkillAudioScale(p));
        this.emitHud(true);
        return true;
      }
      case 'sasuke': {
        this.handleSasukeOffensiveAction(p);
        if (p.sasukeIndraReadyTimer > 0) {
          p.sasukeIndraReadyTimer = 0;
          p.rCd = p.rMaxCd;
          p.facingAngle = aimAngle;
          p.attackTimer = 0.24;
          this.triggerTankSpriteAttack(p);
          const bounds = this.getActiveWorldBounds();
          const dist = Math.min(212, Math.hypot(aimX - p.x, aimY - p.y));
          const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
          const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
          this.pushZone({
            id: this.nextId++,
            kind: 'sasukeIndraCue',
            owner,
            x: tx,
            y: ty,
            radius: 192,
            delay: 0.45,
            life: 0.55,
            maxLife: 0.55,
            detonated: false,
            damage: Math.max(1, Math.round(power * 3.87)),
            power,
            tickTimer: 0,
            ticksLeft: 0,
          });
          this.spawnSpriteEffect('slow01', tx, ty, 0, 1.35, false, false, '10000093', undefined, owner);
          this.spawnBurst(tx, ty, 16, '#a855f7', 55, 195, 3.2, true);
          this.spawnFloatingText(tx, ty - 34, 'MŨI TÊN INDRA!', '#c084fc', 1.12);
          this.playSpatialClip(getTankCatalog('sasuke')?.sounds.rProjectile, p.isBot ? 0.48 : 0.78, p);
          this.sfx.playSasukeIndra((p.isBot ? 0.52 : 0.85) * this.getActorSkillAudioScale(p));
          return true;
        }
        p.mana -= cost;
        p.rCd = 0.25;
        p.sasukeIndraReadyTimer = 8.0;
        p.sasukeSusanooTimer = 8.0;
        p.damageReduction = Math.max(p.damageReduction, 0.25);
        p.damageReductionTimer = Math.max(p.damageReductionTimer, 8.0);
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'sasukeSusanoo' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('buff_zuozhu', p.x, p.y, 0, 0.96, true, true, '10000093', 'sasukeSusanoo', owner, 1, undefined, false, undefined, 8.0);
        this.spawnSpriteEffect('buff_zuozhu5', p.x, p.y, 0, 0.82, true, true, '10000093', 'sasukeSusanoo', owner, 1, undefined, false, undefined, 8.0);
        this.spawnSpriteEffect('buff_zuozhu02', p.x, p.y, 0, 0.72, false, false, '10000093', undefined, owner);
        this.pushZone({
          id: this.nextId++,
          kind: 'sasukeSusanooRing',
          owner,
          x: p.x,
          y: p.y,
          radius: 192,
          delay: 0,
          life: 0.9,
          maxLife: 0.9,
          detonated: false,
          damage: 0,
          power,
          tickTimer: 0,
          ticksLeft: 0,
        });
        this.spawnBurst(p.x, p.y, 26, '#a855f7', 75, 270, 4.2, true);
        this.spawnFloatingText(p.x, p.y - 38, 'SUSANOO!', '#c084fc', 1.18);
        this.playSpatialClip(getTankCatalog('sasuke')?.sounds.r, p.isBot ? 0.55 : 0.85, p);
        this.sfx.playSasukeSusanoo((p.isBot ? 0.56 : 0.9) * this.getActorSkillAudioScale(p));

        const burstDmg = Math.max(1, Math.round(power * 2.46));
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(p)) {
            if (Math.hypot(opp.x - p.x, opp.y - p.y) <= 192 + opp.radius) {
              opp.sasukeEMarkTimer = 3.0;
              this.damageFighter(opp, p, burstDmg, p.x, p.y, {
                knockback: 140,
                isCrit: true,
                isSkill: true,
                slowDuration: 2.0,
                slowPct: 0.5,
                appliesAmaterasu: true,
                amaterasuForm: true,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= 192 + en.radius) {
              en.sasukeEMarkTimer = 3.0;
              en.slowTimer = Math.max(en.slowTimer, 2.0);
              en.slowPct = Math.max(en.slowPct, 0.5);
              this.damageEnemy(en, burstDmg, Math.atan2(en.y - p.y, en.x - p.x), 140, true, true, {
                appliesAmaterasu: true,
                amaterasuForm: true,
                amaterasuPower: power,
              });
            }
          }
        }
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
        return true;
      }
      case 'naruto':
      default: {
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.windupTimer = 0.5;
        p.windupSlot = 'r';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        this.spawnSpriteEffect('yingfenshenjiansu', p.x, p.y, 0, 0.68, true, false, '10000044', undefined, owner, 2.2);
        this.spawnBurst(p.x, p.y, 12, '#fdba74', 45, 160, 3.0, true);
        return true;
      }
    }
  }

  private updatePlayer(dt: number): void {
    if (this.externalAimActive) {
      this.mouseWorldX = this.externalAimX;
      this.mouseWorldY = this.externalAimY;
    } else {
      const camLeft = this.cameraX - this.viewW * 0.5;
      const camTop = this.cameraY - this.viewH * 0.5;
      this.mouseWorldX = camLeft + this.mouseScreenX;
      this.mouseWorldY = camTop + this.mouseScreenY;
    }

    let kbX = 0;
    let kbY = 0;
    if (!this.inputPaused) {
      if (this.keysHeld.has(this.keyBindings.moveUp) || this.keysHeld.has(SECONDARY_MOVE_CODES.up)) kbY -= 1;
      if (this.keysHeld.has(this.keyBindings.moveDown) || this.keysHeld.has(SECONDARY_MOVE_CODES.down)) kbY += 1;
      if (this.keysHeld.has(this.keyBindings.moveLeft) || this.keysHeld.has(SECONDARY_MOVE_CODES.left)) kbX -= 1;
      if (this.keysHeld.has(this.keyBindings.moveRight) || this.keysHeld.has(SECONDARY_MOVE_CODES.right)) kbX += 1;
    }

    const joyX = this.inputPaused ? 0 : this.mobileMoveX;
    const joyY = this.inputPaused ? 0 : this.mobileMoveY;
    const combinedMove = combineMovementInputs(kbX, kbY, joyX, joyY, this.externalCamYaw);
    const ix = combinedMove.x;
    const iy = combinedMove.y;

    const humanActor = this.getHumanActor();
    if (!humanActor || (this.isMultiHeroMode() && (controllerOf(humanActor) !== 'human' || humanActor.hp <= 0))) return;
    const p = humanActor;
    const prevProjLen = this.projectiles.length;
    const prevZoneLen = this.zones.length;
    const effectiveRange = this.getActorDisplayBasicAttackRange(p);
    const hasSecondaryBasicPressed = SECONDARY_BASIC_ATTACK_CODES.some((c) => this.justPressed.has(c));
    const hasSecondaryBasicHeld = SECONDARY_BASIC_ATTACK_CODES.some((c) => this.keysHeld.has(c));
    const basicPressed =
      !this.inputPaused &&
      (this.justPressed.has('Space') ||
        this.justPressed.has(this.keyBindings.basicAttack) ||
        hasSecondaryBasicPressed ||
        this.mouseBasicJustPressed ||
        this.mobileBasicJustPressed);
    this.mobileBasicJustPressed = false;
    this.mouseBasicJustPressed = false;
    const basicHeld =
      !this.inputPaused &&
      (this.keysHeld.has('Space') ||
        this.keysHeld.has(this.keyBindings.basicAttack) ||
        hasSecondaryBasicHeld ||
        this.mouseBasicAttackHeld ||
        this.mobileBasicAttackHeld);
    this.playerBasicPressedTick = basicPressed;
    this.playerBasicHeldTick = basicHeld;

    if (basicPressed) {
      if (!isMobaBasicAttackEnabledForHero(p.heroId)) {
        p.attackBuffered = true;
        p.attackBufferTimer = COMBO_INPUT_BUFFER_SEC;
        if (p.comboRuntime && canQueueNextComboStep(p.comboRuntime.elapsed, p.comboRuntime.duration)) {
          p.comboRuntime.queuedNext = true;
          p.attackBuffered = false;
        }
      }
      this.playerBasicAttackDisplayRange = effectiveRange;
      this.basicAttackRingTimer = BASIC_ATTACK_RING_HOLD_SEC;
    } else {
      if (p.attackBufferTimer > 0) {
        p.attackBufferTimer -= dt;
        if (p.attackBufferTimer <= 0) p.attackBuffered = false;
      }
      if (basicHeld) {
        this.playerBasicAttackDisplayRange = effectiveRange;
        this.basicAttackRingTimer = Math.max(this.basicAttackRingTimer, BASIC_ATTACK_RING_HOLD_SEC);
      } else if (this.basicAttackRingTimer > 0) {
        this.basicAttackRingTimer = Math.max(0, this.basicAttackRingTimer - dt);
      }
    }

    // Skill Q/E/R casting is driven by hold-aim-release (keyboard & mobile joystick);
    // right-click cancels aiming when active and no longer fires mouse-aimed skills.
    const wantsHeal = !this.inputPaused && (this.justPressed.has(this.keyBindings.spellHeal) || this.hudWantsHeal);
    const wantsFlash = !this.inputPaused && (this.justPressed.has(this.keyBindings.spellFlash) || this.hudWantsFlash);
    const hasDodgeKeyPressed =
      this.justPressed.has(this.keyBindings.dodge) ||
      SECONDARY_DODGE_CODES.some((c) => this.justPressed.has(c));
    const wantsDodge = !this.inputPaused && (hasDodgeKeyPressed || this.hudWantsDodge);
    this.hudWantsHeal = false;
    this.hudWantsFlash = false;
    this.hudWantsDodge = false;

    const flashAngle = ix !== 0 || iy !== 0 ? Math.atan2(iy, ix) : p.facingAngle;
    const flashAimX = p.x + Math.cos(flashAngle) * FLASH_SPELL_RANGE;
    const flashAimY = p.y + Math.sin(flashAngle) * FLASH_SPELL_RANGE;

    this.stepActorControlAndMove(p, dt, {
      moveX: ix,
      moveY: iy,
      aimX: flashAimX,
      aimY: flashAimY,
      wantsHeal,
      wantsFlash,
      wantsDodge,
      wantsBasic: basicPressed || basicHeld,
      wantsQ: false,
      wantsE: false,
      wantsR: false,
    });

    // Keep ground indicator anchored to player while moving and refresh targeted enemy highlights
    this.tagSpawnedOwner(p, prevProjLen, prevZoneLen);
    this.updateSkillAimGeometry();
  }

  private updateBot(dt: number): void {
    if (this.isMultiHeroMode()) {
      for (const actor of this.actors) {
        if (actor.hp <= 0) continue;
        const kind = controllerOf(actor);
        if (kind === 'human') continue;
        const prevProjLen = this.projectiles.length;
        const prevZoneLen = this.zones.length;
        if (kind === 'none') {
          this.stepActorControlAndMove(actor, dt, {
            moveX: 0,
            moveY: 0,
            aimX: actor.x,
            aimY: actor.y,
            wantsHeal: false,
            wantsFlash: false,
            wantsBasic: false,
            wantsQ: false,
            wantsE: false,
            wantsR: false,
          });
        } else {
          const opponent = this.primaryOpponent(actor);
          if (!opponent) continue;
          const decision = this.botController.update(
            actor,
            {
              opponent,
              obstacles: this.world.obstacles,
              zones: this.zones,
              rng: () => this.rng.next(),
            },
            dt
          );
          this.stepActorControlAndMove(actor, dt, decision);
        }
        this.tagSpawnedOwner(actor, prevProjLen, prevZoneLen);
      }
      return;
    }
    if (!this.isPvpCombat || !this.bot || this.bot.hp <= 0) return;
    const opponent = this.primaryOpponent(this.bot);
    if (!opponent) return;
    const decision = this.botController.update(
      this.bot,
      {
        opponent,
        obstacles: this.world.obstacles,
        zones: this.zones,
        rng: () => this.rng.next(),
      },
      dt
    );
    this.stepActorControlAndMove(this.bot, dt, decision);
  }

  private tryActorCastHeal(p: Player): boolean {
    if (p.hp <= 0 || p.healCd > 0) return false;
    p.healCd = p.healMaxCd;
    const healAmt = Math.max(15, Math.round(p.maxHp * 0.3));
    p.hp = Math.min(p.maxHp, p.hp + healAmt);
    p.speedBoostTimer = Math.max(p.speedBoostTimer, 1.5);
    p.speedBoostPct = Math.max(p.speedBoostPct, 0.3);
    const owner = this.getActorOwnerKey(p);
    this.spawnSpriteEffect('fxstart_huifu', p.x, p.y, 0, 0.85, true, false, '10000029', undefined, owner);
    this.spawnBurst(p.x, p.y, 18, '#4ade80', 45, 180, 3.6, true);
    this.spawnBurst(p.x, p.y, 10, '#bbf7d0', 30, 130, 2.8, true);
    this.spawnFloatingText(p.x, p.y - 34, `+${healAmt} HỒI PHỤC`, '#4ade80', 1.1);
    this.sfx.playSummonerHeal(p.isBot ? 0.5 : 0.85);
    this.emitHud(true);
    return true;
  }

  private tryActorCastFlash(p: Player, aimX: number, aimY: number): boolean {
    if (
      p.hp <= 0 ||
      p.stunTimer > 0 ||
      p.rootTimer > 0 ||
      p.windupTimer > 0 ||
      p.forcedMotion ||
      p.flashCd > 0 ||
      (p.comboRuntime && !canCancelComboStep(p.comboRuntime.elapsed, p.comboRuntime.duration))
    ) {
      return false;
    }
    if (p.comboRuntime) {
      this.cancelActorCombo(p, false);
    }
    this.breakKakashiStealth(p);
    p.flashCd = p.flashMaxCd;
    const startX = p.x;
    const startY = p.y;
    const dx = aimX - startX;
    const dy = aimY - startY;
    const targetX = Math.hypot(dx, dy) > 4 ? aimX : startX + Math.cos(p.facingAngle) * FLASH_SPELL_RANGE;
    const targetY = Math.hypot(dx, dy) > 4 ? aimY : startY + Math.sin(p.facingAngle) * FLASH_SPELL_RANGE;
    const dest = this.computeWorldBlinkDest(startX, startY, targetX, targetY, FLASH_SPELL_RANGE, p.radius);
    const blinkAng = Math.atan2(dest.y - startY, dest.x - startX);

    for (let i = 0; i < 4; i++) {
      const t = i / 4;
      this.afterImages.push({
        x: lerp(startX, dest.x, t),
        y: lerp(startY, dest.y, t),
        facingAngle: blinkAng,
        alpha: 0.72,
        tint: '#fde047',
      });
    }
    this.spawnBurst(startX, startY, 16, '#fde047', 40, 175, 3.4, true);
    p.x = dest.x;
    p.y = dest.y;
    p.facingAngle = blinkAng;
    p.iframeTimer = Math.max(p.iframeTimer, 0.14);
    this.spawnBurst(dest.x, dest.y, 20, '#fde047', 55, 220, 3.8, true);
    this.spawnBurst(dest.x, dest.y, 12, '#fef9c3', 35, 160, 2.8, true);
    this.spawnFloatingText(dest.x, dest.y - 32, 'TỐC BIẾN!', '#fde047', 1.05);
    this.sfx.playSummonerFlash(p.isBot ? 0.5 : 0.9);
    this.emitHud(true);
    return true;
  }

  private tryActorDodge(p: Player, moveX: number, moveY: number): boolean {
    if (
      p.hp <= 0 ||
      p.stunTimer > 0 ||
      p.rootTimer > 0 ||
      p.windupTimer > 0 ||
      p.forcedMotion ||
      p.luffyChannelTimer > 0 ||
      p.dashCooldown > 0 ||
      this.isUnitInKamuiStasis(p.x, p.y)
    ) {
      return false;
    }
    if (p.mobaAutoAttack) {
      this.cancelActorMobaAutoAttackForSkill(p, false);
    }
    if (p.comboRuntime) {
      this.cancelActorCombo(p, false);
    }
    const moveMag = Math.hypot(moveX, moveY);
    const dodgeAngle = moveMag > 0.08 ? Math.atan2(moveY, moveX) : p.facingAngle;
    const dirX = Math.cos(dodgeAngle);
    const dirY = Math.sin(dodgeAngle);
    const safeDest = this.computeWorldSafeMoveDest(
      p.x,
      p.y,
      dirX,
      dirY,
      DODGE_DASH_DISTANCE,
      p.radius
    );
    const safeDx = safeDest.x - p.x;
    const safeDy = safeDest.y - p.y;
    const safeDist = Math.hypot(safeDx, safeDy);

    const fb = resolveMissingClipFallback('dodge', {
      facingDirSign: dirX >= 0 ? 1 : -1,
      accentColor: '#38bdf8',
    });
    p.facingAngle = dodgeAngle;
    p.dashCooldown = DODGE_COOLDOWN_SEC;
    p.iframeTimer = Math.max(p.iframeTimer, DODGE_IFRAME_SEC);
    p.squashX = fb.squashX;
    p.squashY = fb.squashY;
    p.spriteTiltRad = fb.tiltRad;
    p.spriteLiftMeters = fb.liftMeters;
    p.dashDirX = dirX;
    p.dashDirY = dirY;

    if (safeDist > 2) {
      const speed = safeDist / DODGE_DASH_DURATION_SEC;
      p.forcedMotion = {
        kind: 'dodge',
        vx: (safeDx / safeDist) * speed,
        vy: (safeDy / safeDist) * speed,
        remaining: DODGE_DASH_DURATION_SEC,
        power: 0,
        hitIds: new Set<number>(),
      };
    }

    this.afterImages.push({
      x: p.x,
      y: p.y,
      facingAngle: dodgeAngle,
      alpha: 0.62,
      tint: fb.afterImageTint ?? '#38bdf8',
    });
    this.spawnBurst(p.x, p.y, 10, '#7dd3fc', 35, 140, 2.6, true);
    this.sfx.playDash();
    this.emitHud(true);
    return true;
  }

  private stepActorControlAndMove(
    p: Player,
    dt: number,
    input: {
      moveX: number;
      moveY: number;
      aimX: number;
      aimY: number;
      wantsHeal: boolean;
      wantsFlash: boolean;
      wantsDodge?: boolean;
      wantsBasic: boolean;
      wantsQ: boolean;
      wantsE: boolean;
      wantsR: boolean;
    }
  ): void {
    this.tickActorSkillTimers(p, dt);

    if (p.heroId !== 'kakashi' && p.heroId !== 'shadowblade') {
      const baseManaRegen = this.getModeRules().baseManaRegen;
      const manaRegenMult = p.isBot ? 1 : getModeLevelManaRegenMult(this.mode, p.level ?? 1);
      const manaRegen = baseManaRegen * manaRegenMult;
      p.mana = Math.min(p.maxMana, p.mana + manaRegen * dt);
    }
    p.ghostHp = lerp(p.ghostHp, p.hp, clamp(dt * 4.5, 0, 1));

    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.iframeTimer > 0) p.iframeTimer -= dt;
    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (p.attackCooldown > 0) p.attackCooldown -= dt;
    if (p.skillCooldown > 0) p.skillCooldown -= dt;
    if (p.comboChainWindowTimer > 0) {
      p.comboChainWindowTimer = Math.max(0, p.comboChainWindowTimer - dt);
      if (p.comboChainWindowTimer <= 0 && !p.comboRuntime) {
        p.comboStep = 0;
      }
    }
    if (p.comboResetTimer > 0 && !p.comboRuntime) {
      p.comboResetTimer = Math.max(0, p.comboResetTimer - dt);
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    const inKamuiStasis = p.hp > 0 && this.isUnitInKamuiStasis(p.x, p.y);
    if (inKamuiStasis) {
      if (p.mobaAutoAttack) this.cancelActorMobaAutoAttackForSkill(p, false);
      if (p.comboRuntime) this.cancelActorCombo(p, false);
      if (p.heroId === 'kakashi' && input.wantsR) {
        this.executeActorSkillWithRing(p, 'r', input.aimX, input.aimY);
      }
      p.forcedMotion = null;
      p.vx *= Math.pow(0.03, dt);
      p.vy *= Math.pow(0.03, dt);
      p.isMoving = false;
      p.attackBuffered = false;
      this.resolveEntityWorld(p, p.radius);
      p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
      p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));
      return;
    }

    if (p.kakashiVanishTimer > 0 && p.hp > 0) {
      if (p.mobaAutoAttack) this.cancelActorMobaAutoAttackForSkill(p, false);
      if (p.comboRuntime) this.cancelActorCombo(p, false);
      p.vx = 0;
      p.vy = 0;
      p.isMoving = false;
      p.attackBuffered = false;
      p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
      p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));
      return;
    }

    const windupPrevProj = this.projectiles.length;
    const windupPrevZone = this.zones.length;
    this.resolveActorWindup(p, dt);
    this.tagSpawnedOwner(p, windupPrevProj, windupPrevZone);
    if (this.stepActorLuffyGear5(p, dt)) {
      if (p.mobaAutoAttack) this.cancelActorMobaAutoAttackForSkill(p, false);
      if (p.comboRuntime) this.cancelActorCombo(p, false);
      return;
    }
    if (this.stepActorForcedMotion(p, dt)) {
      if (p.mobaAutoAttack) this.cancelActorMobaAutoAttackForSkill(p, false);
      if (p.comboRuntime) this.cancelActorCombo(p, false);
      return;
    }

    if (p.stunTimer > 0 || p.hp <= 0) {
      if (p.hp > 0 && p.heroId === 'thanhgiong' && input.wantsE) {
        this.executeActorSkillWithRing(p, 'e', input.aimX, input.aimY);
      }
      if (p.mobaAutoAttack) this.cancelActorMobaAutoAttackForSkill(p, false);
      if (p.comboRuntime) this.cancelActorCombo(p, false);
      p.vx *= Math.pow(0.03, dt);
      p.vy *= Math.pow(0.03, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.isMoving = false;
      this.resolveEntityWorld(p, p.radius);
      p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
      p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));
      return;
    }

    if (input.wantsHeal) {
      this.tryActorCastHeal(p);
    }
    if (input.wantsFlash) {
      this.tryActorCastFlash(p, input.aimX, input.aimY);
    }
    if (input.wantsDodge) {
      this.tryActorDodge(p, input.moveX, input.moveY);
    }

    const isRooted = p.rootTimer > 0;
    let ix = isRooted ? 0 : input.moveX;
    let iy = isRooted ? 0 : input.moveY;
    const inputLen = Math.hypot(ix, iy);
    if (inputLen > 1) {
      ix /= inputLen;
      iy /= inputLen;
    }

    if (p.comboRuntime) {
      const stillInCombo = this.advanceActorComboRuntime(p, dt, ix, iy, input);
      if (stillInCombo) {
        if (input.wantsQ) {
          this.executeActorSkillWithRing(p, 'q', input.aimX, input.aimY);
        }
        if (input.wantsE) {
          this.executeActorSkillWithRing(p, 'e', input.aimX, input.aimY);
        }
        if (input.wantsR) {
          this.executeActorSkillWithRing(p, 'r', input.aimX, input.aimY);
        }
        return;
      }
    } else {
      p.spriteTiltRad = lerp(p.spriteTiltRad, 0, clamp(dt * 16, 0, 1));
      p.spriteLiftMeters = lerp(p.spriteLiftMeters, 0, clamp(dt * 16, 0, 1));
    }

    let passiveOverrideTriggered = false;
    if (
      !p.isBot &&
      !p.forcedMotion &&
      p.luffyChannelTimer <= 0 &&
      p.attackTimer <= 0 &&
      p.windupTimer <= 0 &&
      (this.playerBasicPressedTick || this.playerBasicHeldTick)
    ) {
      const passiveOverride = resolvePassiveBasicAttackOverride(p);
      if (passiveOverride !== null) {
        const slot: SkillSlot = passiveOverride === 'zoroReflect' ? 'r' : 'e';
        const candidates = this.collectBasicAttackCandidates(p);
        let bestTarget: { x: number; y: number } | null = null;
        let bestDist = Infinity;
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          if (!c.alive || c.hp <= 0) continue;
          const d = Math.hypot(c.x - p.x, c.y - p.y);
          if (d <= 260 && d < bestDist && !this.segmentBlockedByWorld(p.x, p.y, c.x, c.y, 4)) {
            bestDist = d;
            bestTarget = c;
          }
        }
        const aimX = bestTarget ? bestTarget.x : p.x + Math.cos(p.facingAngle) * 180;
        const aimY = bestTarget ? bestTarget.y : p.y + Math.sin(p.facingAngle) * 180;
        if (this.executeActorSkillWithRing(p, slot, aimX, aimY)) {
          passiveOverrideTriggered = true;
          this.playerBasicPressedTick = false;
          this.playerBasicHeldTick = false;
          p.attackBuffered = false;
        }
      }
    }

    const useMobaBasic =
      !p.isBot &&
      !passiveOverrideTriggered &&
      isMobaBasicAttackEnabledForHero(p.heroId) &&
      !isNarutoQShotsActive(p) &&
      !isKakashiEmpoweredActive(p) &&
      p.luffyChannelTimer <= 0;
    const mobaEvents = useMobaBasic
      ? this.stepActorMobaAutoAttack(
          p,
          dt,
          inputLen > 0.05 && !isRooted,
          this.playerBasicPressedTick,
          this.playerBasicHeldTick
        )
      : null;
    if (!useMobaBasic && p.mobaAutoAttack) {
      this.cancelActorMobaAutoAttackForSkill(p, false);
    }

    const slowScale = p.slowTimer > 0 ? clamp(1 - p.slowPct, 0.25, 1) : 1;
    const channelScale = p.luffyChannelTimer > 0 ? 0.55 : 1;
    const shadowSpeedBonus =
      p.heroId === 'shadowblade' ? getShadowbladeEnergyBonusPct(p.mana) : 0;
    const speedMult =
      (1 + (p.speedBoostTimer > 0 ? p.speedBoostPct : 0) + shadowSpeedBonus) *
      slowScale *
      channelScale;
    const moveSpeed = isRooted ? 0 : 117.5 * speedMult;

    if (mobaEvents && mobaEvents.lockMovement) {
      p.vx = 0;
      p.vy = 0;
      p.facingAngle = mobaEvents.facingAngle;
      p.isMoving = false;
    } else if (mobaEvents && mobaEvents.chaseActive && !isRooted) {
      p.vx = lerp(p.vx, mobaEvents.chaseDirX * moveSpeed, clamp(dt * 18, 0, 1));
      p.vy = lerp(p.vy, mobaEvents.chaseDirY * moveSpeed, clamp(dt * 18, 0, 1));
      p.facingAngle = mobaEvents.facingAngle;
      p.isMoving = true;
      p.moveAnimTime += dt;
    } else {
      p.vx = isRooted ? 0 : lerp(p.vx, ix * moveSpeed, clamp(dt * 15, 0, 1));
      p.vy = isRooted ? 0 : lerp(p.vy, iy * moveSpeed, clamp(dt * 15, 0, 1));
      p.facingAngle =
        p.luffyChannelTimer > 0
          ? p.luffyChannelAngle
          : mobaEvents && inputLen <= 0.05 && p.mobaAutoAttack?.targetId !== null
            ? mobaEvents.facingAngle
            : resolveMovementFacingAngle(
                p.facingAngle,
                ix,
                iy,
                p.attackTimer,
                p.windupTimer
              );
      p.isMoving = !isRooted && (inputLen > 0 || Math.hypot(p.vx, p.vy) > 12);
      if (p.isMoving) {
        p.moveAnimTime += dt;
        if (
          p.attackTimer <= 0 &&
          !p.forcedMotion &&
          !p.comboRuntime &&
          (!p.mobaAutoAttack || p.mobaAutoAttack.state === 'idle')
        ) {
          p.spriteAttackTimer = 0;
        }
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.walkDist += Math.hypot(p.vx, p.vy) * dt;
    this.resolveEntityWorld(p, p.radius);

    p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
    p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));

    if (!p.isBot) {
      const isQuiet =
        !p.isMoving &&
        p.attackTimer <= 0 &&
        (p.spriteAttackTimer ?? 0) <= 0 &&
        p.windupTimer <= 0;
      if (isQuiet) {
        this.idleStillTime += dt;
        if (this.idleStillTime >= this.nextIdleVoiceDelay) {
          this.idleStillTime = 0;
          this.nextIdleVoiceDelay = 13 + this.vfxRng.next() * 6;
          this.playActorVoice(p, 'idle', { priority: 0, cooldownMs: 10000 });
        }
      } else {
        this.idleStillTime = 0;
      }
    }

    const ownerKey = this.getActorOwnerKey(p);
    const hasPendingBasic = this.pendingBasicAttacks.some((b) => b.owner === ownerKey);
    if (p.luffyChannelTimer <= 0) {
      if (!useMobaBasic) {
        const attackRequested = p.attackBuffered || input.wantsBasic;
        if (attackRequested && p.attackCooldown <= 0 && p.windupTimer <= 0 && !hasPendingBasic && !p.comboRuntime) {
          p.attackBuffered = false;
          this.startBasicAttack(p);
        }
      } else {
        p.attackBuffered = false;
      }

      if (input.wantsQ) {
        this.executeActorSkillWithRing(p, 'q', input.aimX, input.aimY);
      }
      if (input.wantsE) {
        this.executeActorSkillWithRing(p, 'e', input.aimX, input.aimY);
      }
      if (input.wantsR) {
        this.executeActorSkillWithRing(p, 'r', input.aimX, input.aimY);
      }
    } else {
      p.attackBuffered = false;
    }
  }

  private collectMobaTargetCandidates(attacker: Player): MobaTargetCandidate[] {
    const raw = this.collectBasicAttackCandidates(attacker);
    const out: MobaTargetCandidate[] = [];
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (this.segmentBlockedByWorld(attacker.x, attacker.y, c.x, c.y, 4)) continue;
      out.push({
        id: c.id,
        x: c.x,
        y: c.y,
        radius: c.radius,
        hp: c.hp,
        alive: c.alive,
        targetable: true,
        kind: c.isHero ? 'hero' : 'creep',
      });
    }
    return out;
  }

  private clearMobaSwingFx(rt: MobaAutoAttackRuntime): void {
    if (rt.activeSwingFxIds.length === 0) return;
    const idSet = new Set(rt.activeSwingFxIds);
    this.atlasFx = this.atlasFx.filter((fx) => !idSet.has(fx.id));
    rt.activeSwingFxIds.length = 0;
  }

  private cancelActorMobaAutoAttackForSkill(p: Player, resetAutoAttack = false): void {
    const rt = p.mobaAutoAttack;
    if (!rt) return;
    const res = cancelMobaAutoAttackForSkill(rt, resetAutoAttack);
    if (res.cancelActiveSwingFx) {
      this.clearMobaSwingFx(rt);
      p.attackTimer = 0;
      p.spriteAttackTimer = 0;
    }
  }

  private stepActorMobaAutoAttack(
    p: Player,
    dt: number,
    hasMoveInput: boolean,
    basicPressed: boolean,
    basicHeld: boolean
  ): MobaAutoAttackEvents {
    const heroId = p.heroId;
    if (!isMobaBasicAttackEnabledForHero(heroId)) {
      throw new Error(`MOBA auto attack not enabled for hero ${heroId}`);
    }
    const heroData = getMobaBasicAttackHeroData(heroId);
    if (!p.mobaAutoAttack || p.mobaAutoAttack.heroId !== heroId) {
      p.mobaAutoAttack = createMobaAutoAttackRuntime(heroId);
    }
    const rt = p.mobaAutoAttack;
    const prevMobaState = rt.state;
    const prevMobaAttackIndex = rt.attackIndex;
    const candidates = this.collectMobaTargetCandidates(p);

    const applyLevelAS = isLevelingEnabled(this.mode) && !p.isBot;
    const totalBonusAS = applyLevelAS ? getModeLevelAttackSpeedBonusRatio(this.mode, p.level ?? 1) : 0;
    const maxBonusAS = getBalance().stats.caps.attackSpeedBonusPct / 100;
    const events = stepMobaAutoAttack({
      rt,
      heroData,
      dt,
      originX: p.x,
      originY: p.y,
      originRadius: p.radius,
      facingAngle: p.facingAngle,
      hasMoveInput,
      basicPressed,
      basicHeld,
      candidates,
      ...(totalBonusAS > 0
        ? {
            extraBonusAS: totalBonusAS,
            maxBonusAS,
          }
        : {}),
    });

    const owner = this.getActorOwnerKey(p);
    if (events.cancelActiveSwingFx) {
      this.clearMobaSwingFx(rt);
      p.attackTimer = 0;
      p.spriteAttackTimer = 0;
    }

    const startedNewSwing =
      (rt.state === 'windup' &&
        (prevMobaState !== 'windup' || rt.attackIndex !== prevMobaAttackIndex)) ||
      (events.fireHit && prevMobaState !== 'windup');

    if (startedNewSwing) {
      const baseCycleSec = 1 / Math.max(0.05, heroData.baseAS);
      const scaleRatio = clamp(rt.attackCycleSec / baseCycleSec, 0.25, 2.5);
      p.attackTimer = rt.attackCycleSec;
      const baseSpriteDur = getHeroSpriteAttackDuration(p.heroId);
      if (baseSpriteDur > 0) {
        p.spriteAttackTimer = Math.min(
          rt.attackCycleSec,
          Math.max(0.42, baseSpriteDur * clamp(scaleRatio, 0.75, 1.35))
        );
        if (p.isBot) {
          this.botAttackPeak = 0;
        } else {
          this.playerAttackPeak = 0;
        }
      }
    }

    if (events.spawnSwingLayers.length > 0) {
      for (let i = 0; i < events.spawnSwingLayers.length; i++) {
        this.spawnAtlasFxLayer(
          owner,
          events.spawnSwingLayers[i],
          p.x,
          p.y,
          rt.aimAngle,
          1,
          rt.activeSwingFxIds
        );
      }
    }

    if (events.fireHit && events.hitTargetId !== null) {
      this.executeMobaAutoAttackHit(p, rt, heroData, events);
    }

    return events;
  }

  private executeMobaAutoAttackHit(
    p: Player,
    rt: MobaAutoAttackRuntime,
    heroData: ReturnType<typeof getMobaBasicAttackHeroData>,
    events: MobaAutoAttackEvents
  ): void {
    const targetId = events.hitTargetId;
    if (targetId === null) return;

    const owner = this.getActorOwnerKey(p);
    const swordMult = 1 + Math.max(0, p.swordLevel - 1) * 0.25;
    const nineTailsActive = p.heroId === 'naruto' && p.narutoNineTailsTimer > 0;
    const sasukeSusanooActive = p.heroId === 'sasuke' && p.sasukeSusanooTimer > 0;
    const lvlMult = this.getEffectiveActorLevelDamageMult(p);
    const baseHitDmg = Math.max(
      1,
      Math.round(heroData.baseDamage * swordMult * lvlMult * (nineTailsActive ? 1.5 : 1))
    );
    const variant = heroData.variants[events.hitVariantIndex % 4];
    const baseCycleSec = 1 / Math.max(0.05, heroData.baseAS);
    const lifesteal = nineTailsActive ? 0.5 : undefined;
    const appliesAmaterasu = sasukeSusanooActive;

    const spawnImpacts = (tx: number, ty: number, hitAng: number) => {
      for (let i = 0; i < variant.impactLayers.length; i++) {
        const layer = variant.impactLayers[i];
        const ratio = clamp(events.hitCycleSec / Math.max(0.05, baseCycleSec), 0.15, 4.0);
        const scaledLayer: AtlasFxLayerSpec = {
          ...layer,
          fps: Math.max(1, layer.fps / ratio),
          delay: 0,
          duration: layer.duration !== undefined ? layer.duration * ratio : undefined,
        };
        this.spawnAtlasFxLayer(owner, scaledLayer, tx, ty, hitAng, 1);
      }
    };

    if (this.isPvpCombat) {
      const opp = this.isMultiHeroMode() ? this.getActorById(targetId) : this.getOpponentFighter(p);
      if (!opp || opp.id !== targetId || opp.hp <= 0 || !isHostile(p, opp)) return;
      const hitAng = Math.atan2(opp.y - p.y, opp.x - p.x);
      let bonusTrue = 0;
      if (p.heroId === 'naruto') {
        applyNarutoBasicHitPassive(p, opp);
        const cloneRes = applyNarutoCloneStack(opp);
        if (cloneRes.triggered) {
          bonusTrue = cloneRes.trueDamage;
          this.spawnSpriteEffect('yingfenshenjiansu', opp.x, opp.y, 0, 1.05, false, false, '10000044');
          this.spawnFloatingText(opp.x, opp.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
        }
      } else if (p.heroId === 'zoro' && opp.oniMarkTimer > 0) {
        triggerZoroOniMarkHit(p);
        opp.oniMarkTimer = 3.0;
      }
      spawnImpacts(opp.x, opp.y, hitAng);
      const finalDamage = baseHitDmg + bonusTrue;
      this.damageFighter(opp, p, finalDamage, p.x, p.y, {
        knockback: 0,
        isCrit: false,
        stunDuration: 0,
        lifesteal,
        appliesAmaterasu,
        amaterasuForm: sasukeSusanooActive,
        suppressHitVfx: true,
        whiteFlashDuration: MOBA_WHITE_FLASH_SEC,
      });
      this.sfx.playHit(false, this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
      if (p.heroId === 'naruto') {
        this.narutoFocusTargetByOwner[owner] = { id: opp.id, timer: 2.0 };
      }
      emitMobaOnHit(p.id, opp.id, {
        heroId: heroData.heroId,
        damage: finalDamage,
        attackIndex: events.hitAttackIndex,
        isCrit: false,
        lifesteal,
        appliesAmaterasu,
        source: 'basicAutoAttack',
      });
      void rt;
      return;
    }

    const en = this.enemies.find((e) => e.id === targetId && e.aiState !== 'ko' && e.hp > 0);
    if (!en) return;
    const hitAng = Math.atan2(en.y - p.y, en.x - p.x);
    let bonusTrue = 0;
    if (p.heroId === 'naruto') {
      applyNarutoBasicHitPassive(p);
      const cloneRes = applyNarutoCloneStack(en);
      if (cloneRes.triggered) {
        bonusTrue = cloneRes.trueDamage;
        this.spawnSpriteEffect('yingfenshenjiansu', en.x, en.y, 0, 1.05, false, false, '10000044');
        this.spawnFloatingText(en.x, en.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
      }
    } else if (p.heroId === 'zoro' && en.oniMarkTimer > 0) {
      triggerZoroOniMarkHit(p);
      en.oniMarkTimer = 3.0;
    }
    spawnImpacts(en.x, en.y, hitAng);
    const finalDamage = baseHitDmg + bonusTrue;
    this.damageEnemy(en, finalDamage, hitAng, 0, false, false, {
      stunDuration: 0,
      lifesteal,
      appliesAmaterasu,
      amaterasuForm: sasukeSusanooActive,
      suppressHitVfx: true,
      whiteFlashDuration: MOBA_WHITE_FLASH_SEC,
    });
    this.sfx.playHit(false, this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
    if (p.heroId === 'naruto') {
      this.narutoFocusTargetByOwner[owner] = { id: en.id, timer: 2.0 };
    }
    emitMobaOnHit(p.id, en.id, {
      heroId: heroData.heroId,
      damage: finalDamage,
      attackIndex: events.hitAttackIndex,
      isCrit: false,
      lifesteal,
      appliesAmaterasu,
      source: 'basicAutoAttack',
    });
  }

  private collectBasicAttackCandidates(attacker: Player): BasicAttackTargetCandidate[] {
    const candidates: BasicAttackTargetCandidate[] = [];
    if (this.isMultiHeroMode()) {
      for (const opp of this.actors) {
        if (opp.id === attacker.id || opp.hp <= 0 || opp.kakashiVanishTimer > 0 || !isHostile(attacker, opp)) {
          continue;
        }
        const stealthed =
          (opp.heroId === 'sasuke' && opp.sasukeStealthTimer > 0) ||
          (opp.heroId === 'kakashi' && opp.kakashiStealthTimer > 0);
        if (stealthed) continue;
        candidates.push({
          id: opp.id,
          x: opp.x,
          y: opp.y,
          radius: opp.radius,
          hp: opp.hp,
          isHero: true,
          alive: true,
        });
      }
      return candidates;
    }
    if (this.isPvpCombat) {
      const opp = this.getOpponentFighter(attacker);
      if (opp && opp.hp > 0 && opp.kakashiVanishTimer <= 0) {
        const stealthed =
          (opp.heroId === 'sasuke' && opp.sasukeStealthTimer > 0) ||
          (opp.heroId === 'kakashi' && opp.kakashiStealthTimer > 0);
        if (!stealthed) {
          candidates.push({
            id: opp.id,
            x: opp.x,
            y: opp.y,
            radius: opp.radius,
            hp: opp.hp,
            isHero: true,
            alive: true,
          });
        }
      }
      return candidates;
    }

    if (!attacker.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko' || en.hp <= 0) continue;
        candidates.push({
          id: en.id,
          x: en.x,
          y: en.y,
          radius: en.radius,
          hp: en.hp,
          isHero: false,
          alive: true,
        });
      }
    }
    return candidates;
  }

  private startBasicAttack(p: Player): void {
    const narutoQ = isNarutoQShotsActive(p);
    const kakashiEmpower = !narutoQ && isKakashiEmpoweredActive(p);
    if (!narutoQ && !kakashiEmpower && isComboHeroId(p.heroId)) {
      this.startComboBasicAttack(p, p.heroId);
      return;
    }
    const mode: 'normal' | 'narutoQ' | 'kakashiEmpower' = narutoQ
      ? 'narutoQ'
      : kakashiEmpower
        ? 'kakashiEmpower'
        : 'normal';
    const stats = resolveActorBasicAttackStats(p);
    const candidates = this.collectBasicAttackCandidates(p).filter(
      (c) => !this.segmentBlockedByWorld(p.x, p.y, c.x, c.y, 4)
    );
    const selected = selectBasicAttackTarget(p.x, p.y, stats, candidates);
    const aimAngle = selected ? selected.aimAngle : p.facingAngle;

    p.facingAngle = aimAngle;
    if (isLevelingEnabled(this.mode) && !p.isBot) {
      const baseStats = resolveHeroBasicAttackStats(p.heroId);
      const existingBonusPct = Math.max(0, (stats.attackSpeed / baseStats.attackSpeed - 1) * 100);
      const aspdMult = getModeLevelAttackSpeedMult(this.mode, p.level ?? 1, existingBonusPct);
      p.attackCooldown = baseStats.cooldownSec / aspdMult;
    } else {
      p.attackCooldown = stats.cooldownSec;
    }
    p.attackTimer = Math.max(0.22, stats.hitDelay + 0.1);
    this.triggerTankSpriteAttack(p);
    this.breakKakashiStealth(p);
    if (p.heroId === 'sasuke') {
      this.handleSasukeOffensiveAction(p);
    }

    let triggeredAssassinDashDist = 0;
    // Assassin dashes strictly on normal basic attacks when target is in (range, range + dash]
    if (
      mode === 'normal' &&
      stats.archetype === 'assassin' &&
      selected &&
      shouldAssassinDash(selected.dist, stats.rangeWorld, stats.dashWorld) &&
      p.rootTimer <= 0 &&
      !p.forcedMotion
    ) {
      const dashDist = computeAssassinDashDistance(
        selected.dist,
        stats.rangeWorld,
        stats.dashWorld
      );
      if (dashDist > 2) {
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          dashDist,
          p.radius
        );
        const safeDist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (safeDist > 4) {
          triggeredAssassinDashDist = safeDist;
          const dashDuration = Math.max(0.06, stats.hitDelay);
          p.forcedMotion = {
            vx: ((dest.x - p.x) / safeDist) * (safeDist / dashDuration),
            vy: ((dest.y - p.y) / safeDist) * (safeDist / dashDuration),
            remaining: dashDuration,
            kind: 'assassinDash',
            power: stats.damage,
            hitIds: new Set(),
          };
          this.afterImages.push({
            x: p.x,
            y: p.y,
            facingAngle: aimAngle,
            alpha: 0.65,
            tint: p.heroId === 'sasuke' ? '#a855f7' : p.heroId === 'kakashi' ? '#38bdf8' : '#f97316',
          });
          this.spawnBurst(p.x, p.y, 8, '#f97316', 45, 160, 2.6, true);
        }
      }
    }

    if (stats.hitDelay <= 0.001) {
      this.executeQueuedBasicAttack(p, aimAngle, stats, mode, selected ? selected.candidate.id : null);
      return;
    }

    this.pendingBasicAttacks.push({
      id: this.nextId++,
      owner: this.getActorOwnerKey(p),
      ownerActorId: p.id,
      remaining: stats.hitDelay,
      heroId: p.heroId,
      angle: aimAngle,
      targetId: selected ? selected.candidate.id : null,
      stats,
      mode,
    });
  }

  private resolvePendingBasicAttacks(dt: number): void {
    if (this.pendingBasicAttacks.length === 0) return;
    const keep: typeof this.pendingBasicAttacks = [];
    for (const item of this.pendingBasicAttacks) {
      item.remaining -= dt;
      if (item.remaining <= 0) {
        const actor =
          item.ownerActorId !== undefined
            ? this.getActorById(item.ownerActorId)
            : item.owner === 'bot'
              ? this.bot
              : this.player;
        if (
          actor &&
          actor.hp > 0 &&
          actor.stunTimer <= 0 &&
          actor.windupTimer <= 0 &&
          actor.heroId === item.heroId &&
          !this.isUnitInKamuiStasis(actor.x, actor.y)
        ) {
          let resolvedAngle = item.angle;
          if (item.targetId !== null) {
            const candidates = this.collectBasicAttackCandidates(actor);
            const target = candidates.find((c) => c.id === item.targetId);
            if (target) {
              resolvedAngle = Math.atan2(target.y - actor.y, target.x - actor.x);
            }
          }
          actor.facingAngle = resolvedAngle;
          this.executeQueuedBasicAttack(actor, resolvedAngle, item.stats, item.mode, item.targetId);
        }
      } else {
        keep.push(item);
      }
    }
    this.pendingBasicAttacks = keep;
  }

  private executeQueuedBasicAttack(
    p: Player,
    angle: number,
    stats: ResolvedBasicAttackStats,
    mode: 'normal' | 'narutoQ' | 'kakashiEmpower' = 'normal',
    preferredTargetId: number | null = null
  ): void {
    const owner = this.getActorOwnerKey(p);
    const cat = getTankCatalog(p.heroId);

    // 1) Naruto Q (Phân Thân Tứ Liên Đạn): 4 piercing wall-passing energy projectiles (480px)
    if (mode === 'narutoQ' && p.heroId === 'naruto') {
      if (isNarutoQShotsActive(p)) {
        p.narutoShots = Math.max(0, p.narutoShots - 1);
        if (p.narutoShots === 0) {
          p.narutoQBuffTimer = 0;
          this.spriteEffects = this.spriteEffects.filter(
            (fx) => !(fx.attachTag === 'narutoQBuff' && fx.attachOwner === owner)
          );
          if (!p.isBot) {
            this.playerBasicAttackDisplayRange = resolveEffectiveBasicAttackRange(p);
          }
        }
        p.comboStep = (p.comboStep % 3) + 1;
        p.comboResetTimer = 1.65;

        const sb = cat?.skillBullets.q;
        const speed = stats.speedWorld || 840;
        const maxRange = 480;
        const muzzleOffset = 18;
        const launchX = p.x + Math.cos(angle) * muzzleOffset;
        const launchY = p.y + Math.sin(angle) * muzzleOffset;
        const power = getPlayerPower(p);
        const startDmg = computeNarutoEnhancedShotDamage(power, 0, p.narutoNineTailsTimer > 0, false);

        const narutoQSlash = buildPixelSlashLayersForComboStep('naruto', p.comboStep, 0, 0.24).swingLayers[0];
        this.spawnAtlasFxLayer(
          owner,
          {
            ...narutoQSlash,
            scale: 5.8,
            offset: { forward: 2.6, up: 1.55 },
            delay: 0,
          },
          launchX,
          launchY,
          angle,
          1
        );
        this.spawnBurst(launchX, launchY, 10, '#fb923c', 45, 175, 2.8, true);

        this.pushPlayerProjectile({
          id: this.nextId++,
          x: launchX,
          y: launchY,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          speed,
          radius: 18,
          damage: startDmg,
          powerSnapshot: power,
          isCrit: false,
          isBasicAttack: true,
          isNarutoEnhanced: true,
          maxRange,
          pierce: true,
          hitIds: new Set(),
          throughWalls: true,
          fromPlayer: !p.isBot,
          life: maxRange / speed,
          maxLife: maxRange / speed,
          color: '#fb923c',
          coreColor: '#fef08a',
          tankId: p.tankId,
          bulletUrl: sb?.url,
          bulletCols: sb?.frameCount,
          bulletFrameWidth: sb?.frameWidth,
          bulletFrameHeight: sb?.frameHeight,
          bulletFps: sb?.fps,
          bulletRenderWidth: sb ? sb.renderWidth * 0.85 : 158,
          bulletRenderHeight: sb ? sb.renderHeight * 0.85 : 244,
          impactAnim: 'normal_bullet_blow',
          impactAnimScale: 0.72,
          elapsed: 0,
        });

        if (cat?.sounds.q || cat?.sounds.basic) {
          this.playSpatialClip(cat.sounds.q ?? cat.sounds.basic, p.isBot ? 0.34 : 0.56, p);
        }
        this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
        this.emitHud(true);
        return;
      }
      stats = resolveHeroBasicAttackStats(p.heroId);
    }

    // 2) Kakashi Passive Empowered Basic Attack (Lôi Độn Thuật): blink up to 300px & strike True Damage + 0.25s stun
    if (mode === 'kakashiEmpower' && p.heroId === 'kakashi') {
      if (isKakashiEmpoweredActive(p)) {
        p.kakashiEmpowerTimer = 0;
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'kakashiEmpower' && fx.attachOwner === owner)
        );
        if (!p.isBot) {
          this.playerBasicAttackDisplayRange = resolveEffectiveBasicAttackRange(p);
        }

        const candidates = this.collectBasicAttackCandidates(p);
        let pickedCandidate =
          preferredTargetId !== null
            ? candidates.find(
                (c) =>
                  c.alive &&
                  c.hp > 0 &&
                  c.id === preferredTargetId &&
                  Math.hypot(c.x - p.x, c.y - p.y) <= 212 + c.radius
              )
            : undefined;
        if (!pickedCandidate) {
          pickedCandidate = selectBasicAttackTarget(p.x, p.y, stats, candidates)?.candidate;
        }

        const startX = p.x;
        const startY = p.y;
        const desiredX = pickedCandidate ? pickedCandidate.x : startX + Math.cos(angle) * 200;
        const desiredY = pickedCandidate ? pickedCandidate.y : startY + Math.sin(angle) * 200;
        const dest = this.computeWorldBlinkDest(startX, startY, desiredX, desiredY, 212, p.radius);
        const blinkAng = pickedCandidate
          ? Math.atan2(pickedCandidate.y - startY, pickedCandidate.x - startX)
          : angle;

        for (let i = 0; i < 4; i++) {
          const t = i / 4;
          this.afterImages.push({
            x: lerp(startX, dest.x, t),
            y: lerp(startY, dest.y, t),
            facingAngle: blinkAng,
            alpha: 0.72,
            tint: '#38bdf8',
          });
        }
        this.spawnBurst(startX, startY, 12, '#38bdf8', 45, 165, 3.0, true);
        p.x = dest.x;
        p.y = dest.y;
        p.facingAngle = blinkAng;
        this.resolveEntityWorld(p, p.radius);
        p.comboStep = (p.comboStep % 3) + 1;
        p.comboResetTimer = 1.65;

        const kakashiEmpowerSlashes = buildPixelSlashLayersForComboStep('kakashi', 4, 0, 0.28).swingLayers;
        for (let i = 0; i < kakashiEmpowerSlashes.length; i++) {
          this.spawnAtlasFxLayer(owner, kakashiEmpowerSlashes[i], dest.x, dest.y, blinkAng, 1);
        }
        this.triggerKakashiThunderStrike(p, dest.x, dest.y, getKakashiEffectivePower(p));
        this.spawnFloatingText(dest.x, dest.y - 36, 'LÔI ĐỘN THUẬT!', '#38bdf8', 1.05);
        this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
        this.emitHud(true);
        return;
      }
      stats = resolveHeroBasicAttackStats(p.heroId);
    }

    if (stats.type === 'cone') {
      const isZoroScatter = isZoroScatterActive(p);
      if (isZoroScatter) {
        p.scatterShots = Math.max(0, p.scatterShots - 1);
        if (p.scatterShots === 0) {
          this.spriteEffects = this.spriteEffects.filter(
            (fx) => !(fx.attachTag === 'zoroScatter' && fx.attachOwner === owner)
          );
          if (!p.isBot) {
            this.playerBasicAttackDisplayRange = this.getActorDisplayBasicAttackRange(p);
          }
        }
        this.emitHud(true);
      }

      p.comboStep = (p.comboStep % 3) + 1;
      p.comboResetTimer = 1.65;

      const sakuga = resolveMeleeSakugaComboVfx(p.heroId, p.comboStep);
      const slashColor = isZoroScatter
        ? ZORO_SKINS[p.zoroSkin].accentColor
        : sakuga?.accentColor ??
          (p.heroId === 'naruto'
            ? '#fb923c'
            : p.heroId === 'kakashi' || p.heroId === 'sasuke'
              ? '#38bdf8'
              : p.heroId === 'panda'
                ? '#f59e0b'
                : p.heroId === 'luffy'
                  ? '#ef4444'
                  : '#3bf0e4');
      const scatterScaleMult = isZoroScatter ? 1.24 : 1;

      if (isPixelSlashHeroId(p.heroId)) {
        const pxSlashes = buildPixelSlashLayersForComboStep(p.heroId, p.comboStep, 0, 0.26).swingLayers;
        for (let i = 0; i < pxSlashes.length; i++) {
          this.spawnAtlasFxLayer(owner, pxSlashes[i], p.x, p.y, angle, scatterScaleMult);
        }
        this.spawnBurst(
          p.x + Math.cos(angle) * (stats.rangeWorld * 0.52),
          p.y + Math.sin(angle) * (stats.rangeWorld * 0.52),
          isZoroScatter ? 11 : 6,
          slashColor,
          42,
          isZoroScatter ? 185 : 140,
          isZoroScatter ? 2.9 : 2.4,
          true
        );
      } else if (sakuga) {
        const primaryOffset = Math.min(sakuga.forwardOffset, stats.rangeWorld * 0.92);
        this.spawnSpriteEffect(
          sakuga.slashAnim,
          p.x + Math.cos(angle) * primaryOffset,
          p.y + Math.sin(angle) * primaryOffset,
          angle,
          sakuga.slashScale * scatterScaleMult,
          false,
          false,
          p.tankId,
          undefined,
          owner,
          sakuga.playbackRate,
          undefined,
          false,
          undefined,
          undefined,
          sakuga.flipY,
          sakuga.tiltRad
        );
        if (sakuga.secondarySlash) {
          const sec = sakuga.secondarySlash;
          const secOffset = Math.min(sec.forwardOffset, stats.rangeWorld * 0.92);
          this.spawnSpriteEffect(
            sec.anim,
            p.x + Math.cos(angle) * secOffset,
            p.y + Math.sin(angle) * secOffset,
            angle,
            sec.scale * scatterScaleMult,
            false,
            false,
            p.tankId,
            undefined,
            owner,
            sec.playbackRate,
            undefined,
            false,
            undefined,
            undefined,
            sec.flipY,
            sec.tiltRad
          );
        }
        if (sakuga.finisherBurst) {
          const burst = sakuga.finisherBurst;
          const burstOffset = Math.min(burst.forwardOffset, stats.rangeWorld);
          this.spawnSpriteEffect(
            burst.anim,
            p.x + Math.cos(angle) * burstOffset,
            p.y + Math.sin(angle) * burstOffset,
            angle,
            burst.scale * scatterScaleMult,
            false,
            false,
            p.tankId,
            undefined,
            owner,
            burst.playbackRate
          );
        }
        this.spawnBurst(
          p.x + Math.cos(angle) * (stats.rangeWorld * 0.52),
          p.y + Math.sin(angle) * (stats.rangeWorld * 0.52),
          sakuga.finisherBurst || isZoroScatter ? 11 : 6,
          slashColor,
          42,
          sakuga.finisherBurst || isZoroScatter ? 185 : 140,
          sakuga.finisherBurst || isZoroScatter ? 2.9 : 2.4,
          true
        );
      } else {
        const coneRad = (stats.coneDeg * Math.PI) / 180;
        this.slashes.push({
          x: p.x,
          y: p.y,
          angle,
          arc: coneRad,
          radius: stats.rangeWorld,
          comboStep: p.comboStep,
          life: 0.16,
          maxLife: 0.16,
          swordLevel: 1,
          color: slashColor,
        });
        this.spawnBurst(
          p.x + Math.cos(angle) * (stats.rangeWorld * 0.5),
          p.y + Math.sin(angle) * (stats.rangeWorld * 0.5),
          10,
          slashColor,
          45,
          170,
          2.8,
          true
        );
      }

      const candidates = this.collectBasicAttackCandidates(p);
      const hits = selectConeHitTargets(
        p.x,
        p.y,
        angle,
        stats.rangeWorld,
        stats.coneDeg,
        stats.maxTargets,
        candidates
      );

      let anyCrit = false;
      const nineTailsActive = p.heroId === 'naruto' && p.narutoNineTailsTimer > 0;
      const sasukeSusanooActive = p.heroId === 'sasuke' && p.sasukeSusanooTimer > 0;
      for (const hit of hits) {
        const rolled = rollBasicAttackDamage(stats, this.rng.next());
        const lvlMult = this.getEffectiveActorLevelDamageMult(p);
        const dmgWithLvl =
          lvlMult === 1 ? rolled.damage : Math.max(1, Math.round(rolled.damage * lvlMult));
        const finalDamage = nineTailsActive
          ? Math.max(1, Math.round(dmgWithLvl * 1.5))
          : dmgWithLvl;
        const isCrit = rolled.isCrit;
        if (isCrit) anyCrit = true;
        const hitAng = Math.atan2(hit.y - p.y, hit.x - p.x);

        if (sakuga) {
          this.spawnSpriteEffect(
            sakuga.impactAnim,
            hit.x,
            hit.y,
            hitAng,
            sakuga.impactScale * (isCrit ? 1.15 : 1.0),
            false,
            false,
            p.tankId,
            undefined,
            owner,
            1.1
          );
        }

        if (hit.isHero) {
          const opp = this.isMultiHeroMode()
            ? this.getActorById(hit.id)
            : this.getOpponentFighter(p);
          if (opp && opp.id === hit.id && isHostile(p, opp)) {
            let bonusTrue = 0;
            if (p.heroId === 'naruto') {
              applyNarutoBasicHitPassive(p, opp);
              const cloneRes = applyNarutoCloneStack(opp);
              if (cloneRes.triggered) {
                bonusTrue = cloneRes.trueDamage;
                this.spawnSpriteEffect('yingfenshenjiansu', opp.x, opp.y, 0, 1.05, false, false, '10000044');
                this.spawnFloatingText(opp.x, opp.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
              }
            } else if (p.heroId === 'zoro' && opp.oniMarkTimer > 0) {
              triggerZoroOniMarkHit(p);
              opp.oniMarkTimer = 3.0;
            }
            this.damageFighter(opp, p, finalDamage + bonusTrue, p.x, p.y, {
              knockback: 0,
              isBasicAttack: true,
              hitstopSec: 0,
              isCrit,
              lifesteal: nineTailsActive ? 0.5 : undefined,
              appliesAmaterasu: sasukeSusanooActive,
              amaterasuForm: sasukeSusanooActive,
            });
          }
        } else {
          const en = this.enemies.find((e) => e.id === hit.id && e.aiState !== 'ko');
          if (en) {
            let bonusTrue = 0;
            if (p.heroId === 'naruto') {
              applyNarutoBasicHitPassive(p);
              const cloneRes = applyNarutoCloneStack(en);
              if (cloneRes.triggered) {
                bonusTrue = cloneRes.trueDamage;
                this.spawnSpriteEffect('yingfenshenjiansu', en.x, en.y, 0, 1.05, false, false, '10000044');
                this.spawnFloatingText(en.x, en.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
              }
            } else if (p.heroId === 'zoro' && en.oniMarkTimer > 0) {
              triggerZoroOniMarkHit(p);
              en.oniMarkTimer = 3.0;
            }
            this.damageEnemy(
              en,
              finalDamage + bonusTrue,
              hitAng,
              stats.archetype === 'fighter' ? 120 : 85,
              isCrit,
              false,
              {
                lifesteal: nineTailsActive ? 0.5 : undefined,
                appliesAmaterasu: sasukeSusanooActive,
                amaterasuForm: sasukeSusanooActive,
              }
            );
          }
        }
      }

      if (hits.length > 0) {
        this.sfx.playHit(anyCrit, this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
      }
      if (cat?.sounds.basic) {
        this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.3 : 0.48, p);
      } else if (p.heroId === 'sasuke') {
        this.sfx.playSasukeChidori((p.isBot ? 0.34 : 0.56) * this.getActorSkillAudioScale(p));
      }
      this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
      if (p.heroId === 'naruto' && hits.length > 0) {
        this.narutoFocusTargetByOwner[owner] = { id: hits[0].id, timer: 2.0 };
      }
      if (this.isPvpCombat || this.isMultiHeroMode()) {
        const oppClones = this.narutoClones.filter((c) => {
          if (c.hp <= 0 || c.life <= 0) return false;
          if (this.isMultiHeroMode()) {
            const master = this.resolveCloneMasterActor(c);
            return Boolean(master && isHostile(p, master));
          }
          const oppOwner: 'player' | 'bot' = owner === 'player' ? 'bot' : 'player';
          return c.owner === oppOwner;
        });
        if (oppClones.length > 0) {
          const cloneHits = selectConeHitTargets(
            p.x,
            p.y,
            angle,
            stats.rangeWorld,
            stats.coneDeg,
            oppClones.length,
            oppClones.map((c) => ({
              id: c.id,
              x: c.x,
              y: c.y,
              radius: c.radius,
              hp: c.hp,
              isHero: false,
              alive: c.hp > 0,
            }))
          );
          for (const cHit of cloneHits) {
            const cObj = oppClones.find((c) => c.id === cHit.id);
            if (!cObj) continue;
            const rolled = rollBasicAttackDamage(stats, this.rng.next());
            const lvlMult = this.getEffectiveActorLevelDamageMult(p);
            const cloneDmg =
              lvlMult === 1 ? rolled.damage : Math.max(1, Math.round(rolled.damage * lvlMult));
            this.damageNarutoClone(cObj, cloneDmg, p.x, p.y);
          }
        }
      }
      return;
    }

    // Apocalypse 3-round scatter/burst passive or post-cast rapid fire
    if (p.heroId === 'apocalypse') {
      const apocBurst = consumeApocalypseBurstState(p);
      if (apocBurst.fireBurst) {
        const power = getPlayerPower(p);
        this.fireApocBasicBullet(p, angle, power);
        this.delayedEvents.push(
          {
            id: this.nextId++,
            remaining: 0.08,
            kind: 'apocBurstShot',
            dirX: Math.cos(angle + 0.045),
            dirY: Math.sin(angle + 0.045),
            power,
            owner,
            ownerActorId: p.id,
          },
          {
            id: this.nextId++,
            remaining: 0.16,
            kind: 'apocBurstShot',
            dirX: Math.cos(angle - 0.045),
            dirY: Math.sin(angle - 0.045),
            power,
            owner,
            ownerActorId: p.id,
          }
        );
        this.emitHud(true);
        this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
        return;
      }
    }

    // Projectile basic attack (marksman / mage)
    const rolledProj = rollBasicAttackDamage(stats, this.rng.next());
    const lvlMultProj = this.getEffectiveActorLevelDamageMult(p);
    const damage =
      lvlMultProj === 1
        ? rolledProj.damage
        : Math.max(1, Math.round(rolledProj.damage * lvlMultProj));
    const isCrit = rolledProj.isCrit;
    const speed = stats.speedWorld;
    const radius = Math.max(4, stats.widthWorld * 0.5);
    const maxRange = stats.rangeWorld;
    const muzzleOffset = Math.min(18, maxRange * 0.12);
    const launchX = p.x + Math.cos(angle) * muzzleOffset;
    const launchY = p.y + Math.sin(angle) * muzzleOffset;
    const bb = cat?.basicBullet;

    // Kurumi empowered piercing beam after Q (370210 / 370220)
    if (p.heroId === 'kurumi' && p.kurumiEmpoweredBeam > 0 && p.kurumiEmpoweredTimer > 0) {
      const isCritBeam = p.kurumiEmpoweredBeam === 2;
      p.kurumiEmpoweredBeam = 0;
      p.kurumiEmpoweredTimer = 0;
      const beamPower = getPlayerPower(p);
      const beamHit = this.fireKurumiBeam(
        p.x,
        p.y,
        angle,
        beamPower * (isCritBeam ? 4.5 : 2.25),
        p,
        owner,
        isCritBeam,
        false
      );
      if (beamHit) {
        if (isCritBeam) {
          const heal = Math.max(1, Math.round(beamPower * 2.09));
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.spawnFloatingText(p.x, p.y - 34, `+${heal} HP (BẠO KÍCH)`, '#4ade80', 1.05);
        } else {
          p.kurumiComboCount = Math.min(2, p.kurumiComboCount + 1);
          p.kurumiComboTimer = 10.0;
        }
      }
      this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
      return;
    }

    // Shadowblade Q-empowered bouncing shadow orb (383211)
    if (p.heroId === 'shadowblade' && p.shadowEmpoweredTimer > 0) {
      p.shadowEmpoweredTimer = 0;
      const orbSpec = cat?.skillBullets.q;
      const orbDmg = Math.max(1, Math.round(getPlayerPower(p) * 1.97));
      const orbSpeed = 820;
      const muzzle = 18;
      this.pushPlayerProjectile({
        id: this.nextId++,
        x: p.x + Math.cos(angle) * muzzle,
        y: p.y + Math.sin(angle) * muzzle,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(angle) * orbSpeed,
        vy: Math.sin(angle) * orbSpeed,
        speed: orbSpeed,
        radius: 22,
        damage: orbDmg,
        isBasicAttack: true,
        isSkill: true,
        isShadowEmpoweredOrb: true,
        shadowBounceCount: 0,
        shadowBounceMax: 3, // 1 initial + 3 bounces = 4 targets total
        explosionRadius: 96,
        throughWalls: true,
        slowDuration: 1.5,
        slowPct: 0.75,
        maxRange: 300,
        pierce: false,
        hitIds: new Set(),
        fromPlayer: !p.isBot,
        life: 300 / orbSpeed,
        maxLife: 300 / orbSpeed,
        color: '#a78bfa',
        coreColor: '#f5d0fe',
        tankId: p.tankId,
        bulletUrl: orbSpec?.url,
        bulletCols: orbSpec?.frameCount,
        bulletFrameWidth: orbSpec?.frameWidth,
        bulletFrameHeight: orbSpec?.frameHeight,
        bulletFps: orbSpec?.fps,
        bulletRenderWidth: orbSpec?.renderWidth,
        bulletRenderHeight: orbSpec?.renderHeight,
        elapsed: 0,
      });
      this.spawnBurst(p.x + Math.cos(angle) * muzzle, p.y + Math.sin(angle) * muzzle, 10, '#a78bfa', 45, 160, 2.8, true);
      this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
      return;
    }

    const projColor =
      p.heroId === 'apocalypse'
        ? '#e58253'
        : p.heroId === 'chopper'
          ? '#8bcf76'
          : p.heroId === 'doraemon'
            ? '#38bdf8'
            : p.heroId === 'kurumi'
              ? '#f43f5e'
              : p.heroId === 'thanhgiong'
                ? '#fbbf24'
                : p.heroId === 'shadowblade'
                  ? '#a78bfa'
                  : '#60a5fa';
    const coreColor = isCrit ? '#ffd166' : '#ffffff';
    const isThachPierce = p.heroId === 'thanhgiong' && p.thachSpaceTimer > 0;
    const activeBullet =
      isThachPierce && cat?.skillBullets.r ? cat.skillBullets.r : bb;
    const finalDamage =
      p.heroId === 'shadowblade'
        ? Math.max(1, Math.round(getPlayerPower(p)))
        : p.heroId === 'kurumi'
          ? Math.max(1, Math.round(getPlayerPower(p) * 1.5))
          : p.heroId === 'thanhgiong'
            ? Math.max(1, Math.round(getPlayerPower(p) * 1.5 * (p.thachSpaceTimer > 0 ? 1.25 : 1)))
            : damage;

    if (isThachPierce) {
      this.playSpatialClip(cat?.sounds.rProjectile ?? cat?.sounds.q, p.isBot ? 0.34 : 0.62, p);
      this.spawnSpriteEffect(
        'skill_houyi03',
        p.x + Math.cos(angle) * 20,
        p.y + Math.sin(angle) * 20,
        angle,
        0.78,
        false,
        false,
        '10000063',
        undefined,
        owner,
        1.25
      );
    }

    if (p.heroId === 'thor') {
      this.spawnThorElectricBurst(launchX, launchY, 'light');
    } else {
      this.spawnBurst(launchX, launchY, 5, projColor, 35, 130, 2.4, true);
    }

    this.pushPlayerProjectile({
      id: this.nextId++,
      x: launchX,
      y: launchY,
      startX: p.x,
      startY: p.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      radius: isThachPierce ? Math.max(radius, 18) : radius,
      damage: finalDamage,
      isCrit,
      isBasicAttack: true,
      isKurumiBasic: p.heroId === 'kurumi',
      isThachSpaceArrow: isThachPierce,
      isShadowBasic: p.heroId === 'shadowblade',
      maxRange,
      pierce: isThachPierce,
      hitIds: new Set(),
      fromPlayer: !p.isBot,
      life: maxRange / speed,
      maxLife: maxRange / speed,
      color: projColor,
      coreColor,
      tankId: p.tankId,
      bulletUrl: activeBullet?.url,
      bulletCols: activeBullet?.frameCount,
      bulletFrameWidth: activeBullet?.frameWidth,
      bulletFrameHeight: activeBullet?.frameHeight,
      bulletFps: activeBullet?.fps,
      bulletRenderWidth: activeBullet
        ? Math.max(
            stats.widthWorld * 2.2,
            activeBullet.renderWidth * (isThachPierce ? 1.45 : 0.85)
          )
        : stats.widthWorld * 2.2,
      bulletRenderHeight: activeBullet
        ? Math.max(
            stats.widthWorld * 2.2,
            activeBullet.renderHeight * (isThachPierce ? 1.45 : 0.85)
          )
        : stats.widthWorld * 2.2,
      impactAnim: p.heroId === 'apocalypse' ? 'tianqi03_blow' : 'normal_bullet_blow02',
      impactAnimScale: p.heroId === 'apocalypse' ? 0.44 : 0.65,
      isSpherical: p.heroId === 'apocalypse',
      elapsed: 0,
    });

    if (p.heroId === 'doraemon') {
      this.sfx.playDoraemonBasic((p.isBot ? 0.55 : 0.85) * this.getActorSkillAudioScale(p));
    } else if (cat?.sounds.basic) {
      this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.28 : 0.44, p);
    }
    this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
  }

  private spawnNarutoRasenshuriken(
    originX: number,
    originY: number,
    master: Player,
    aimX: number,
    aimY: number,
    power: number,
    damageScale: number
  ): void {
    const cat = getTankCatalog('naruto')!;
    const sb = cat.skillBullets.r!;
    const bounds = this.getActiveWorldBounds();
    const rawAimAngle = Math.atan2(aimY - originY, aimX - originX);
    const rawDist = Math.hypot(aimX - originX, aimY - originY);
    const targetDist = clamp(rawDist, 48, 212);
    const tx = clamp(originX + Math.cos(rawAimAngle) * targetDist, bounds.minX + 40, bounds.maxX - 40);
    const ty = clamp(originY + Math.sin(rawAimAngle) * targetDist, bounds.minY + 40, bounds.maxY - 40);
    const finalAimAngle = Math.atan2(ty - originY, tx - originX);
    if (damageScale >= 1) {
      master.facingAngle = finalAimAngle;
      master.attackTimer = 0.24;
      this.triggerTankSpriteAttack(master);
    }
    const muzzleX = originX + Math.cos(finalAimAngle) * 20;
    const muzzleY = originY + Math.sin(finalAimAngle) * 20;
    const flightDist = Math.max(12, Math.hypot(tx - muzzleX, ty - muzzleY));
    const flightAngle = Math.atan2(ty - muzzleY, tx - muzzleX);
    const speed = 760;
    const flightTime = flightDist / speed;
    const scaledPower = power * damageScale;
    this.pushPlayerProjectile({
      id: this.nextId++,
      x: muzzleX,
      y: muzzleY,
      startX: originX,
      startY: originY,
      vx: Math.cos(flightAngle) * speed,
      vy: Math.sin(flightAngle) * speed,
      speed,
      radius: 22,
      damage: Math.max(1, Math.round(scaledPower * 3.5)),
      powerSnapshot: scaledPower,
      fromPlayer: !master.isBot,
      life: flightTime,
      maxLife: flightTime,
      targetX: tx,
      targetY: ty,
      color: '#f97316',
      coreColor: '#fef08a',
      explosionRadius: 144,
      isSkill: true,
      throughWalls: true,
      isNarutoShuriken: true,
      tankId: '10000044',
      bulletUrl: sb.url,
      bulletCols: sb.frameCount,
      bulletFrameWidth: sb.frameWidth,
      bulletFrameHeight: sb.frameHeight,
      bulletFps: sb.fps,
      bulletRenderWidth: sb.renderWidth * 0.75 * (damageScale < 1 ? 0.85 : 1),
      bulletRenderHeight: sb.renderHeight * 0.75 * (damageScale < 1 ? 0.85 : 1),
      impactAnim: 'skill_xuanwo_k01',
      impactAnimScale: 0.95 * (damageScale < 1 ? 0.85 : 1),
      elapsed: 0,
    });
    if (damageScale >= 1) {
      this.playSpatialClip(cat.sounds.r, master.isBot ? 0.5 : 0.72, master);
    }
    this.spawnBurst(muzzleX, muzzleY, damageScale < 1 ? 8 : 12, '#fb923c', 55, 190, 3.2, true);
  }

  private spawnNarutoWhiteSmoke(x: number, y: number, scale = 1): void {
    const count = Math.max(8, Math.round(18 * scale));
    this.spawnBurst(x, y, count, '#ffffff', 38 * scale, 165 * scale, 4.6 * scale, true);
    this.spawnBurst(x, y, Math.max(6, Math.round(12 * scale)), '#e2e8f0', 22 * scale, 110 * scale, 5.2 * scale, true);
  }

  private damageNarutoClone(clone: NarutoCloneState, amount: number, fromX: number, fromY: number): void {
    if (clone.hp <= 0 || clone.life <= 0) return;
    const dmg = Math.max(1, Math.round(amount));
    clone.hp = Math.max(0, clone.hp - dmg);
    clone.hitFlashTimer = 0.1;
    clone.squashX = 1.2;
    clone.squashY = 0.82;
    const ang = Math.atan2(clone.y - fromY, clone.x - fromX);
    const kbDest = this.computeWorldSafeMoveDest(
      clone.x,
      clone.y,
      Math.cos(ang),
      Math.sin(ang),
      18,
      clone.radius
    );
    clone.x = kbDest.x;
    clone.y = kbDest.y;
    this.spawnFloatingText(clone.x, clone.y - 26, `-${dmg}`, '#fca5a5', 0.85);
    this.spawnBurst(clone.x, clone.y, 6, '#f8fafc', 30, 120, 2.4, true);
  }

  private triggerNarutoCloneE(
    clone: NarutoCloneState,
    master: Player,
    aimX: number,
    aimY: number,
    fallbackAimAngle: number,
    power: number
  ): boolean {
    const cloneAimAngle = resolveNarutoCloneEAimAngle(
      clone.x,
      clone.y,
      aimX,
      aimY,
      fallbackAimAngle
    );
    const dest = this.computeWorldSafeMoveDest(
      clone.x,
      clone.y,
      Math.cos(cloneAimAngle),
      Math.sin(cloneAimAngle),
      NARUTO_CLONE_E_RANGE_PX,
      clone.radius
    );
    const motion = createNarutoCloneEDashMotion(
      clone.x,
      clone.y,
      dest.x,
      dest.y,
      power * NARUTO_CLONE_DAMAGE_RATIO,
      'narutoDash'
    );
    if (!motion) return false;

    const owner = clone.owner;
    clone.facingAngle = cloneAimAngle;
    clone.attackTimer = 0.24;
    clone.attackDuration = 0.24;
    clone.forcedMotion = motion;
    this.spriteEffects = this.spriteEffects.filter(
      (fx) => !(fx.attachCloneId === clone.id && fx.attachTag === 'narutoDash')
    );
    this.spawnSpriteEffect(
      'buff_xuanwo_r01',
      clone.x,
      clone.y,
      cloneAimAngle,
      0.78,
      false,
      true,
      '10000044',
      'narutoDash',
      owner,
      1,
      undefined,
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      clone.id
    );
    this.spawnBurst(clone.x, clone.y, 10, '#f97316', 50, 180, 3.0, true);
    void master;
    return true;
  }

  private detonateNarutoCloneE(
    clone: NarutoCloneState,
    master: Player,
    fm: NarutoCloneForcedMotion
  ): void {
    const spd = Math.max(1, Math.hypot(fm.vx, fm.vy));
    const ux = fm.vx / spd;
    const uy = fm.vy / spd;
    const cat = getTankCatalog('naruto');
    const blastDmg = Math.max(1, Math.round(fm.power * NARUTO_CLONE_E_POWER_MULT));
    const blastRadius = NARUTO_CLONE_E_BLAST_RADIUS_PX;
    const owner = clone.owner;

    this.spawnSpriteEffect(
      'skill_xuanwo_r01',
      clone.x,
      clone.y,
      0,
      0.96,
      false,
      false,
      '10000044',
      undefined,
      owner,
      1,
      undefined,
      true
    );
    this.spawnBurst(clone.x, clone.y, 18, '#f97316', 65, 250, 3.8, true);
    this.spawnBurst(clone.x, clone.y, 12, '#fef08a', 48, 190, 2.9, true);
    this.spawnFloatingText(clone.x, clone.y - 34, 'RASENGAN!', '#fb923c', 1.0);
    this.playSpatialClip(cat?.sounds.e, 0.45, clone);

    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(master)) {
        const d = Math.hypot(opp.x - clone.x, opp.y - clone.y);
        if (d <= blastRadius + opp.radius) {
          if (d > NARUTO_CLONE_E_PULL_DIST_PX) {
            const pullX = (opp.x - clone.x) / d;
            const pullY = (opp.y - clone.y) / d;
            const pullDest = this.computeWorldSafeMoveDest(
              opp.x,
              opp.y,
              -pullX,
              -pullY,
              d - NARUTO_CLONE_E_PULL_DIST_PX,
              opp.radius
            );
            opp.x = pullDest.x;
            opp.y = pullDest.y;
          }
          this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.82, false, false, '10000044');
          this.damageFighter(opp, master, blastDmg, clone.x, clone.y, {
            knockback: 45,
            isCrit: true,
            isSkill: true,
            stunDuration: 0.6,
            slowDuration: 1.5,
            slowPct: 0.5,
          });
          this.narutoFocusTargetByOwner[owner] = { id: opp.id, timer: 2.0 };
        }
      }
    } else if (!master.isBot) {
      let focusedEnemyId: number | null = null;
      for (const en of this.enemies) {
        if (en.aiState === 'ko' || en.hp <= 0) continue;
        const d = Math.hypot(en.x - clone.x, en.y - clone.y);
        if (d <= blastRadius + en.radius) {
          if (d > NARUTO_CLONE_E_PULL_DIST_PX) {
            const pullX = (en.x - clone.x) / d;
            const pullY = (en.y - clone.y) / d;
            const pullDest = this.computeWorldSafeMoveDest(
              en.x,
              en.y,
              -pullX,
              -pullY,
              d - NARUTO_CLONE_E_PULL_DIST_PX,
              en.radius
            );
            en.x = pullDest.x;
            en.y = pullDest.y;
          }
          en.stunTimer = Math.max(en.stunTimer, 0.6);
          en.slowTimer = Math.max(en.slowTimer, 1.5);
          en.slowPct = Math.max(en.slowPct, 0.5);
          this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.82, false, false, '10000044');
          this.damageEnemy(
            en,
            blastDmg,
            Math.atan2(en.y - clone.y, en.x - clone.x),
            45,
            true,
            true
          );
          if (focusedEnemyId === null) focusedEnemyId = en.id;
        }
      }
      if (focusedEnemyId !== null) {
        this.narutoFocusTargetByOwner[owner] = { id: focusedEnemyId, timer: 2.0 };
      }
    }

    const retreatDest = this.computeWorldSafeMoveDest(
      clone.x,
      clone.y,
      -ux,
      -uy,
      NARUTO_CLONE_E_RETREAT_PX,
      clone.radius
    );
    clone.forcedMotion = createNarutoCloneEDashMotion(
      clone.x,
      clone.y,
      retreatDest.x,
      retreatDest.y,
      fm.power,
      'narutoRetreat'
    );
  }

  private executeNarutoCloneBasicAttack(
    clone: NarutoCloneState,
    master: Player,
    angle: number,
    preferredTargetId: number | null,
    attackCycleSec: number
  ): void {
    const owner = clone.owner;
    const heroData = getMobaBasicAttackHeroData('naruto');
    const variantIdx = clone.comboStep % heroData.variants.length;
    const variant = heroData.variants[variantIdx];
    clone.comboStep = (variantIdx + 1) % heroData.variants.length;
    clone.facingAngle = angle;

    const baseCycleSec = 1 / Math.max(0.05, heroData.baseAS);
    const scaleRatio = clamp(attackCycleSec / baseCycleSec, 0.25, 2.5);
    const baseSpriteDur = getHeroSpriteAttackDuration('naruto');
    clone.attackDuration =
      baseSpriteDur > 0
        ? Math.min(attackCycleSec, Math.max(0.42, baseSpriteDur * clamp(scaleRatio, 0.75, 1.35)))
        : Math.max(0.24, attackCycleSec * 0.65);
    clone.attackTimer = attackCycleSec;

    for (let i = 0; i < variant.swingLayers.length; i++) {
      const scaledLayer = scaleAtlasLayerForCycle(
        variant.swingLayers[i],
        baseCycleSec,
        attackCycleSec
      );
      this.spawnAtlasFxLayer(owner, scaledLayer, clone.x, clone.y, angle, 0.88);
    }

    const cat = getTankCatalog('naruto');
    if (cat?.sounds.basic) {
      this.playSpatialClip(cat.sounds.basic, 0.24, clone);
    }

    const attackRangeWorld = mobaMetersToWorld(heroData.attackRangeMeters);
    const candidates = this.collectBasicAttackCandidates(master);
    let chosen: BasicAttackTargetCandidate | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!c.alive || c.hp <= 0) continue;
      const edgeDist = computeEdgeToEdgeDistanceWorld(
        clone.x,
        clone.y,
        clone.radius,
        c.x,
        c.y,
        c.radius
      );
      if (edgeDist > attackRangeWorld + 6) continue;
      if (preferredTargetId !== null && c.id === preferredTargetId) {
        chosen = c;
        break;
      }
      if (edgeDist < bestDist) {
        bestDist = edgeDist;
        chosen = c;
      }
    }

    if (!chosen) return;

    const swordMult = 1 + Math.max(0, master.swordLevel - 1) * 0.25;
    const lvlMult = this.getEffectiveActorLevelDamageMult(master);
    const nineTailsActive = master.narutoNineTailsTimer > 0;
    const cloneBaseDmg = Math.max(
      1,
      Math.round(
        heroData.baseDamage *
          swordMult *
          lvlMult *
          (nineTailsActive ? 1.5 : 1) *
          NARUTO_CLONE_DAMAGE_RATIO
      )
    );
    const lifesteal = nineTailsActive ? 0.5 : undefined;
    const hitAng = Math.atan2(chosen.y - clone.y, chosen.x - clone.x);
    const impactRatio = clamp(attackCycleSec / baseCycleSec, 0.15, 4.0);

    for (let i = 0; i < variant.impactLayers.length; i++) {
      const layer = variant.impactLayers[i];
      const scaledLayer: AtlasFxLayerSpec = {
        ...layer,
        fps: Math.max(1, layer.fps / impactRatio),
        delay: 0,
        duration: layer.duration !== undefined ? layer.duration * impactRatio : undefined,
      };
      this.spawnAtlasFxLayer(owner, scaledLayer, chosen.x, chosen.y, hitAng, 0.88);
    }

    if (chosen.isHero) {
      const opp = this.isMultiHeroMode()
        ? this.getActorById(chosen.id)
        : this.getOpponentFighter(master);
      if (opp && opp.id === chosen.id && opp.hp > 0 && isHostile(master, opp)) {
        applyNarutoBasicHitPassive(master, opp);
        const cloneRes = applyNarutoCloneStack(opp);
        let bonusTrue = 0;
        if (cloneRes.triggered) {
          bonusTrue = Math.max(1, Math.round(cloneRes.trueDamage * NARUTO_CLONE_DAMAGE_RATIO));
          this.spawnSpriteEffect(
            'yingfenshenjiansu',
            opp.x,
            opp.y,
            0,
            1.0,
            false,
            false,
            '10000044'
          );
          this.spawnFloatingText(
            opp.x,
            opp.y - 36,
            `ẢNH PHÂN THÂN +${bonusTrue}`,
            '#fb923c',
            1.0
          );
        }
        this.damageFighter(opp, master, cloneBaseDmg + bonusTrue, clone.x, clone.y, {
          knockback: 0,
          isCrit: false,
          stunDuration: 0,
          lifesteal,
          suppressHitVfx: true,
          whiteFlashDuration: MOBA_WHITE_FLASH_SEC,
        });
        this.sfx.playHit(false, this.getSpatialAudioScale(clone.x, clone.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
      }
    } else {
      const en = this.enemies.find((e) => e.id === chosen.id && e.aiState !== 'ko' && e.hp > 0);
      if (en) {
        applyNarutoBasicHitPassive(master);
        const cloneRes = applyNarutoCloneStack(en);
        let bonusTrue = 0;
        if (cloneRes.triggered) {
          bonusTrue = Math.max(1, Math.round(cloneRes.trueDamage * NARUTO_CLONE_DAMAGE_RATIO));
          this.spawnSpriteEffect(
            'yingfenshenjiansu',
            en.x,
            en.y,
            0,
            1.0,
            false,
            false,
            '10000044'
          );
          this.spawnFloatingText(
            en.x,
            en.y - 36,
            `ẢNH PHÂN THÂN +${bonusTrue}`,
            '#fb923c',
            1.0
          );
        }
        this.damageEnemy(en, cloneBaseDmg + bonusTrue, hitAng, 0, false, false, {
          stunDuration: 0,
          lifesteal,
          suppressHitVfx: true,
          whiteFlashDuration: MOBA_WHITE_FLASH_SEC,
        });
        this.sfx.playHit(false, this.getSpatialAudioScale(clone.x, clone.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
      }
    }
  }

  private updateNarutoClones(dt: number): void {
    if (this.narutoClones.length === 0) return;
    const keep: NarutoCloneState[] = [];
    let removedAnyPlayerClone = false;
    const narutoBasicData = getMobaBasicAttackHeroData('naruto');

    for (const clone of this.narutoClones) {
      const master = this.resolveCloneMasterActor(clone);
      if (!master || master.hp <= 0 || master.heroId !== 'naruto' || clone.hp <= 0) {
        this.spawnNarutoWhiteSmoke(clone.x, clone.y, 0.9);
        this.spriteEffects = this.spriteEffects.filter((fx) => fx.attachCloneId !== clone.id);
        if (clone.owner === 'player') removedAnyPlayerClone = true;
        continue;
      }

      const slowScale = master.slowTimer > 0 ? clamp(1 - master.slowPct, 0.25, 1) : 1;
      const speedMult = (1 + (master.speedBoostTimer > 0 ? master.speedBoostPct : 0)) * slowScale;
      const masterMoveSpeed = master.rootTimer > 0 ? 0 : 117.5 * speedMult;
      const attackCycleSec =
        master.mobaAutoAttack &&
        master.mobaAutoAttack.heroId === 'naruto' &&
        master.mobaAutoAttack.attackCycleSec > 0
          ? master.mobaAutoAttack.attackCycleSec
          : computeAttackTiming(
              narutoBasicData.baseAS,
              isLevelingEnabled(this.mode) && !master.isBot
                ? Math.min(
                    getBalance().stats.caps.attackSpeedBonusPct / 100,
                    getModeLevelAttackSpeedBonusRatio(this.mode, master.level ?? 1)
                  )
                : 0,
              narutoBasicData.windupRatio
            )
              .attackCycleSec;
      const attackRangeWorld = mobaMetersToWorld(narutoBasicData.attackRangeMeters) + master.radius;
      const focusState = this.narutoFocusTargetByOwner[clone.owner];
      const candidates = this.collectBasicAttackCandidates(master);

      const decision = stepNarutoCloneSunAI(
        clone,
        {
          x: master.x,
          y: master.y,
          facingAngle: master.facingAngle,
          isMoving: master.isMoving,
          radius: master.radius,
          maxHp: master.maxHp,
          moveSpeed: masterMoveSpeed,
          attackCooldownSec: attackCycleSec,
          attackRangeWorld,
          dashRangeWorld: 0,
          focusTargetId: focusState.timer > 0 ? focusState.id : null,
        },
        candidates,
        dt
      );

      if (!decision.alive) {
        this.spawnNarutoWhiteSmoke(clone.x, clone.y, 0.95);
        this.spriteEffects = this.spriteEffects.filter((fx) => fx.attachCloneId !== clone.id);
        if (clone.owner === 'player') removedAnyPlayerClone = true;
        continue;
      }

      if (clone.forcedMotion) {
        const fm = clone.forcedMotion;
        clone.x += fm.vx * dt;
        clone.y += fm.vy * dt;
        clone.walkDist += Math.hypot(fm.vx, fm.vy) * dt;
        clone.moveAnimTime += dt;
        clone.isMoving = true;
        this.resolveEntityWorld(clone, clone.radius);
        fm.remaining -= dt;

        let detonated = false;
        if (fm.kind === 'narutoDash') {
          if (this.vfxRng.next() < 0.7) {
            this.afterImages.push({
              x: clone.x,
              y: clone.y,
              facingAngle: clone.facingAngle,
              alpha: 0.55,
              tint: '#fb923c',
            });
          }
          let contact = false;
          if (this.isPvpCombat || this.isMultiHeroMode()) {
            for (const opp of this.getHostileFighters(master)) {
              if (
                Math.hypot(opp.x - clone.x, opp.y - clone.y) <=
                clone.radius + opp.radius + NARUTO_CLONE_E_CONTACT_PAD_PX
              ) {
                contact = true;
                break;
              }
            }
          } else if (!master.isBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko' || en.hp <= 0) continue;
              if (
                Math.hypot(en.x - clone.x, en.y - clone.y) <=
                clone.radius + en.radius + NARUTO_CLONE_E_CONTACT_PAD_PX
              ) {
                contact = true;
                break;
              }
            }
          }
          if (contact) {
            this.detonateNarutoCloneE(clone, master, fm);
            detonated = true;
          }
        } else if (fm.kind === 'narutoRetreat' && this.vfxRng.next() < 0.6) {
          this.afterImages.push({
            x: clone.x,
            y: clone.y,
            facingAngle: clone.facingAngle,
            alpha: 0.45,
            tint: '#fdba74',
          });
        }

        if (!detonated && fm.remaining <= 0) {
          clone.forcedMotion = null;
          clone.isMoving = false;
        }
      } else {
        this.resolveEntityWorld(clone, clone.radius);
      }

      if (decision.triggerBasicAttack) {
        this.executeNarutoCloneBasicAttack(
          clone,
          master,
          decision.aimAngle,
          decision.targetId,
          attackCycleSec
        );
      }

      keep.push(clone);
    }

    this.narutoClones = keep;
    if (removedAnyPlayerClone) {
      this.emitHud(true);
    }
  }

  private fireKurumiBeam(
    ox: number,
    oy: number,
    angle: number,
    dmgAmount: number,
    caster: Player,
    owner: 'player' | 'bot',
    isCrit: boolean,
    isCloneBeam: boolean
  ): boolean {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const maxLen = 210;
    const endX = ox + dirX * maxLen;
    const endY = oy + dirY * maxLen;
    const dmg = Math.max(1, Math.round(dmgAmount));
    let hitAny = false;
    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(caster)) {
        const along = (opp.x - ox) * dirX + (opp.y - oy) * dirY;
        if (
          along >= -opp.radius &&
          isPointInStrip(opp.x, opp.y, ox, oy, endX, endY, maxLen, 24 + opp.radius) &&
          !this.segmentBlockedByWorld(ox, oy, opp.x, opp.y, 4)
        ) {
          hitAny = true;
          this.damageFighter(opp, caster, dmg, ox, oy, {
            isBasicAttack: !isCloneBeam,
            isSkill: true,
            isCrit,
            slowDuration: isCrit ? 1.5 : 0,
            slowPct: isCrit ? 0.4 : 0,
          });
          caster.qCd = Math.max(0, caster.qCd - 0.5);
        }
      }
    } else if (!caster.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        const along = (en.x - ox) * dirX + (en.y - oy) * dirY;
        if (
          along >= -en.radius &&
          isPointInStrip(en.x, en.y, ox, oy, endX, endY, maxLen, 24 + en.radius) &&
          !this.segmentBlockedByWorld(ox, oy, en.x, en.y, 4)
        ) {
          hitAny = true;
          if (isCrit) {
            en.slowTimer = Math.max(en.slowTimer, 1.5);
            en.slowPct = Math.max(en.slowPct, 0.4);
          }
          this.damageEnemy(en, dmg, angle, isCrit ? 80 : 35, isCrit, true);
          caster.qCd = Math.max(0, caster.qCd - 0.5);
        }
      }
    }
    // Match beam visual length 1:1 with maxLen (210) using skill_kuangsane2 (frame h=627px, VFX_PX_TO_3D=0.45/14)
    const beamScale = maxLen / (627 * 0.45);
    this.spawnSpriteEffect(
      'skill_kuangsane2',
      ox,
      oy,
      angle,
      isCrit ? beamScale * 1.08 : beamScale,
      false,
      false,
      '10000095',
      undefined,
      owner,
      1.2
    );
    if (isCrit) {
      // skill_kuangsank2 is a centered crimson flame burst for the empowered crit shot
      this.spawnSpriteEffect(
        'skill_kuangsank2',
        ox + dirX * 26,
        oy + dirY * 26,
        0,
        1.15,
        false,
        false,
        '10000095',
        undefined,
        owner,
        1.25
      );
    }
    this.spawnBurst(ox + dirX * 36, oy + dirY * 36, isCrit ? 18 : 10, isCrit ? '#facc15' : '#f43f5e', 75, 250, 3.2, true);
    if (hitAny) this.shakeTrauma = Math.min(1, this.shakeTrauma + (isCrit ? 0.28 : 0.14));
    return hitAny;
  }

  private spawnKurumiClone(
    master: Player,
    owner: 'player' | 'bot',
    x: number,
    y: number,
    power: number
  ): void {
    this.kurumiClones.push({
      id: this.nextId++,
      owner,
      ownerActorId: master.id,
      x,
      y,
      radius: 16,
      hp: master.maxHp,
      maxHp: master.maxHp,
      damage: Math.max(1, Math.round(power * 0.5)),
      life: 8.0,
      spawnDelay: 0.5,
      attackTimer: 0.35,
      facingAngle: master.facingAngle,
    });
  }

  private updateKurumiClones(dt: number): void {
    if (this.kurumiClones.length === 0) return;
    const keep: typeof this.kurumiClones = [];
    for (const c of this.kurumiClones) {
      const master = this.getActorById(c.ownerActorId) ?? (c.owner === 'player' ? this.player : this.bot);
      c.life -= dt;
      if (c.spawnDelay > 0) c.spawnDelay = Math.max(0, c.spawnDelay - dt);
      if (!master || master.hp <= 0 || c.hp <= 0 || c.life <= 0) {
        // Explode radius 144 for 207% clone ATK on death/expiry
        const blastDmg = Math.max(1, Math.round(c.damage * 2.07));
        if (master) {
          if (this.isPvpCombat || this.isMultiHeroMode()) {
            for (const opp of this.getHostileFighters(master)) {
              if (Math.hypot(opp.x - c.x, opp.y - c.y) <= 144 + opp.radius) {
                this.damageFighter(opp, master, blastDmg, c.x, c.y, { isSkill: true });
              }
            }
          } else if (!master.isBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko') continue;
              if (Math.hypot(en.x - c.x, en.y - c.y) <= 144 + en.radius) {
                this.damageEnemy(en, blastDmg, Math.atan2(en.y - c.y, en.x - c.x), 55, false, true);
              }
            }
          }
        }
        this.spawnSpriteEffect('skill_kuangsank2', c.x, c.y, 0, 1.25, false, false, '10000095', undefined, c.owner, 1.15);
        this.spawnBurst(c.x, c.y, 18, '#f43f5e', 65, 220, 3.2, true);
        continue;
      }
      if (c.spawnDelay <= 0) {
        c.attackTimer = Math.max(0, c.attackTimer - dt);
        let bestX = master.x;
        let bestY = master.y;
        let bestD = 432;
        let found = false;
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(master)) {
            const d = Math.hypot(opp.x - c.x, opp.y - c.y);
            if (d < bestD) {
              bestD = d;
              bestX = opp.x;
              bestY = opp.y;
              found = true;
            }
          }
        } else if (!master.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - c.x, en.y - c.y);
            if (d < bestD) {
              bestD = d;
              bestX = en.x;
              bestY = en.y;
              found = true;
            }
          }
        }
        if (found) {
          const ang = Math.atan2(bestY - c.y, bestX - c.x);
          c.facingAngle = ang;
          if (bestD > 165) {
            c.x += Math.cos(ang) * 150 * dt;
            c.y += Math.sin(ang) * 150 * dt;
            this.resolveEntityWorld(c, c.radius);
          }
          if (c.attackTimer <= 0 && bestD <= 230) {
            c.attackTimer = 0.85;
            const kb = getTankCatalog('kurumi')?.basicBullet;
            this.pushPlayerProjectile({
              id: this.nextId++,
              x: c.x + Math.cos(ang) * 14,
              y: c.y + Math.sin(ang) * 14,
              startX: c.x,
              startY: c.y,
              vx: Math.cos(ang) * 760,
              vy: Math.sin(ang) * 760,
              speed: 760,
              radius: 8,
              damage: Math.max(1, Math.round(c.damage * 1.5)),
              isBasicAttack: true,
              isKurumiBasic: true,
              maxRange: 210,
              pierce: false,
              hitIds: new Set(),
              fromPlayer: !master.isBot,
              ownerActorId: master.id,
              life: 210 / 760,
              maxLife: 210 / 760,
              color: '#c084fc',
              coreColor: '#ffffff',
              tankId: master.tankId,
              bulletUrl: kb?.url,
              bulletCols: kb?.frameCount,
              bulletFrameWidth: kb?.frameWidth,
              bulletFrameHeight: kb?.frameHeight,
              bulletFps: kb?.fps,
              bulletRenderWidth: kb?.renderWidth,
              bulletRenderHeight: kb?.renderHeight,
              elapsed: 0,
            });
          }
        }
      }
      keep.push(c);
    }
    this.kurumiClones = keep;
  }

  private spawnKurumiTimeField(
    caster: Player,
    owner: 'player' | 'bot',
    tx: number,
    ty: number,
    power: number
  ): void {
    this.pushZone({
      id: this.nextId++,
      kind: 'kurumiTimeField',
      owner,
      ownerActorId: caster.id,
      x: tx,
      y: ty,
      radius: 192,
      delay: 0,
      life: 3.0,
      maxLife: 3.0,
      detonated: true,
      damage: Math.max(1, Math.round(power * 0.2)),
      power,
      tickTimer: 0.15,
      ticksLeft: 20,
    });
    // Immediate slow pulse on cast (370306)
    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(caster)) {
        if (Math.hypot(opp.x - tx, opp.y - ty) <= 192 + opp.radius) {
          this.damageFighter(opp, caster, Math.max(1, Math.round(power * 0.6)), tx, ty, {
            isSkill: true,
            slowDuration: 1.5,
            slowPct: 0.55,
          });
        }
      }
    } else if (!caster.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - tx, en.y - ty) <= 192 + en.radius) {
          en.slowTimer = Math.max(en.slowTimer, 1.5);
          en.slowPct = Math.max(en.slowPct, 0.55);
          this.damageEnemy(en, Math.max(1, Math.round(power * 0.6)), Math.atan2(en.y - ty, en.x - tx), 20, false, true);
        }
      }
    }
    this.spawnSpriteEffect('si_kuangsanr1', tx, ty, 0, 1.85, false, true, '10000095', undefined, owner, 1.0, undefined, false, undefined, 3.0);
    this.spawnBurst(tx, ty, 24, '#f43f5e', 80, 260, 3.8, true);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
  }

  private detonateShadowbladeR(caster: Player, power: number): void {
    const owner = this.getActorOwnerKey(caster);
    const radius = 216;
    const blastDmg = Math.max(1, Math.round(power * 3.19));
    let hitCount = 0;
    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(caster)) {
        if (Math.hypot(opp.x - caster.x, opp.y - caster.y) <= radius + opp.radius) {
          hitCount++;
          this.damageFighter(opp, caster, blastDmg, caster.x, caster.y, {
            isSkill: true,
            isCrit: true,
            silenceDuration: 0.6,
          });
          this.shadowAssistTimers.set(opp.id, 5.0);
        }
      }
    } else if (!caster.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - caster.x, en.y - caster.y) <= radius + en.radius) {
          hitCount++;
          en.silenceTimer = Math.max(en.silenceTimer, 0.6);
          this.damageEnemy(en, blastDmg, Math.atan2(en.y - caster.y, en.x - caster.x), 80, true, true);
          this.shadowAssistTimers.set(en.id, 5.0);
        }
      }
    }
    if (hitCount > 0) {
      const dr = Math.min(0.85, hitCount * 0.1);
      caster.damageReduction = Math.max(caster.damageReduction, dr);
      caster.damageReductionTimer = Math.max(caster.damageReductionTimer, 3.0);
    }
    this.pushZone({
      id: this.nextId++,
      kind: 'shadowField',
      owner,
      ownerActorId: caster.id,
      x: caster.x,
      y: caster.y,
      radius,
      delay: 0,
      life: 3.0,
      maxLife: 3.0,
      detonated: true,
      damage: Math.max(1, Math.round(power * 0.18)),
      power,
      tickTimer: 0.25,
      ticksLeft: 12,
    });
    this.spawnSpriteEffect('si_yingren_k02', caster.x, caster.y, 0, 2.28, false, false, '10000108', undefined, owner, 1.15);
    this.spawnSpriteEffect('si_yingren_k03', caster.x, caster.y, 0, 2.28, false, true, '10000108', undefined, owner, 1.0, undefined, false, undefined, 3.0);
    this.spawnSpriteEffect('skill_yingren_k01', caster.x, caster.y, 0, 1.45, false, false, '10000108', undefined, owner, 1.05);
    this.spawnBurst(caster.x, caster.y, 26, '#6366f1', 90, 290, 4.0, true);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
  }

  private updateShadowLinks(dt: number): void {
    if (this.shadowLinks.length === 0) return;
    // Match tether max range strictly to the E slash ring radius (148px + small target buffer)
    const maxLinkDist = 168;
    const keep: typeof this.shadowLinks = [];
    for (const link of this.shadowLinks) {
      const caster = this.getActorById(link.ownerActorId) ?? (link.owner === 'player' ? this.player : this.bot);
      link.life -= dt;
      if (!caster || caster.hp <= 0 || link.life <= 0) continue;

      if (link.targetIsFighter) {
        const opp = this.getActorById(link.targetId);
        if (!opp || opp.hp <= 0) continue;
        const dist = Math.hypot(opp.x - caster.x, opp.y - caster.y);
        if (dist > maxLinkDist) {
          // Snap! Pull target 72px toward caster & slow 50%
          const ang = Math.atan2(caster.y - opp.y, caster.x - opp.x);
          const pull = this.computeWorldSafeMoveDest(opp.x, opp.y, Math.cos(ang), Math.sin(ang), 72, opp.radius);
          opp.x = pull.x;
          opp.y = pull.y;
          opp.slowTimer = Math.max(opp.slowTimer, 2.0);
          opp.slowPct = Math.max(opp.slowPct, 0.5);
          this.spawnBurst(opp.x, opp.y, 12, '#a78bfa', 55, 190, 3.0, true);
          this.spawnFloatingText(opp.x, opp.y - 28, 'KÉO BÓNG!', '#a78bfa', 0.9);
          continue;
        }
        link.tickTimer -= dt;
        if (link.tickTimer <= 0) {
          link.tickTimer += 1.0;
          const tickDmg = Math.max(1, Math.round(link.power * 0.5));
          const landed = this.damageFighter(opp, caster, tickDmg, caster.x, caster.y, {
            isSkill: true,
            isPeriodic: true,
          });
          if (landed && caster.hp > 0) {
            const heal = Math.max(1, Math.round(tickDmg * 0.3));
            caster.hp = Math.min(caster.maxHp, caster.hp + heal);
          }
        }
      } else {
        const en = this.enemies.find((e) => e.id === link.targetId && e.aiState !== 'ko');
        if (!en) continue;
        const dist = Math.hypot(en.x - caster.x, en.y - caster.y);
        if (dist > maxLinkDist) {
          const ang = Math.atan2(caster.y - en.y, caster.x - en.x);
          const pull = this.computeWorldSafeMoveDest(en.x, en.y, Math.cos(ang), Math.sin(ang), 72, en.radius);
          en.x = pull.x;
          en.y = pull.y;
          en.slowTimer = Math.max(en.slowTimer, 2.0);
          en.slowPct = Math.max(en.slowPct, 0.5);
          this.spawnBurst(en.x, en.y, 12, '#a78bfa', 55, 190, 3.0, true);
          this.spawnFloatingText(en.x, en.y - 28, 'KÉO BÓNG!', '#a78bfa', 0.9);
          continue;
        }
        link.tickTimer -= dt;
        if (link.tickTimer <= 0) {
          link.tickTimer += 1.0;
          const tickDmg = Math.max(1, Math.round(link.power * 0.5));
          this.damageEnemy(en, tickDmg, Math.atan2(en.y - caster.y, en.x - caster.x), 0, false, true);
          if (caster.hp > 0) {
            const heal = Math.max(1, Math.round(tickDmg * 0.3));
            caster.hp = Math.min(caster.maxHp, caster.hp + heal);
          }
        }
      }
      keep.push(link);
    }
    this.shadowLinks = keep;
  }

  private triggerThachSanhKillReward(killer: Player): void {
    killer.speedBoostTimer = Math.max(killer.speedBoostTimer, 2.5);
    killer.speedBoostPct = Math.max(killer.speedBoostPct, 0.35);
    if (killer.thachSpaceTimer > 0) {
      killer.thachSpaceTimer += 5.0;
      killer.speedBoostTimer = Math.max(killer.speedBoostTimer, killer.thachSpaceTimer);
      killer.damageReduction = Math.max(killer.damageReduction, 0.25);
      killer.damageReductionTimer = Math.max(killer.damageReductionTimer, killer.thachSpaceTimer);
      killer.eCd = 0;
      this.spawnFloatingText(killer.x, killer.y - 40, 'R +5s · HỒI E!', '#fbbf24', 1.08);
    }
  }

  private spawnShadowClone(
    master: Player,
    owner: 'player' | 'bot',
    x: number,
    y: number,
    power: number
  ): void {
    const MAX_SHADOW_CLONES = 3;
    // Enforce max 3 active shadow clones per owner (replace oldest if full)
    let ownedCount = 0;
    let oldestIdx = -1;
    for (let i = 0; i < this.shadowClones.length; i++) {
      if (this.shadowClones[i].ownerActorId === master.id) {
        if (oldestIdx === -1) oldestIdx = i;
        ownedCount++;
      }
    }
    while (ownedCount >= MAX_SHADOW_CLONES && oldestIdx !== -1) {
      this.shadowClones.splice(oldestIdx, 1);
      ownedCount--;
      oldestIdx = this.shadowClones.findIndex((c) => c.ownerActorId === master.id);
    }
    const usedSlots = new Set<number>();
    for (let i = 0; i < this.shadowClones.length; i++) {
      if (this.shadowClones[i].ownerActorId === master.id) {
        usedSlots.add(this.shadowClones[i].slotIndex);
      }
    }
    let slotIndex = 0;
    for (let s = 0; s < MAX_SHADOW_CLONES; s++) {
      if (!usedSlots.has(s)) {
        slotIndex = s;
        break;
      }
    }
    const maxHp = Math.max(1, Math.round(master.maxHp * 0.65));
    const slotAngle = [-Math.PI * 0.75, -Math.PI * 0.25, Math.PI * 0.5][slotIndex] ?? 0;
    const rawX = x + Math.cos(slotAngle) * 26;
    const rawY = y + Math.sin(slotAngle) * 26;
    const spawnPt = this.computeWorldSafeMoveDest(rawX, rawY, 0, 0, 0, 16);
    this.shadowClones.push({
      id: this.nextId++,
      owner,
      ownerActorId: master.id,
      x: spawnPt.x,
      y: spawnPt.y,
      radius: 16,
      hp: maxHp,
      maxHp,
      damage: Math.max(1, Math.round(power * 0.5)),
      life: 20.0,
      maxLife: 20.0,
      spawnDelay: 0.25,
      attackTimer: 0.25,
      attackAnimTimer: 0,
      facingAngle: master.facingAngle,
      walkDist: 0,
      isMoving: false,
      isFollowing: false,
      slotIndex,
      animState: 'idle',
    });
    this.spawnSpriteEffect(
      'si_yingren_k01',
      spawnPt.x,
      spawnPt.y,
      0,
      0.75,
      false,
      false,
      '10000108',
      undefined,
      owner,
      1.15
    );
    this.spawnBurst(spawnPt.x, spawnPt.y, 16, '#7c3aed', 55, 200, 3.2, true);
    this.spawnFloatingText(spawnPt.x, spawnPt.y - 30, 'TRỖI DẬY!', '#a78bfa', 0.96);
  }

  private updateShadowClones(dt: number): void {
    if (this.shadowClones.length === 0) return;
    // Fixed compass formation around master (immune to turning/aiming jitter)
    const FORMATION_OFFSETS: readonly (readonly [number, number])[] = [
      [-68, -48],
      [68, -48],
      [0, 74],
    ];
    const MIN_CLONE_SEP = 54;
    const keep: typeof this.shadowClones = [];
    for (const c of this.shadowClones) {
      const master =
        this.getActorById(c.ownerActorId) ?? (c.owner === 'player' ? this.player : this.bot);
      c.life -= dt;
      if (c.spawnDelay > 0) c.spawnDelay = Math.max(0, c.spawnDelay - dt);
      if (c.attackAnimTimer > 0) c.attackAnimTimer = Math.max(0, c.attackAnimTimer - dt);
      if (!master || master.hp <= 0 || c.hp <= 0 || c.life <= 0) {
        this.spawnBurst(c.x, c.y, 12, '#6366f1', 45, 160, 2.8, true);
        continue;
      }

      const prevX = c.x;
      const prevY = c.y;
      let moveSpeedUsed = 0;
      if (c.spawnDelay <= 0) {
        c.attackTimer = Math.max(0, c.attackTimer - dt);
        let bestX = master.x;
        let bestY = master.y;
        let bestD = 520;
        let found = false;
        if (this.isPvpCombat || this.isMultiHeroMode()) {
          for (const opp of this.getHostileFighters(master)) {
            const d = Math.hypot(opp.x - c.x, opp.y - c.y);
            if (d < bestD) {
              bestD = d;
              bestX = opp.x;
              bestY = opp.y;
              found = true;
            }
          }
        } else if (!master.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - c.x, en.y - c.y);
            if (d < bestD) {
              bestD = d;
              bestX = en.x;
              bestY = en.y;
              found = true;
            }
          }
        }

        if (found) {
          c.isFollowing = false;
          const ang = Math.atan2(bestY - c.y, bestX - c.x);
          c.facingAngle = ang;
          if (bestD > 165) {
            const chaseSpeed = 220;
            c.x += Math.cos(ang) * chaseSpeed * dt;
            c.y += Math.sin(ang) * chaseSpeed * dt;
            this.resolveEntityWorld(c, c.radius);
            moveSpeedUsed = chaseSpeed;
          }
          if (c.attackTimer <= 0 && bestD <= 260) {
            c.attackTimer = 0.78;
            c.attackAnimTimer = 0.34;
            const sb = getTankCatalog('shadowblade')?.basicBullet;
            this.pushPlayerProjectile({
              id: this.nextId++,
              x: c.x + Math.cos(ang) * 14,
              y: c.y + Math.sin(ang) * 14,
              startX: c.x,
              startY: c.y,
              vx: Math.cos(ang) * 780,
              vy: Math.sin(ang) * 780,
              speed: 780,
              radius: 9,
              damage: c.damage,
              isBasicAttack: true,
              maxRange: 270,
              pierce: false,
              hitIds: new Set(),
              fromPlayer: !master.isBot,
              ownerActorId: master.id,
              life: 270 / 780,
              maxLife: 270 / 780,
              color: '#8b5cf6',
              coreColor: '#ede9fe',
              tankId: master.tankId,
              bulletUrl: sb?.url,
              bulletCols: sb?.frameCount,
              bulletFrameWidth: sb?.frameWidth,
              bulletFrameHeight: sb?.frameHeight,
              bulletFps: sb?.fps,
              bulletRenderWidth: sb?.renderWidth,
              bulletRenderHeight: sb?.renderHeight,
              elapsed: 0,
            });
          }
        } else {
          // Smooth arrival steering to dedicated formation slot (no clumping, no stop/start jitter)
          const [ox, oy] = FORMATION_OFFSETS[c.slotIndex % FORMATION_OFFSETS.length];
          const slotX = master.x + ox;
          const slotY = master.y + oy;
          const dx = slotX - c.x;
          const dy = slotY - c.y;
          const distSlot = Math.hypot(dx, dy);
          if (distSlot > 24) c.isFollowing = true;
          else if (distSlot < 8) c.isFollowing = false;

          if (c.isFollowing && distSlot > 0.5) {
            const ang = Math.atan2(dy, dx);
            c.facingAngle = ang;
            const arriveSpeed = Math.min(285, distSlot * 5.2);
            const step = Math.min(distSlot, arriveSpeed * dt);
            c.x += Math.cos(ang) * step;
            c.y += Math.sin(ang) * step;
            this.resolveEntityWorld(c, c.radius);
            moveSpeedUsed = arriveSpeed;
          }
        }
      }

      // Soft separation between sibling shadow clones so they never stack
      for (const other of keep) {
        if (other.ownerActorId !== c.ownerActorId) continue;
        const sdx = c.x - other.x;
        const sdy = c.y - other.y;
        const sd = Math.hypot(sdx, sdy);
        if (sd < MIN_CLONE_SEP) {
          const pushAng = sd > 0.01 ? Math.atan2(sdy, sdx) : (c.slotIndex * Math.PI * 2) / 3;
          const pushAmt = (MIN_CLONE_SEP - sd) * 0.5;
          c.x += Math.cos(pushAng) * pushAmt;
          c.y += Math.sin(pushAng) * pushAmt;
          other.x -= Math.cos(pushAng) * pushAmt;
          other.y -= Math.sin(pushAng) * pushAmt;
          this.resolveEntityWorld(c, c.radius);
          this.resolveEntityWorld(other, other.radius);
        }
      }

      const moved = Math.hypot(c.x - prevX, c.y - prevY);
      const isRun = moveSpeedUsed > 18 && moved > 0.45;
      c.isMoving = isRun;
      if (isRun) {
        c.walkDist += moved;
      }
      c.animState = c.attackAnimTimer > 0 ? 'attack' : isRun ? 'running' : 'idle';
      keep.push(c);
    }
    this.shadowClones = keep;
  }

  private triggerShadowbladeTakedown(
    actor: Player,
    isKill: boolean,
    spawnX?: number,
    spawnY?: number
  ): void {
    const pct = isKill ? 0.15 : 0.05;
    const heal = Math.max(1, Math.round(actor.maxHp * pct));
    actor.hp = Math.min(actor.maxHp, actor.hp + heal);
    actor.mana = Math.min(actor.maxMana, actor.mana + Math.round(actor.maxMana * pct));
    actor.eCd = Math.max(0, actor.eCd * (1 - pct));
    actor.rCd = Math.max(0, actor.rCd * (1 - pct));
    if (actor.qRechargeTimer > 0) {
      actor.qRechargeTimer = Math.max(0, actor.qRechargeTimer * (1 - pct));
    }
    this.spawnFloatingText(
      actor.x,
      actor.y - 38,
      `${isKill ? 'HẠ GỤC' : 'HỖ TRỢ'} +${Math.round(pct * 100)}%`,
      '#c4b5fd',
      1.0
    );
    if (isKill) {
      const owner = this.getActorOwnerKey(actor);
      const sx = spawnX ?? actor.x + Math.cos(actor.facingAngle) * 44;
      const sy = spawnY ?? actor.y + Math.sin(actor.facingAngle) * 44;
      this.spawnShadowClone(actor, owner, sx, sy, getPlayerPower(actor));
    }
  }

  private handleSasukeOffensiveAction(actor: Player): void {
    if (breakSasukeStealthToWards(actor)) {
      this.spawnBurst(actor.x, actor.y, 14, '#a855f7', 50, 180, 3.0, true);
      this.spawnFloatingText(actor.x, actor.y - 34, '3 BÙA TẢ LUÂN NHÃN!', '#c084fc', 1.02);
    }
  }

  private cancelActorCombo(p: Player, preserveChainWindow: boolean): void {
    const rt = p.comboRuntime;
    p.comboRuntime = null;
    p.spriteTiltRad = 0;
    p.spriteLiftMeters = 0;
    p.attackTimer = 0;
    p.spriteAttackTimer = 0;
    p.attackCooldown = 0;
    if (preserveChainWindow && rt) {
      p.comboStep = rt.step;
      p.comboChainWindowTimer = rt.step === 4 ? 0 : COMBO_CHAIN_END_GRACE_SEC;
      p.comboResetTimer = p.comboChainWindowTimer;
    } else {
      p.comboChainWindowTimer = 0;
      p.comboResetTimer = 0;
      p.comboStep = 0;
    }
  }

  private startComboBasicAttack(p: Player, heroId: ComboHeroId): void {
    const nextStep: ComboStepIndex =
      p.comboChainWindowTimer > 0 && p.comboStep >= 1 && p.comboStep < 4
        ? ((p.comboStep + 1) as ComboStepIndex)
        : 1;
    const step = getResolvedComboStep(heroId, nextStep);
    const candidates = this.collectBasicAttackCandidates(p);
    const autoFace = selectComboAutoFaceTarget(p.x, p.y, p.facingAngle, heroId, step, candidates);
    const aimAngle = autoFace.aimAngle;
    const owner = this.getActorOwnerKey(p);

    let isZoroScatter = false;
    if (heroId === 'zoro' && isZoroScatterActive(p)) {
      isZoroScatter = true;
      p.scatterShots = Math.max(0, p.scatterShots - 1);
      if (p.scatterShots === 0) {
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'zoroScatter' && fx.attachOwner === owner)
        );
        if (!p.isBot) {
          this.playerBasicAttackDisplayRange = resolveEffectiveBasicAttackRange(p);
        }
      }
      this.emitHud(true);
    }

    p.facingAngle = aimAngle;
    p.comboStep = nextStep;
    p.comboChainWindowTimer = 0;
    p.comboResetTimer = step.duration + COMBO_CHAIN_END_GRACE_SEC;
    p.attackCooldown = step.duration;
    p.attackTimer = step.duration;
    p.spriteAttackTimer = step.duration;
    p.comboRuntime = {
      heroId,
      step: nextStep,
      duration: step.duration,
      elapsed: 0,
      aimAngle,
      targetId: autoFace.targetId,
      hitIndexNext: 0,
      triggeredLayerIndices: new Set<number>(),
      queuedNext: false,
      afterImagesSpawned: 0,
      floatingTextSpawned: false,
      isZoroScatter,
      activeLayerIds: [],
    };

    this.breakKakashiStealth(p);
    if (p.heroId === 'sasuke') {
      this.handleSasukeOffensiveAction(p);
    }
    this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
    const cat = getTankCatalog(p.heroId);
    if (cat?.sounds.basic) {
      this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.28 : 0.45, p);
    } else if (p.heroId === 'sasuke') {
      this.sfx.playSasukeChidori((p.isBot ? 0.3 : 0.48) * this.getActorSkillAudioScale(p));
    }

    this.processComboFrameEvents(p, p.comboRuntime, step, 0);
  }

  private advanceActorComboRuntime(
    p: Player,
    dt: number,
    ix: number,
    iy: number,
    input: {
      wantsBasic: boolean;
      wantsQ: boolean;
      wantsE: boolean;
      wantsR: boolean;
    }
  ): boolean {
    const rt = p.comboRuntime;
    if (!rt) return false;
    const step = getResolvedComboStep(rt.heroId, rt.step);

    const comboDt = dt;
    rt.elapsed += comboDt;

    if (canQueueNextComboStep(rt.elapsed, rt.duration)) {
      if (p.attackBuffered || (p.isBot && input.wantsBasic)) {
        rt.queuedNext = true;
        p.attackBuffered = false;
      }
    }

    if (
      (ix !== 0 || iy !== 0) &&
      canCancelComboStep(rt.elapsed, rt.duration) &&
      !rt.queuedNext &&
      !p.attackBuffered
    ) {
      this.cancelActorCombo(p, true);
      return false;
    }

    this.processComboFrameEvents(p, rt, step, comboDt);

    if (rt.elapsed >= rt.duration) {
      const shouldChain = rt.queuedNext || p.attackBuffered;
      p.comboRuntime = null;
      p.spriteTiltRad = 0;
      p.spriteLiftMeters = 0;
      p.attackTimer = 0;
      p.spriteAttackTimer = 0;
      p.attackCooldown = 0;
      p.comboStep = rt.step;
      p.comboChainWindowTimer = rt.step === 4 ? 0 : COMBO_CHAIN_END_GRACE_SEC;
      p.comboResetTimer = p.comboChainWindowTimer;
      if (shouldChain && !this.inputPaused && isComboHeroId(p.heroId)) {
        p.attackBuffered = false;
        this.startComboBasicAttack(p, p.heroId);
        return true;
      }
      return false;
    }

    return true;
  }

  private processComboFrameEvents(
    p: Player,
    rt: NonNullable<Player['comboRuntime']>,
    step: ResolvedComboStep,
    dt: number
  ): void {
    const owner = this.getActorOwnerKey(p);
    const scaleMult = rt.isZoroScatter ? 1.24 : 1;

    p.facingAngle = rt.aimAngle;
    p.attackTimer = Math.max(0, rt.duration - rt.elapsed);
    p.spriteAttackTimer = Math.max(0, rt.duration - rt.elapsed);

    if (step.floatingText && !rt.floatingTextSpawned && rt.elapsed >= (step.floatingText.atTime ?? 0)) {
      rt.floatingTextSpawned = true;
      this.spawnFloatingText(
        p.x,
        p.y - 42,
        step.floatingText.text,
        step.floatingText.color,
        step.isFinisher ? 1.24 : 1.05
      );
    }

    const activeComboLayers = isPixelSlashHeroId(rt.heroId)
      ? buildPixelSlashLayersForComboStep(
          rt.heroId,
          rt.step,
          step.hitTimes[0] ?? step.duration * 0.4,
          step.duration
        ).swingLayers
      : step.layers;
    for (let i = 0; i < activeComboLayers.length; i++) {
      const layer = activeComboLayers[i];
      if (layer.phase === 'impact') continue;
      if (rt.triggeredLayerIndices.has(i)) continue;
      if (rt.elapsed >= (layer.delay ?? 0)) {
        rt.triggeredLayerIndices.add(i);
        this.spawnAtlasFxLayer(owner, layer, p.x, p.y, rt.aimAngle, scaleMult, rt.activeLayerIds);
      }
    }

    while (rt.hitIndexNext < step.hitTimes.length && rt.elapsed >= step.hitTimes[rt.hitIndexNext]) {
      this.executeComboStepHit(p, rt, step);
      rt.hitIndexNext += 1;
    }

    const pose = evaluateComboPose(step, rt.elapsed);
    p.spriteTiltRad = pose.tiltRad;
    p.spriteLiftMeters = pose.liftMeters;
    p.squashX = pose.squashX;
    p.squashY = pose.squashY;

    if (dt > 0 && pose.lungeSpeedWorld > 0 && p.rootTimer <= 0) {
      const dirX = Math.cos(rt.aimAngle);
      const dirY = Math.sin(rt.aimAngle);
      const stepDist = pose.lungeSpeedWorld * dt;
      const dest = this.computeWorldSafeMoveDest(p.x, p.y, dirX, dirY, stepDist, p.radius);
      const moved = Math.hypot(dest.x - p.x, dest.y - p.y);
      p.x = dest.x;
      p.y = dest.y;
      p.vx = dirX * pose.lungeSpeedWorld;
      p.vy = dirY * pose.lungeSpeedWorld;
      p.walkDist += moved;
      p.isMoving = true;

      if (step.afterImageCount && step.afterImageCount > 0) {
        const [l0, l1] = step.lungeWindow ?? [0.05, 0.48];
        const pNorm = clamp(rt.elapsed / Math.max(0.05, step.duration), 0, 1);
        const lProg = clamp((pNorm - l0) / Math.max(0.01, l1 - l0), 0, 1);
        const targetCount = Math.floor(lProg * step.afterImageCount) + 1;
        while (rt.afterImagesSpawned < targetCount && rt.afterImagesSpawned < step.afterImageCount) {
          rt.afterImagesSpawned += 1;
          this.afterImages.push({
            x: p.x,
            y: p.y,
            facingAngle: rt.aimAngle,
            alpha: 0.62,
            tint: step.afterImageColor ?? '#38bdf8',
            heroId: p.heroId,
            zoroSkin: p.zoroSkin,
          });
        }
      }
    } else if (dt > 0) {
      p.vx *= Math.pow(0.02, dt);
      p.vy *= Math.pow(0.02, dt);
      p.isMoving = false;
    }

    this.resolveEntityWorld(p, p.radius);
  }

  private spawnAtlasFxLayer(
    owner: 'player' | 'bot',
    layer: AtlasFxLayerSpec,
    x: number,
    y: number,
    angle: number,
    scaleMult = 1,
    trackIds?: number[]
  ): void {
    if (this.atlasFx.length >= ATLAS_FX_MAX_QUADS) {
      this.atlasFx.shift();
    }
    const id = this.nextId++;
    const duration = computeAtlasLayerDuration(layer);
    const scaledLayer: AtlasFxLayerSpec =
      Math.abs(scaleMult - 1) > 0.001
        ? {
            ...layer,
            scale: Array.isArray(layer.scale)
              ? [layer.scale[0] * scaleMult, layer.scale[1] * scaleMult]
              : layer.scale * scaleMult,
          }
        : layer;
    this.atlasFx.push({
      id,
      owner,
      layer: scaledLayer,
      x,
      y,
      angle,
      elapsed: 0,
      duration,
      attachToActor: layer.orient === 'attached',
    });
    if (trackIds) trackIds.push(id);
  }

  private executeComboStepHit(
    p: Player,
    rt: NonNullable<Player['comboRuntime']>,
    step: ResolvedComboStep
  ): void {
    const owner = this.getActorOwnerKey(p);
    const candidates = this.collectBasicAttackCandidates(p);
    const hitOverrides = rt.isZoroScatter
      ? {
          rangeWorld: Math.round(Math.max(step.rangeWorld, 186)),
          coneDeg: Math.max(step.coneDeg, 155),
          maxTargets: Math.max(step.maxTargets, 5),
        }
      : undefined;

    const hits = selectComboHitTargets(p.x, p.y, rt.aimAngle, rt.heroId, step, candidates, hitOverrides);
    const swordMult = 1 + Math.max(0, p.swordLevel - 1) * 0.25;
    const nineTailsActive = p.heroId === 'naruto' && p.narutoNineTailsTimer > 0;
    const sasukeSusanooActive = p.heroId === 'sasuke' && p.sasukeSusanooTimer > 0;
    const lvlMult = this.getEffectiveActorLevelDamageMult(p);
    const stepDamage = Math.max(
      1,
      Math.round(step.damage * swordMult * lvlMult * (nineTailsActive ? 1.5 : 1))
    );
    const isFinisher = Boolean(step.isFinisher);
    const impactLayers = isPixelSlashHeroId(rt.heroId)
      ? buildPixelSlashLayersForComboStep(
          rt.heroId,
          rt.step,
          step.hitTimes[0] ?? step.duration * 0.4,
          step.duration
        ).impactLayers
      : step.layers.filter((l) => l.phase === 'impact');
    const impactScaleMult = rt.isZoroScatter ? 1.24 : 1;

    for (const hit of hits) {
      const hitAng = Math.atan2(hit.y - p.y, hit.x - p.x);
      const kbVec = computeComboKnockbackVector(
        p.x,
        p.y,
        hit.x,
        hit.y,
        rt.aimAngle,
        step.knockbackMode ?? 'away'
      );

      for (let i = 0; i < impactLayers.length; i++) {
        this.spawnAtlasFxLayer(owner, impactLayers[i], hit.x, hit.y, hitAng, impactScaleMult);
      }

      if (hit.isHero) {
        const opp = this.isMultiHeroMode()
          ? this.getActorById(hit.id)
          : this.getOpponentFighter(p);
        if (opp && opp.id === hit.id && isHostile(p, opp)) {
          let bonusTrue = 0;
          if (p.heroId === 'naruto') {
            applyNarutoBasicHitPassive(p, opp);
            const cloneRes = applyNarutoCloneStack(opp);
            if (cloneRes.triggered) {
              bonusTrue = cloneRes.trueDamage;
              this.spawnSpriteEffect('yingfenshenjiansu', opp.x, opp.y, 0, 1.05, false, false, '10000044');
              this.spawnFloatingText(opp.x, opp.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
            }
          } else if (p.heroId === 'zoro' && opp.oniMarkTimer > 0) {
            triggerZoroOniMarkHit(p);
            opp.oniMarkTimer = 3.0;
          }
          this.damageFighter(opp, p, stepDamage + bonusTrue, p.x, p.y, {
            knockback: step.knockbackWorldPerSec,
            knockbackVec: kbVec,
            isCrit: isFinisher,
            stunDuration: step.stunDuration,
            lifesteal: nineTailsActive ? 0.5 : undefined,
            appliesAmaterasu: sasukeSusanooActive,
            amaterasuForm: sasukeSusanooActive,
            suppressHitVfx: true,
            whiteFlashDuration: 0.1,
            hitstopSec: step.hitstopSec,
          });
        }
      } else {
        const en = this.enemies.find((e) => e.id === hit.id && e.aiState !== 'ko');
        if (en) {
          let bonusTrue = 0;
          if (p.heroId === 'naruto') {
            applyNarutoBasicHitPassive(p);
            const cloneRes = applyNarutoCloneStack(en);
            if (cloneRes.triggered) {
              bonusTrue = cloneRes.trueDamage;
              this.spawnSpriteEffect('yingfenshenjiansu', en.x, en.y, 0, 1.05, false, false, '10000044');
              this.spawnFloatingText(en.x, en.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
            }
          } else if (p.heroId === 'zoro' && en.oniMarkTimer > 0) {
            triggerZoroOniMarkHit(p);
            en.oniMarkTimer = 3.0;
          }
          this.damageEnemy(en, stepDamage + bonusTrue, hitAng, step.knockbackWorldPerSec, isFinisher, false, {
            knockbackVec: kbVec,
            stunDuration: step.stunDuration,
            lifesteal: nineTailsActive ? 0.5 : undefined,
            appliesAmaterasu: sasukeSusanooActive,
            amaterasuForm: sasukeSusanooActive,
            suppressHitVfx: true,
            whiteFlashDuration: 0.1,
          });
        }
      }
    }

    if (hits.length > 0) {
      if (!this.isPvpCombat) {
        this.hitstopTimer = Math.max(this.hitstopTimer, step.hitstopSec);
      }
      this.sfx.playHit(isFinisher, this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
      if (p.heroId === 'naruto') {
        this.narutoFocusTargetByOwner[owner] = { id: hits[0].id, timer: 2.0 };
      }
    }

    if (this.isPvpCombat || this.isMultiHeroMode()) {
      const oppClones = this.narutoClones.filter((c) => {
        if (c.hp <= 0 || c.life <= 0) return false;
        if (this.isMultiHeroMode()) {
          const master = this.resolveCloneMasterActor(c);
          return Boolean(master && isHostile(p, master));
        }
        const oppOwner: 'player' | 'bot' = owner === 'player' ? 'bot' : 'player';
        return c.owner === oppOwner;
      });
      if (oppClones.length > 0) {
        const cloneHits = selectComboHitTargets(
          p.x,
          p.y,
          rt.aimAngle,
          rt.heroId,
          step,
          oppClones.map((c) => ({
            id: c.id,
            x: c.x,
            y: c.y,
            radius: c.radius,
            hp: c.hp,
            isHero: false,
            alive: c.hp > 0,
          })),
          hitOverrides
        );
        for (const cHit of cloneHits) {
          const cObj = oppClones.find((c) => c.id === cHit.id);
          if (!cObj) continue;
          this.damageNarutoClone(cObj, stepDamage, p.x, p.y);
        }
      }
    }
  }

  private damageEnemy(
    en: Enemy,
    damage: number,
    hitAngle: number,
    knockback: number,
    isCrit: boolean,
    isSkill = false,
    opts?: {
      appliesThorPassive?: boolean;
      appliesAmaterasu?: boolean;
      amaterasuForm?: boolean;
      amaterasuPower?: number;
      lifesteal?: number;
      trueDmgMissingPct?: number;
      suppressHitVfx?: boolean;
      isTrueDamage?: boolean;
      isPassiveTrueDmg?: boolean;
      whiteFlashDuration?: number;
      stunDuration?: number;
      knockbackVec?: { x: number; y: number };
    }
  ): void {
    const prevHp = en.hp;
    const isTrainingDummy = Boolean(en.dummyType && this.isTrainingMode);
    const inKamuiStasis = this.isUnitInKamuiStasis(en.x, en.y);
    let effectiveCrit = isCrit;
    let totalDmg = damage;
    if (opts?.trueDmgMissingPct && opts.trueDmgMissingPct > 0) {
      const missingHp = Math.max(0, en.maxHp - en.hp);
      totalDmg += Math.max(1, Math.round(missingHp * opts.trueDmgMissingPct));
    }
    if (inKamuiStasis) {
      totalDmg = Math.max(0, Math.round(totalDmg * 0.01));
    }
    if (isTrainingDummy) {
      const dmgMult = getBalance().globals.damageMultiplier;
      if (dmgMult !== 1) {
        totalDmg = Math.max(0, Math.round(totalDmg * dmgMult));
      }
      const dummyHit = resolveTrainingDummyIncomingDamage(en, totalDmg);
      if (dummyHit.ignored) return;
      if (dummyHit.blockedByInvuln) {
        this.spawnFloatingText(en.x, en.y - 30, 'BẤT TỬ', '#93c5fd', 0.9);
        return;
      }
      totalDmg = dummyHit.finalDamage;
    } else if (this.isTrainingMode) {
      const dmgMult = getBalance().globals.damageMultiplier;
      if (dmgMult !== 1) {
        totalDmg = Math.max(0, Math.round(totalDmg * dmgMult));
      }
    }

    en.hp -= totalDmg;
    if (this.isTrainingMode && totalDmg > 0) {
      this.trainingDamageLog.push({ timeSec: this.simTime, amount: totalDmg });
      if (this.trainingDamageLog.length > 256) {
        this.trainingDamageLog = pruneDamageLog(this.trainingDamageLog, this.simTime);
      }
    }
    en.hitFlashTimer = 0.07;
    if (opts?.whiteFlashDuration && opts.whiteFlashDuration > 0) {
      en.whiteFlashTimer = Math.max(en.whiteFlashTimer, opts.whiteFlashDuration);
    }
    const isDummy = Boolean(en.isDummy || en.kind === 'dummy');
    if (isDummy) {
      en.idleRegenTimer = 2.5;
    }
    if (!inKamuiStasis) {
      if (!isDummy) {
        const kbX = opts?.knockbackVec ? opts.knockbackVec.x : Math.cos(hitAngle);
        const kbY = opts?.knockbackVec ? opts.knockbackVec.y : Math.sin(hitAngle);
        en.vx += kbX * knockback;
        en.vy += kbY * knockback;
      }
      en.squashX = 1.25;
      en.squashY = 0.78;
      if (opts?.stunDuration && opts.stunDuration > 0 && en.hp > 0) {
        en.stunTimer = Math.max(en.stunTimer, opts.stunDuration);
      }
    }
    if (!isDummy && en.aiState === 'patrol') {
      en.aiState = 'chase';
    }

    const hpLoss = Math.max(0, Math.min(prevHp, totalDmg));
    if (opts?.lifesteal && hpLoss > 0) {
      const heal = Math.max(1, Math.round(hpLoss * opts.lifesteal));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    }

    if (opts?.appliesAmaterasu && en.hp > 0) {
      const pwr = opts.amaterasuPower ?? getPlayerPower(this.player);
      applyAmaterasuIgnite(en, pwr, Boolean(opts.amaterasuForm));
    }

    if (opts?.appliesThorPassive && hpLoss > 0 && en.hp > 0) {
      const trueDmg = Math.max(2, Math.round(en.maxHp * 0.03));
      en.hp -= trueDmg;
      const markRes = applyThorMarkToEnemy(en);
      if (markRes === 'mark1') {
        this.spawnSpriteEffect('buff_leishenb1', en.x, en.y, 0, 0.72, false, false, '10000039');
        this.spawnThorElectricBurst(en.x, en.y, 'light');
      } else if (markRes === 'mark2') {
        this.spawnSpriteEffect('buff_leishenb2', en.x, en.y, 0, 0.78, false, false, '10000039');
        this.spawnThorElectricBurst(en.x, en.y, 'light');
      } else if (markRes === 'stun') {
        this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.82, false, false, '10000039');
        this.spawnSpriteEffect('normal_bullet_blow02', en.x, en.y, 0, 0.75, false, false, '10000039');
        this.spawnThorElectricBurst(en.x, en.y, 'medium');
        this.sfx.playThorMarkStun(0.75 * this.getSpatialAudioScale(en.x, en.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
        this.spawnFloatingText(en.x, en.y - 36, 'LÔI ẤN CHOÁNG!', '#60a5fa', 1.05);
      }
    }

    if (effectiveCrit && hpLoss > 0) {
      this.sfx.playCrit(this.getSpatialAudioScale(en.x, en.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
    }

    const color = opts?.isTrueDamage ? '#fde047' : effectiveCrit ? '#ffd166' : isSkill ? '#3bf0e4' : '#f8fafc';
    this.spawnFloatingText(
      en.x,
      en.y - 24,
      `${totalDmg}${effectiveCrit ? '!' : ''}`,
      color,
      effectiveCrit ? 1.25 : 1
    );
    if (!opts?.suppressHitVfx) {
      this.spawnBurst(
        en.x,
        en.y,
        effectiveCrit ? 16 : 9,
        en.kind === 'slime' ? '#7cf25b' : en.kind === 'dummy' ? '#f59e0b' : '#ff6b81',
        70,
        230,
        3.5,
        true
      );
    }

    if (
      this.player.heroId === 'kakashi' &&
      isSkill &&
      !opts?.isPassiveTrueDmg &&
      en.hp > 0 &&
      en.aiState !== 'ko'
    ) {
      this.applyKakashiSkillPassiveOnEnemy(this.player, en);
    }

    if (en.hp <= 0 && en.aiState !== 'ko') {
      if (isDummy && en.dummyType && this.isTrainingMode) {
        const xpReward = en.dummyXpReward ?? getBalance().xpRewards.dummyStandard;
        this.grantActorXp(this.player, xpReward, en);
        markTrainingDummyKo(en);
        if (!opts?.suppressHitVfx) {
          this.spawnBurst(en.x, en.y, 16, '#fbbf24', 50, 200, 3.6, true);
        }
        this.spawnFloatingText(en.x, en.y - 42, `+${xpReward} XP`, '#f5c542', 1.05);
        this.emitHud(true);
        return;
      }
      if (isDummy) {
        en.hp = en.maxHp;
        en.idleRegenTimer = 0;
        if (!opts?.suppressHitVfx) {
          this.spawnBurst(en.x, en.y, 16, '#fbbf24', 50, 200, 3.6, true);
        }
        this.spawnFloatingText(en.x, en.y - 42, 'HỒI ĐẦY HP', '#fbbf24', 0.95);
        this.emitHud(true);
        return;
      }
      en.hp = 0;
      en.aiState = 'ko';
      en.koTimer = 0.35;
      this.kills += 1;

      if (en.oniMarkTimer > 0 && this.player.heroId === 'zoro') {
        en.oniMarkTimer = 0;
        this.player.qCd = 0;
        this.spawnFloatingText(this.player.x, this.player.y - 38, 'HỒI CHIÊU Q!', '#4ade80', 1.05);
      }

      if (this.player.heroId === 'naruto') {
        this.triggerNarutoNineTailsTakedown(this.player);
      } else if (this.player.heroId === 'thanhgiong') {
        this.triggerThachSanhKillReward(this.player);
      } else if (this.player.heroId === 'shadowblade') {
        this.triggerShadowbladeTakedown(this.player, true, en.x, en.y);
        this.shadowAssistTimers.delete(en.id);
      }

      if (!opts?.suppressHitVfx) {
        this.spawnBurst(en.x, en.y, 20, '#ffd166', 60, 260, 4, true);
      }
      if (false) {
        if (this.phase === 'playing') {
          this.clearInputs();
        }
      }
      this.emitHud(true);
    }
  }

  private triggerNarutoNineTailsTakedown(actor: Player): void {
    actor.mana = Math.min(actor.maxMana, actor.mana + 50);
    actor.narutoNineTailsTimer = 6.0;
    const owner = this.getActorOwnerKey(actor);
    const hasLoop = this.spriteEffects.some(
      (fx) => fx.attachTag === 'narutoNineTails' && fx.attachOwner === owner
    );
    if (!hasLoop) {
      this.spawnSpriteEffect(
        'buff_xuanwo_b01',
        actor.x,
        actor.y,
        actor.facingAngle,
        0.78,
        true,
        true,
        '10000044',
        'narutoNineTails',
        owner
      );
    }
    this.spawnSpriteEffect('skill_xuanwo_r01', actor.x, actor.y, 0, 0.96, false, false, '10000044', undefined, owner, 1.15, undefined, true);
    this.spawnBurst(actor.x, actor.y, 26, '#f97316', 75, 260, 4.2, true);
    this.spawnBurst(actor.x, actor.y, 16, '#fef08a', 55, 210, 3.2, true);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
    this.spawnFloatingText(actor.x, actor.y - 38, 'CỬU VĨ CUỒNG NỘ! +50 MP', '#fb923c', 1.12);
  }

  private damageFighter(
    victim: Player,
    attacker: Player | null,
    amount: number,
    fromX: number,
    fromY: number,
    opts?: {
      knockback?: number;
      knockbackDist?: number;
      knockbackVec?: { x: number; y: number };
      isCrit?: boolean;
      isBasicAttack?: boolean;
      isSkill?: boolean;
      isPeriodic?: boolean;
      appliesThorPassive?: boolean;
      appliesAmaterasu?: boolean;
      amaterasuForm?: boolean;
      lifesteal?: number;
      trueDmgMissingPct?: number;
      stunDuration?: number;
      rootDuration?: number;
      silenceDuration?: number;
      slowDuration?: number;
      slowPct?: number;
      appliesOniMark?: boolean;
      suppressHitVfx?: boolean;
      isTrueDamage?: boolean;
      isPassiveTrueDmg?: boolean;
      whiteFlashDuration?: number;
      hitstopSec?: number;
    }
  ): boolean {
    if (victim.iframeTimer > 0 || victim.shadowUntargetableTimer > 0 || victim.hp <= 0 || this.defeatDelayTimer > 0) return false;
    if (attacker && !isHostile(attacker, victim)) return false;

    // Shadowblade E/R basic attack block + heal
    if (victim.heroId === 'shadowblade' && victim.shadowBasicBlockTimer > 0 && opts?.isBasicAttack && !opts?.isTrueDamage) {
      const healAmt = Math.max(1, Math.round(amount));
      victim.hp = Math.min(victim.maxHp, victim.hp + healAmt);
      this.spawnFloatingText(victim.x, victim.y - 32, `CHẶN +${healAmt}`, '#c4b5fd', 0.95);
      this.emitHud(true);
      return false;
    }

    const victimInKamuiStasis = this.isUnitInKamuiStasis(victim.x, victim.y);
    if (victimInKamuiStasis) {
      const reduced = Math.max(0, Math.round(amount * 0.01));
      if (reduced > 0) {
        victim.hp = Math.max(1, victim.hp - reduced);
        this.spawnFloatingText(victim.x, victim.y - 26, `-${reduced} (KAMUI)`, '#818cf8', 0.9);
      }
      this.emitHud(true);
      return true;
    }

    if (victim.heroId === 'zoro' && victim.parryTimer > 0 && !opts?.isTrueDamage) {
      victim.reflectCharges += 1;
      victim.reflectWindowTimer = 4.0;
      victim.iframeTimer = 0.22;
      this.spawnBurst(victim.x, victim.y, 12, '#fbbf24', 55, 190, 3.2, true);
      this.spawnFloatingText(victim.x, victim.y - 32, 'ĐỠ ĐÒN! (+1 Phản Kiếm)', '#fbbf24', 1.05);
      return false;
    }

    if (
      victim.heroId === 'sasuke' &&
      victim.sasukeCounterStanceTimer > 0 &&
      !opts?.isPeriodic &&
      !opts?.isSkill &&
      !opts?.isTrueDamage &&
      activateSasukeCounter(victim, attacker?.id ?? 0)
    ) {
      const vOwner = this.getActorOwnerKey(victim);
      const power = getPlayerPower(victim);
      victim.iframeTimer = Math.max(victim.iframeTimer, 0.25);
      this.spriteEffects = this.spriteEffects.filter(
        (fx) => !(fx.attachTag === 'sasukeCounter' && fx.attachOwner === vOwner)
      );
      this.zones.push({
        id: this.nextId++,
        kind: 'sasukeDecoy',
        owner: vOwner,
        ownerActorId: victim.id,
        x: victim.x,
        y: victim.y,
        facingAngle: victim.facingAngle,
        radius: 132,
        delay: 3.0,
        life: 3.0,
        maxLife: 3.0,
        detonated: false,
        damage: Math.max(1, Math.round(power * 1.2)),
        power,
        tickTimer: 0,
        ticksLeft: 0,
      });
      this.spawnSpriteEffect('buff_zuozhu06', victim.x, victim.y, 0, 0.9, false, false, '10000093', undefined, vOwner);
      this.spawnSpriteEffect('skill_zuozhu02', victim.x, victim.y, 0, 0.88, false, false, '10000093', undefined, vOwner);
      this.spawnBurst(victim.x, victim.y, 20, '#c084fc', 60, 220, 3.6, true);
      this.spawnFloatingText(victim.x, victim.y - 36, 'THẾ THÂN! ẨN THÂN 3s!', '#c084fc', 1.15);
      this.sfx.playSasukeCounter(0.92 * this.getActorSkillAudioScale(victim));
      this.emitHud(true);
      return false;
    }

    if (!opts?.isTrueDamage && consumeSasukeWard(victim, Boolean(opts?.isPeriodic))) {
      const vOwner = this.getActorOwnerKey(victim);
      this.spawnSpriteEffect('buff_zuozhu06', victim.x, victim.y, 0, 0.72, false, false, '10000093', undefined, vOwner);
      this.spawnBurst(victim.x, victim.y, 12, '#c084fc', 45, 165, 3.0, true);
      this.spawnFloatingText(victim.x, victim.y - 32, `KHIÊN CHẶN! (${victim.sasukeWardCount})`, '#c084fc', 1.0);
      this.sfx.playSasukeCounter(0.62 * this.getActorSkillAudioScale(victim));
      this.emitHud(true);
      return false;
    }

    let hpLoss = 0;
    let shieldLoss = 0;
    let brokeChopperShield = false;

    if (opts?.isTrueDamage) {
      const trueAmt = Math.max(1, Math.round(amount));
      const prevHp = victim.hp;
      victim.hp = Math.max(0, victim.hp - trueAmt);
      hpLoss = Math.max(0, prevHp - victim.hp);
    } else {
      let rawDmg = amount;
      if (opts?.trueDmgMissingPct && opts.trueDmgMissingPct > 0) {
        const missingHp = Math.max(0, victim.maxHp - victim.hp);
        rawDmg += Math.max(1, Math.round(missingHp * opts.trueDmgMissingPct));
      }
      if (victim.heroId === 'luffy') {
        rawDmg = applyLuffyPhysicalMitigation(rawDmg, Boolean(opts?.isSkill));
      }
      // Shadowblade E tether: linked enemies deal -25% damage to Shadowblade
      if (
        attacker &&
        victim.heroId === 'shadowblade' &&
        this.shadowLinks.some(
          (l) => l.ownerActorId === victim.id && l.targetIsFighter && l.targetId === attacker.id && l.life > 0
        )
      ) {
        rawDmg = Math.max(1, Math.round(rawDmg * 0.75));
      }

      const postDrRaw =
        victim.damageReductionTimer > 0
          ? Math.max(1, Math.round(rawDmg * (1 - clamp(victim.damageReduction, 0, 0.85))))
          : Math.max(1, Math.round(rawDmg));
      const effectiveHpDmg = Math.max(0, postDrRaw - victim.shield);

      if (victim.heroId === 'luffy' && tryTriggerLuffyLastStandPassive(victim, effectiveHpDmg)) {
        const vOwner = this.getActorOwnerKey(victim);
        if (victim.shield > 0) {
          victim.shield = 0;
          victim.shieldSource = undefined;
        }
        victim.forcedMotion = null;
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'luffyInvuln' && fx.attachOwner === vOwner)
        );
        this.spawnSpriteEffect(
          'sakuga_thunder_shield_01',
          victim.x,
          victim.y,
          0,
          0.84,
          true,
          true,
          '10000046',
          'luffyInvuln',
          vOwner,
          1,
          undefined,
          false,
          undefined,
          1.5
        );
        this.spawnBurst(victim.x, victim.y, 16, '#cfaeff', 65, 220, 3.4, true);
        this.spawnBurst(victim.x, victim.y, 18, '#facc15', 75, 260, 3.8, true);
        this.spawnBurst(victim.x, victim.y, 12, '#ef4444', 55, 200, 3.2, true);
        this.spawnFloatingText(victim.x, victim.y - 38, 'BẤT KHUẤT! BẤT TỬ 1.5s', '#facc15', 1.15);
        this.sfx.playLuffyGiant(0.85 * this.getActorSkillAudioScale(victim));
        this.emitHud(true);
        return true;
      }

      const dmgRes = applyPlayerDamageWithShield(victim, rawDmg);
      hpLoss = dmgRes.hpLoss;
      shieldLoss = dmgRes.shieldLoss;
      brokeChopperShield = dmgRes.brokeChopperShield;
    }

    if (hpLoss > 0 && victim.hp > 0) {
      this.breakKakashiStealth(victim);
    }

    if (isPveLike(this.mode) && !victim.isBot && !opts?.isPassiveTrueDmg) {
      victim.iframeTimer = 0.65;
    }
    victim.hitFlashTimer = 0.1;
    if (opts?.whiteFlashDuration && opts.whiteFlashDuration > 0) {
      victim.whiteFlashTimer = Math.max(victim.whiteFlashTimer, opts.whiteFlashDuration);
    }
    const hitReaction = resolveIncomingFighterHitReaction(opts);
    victim.squashX = hitReaction.squashX;
    victim.squashY = hitReaction.squashY;

    if (hitReaction.knockbackImpulse > 0) {
      const ang = Math.atan2(victim.y - fromY, victim.x - fromX);
      const kbX = opts?.knockbackVec ? opts.knockbackVec.x : Math.cos(ang);
      const kbY = opts?.knockbackVec ? opts.knockbackVec.y : Math.sin(ang);
      victim.vx += kbX * hitReaction.knockbackImpulse;
      victim.vy += kbY * hitReaction.knockbackImpulse;
    }

    if (brokeChopperShield) {
      this.spawnFloatingText(victim.x, victim.y - 34, 'VỠ KHIÊN!', '#fbbf24', 1);
    }

    if (opts?.appliesAmaterasu && attacker && victim.hp > 0) {
      applyAmaterasuIgnite(victim, getPlayerPower(attacker), Boolean(opts.amaterasuForm));
      victim.amaterasuAttackerId = attacker.id;
    }

    if (opts?.lifesteal && attacker && attacker.hp > 0 && hpLoss > 0) {
      const heal = Math.max(1, Math.round(hpLoss * opts.lifesteal));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    }

    if (opts?.appliesOniMark && victim.hp > 0) {
      victim.oniMarkTimer = 3.0;
    }
    if (opts?.slowDuration && opts.slowDuration > 0 && victim.hp > 0) {
      victim.slowTimer = Math.max(victim.slowTimer, this.effectiveFighterCc(victim, 'slow', opts.slowDuration));
      victim.slowPct = Math.max(victim.slowPct, opts.slowPct ?? 0.4);
    }
    if (opts?.stunDuration && opts.stunDuration > 0 && victim.hp > 0) {
      victim.stunTimer = Math.max(victim.stunTimer, this.effectiveFighterCc(victim, 'stun', opts.stunDuration));
    }
    if (opts?.rootDuration && opts.rootDuration > 0 && victim.hp > 0) {
      victim.rootTimer = Math.max(victim.rootTimer, this.effectiveFighterCc(victim, 'root', opts.rootDuration));
      victim.forcedMotion = null;
    }
    if (opts?.silenceDuration && opts.silenceDuration > 0 && victim.hp > 0) {
      victim.silenceTimer = Math.max(victim.silenceTimer, this.effectiveFighterCc(victim, 'silence', opts.silenceDuration));
    }

    if (opts?.appliesThorPassive && hpLoss > 0 && victim.hp > 0) {
      const trueDmg = Math.max(2, Math.round(victim.maxHp * 0.03));
      victim.hp = Math.max(0, victim.hp - trueDmg);
      const markRes = applyThorMarkToTarget(victim);
      if (markRes === 'mark1') {
        this.spawnSpriteEffect('buff_leishenb1', victim.x, victim.y, 0, 0.72, false, false, '10000039');
        this.spawnThorElectricBurst(victim.x, victim.y, 'light');
      } else if (markRes === 'mark2') {
        this.spawnSpriteEffect('buff_leishenb2', victim.x, victim.y, 0, 0.78, false, false, '10000039');
        this.spawnThorElectricBurst(victim.x, victim.y, 'light');
      } else if (markRes === 'stun') {
        this.spawnSpriteEffect('slow', victim.x, victim.y, 0, 0.82, false, false, '10000039');
        this.spawnSpriteEffect('normal_bullet_blow02', victim.x, victim.y, 0, 0.75, false, false, '10000039');
        this.spawnThorElectricBurst(victim.x, victim.y, 'medium');
        this.sfx.playThorMarkStun(0.75 * this.getSpatialAudioScale(victim.x, victim.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
        this.spawnFloatingText(victim.x, victim.y - 36, 'LÔI ẤN CHOÁNG!', '#60a5fa', 1.05);
      }
    }

    // Apocalypse <50% HP non-lethal recovery passive (30s CD)
    if (
      victim.heroId === 'apocalypse' &&
      hpLoss > 0 &&
      victim.hp > 0 &&
      victim.hp < victim.maxHp * 0.5 &&
      victim.apocPassiveCd <= 0
    ) {
      victim.apocPassiveCd = 30.0;
      const healNow = Math.max(1, Math.round(victim.maxHp * 0.1));
      victim.hp = Math.min(victim.maxHp, victim.hp + healNow);
      victim.apocHealTicks = 5;
      victim.apocHealTickTimer = 1.0;
      this.spawnSpriteEffect(
        'buff_tianqi01',
        victim.x,
        victim.y,
        0,
        0.48,
        true,
        false,
        '10000072',
        undefined,
        this.getActorOwnerKey(victim)
      );
      this.spawnFloatingText(victim.x, victim.y - 36, `KIÊN NGHỊ +${healNow}!`, '#4ade80', 1.1);
    }

    // Doraemon damage speed boost (+25% 2s) & <30% HP Take-copter flight passive (30s CD, 4s untargetable + +50% speed)
    if (victim.heroId === 'doraemon' && hpLoss > 0 && victim.hp > 0) {
      triggerDoraemonDamageSpeedBoost(victim);
      if (triggerDoraemonFlightPassive(victim)) {
        const vOwner = this.getActorOwnerKey(victim);
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'doraemonFlight' && fx.attachOwner === vOwner)
        );
        this.spawnSpriteEffect(
          'buff_lanpangzi_b',
          victim.x,
          victim.y,
          0,
          0.65,
          true,
          true,
          '10000080',
          'doraemonFlight',
          vOwner,
          1,
          undefined,
          false,
          undefined,
          4.0
        );
        this.spawnBurst(victim.x, victim.y, 16, '#38bdf8', 55, 210, 3.4, true);
        this.spawnFloatingText(victim.x, victim.y - 38, 'CHONG CHÓNG TRE!', '#38bdf8', 1.15);
        this.sfx.playDoraemonFlight(0.9 * this.getActorSkillAudioScale(victim));
      }
    }

    const totalShown = hpLoss + shieldLoss;
    const isBotVictim = Boolean(victim.isBot);
    const dmgColor = opts?.isTrueDamage
      ? '#fde047'
      : shieldLoss > 0 && hpLoss === 0
        ? '#e2e8f0'
        : isBotVictim
          ? opts?.isSkill
            ? '#3bf0e4'
            : opts?.isCrit
              ? '#ffd166'
              : '#f8fafc'
          : '#ff4769';

    this.spawnFloatingText(
      victim.x,
      victim.y - 26,
      shieldLoss > 0 && hpLoss === 0
        ? `Khiên -${shieldLoss}`
        : `${isBotVictim ? '' : '-'}${totalShown}${opts?.isCrit ? '!' : ''}`,
      dmgColor,
      opts?.isCrit ? 1.2 : 1.05
    );
    if (!opts?.suppressHitVfx) {
      this.spawnBurst(victim.x, victim.y, opts?.isCrit ? 15 : 10, '#ff4769', 60, 210, 3.4, true);
    }

    if (isBotVictim) {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + (opts?.isCrit ? 0.36 : 0.22));
      this.sfx.playHit(
        Boolean(opts?.isCrit),
        this.getSpatialAudioScale(victim.x, victim.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
      );
      if (opts?.isCrit && hpLoss > 0) {
        this.sfx.playCrit(
          this.getSpatialAudioScale(victim.x, victim.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
        );
      }
    } else {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
      this.sfx.playPlayerHurt();
    }

    if (hpLoss > 0 && victim.hp > 0) {
      this.playActorVoice(victim, 'hit', { priority: 1, cooldownMs: 2600 });
    }

    if (
      attacker &&
      attacker.heroId === 'kakashi' &&
      opts?.isSkill &&
      !opts?.isPassiveTrueDmg &&
      victim.hp > 0
    ) {
      this.applyKakashiSkillPassiveOnFighter(attacker, victim);
    }

    if (victim.hp <= 0) {
      if (victim.heroId === 'kakashi' && victim.kakashiSubCd <= 0) {
        victim.hp = 1;
        victim.kakashiSubCd = 30.0;
        victim.kakashiStealthTimer = 2.5;
        victim.iframeTimer = Math.max(victim.iframeTimer, 0.5);
        victim.stunTimer = 0;
        victim.rootTimer = 0;
        victim.silenceTimer = 0;
        victim.slowTimer = 0;
        victim.slowPct = 0;
        victim.forcedMotion = null;
        victim.windupTimer = 0;
        victim.windupSlot = null;
        victim.speedBoostTimer = Math.max(victim.speedBoostTimer, 2.5);
        victim.speedBoostPct = Math.max(victim.speedBoostPct, 0.5);
        const vOwner = this.getActorOwnerKey(victim);
        const kCat = getTankCatalog('kakashi');
        this.zones.push({
          id: this.nextId++,
          kind: 'kakashiWood',
          owner: vOwner,
          x: victim.x,
          y: victim.y,
          facingAngle: victim.facingAngle,
          radius: 34,
          delay: 0,
          life: 2.5,
          maxLife: 2.5,
          detonated: false,
          damage: 0,
          power: 0,
          tickTimer: 0,
          ticksLeft: 0,
        });
        this.spawnSpriteEffect('fxstart_tishenshu', victim.x, victim.y, 0, 0.92, false, false, '10000055', undefined, vOwner);
        this.spawnSpriteEffect('buff_tishenshu', victim.x, victim.y, 0, 0.85, false, false, '10000055', undefined, vOwner, 1, undefined, true);
        this.spawnBurst(victim.x, victim.y, 20, '#cbd5e1', 65, 220, 3.6, true);
        this.spawnFloatingText(victim.x, victim.y - 38, 'THUẬT THẾ THÂN!', '#38bdf8', 1.15);
        this.playSpatialClip(kCat?.sounds.basicImpact, 0.72, victim);
        this.emitHud(true);
        return true;
      }
      victim.hp = 0;
      if (hasHeroVoice(victim.heroId)) {
        this.playActorVoice(victim, 'dead', { priority: 3 });
      } else if (victim.tankId) {
        const cat = getTankCatalog(victim.heroId);
        if (cat?.sounds.death) this.playSpatialClip(cat.sounds.death, 0.55, victim);
      }
      if (attacker && attacker.heroId === 'naruto') {
        this.triggerNarutoNineTailsTakedown(attacker);
      } else if (attacker && attacker.heroId === 'thanhgiong') {
        this.triggerThachSanhKillReward(attacker);
      } else if (attacker && attacker.heroId === 'shadowblade') {
        this.triggerShadowbladeTakedown(attacker, true, victim.x, victim.y);
        this.shadowAssistTimers.delete(victim.id);
      } else if (this.player.heroId === 'shadowblade' && this.shadowAssistTimers.has(victim.id) && isHostile(this.player, victim)) {
        this.triggerShadowbladeTakedown(this.player, false);
        this.shadowAssistTimers.delete(victim.id);
      }
      if (this.isMultiHeroMode()) {
        const victimTeam = teamOf(victim);
        let blueAlive = 0;
        let redAlive = 0;
        for (let i = 0; i < this.actors.length; i++) {
          const a = this.actors[i];
          if (a.hp <= 0) continue;
          const t = teamOf(a);
          if (t === 'blue') blueAlive += 1;
          else if (t === 'red') redAlive += 1;
        }
        if (victimTeam === 'red') {
          this.kills += 1;
          this.spawnBurst(victim.x, victim.y, 28, '#ffd166', 70, 280, 4.4, true);
          if (this.legacyBot?.id === victim.id) {
            this.legacyBot = this.actors.find((a) => a.team === 'red' && a.hp > 0) ?? this.legacyBot;
          }
        } else {
          this.spawnBurst(victim.x, victim.y, 24, '#38bdf8', 65, 250, 4.0, true);
        }
        if (redAlive <= 0 && this.phase === 'playing') {
          this.phase = 'victory';
          this.sfx.stopAllVoices();
          this.sfx.playVictory();
          this.playActorVoice(this.player, 'win', { priority: 3 });
          this.syncBodyState('victory');
          this.clearInputs();
        } else if (blueAlive <= 0) {
          this.defeatDelayTimer = 0.55;
          this.clearInputs();
        }
      } else if (isBotVictim) {
        this.kills += 1;
        this.spawnBurst(victim.x, victim.y, 28, '#ffd166', 70, 280, 4.4, true);
        if (this.phase === 'playing') {
          this.phase = 'victory';
          this.sfx.stopAllVoices();
          this.sfx.playVictory();
          this.playActorVoice(this.player, 'win', { priority: 3 });
          this.syncBodyState('victory');
          this.clearInputs();
        }
      } else {
        this.defeatDelayTimer = 0.55;
        this.clearInputs();
      }
    }

    this.emitHud(true);
    return true;
  }

  private updateChests(dt: number): void {
    const p = this.player;
    for (const chest of this.chests) {
      if (chest.opened) {
        chest.openAnim = Math.min(1, chest.openAnim + dt * 4);
        continue;
      }
      const dist = Math.hypot(p.x - chest.x, p.y - chest.y);
      if (dist <= 34 || (!this.inputPaused && dist <= 66 && this.justPressed.has(this.keyBindings.openChest))) {
        const res = applyChestReward(p, chest);
        if (res.applied) {
          this.sfx.playChestOpen();
          this.spawnBurst(
            chest.x,
            chest.y - 6,
            22,
            chest.reward === 'sword' ? '#3bf0e4' : '#ffd166',
            70,
            240,
            4,
            true
          );
          this.spawnFloatingText(
            chest.x,
            chest.y - 28,
            chest.reward === 'sword' ? 'CƯỜNG HÓA +25%' : '+50 HP · +45 MP',
            chest.reward === 'sword' ? '#3bf0e4' : '#ffd166',
            1.15
          );
          this.setBanner(res.message, 2.6);
          this.emitHud(true);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    if (this.isPvpCombat) return;

    let activeAttackers = 0;
    for (const en of this.enemies) {
      if (en.aiState === 'windup' || en.aiState === 'attack') {
        activeAttackers += 1;
      }
    }

    for (const en of this.enemies) {
      if (en.dummyType && this.isTrainingMode) {
        const b = this.getArenaBounds();
      const res = stepTrainingDummy(en, dt, this.world.obstacles, b.maxX - b.minX, b.maxY - b.minY);
        if (res.respawned) {
          this.spawnBurst(en.x, en.y, 12, '#93c5fd', 40, 150, 2.8, true);
          this.spawnFloatingText(en.x, en.y - 38, 'HỒI SINH', '#93c5fd', 0.9);
          this.emitHud(true);
        }
        if (en.aiState !== 'ko') {
          if (en.hitFlashTimer > 0) en.hitFlashTimer = Math.max(0, en.hitFlashTimer - dt);
          if (en.whiteFlashTimer > 0) en.whiteFlashTimer = Math.max(0, en.whiteFlashTimer - dt);
          if (en.sasukeEMarkTimer > 0) en.sasukeEMarkTimer = Math.max(0, en.sasukeEMarkTimer - dt);
          if (en.amaterasuTimer > 0) {
            en.amaterasuTimer = Math.max(0, en.amaterasuTimer - dt);
            en.amaterasuChainEnd = Math.max(0, en.amaterasuChainEnd - dt);
            en.amaterasuTickTimer -= dt;
            if (en.amaterasuTickTimer <= 0) {
              en.amaterasuTickTimer += 1.0;
              const burnDmg = Math.max(1, Math.round(en.amaterasuPower * 0.75));
              this.spawnBurst(en.x, en.y, 6, '#9333ea', 28, 110, 2.5, true);
              this.damageEnemy(en, burnDmg, 0, 0, false, true, { suppressHitVfx: true });
            }
          }
        }
        continue;
      }
      const canClaim = activeAttackers < 3;
      const wasReady = en.aiState === 'chase';
      let aiTargetClone: NarutoCloneState | null = null;
      const distPlayer = Math.hypot(this.player.x - en.x, this.player.y - en.y);
      for (const c of this.narutoClones) {
        if (c.owner !== 'player' || c.hp <= 0 || c.life <= 0) continue;
        const dc = Math.hypot(c.x - en.x, c.y - en.y);
        if (dc <= 280 && dc < distPlayer) {
          aiTargetClone = c;
          break;
        }
      }
      const aiTargetProxy: Player = aiTargetClone
        ? { ...this.player, x: aiTargetClone.x, y: aiTargetClone.y, radius: aiTargetClone.radius }
        : this.player;


      const outcome = stepEnemyAI(en, aiTargetProxy, dt, canClaim, this.isUnitInKamuiStasis(en.x, en.y));
      if (wasReady && (en.aiState as string) === 'windup') {
        activeAttackers += 1;
      }

      if (en.aiState !== 'ko') {
        if (en.sasukeEMarkTimer > 0) {
          en.sasukeEMarkTimer = Math.max(0, en.sasukeEMarkTimer - dt);
        }
        if (en.amaterasuTimer > 0) {
          en.amaterasuTimer = Math.max(0, en.amaterasuTimer - dt);
          en.amaterasuChainEnd = Math.max(0, en.amaterasuChainEnd - dt);
          en.amaterasuTickTimer -= dt;
          if (en.amaterasuTickTimer <= 0) {
            en.amaterasuTickTimer += 1.0;
            const burnDmg = Math.max(1, Math.round(en.amaterasuPower * 0.75));
            this.spawnBurst(en.x, en.y, 6, '#9333ea', 28, 110, 2.5, true);
            this.damageEnemy(en, burnDmg, 0, 0, false, true, { suppressHitVfx: true });
          }
          en.amaterasuSpreadTimer -= dt;
          if (en.amaterasuSpreadTimer <= 0 && en.hp > 0 && en.amaterasuChainEnd > 0.5) {
            en.amaterasuSpreadTimer += 0.9;
            for (const other of this.enemies) {
              if (other === en || other.aiState === 'ko' || other.amaterasuTimer > 0.4) continue;
              if (Math.hypot(other.x - en.x, other.y - en.y) <= 144 + other.radius) {
                applyAmaterasuIgnite(other, en.amaterasuPower, en.amaterasuForm, en.amaterasuChainEnd);
                this.spawnBurst(other.x, other.y, 8, '#a855f7', 35, 130, 2.6, true);
              }
            }
          }
        }
        if (!(en.isDummy || en.kind === 'dummy') && en.luffyPushRemaining > 0) {
          const pushDt = Math.min(dt, en.luffyPushRemaining);
          const nextX = en.x + en.luffyPushVx * pushDt;
          const nextY = en.y + en.luffyPushVy * pushDt;
          en.x = nextX;
          en.y = nextY;
          this.resolveEntityWorld(en, en.radius);
          const hitWall = Math.hypot(en.x - nextX, en.y - nextY) > 1.5;
          let collidedEnemy: Enemy | null = null;
          if (!hitWall) {
            for (const other of this.enemies) {
              if (other === en || other.aiState === 'ko') continue;
              if (Math.hypot(other.x - en.x, other.y - en.y) <= en.radius + other.radius + 6) {
                collidedEnemy = other;
                break;
              }
            }
          }
          if (hitWall || collidedEnemy) {
            en.luffyPushRemaining = 0;
            en.luffyPushVx = 0;
            en.luffyPushVy = 0;
            en.stunTimer = Math.max(en.stunTimer, 1.0);
            this.spawnBurst(en.x, en.y, 14, '#facc15', 55, 200, 3.2, true);
            this.spawnFloatingText(en.x, en.y - 34, 'VA ĐẬP! CHOÁNG!', '#facc15', 1.08);
            this.damageEnemy(en, computeLuffyPushCollisionDamage(en.maxHp), 0, 40, true, true);
            if (collidedEnemy) {
              collidedEnemy.stunTimer = Math.max(collidedEnemy.stunTimer, 1.0);
              this.damageEnemy(collidedEnemy, computeLuffyPushCollisionDamage(collidedEnemy.maxHp), 0, 80, true, true);
            }
          } else {
            en.luffyPushRemaining = Math.max(0, en.luffyPushRemaining - pushDt);
          }
        }
        if (!(en.isDummy || en.kind === 'dummy')) {
          this.resolveEntityWorld(en, en.radius);
        }
      }

      if (outcome.meleeHitPlayer) {
        if (aiTargetClone && Math.hypot(aiTargetClone.x - en.x, aiTargetClone.y - en.y) <= en.radius + aiTargetClone.radius + 38) {
          this.damageNarutoClone(aiTargetClone, en.damage, en.x, en.y);
        } else {
          this.damageFighter(this.player, null, en.damage, en.x, en.y);
        }
      }
      if (outcome.spawnProjectile) {
        const speed = 290;
        this.projectiles.push({
          id: this.nextId++,
          x: en.x + Math.cos(en.aimAngle) * 16,
          y: en.y + Math.sin(en.aimAngle) * 16,
          startX: en.x,
          startY: en.y,
          vx: Math.cos(en.aimAngle) * speed,
          vy: Math.sin(en.aimAngle) * speed,
          speed,
          radius: 7,
          damage: en.damage,
          fromPlayer: false,
          life: 2.0,
          maxLife: 2.0,
          color: '#ff4769',
          coreColor: '#ffd6e0',
          elapsed: 0,
        });
      }
    }

    this.enemies = this.enemies.filter((e) => e.dummyType || !(e.aiState === 'ko' && e.koTimer <= 0));

    if (this.isTrainingMode && this.enemies.length === 0 && this.phase === 'playing') {
      this.enemies = this.spawnPracticeDummies(this.nextId++);
      for (const en of this.enemies) {
        this.resolveEntityWorld(en, en.radius);
        en.homeX = en.x;
        en.homeY = en.y;
      }
      this.emitHud(true);
    }
  }

  private resolveZoneTargets(z: ZoneEffect, radius: number): Player[] {
    const ownerActor = this.resolveZoneOwnerActor(z);
    if (this.isMultiHeroMode()) {
      if (!ownerActor) return [];
      const out: Player[] = [];
      for (const candidate of this.actors) {
        if (candidate.hp <= 0 || !isHostile(ownerActor, candidate)) continue;
        if (Math.hypot(candidate.x - z.x, candidate.y - z.y) <= radius + candidate.radius) {
          out.push(candidate);
        }
      }
      return out;
    }
    const target = z.owner === 'bot' ? this.player : this.bot;
    if (target && target.hp > 0 && Math.hypot(target.x - z.x, target.y - z.y) <= radius + target.radius) {
      return [target];
    }
    return [];
  }

  private updateZones(dt: number): void {
    const keep: ZoneEffect[] = [];
    for (const z of this.zones) {
      const fromBot = z.owner === 'bot';
      if (z.kind === 'thorStrikeCue' && !z.detonated) {
        z.delay -= dt;
        if (z.delay > 0 && this.vfxRng.next() < 0.85) {
          const ang = this.vfxRng.next() * Math.PI * 2;
          const r = z.radius * (0.25 + 0.75 * clamp(z.delay / 0.6, 0, 1));
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            -Math.cos(ang) * 95,
            -Math.sin(ang) * 95,
            3.5,
            this.vfxRng.next() < 0.45 ? '#fef08a' : '#38bdf8',
            0.24,
            true,
            0.08
          );
        }
        if (z.delay <= 0) {
          z.detonated = true;
          this.spawnSpriteEffect('si_leishenr', z.x, z.y, 0, 1.28, false, false, '10000039', undefined, z.owner, 0.65);
          this.spawnSpriteEffect('slow01', z.x, z.y, 0, 1.55, false, false, '10000039', undefined, z.owner, 1.25);
          this.spawnSpriteEffect('normal_bullet_blow02', z.x, z.y, 0, 1.65, false, false, '10000039', undefined, z.owner, 0.85);
          const ringOffset = this.vfxRng.next() * Math.PI * 0.5;
          for (let k = 0; k < 4; k++) {
            const ang = ringOffset + (k * Math.PI) / 2;
            const px = z.x + Math.cos(ang) * (z.radius * 0.64);
            const py = z.y + Math.sin(ang) * (z.radius * 0.64);
            this.spawnSpriteEffect('normal_bullet_blow02', px, py, ang, 0.72, false, false, '10000039', undefined, z.owner, 1.1);
            this.spawnThorLightningArc(z.x, z.y, px, py);
          }
          this.spawnThorElectricBurst(z.x, z.y, 'heavy');
          this.sfx.playThorRStrike(
            (fromBot ? 0.26 : 0.42) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
          );
          if (this.isPvpCombat || this.isMultiHeroMode()) {
            const attacker = this.resolveZoneOwnerActor(z);
            for (const target of this.resolveZoneTargets(z, z.radius)) {
              const landed = this.damageFighter(target, attacker, z.damage, z.x, z.y, {
                knockback: 80,
                isCrit: true,
                isSkill: true,
                stunDuration: 1.0,
                appliesThorPassive: true,
              });
              if (landed) {
                this.spawnSpriteEffect('slow', target.x, target.y, 0, 0.82, false, false, '10000039');
                this.spawnSpriteEffect('normal_bullet_blow02', target.x, target.y, 0, 0.82, false, false, '10000039');
                this.spawnThorLightningArc(z.x, z.y, target.x, target.y);
                this.spawnThorElectricBurst(target.x, target.y, 'medium');
              }
            }
          } else if (this.player.hp > 0 && !fromBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko') continue;
              if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                en.stunTimer = Math.max(en.stunTimer, 1.0);
                this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.82, false, false, '10000039');
                this.spawnSpriteEffect('normal_bullet_blow02', en.x, en.y, 0, 0.82, false, false, '10000039');
                this.spawnThorLightningArc(z.x, z.y, en.x, en.y);
                this.spawnThorElectricBurst(en.x, en.y, 'medium');
                this.damageEnemy(
                  en,
                  z.damage,
                  Math.atan2(en.y - z.y, en.x - z.x),
                  80,
                  true,
                  true,
                  { appliesThorPassive: true }
                );
              }
            }
          }
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
        }
        if (!z.detonated || z.life > 0) keep.push(z);
      } else if (z.kind === 'thorStrikeCue' && z.detonated) {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'thorField') {
        z.life -= dt;
        if (z.life > 0 && this.vfxRng.next() < 0.65) {
          const ang = this.vfxRng.next() * Math.PI * 2;
          const r = Math.sqrt(this.vfxRng.next()) * z.radius * 0.92;
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            (this.vfxRng.next() - 0.5) * 65,
            (this.vfxRng.next() - 0.5) * 65,
            3.3,
            this.vfxRng.next() < 0.35 ? '#fef08a' : '#7dd3fc',
            0.25,
            true,
            0.08
          );
        }
        if (z.ticksLeft > 0) {
          z.tickTimer -= dt;
          if (z.tickTimer <= 0) {
            z.tickTimer += 0.9;
            z.ticksLeft -= 1;
            this.spawnThorElectricBurst(z.x, z.y, 'light');
            this.sfx.playThorFieldTick(
              (fromBot ? 0.2 : 0.32) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
            );
            const attacker = this.resolveZoneOwnerActor(z);
            const ownerIsThor = attacker?.heroId === 'thor';
            if (this.isPvpCombat || this.isMultiHeroMode()) {
              for (const target of this.resolveZoneTargets(z, z.radius)) {
                this.damageFighter(target, attacker, z.damage, z.x, z.y, {
                  knockback: 30,
                  isSkill: true,
                  slowDuration: 2.0,
                  slowPct: 0.5,
                  appliesThorPassive: ownerIsThor,
                });
              }
            } else if (!fromBot) {
              for (const en of this.enemies) {
                if (en.aiState === 'ko') continue;
                if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                  en.slowTimer = Math.max(en.slowTimer, 2.0);
                  en.slowPct = Math.max(en.slowPct, 0.5);
                  this.damageEnemy(
                    en,
                    z.damage,
                    Math.atan2(en.y - z.y, en.x - z.x),
                    30,
                    false,
                    true,
                    { appliesThorPassive: ownerIsThor }
                  );
                }
              }
            }
          }
        }
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'chopperAura') {
        const ownerActor = this.resolveZoneOwnerActor(z);
        if (ownerActor && ownerActor.hp > 0 && ownerActor.chopperAura) {
          z.x = ownerActor.x;
          z.y = ownerActor.y;
          z.life = ownerActor.chopperAura.remaining;
          keep.push(z);
        }
      } else if (z.kind === 'narutoVortex') {
        z.life -= dt;
        if (z.life > 0 && this.vfxRng.next() < 0.7) {
          const ang = this.vfxRng.next() * Math.PI * 2;
          const r = Math.sqrt(this.vfxRng.next()) * z.radius * 0.92;
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            -Math.sin(ang) * 90,
            Math.cos(ang) * 90,
            3.2,
            this.vfxRng.next() < 0.45 ? '#fef08a' : '#f97316',
            0.24,
            true,
            0.08
          );
        }
        if (z.ticksLeft > 0) {
          z.tickTimer -= dt;
          if (z.tickTimer <= 0) {
            z.tickTimer += 0.5;
            z.ticksLeft -= 1;
            if (this.isPvpCombat || this.isMultiHeroMode()) {
              const attacker = this.resolveZoneOwnerActor(z);
              for (const target of this.resolveZoneTargets(z, z.radius)) {
                target.narutoEMarkTimer = Math.max(target.narutoEMarkTimer, 1.0);
                this.damageFighter(target, attacker, z.damage, z.x, z.y, {
                  knockback: 20,
                  isSkill: true,
                  slowDuration: 1.0,
                  slowPct: 0.5,
                });
              }
            } else if (!fromBot) {
              for (const en of this.enemies) {
                if (en.aiState === 'ko') continue;
                if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                  en.narutoEMarkTimer = Math.max(en.narutoEMarkTimer, 1.0);
                  en.slowTimer = Math.max(en.slowTimer, 1.0);
                  en.slowPct = Math.max(en.slowPct, 0.5);
                  this.damageEnemy(
                    en,
                    z.damage,
                    Math.atan2(en.y - z.y, en.x - z.x),
                    20,
                    false,
                    true
                  );
                }
              }
            }
          }
        }
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'kakashiWood') {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'kakashiKamui') {
        const ownerActor = this.resolveZoneOwnerActor(z);
        if (z.delay > 0) {
          z.delay = Math.max(0, z.delay - dt);
          if (ownerActor && ownerActor.hp > 0) {
            z.x = ownerActor.x;
            z.y = ownerActor.y;
          }
          if (z.delay === 0) {
            this.spawnSpriteEffect(
              'si_fuzhirenzhe_k02',
              z.x,
              z.y,
              0,
              1.08,
              false,
              true,
              '10000055',
              undefined,
              z.owner,
              1,
              undefined,
              true,
              z.id,
              z.life
            );
            this.spawnBurst(z.x, z.y, 24, '#818cf8', 65, 250, 3.8, true);
          }
          keep.push(z);
        } else {
          z.life -= dt;
          if (z.life > 0 && this.vfxRng.next() < 0.72) {
            const ang = this.vfxRng.next() * Math.PI * 2;
            const r = (0.35 + this.vfxRng.next() * 0.65) * z.radius;
            const sx = z.x + Math.cos(ang) * r;
            const sy = z.y + Math.sin(ang) * r;
            this.spawnParticle(
              sx,
              sy,
              (z.x - sx) * 2.2 - Math.sin(ang) * 70,
              (z.y - sy) * 2.2 + Math.cos(ang) * 70,
              3.3,
              this.vfxRng.next() < 0.45 ? '#38bdf8' : '#818cf8',
              0.24,
              true,
              0.08
            );
          }
          if (z.ticksLeft > 0) {
            z.tickTimer -= dt;
            if (z.tickTimer <= 0) {
              z.tickTimer += 1.0;
              z.ticksLeft -= 1;
              if (ownerActor && ownerActor.hp > 0 && Math.hypot(ownerActor.x - z.x, ownerActor.y - z.y) <= z.radius + ownerActor.radius) {
                const effAtk = ownerActor.heroId === 'kakashi' ? getKakashiEffectivePower(ownerActor) : getPlayerPower(ownerActor);
                const healAmt = Math.max(1, Math.round(effAtk * 0.75));
                ownerActor.hp = Math.min(ownerActor.maxHp, ownerActor.hp + healAmt);
                this.spawnFloatingText(ownerActor.x, ownerActor.y - 34, `+${healAmt} HP`, '#4ade80', 1.0);
              }
            }
          }
          if (z.life > 0) {
            keep.push(z);
          } else if (!z.detonated) {
            z.detonated = true;
            this.detonateKakashiKamui(z);
          }
        }
      } else if (z.kind === 'doraemonTrap') {
        const ownerActor = this.resolveZoneOwnerActor(z);
        if (!z.detonated) {
          z.delay -= dt;
          if (z.delay <= 0) {
            z.detonated = true;
            this.sfx.playDoraemonTrap(0.75 * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
          }
          keep.push(z);
        } else {
          z.life -= dt;
          if (z.life > 0 && this.vfxRng.next() < 0.6) {
            const ang = z.facingAngle ?? 0;
            const along = (this.vfxRng.next() * 2 - 1) * z.radius * 0.88;
            const jitter = (this.vfxRng.next() - 0.5) * 14;
            const px = z.x + Math.cos(ang) * along - Math.sin(ang) * jitter;
            const py = z.y + Math.sin(ang) * along + Math.cos(ang) * jitter;
            this.spawnParticle(
              px,
              py,
              (this.vfxRng.next() - 0.5) * 32,
              (this.vfxRng.next() - 0.5) * 32,
              2.6,
              this.vfxRng.next() < 0.35 ? '#bae6fd' : '#38bdf8',
              0.22,
              true,
              0.08
            );
          }
          if (z.ticksLeft > 0) {
            z.tickTimer -= dt;
            while (z.tickTimer <= 0 && z.ticksLeft > 0) {
              z.tickTimer += 0.25;
              z.ticksLeft -= 1;
              const alliesInTrap = ownerActor
                ? this.getAllyFighters(ownerActor, true)
                : [];
              for (const ally of alliesInTrap) {
                if (
                  ally.hp > 0 &&
                  ally.doraemonTrapHealCd <= 0 &&
                  Math.hypot(ally.x - z.x, ally.y - z.y) <= z.radius + ally.radius
                ) {
                  ally.stunTimer = 0;
                  ally.rootTimer = 0;
                  ally.silenceTimer = 0;
                  ally.slowTimer = 0;
                  ally.slowPct = 0;
                  ally.oniMarkTimer = 0;
                  ally.thorMarkStacks = 0;
                  ally.thorMarkTimer = 0;
                  ally.narutoEMarkTimer = 0;
                  ally.narutoCloneStacks = 0;
                  ally.narutoCloneMarkTimer = 0;
                  ally.doraemonEMarkTimer = 0;
                  ally.doraemonSpaceMarkTimer = 0;
                  const healAmt = Math.max(1, Math.round(z.power * 2.09));
                  ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                  ally.mana = Math.min(ally.maxMana, ally.mana + 30);
                  ally.speedBoostTimer = Math.max(ally.speedBoostTimer, 3.5);
                  ally.speedBoostPct = Math.max(ally.speedBoostPct, 0.3);
                  ally.doraemonTrapHealCd = 3.5;
                  this.spawnBurst(ally.x, ally.y, 12, '#4ade80', 45, 160, 2.8, true);
                  this.spawnFloatingText(ally.x, ally.y - 32, `+${healAmt} HP · +30 MP`, '#4ade80', 1.0);
                }
              }
              const dealDmgTick = z.ticksLeft % 2 === 0;
              if (this.isPvpCombat || this.isMultiHeroMode()) {
                for (const target of this.resolveZoneTargets(z, z.radius)) {
                  target.silenceTimer = Math.max(target.silenceTimer, this.effectiveFighterCc(target, 'silence', 1.5));
                  target.slowTimer = Math.max(target.slowTimer, this.effectiveFighterCc(target, 'slow', 1.5));
                  target.slowPct = Math.max(target.slowPct, 0.3);
                  if (dealDmgTick && target.doraemonTrapTickCd <= 0) {
                    target.doraemonTrapTickCd = 0.48;
                    const landed = this.damageFighter(target, ownerActor ?? null, z.damage, z.x, z.y, {
                      knockback: 12,
                      isSkill: true,
                      silenceDuration: 1.5,
                      slowDuration: 1.5,
                      slowPct: 0.3,
                      suppressHitVfx: true,
                    });
                    if (landed) {
                      this.applyDoraemonMarkToFighter(target, ownerActor ?? null, 'e', z.x, z.y);
                    }
                  }
                }
              } else if (!fromBot) {
                for (const en of this.enemies) {
                  if (en.aiState === 'ko') continue;
                  if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                    en.silenceTimer = Math.max(en.silenceTimer, 1.5);
                    en.slowTimer = Math.max(en.slowTimer, 1.5);
                    en.slowPct = Math.max(en.slowPct, 0.3);
                    if (dealDmgTick && en.doraemonTrapTickCd <= 0) {
                      en.doraemonTrapTickCd = 0.48;
                      this.damageEnemy(
                        en,
                        z.damage,
                        Math.atan2(en.y - z.y, en.x - z.x),
                        12,
                        false,
                        true,
                        { suppressHitVfx: true }
                      );
                      if (en.hp > 0) {
                        this.applyDoraemonMarkToEnemy(en, 'e');
                      }
                    }
                  }
                }
              }
            }
          }
          if (z.life > 0) keep.push(z);
        }
      } else if (z.kind === 'doraemonSpaceCue') {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'doraemonPortal') {
        z.life -= dt;
        const ownerActor = this.resolveZoneOwnerActor(z);
        const portalCandidates = ownerActor ? this.getAllyFighters(ownerActor, true) : [];
        let entered = false;
        for (const ally of portalCandidates) {
          if (
            ally.hp > 0 &&
            ally.doraemonFlightTimer <= 0 &&
            ally.doraemonPortalTimer <= 0 &&
            Math.hypot(ally.x - z.x, ally.y - z.y) <= z.radius + ally.radius
          ) {
            ally.doraemonPortalTimer = 1.0;
            ally.doraemonPortalOwnerId = ownerActor?.id;
            ally.doraemonPortalPower = z.power;
            ally.iframeTimer = Math.max(ally.iframeTimer, 1.0);
            ally.stunTimer = 0;
            ally.rootTimer = 0;
            ally.silenceTimer = 0;
            ally.slowTimer = 0;
            ally.slowPct = 0;
            ally.speedBoostTimer = Math.max(ally.speedBoostTimer, 1.0);
            ally.speedBoostPct = Math.max(ally.speedBoostPct, 0.55);
            this.spawnSpriteEffect('si_lanpangzi01', ally.x, ally.y, 0, 0.85, false, false, '10000080', undefined, z.owner);
            this.spawnBurst(ally.x, ally.y, 18, '#e879f9', 60, 220, 3.6, true);
            this.spawnFloatingText(ally.x, ally.y - 36, 'CÁNH CỬA THẦN KỲ!', '#e879f9', 1.12);
            this.sfx.playDoraemonPortal(0.85 * this.getActorSkillAudioScale(ally));
            entered = true;
            break;
          }
        }
        if (entered) continue;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeSusanooRing') {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeIndraCue' && !z.detonated) {
        z.delay -= dt;
        if (z.delay > 0 && this.vfxRng.next() < 0.8) {
          const ang = this.vfxRng.next() * Math.PI * 2;
          const r = z.radius * (0.25 + 0.75 * clamp(z.delay / 0.45, 0, 1));
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            -Math.cos(ang) * 90,
            -Math.sin(ang) * 90,
            3.5,
            this.vfxRng.next() < 0.45 ? '#38bdf8' : '#a855f7',
            0.22,
            true,
            0.08
          );
        }
        if (z.delay <= 0) {
          z.detonated = true;
          this.spawnSpriteEffect('si_zuozhu01', z.x, z.y, 0, 1.25, false, false, '10000093', undefined, z.owner);
          this.spawnSpriteEffect('skill_zuozhu06', z.x, z.y, 0, 1.15, false, false, '10000093', undefined, z.owner);
          this.spawnBurst(z.x, z.y, 28, '#a855f7', 90, 320, 4.5, true);
          this.spawnBurst(z.x, z.y, 18, '#38bdf8', 70, 260, 3.6, true);
          this.sfx.playSasukeIndra((fromBot ? 0.6 : 0.96) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
          const ownerActor = this.resolveZoneOwnerActor(z);
          if (this.isPvpCombat || this.isMultiHeroMode()) {
            for (const target of this.resolveZoneTargets(z, z.radius)) {
              this.damageFighter(target, ownerActor ?? null, z.damage, z.x, z.y, {
                knockback: 180,
                isCrit: true,
                isSkill: true,
                appliesAmaterasu: true,
                amaterasuForm: true,
              });
            }
          } else if (!fromBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko') continue;
              if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                this.damageEnemy(en, z.damage, Math.atan2(en.y - z.y, en.x - z.x), 180, true, true, {
                  appliesAmaterasu: true,
                  amaterasuForm: true,
                  amaterasuPower: z.power,
                });
              }
            }
          }
          if (!this.isPvpCombat) {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
          }
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
        }
        if (!z.detonated || z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeIndraCue' && z.detonated) {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeDecoy' && !z.detonated) {
        z.delay -= dt;
        z.life = Math.max(0, z.delay);
        if (z.delay <= 0) {
          z.detonated = true;
          const ownerActor = this.resolveZoneOwnerActor(z);
          this.spawnSpriteEffect('skill_zuozhu02', z.x, z.y, 0, 1.05, false, false, '10000093', undefined, z.owner);
          this.spawnBurst(z.x, z.y, 24, '#a855f7', 75, 270, 4.0, true);
          this.sfx.playSasukeCounter((fromBot ? 0.55 : 0.88) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
          if (this.isPvpCombat || this.isMultiHeroMode()) {
            for (const target of this.resolveZoneTargets(z, z.radius)) {
              this.damageFighter(target, ownerActor ?? null, z.damage, z.x, z.y, {
                knockback: 140,
                isCrit: true,
                isSkill: true,
                appliesAmaterasu: true,
                amaterasuForm: Boolean(ownerActor && ownerActor.sasukeSusanooTimer > 0),
              });
            }
          } else if (!fromBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko') continue;
              if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                this.damageEnemy(en, z.damage, Math.atan2(en.y - z.y, en.x - z.x), 140, true, true, {
                  appliesAmaterasu: true,
                  amaterasuForm: Boolean(ownerActor && ownerActor.sasukeSusanooTimer > 0),
                  amaterasuPower: z.power,
                });
              }
            }
          }
          if (!this.isPvpCombat) {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.038);
          }
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.3);
        }
        if (!z.detonated) keep.push(z);
      } else if (z.kind === 'kurumiTimeField') {
        const ownerActor = this.resolveZoneOwnerActor(z);
        z.life -= dt;
        if (z.ticksLeft > 0) {
          z.tickTimer -= dt;
          while (z.tickTimer <= 0 && z.ticksLeft > 0) {
            z.tickTimer += 0.15;
            z.ticksLeft -= 1;
            const applyStun = z.ticksLeft % 4 === 0;
            if (ownerActor && (this.isPvpCombat || this.isMultiHeroMode())) {
              for (const opp of this.getHostileFighters(ownerActor)) {
                if (Math.hypot(opp.x - z.x, opp.y - z.y) <= z.radius + opp.radius) {
                  opp.slowTimer = Math.max(opp.slowTimer, 0.4);
                  opp.slowPct = Math.max(opp.slowPct, 0.6);
                  if (applyStun) opp.stunTimer = Math.max(opp.stunTimer, 0.25);
                }
              }
            } else if (!fromBot) {
              for (const en of this.enemies) {
                if (en.aiState === 'ko') continue;
                if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                  en.slowTimer = Math.max(en.slowTimer, 0.4);
                  en.slowPct = Math.max(en.slowPct, 0.6);
                  if (applyStun) en.stunTimer = Math.max(en.stunTimer, 0.25);
                }
              }
            }
          }
        }
        if (z.life > 0) keep.push(z);
        else {
          this.spawnSpriteEffect('si_kuangsanr2', z.x, z.y, 0, 2.3, false, false, '10000095', undefined, z.owner, 1.0);
        }
      } else if (z.kind === 'shadowField') {
        const ownerActor = this.resolveZoneOwnerActor(z);
        z.life -= dt;
        if (z.ticksLeft > 0) {
          z.tickTimer -= dt;
          while (z.tickTimer <= 0 && z.ticksLeft > 0) {
            z.tickTimer += 0.25;
            z.ticksLeft -= 1;
            if (ownerActor && ownerActor.hp > 0 && Math.hypot(ownerActor.x - z.x, ownerActor.y - z.y) <= z.radius + ownerActor.radius) {
              ownerActor.mana = Math.min(ownerActor.maxMana, ownerActor.mana + 5);
              ownerActor.shadowBasicBlockTimer = Math.max(ownerActor.shadowBasicBlockTimer, 0.4);
            }
            if (ownerActor && (this.isPvpCombat || this.isMultiHeroMode())) {
              for (const opp of this.getHostileFighters(ownerActor)) {
                if (Math.hypot(opp.x - z.x, opp.y - z.y) <= z.radius + opp.radius) {
                  this.damageFighter(opp, ownerActor, z.damage, z.x, z.y, {
                    isSkill: true,
                    isPeriodic: true,
                    slowDuration: 0.5,
                    slowPct: 0.35,
                    silenceDuration: 0.4,
                  });
                  this.shadowAssistTimers.set(opp.id, 5.0);
                }
              }
            } else if (!fromBot) {
              for (const en of this.enemies) {
                if (en.aiState === 'ko') continue;
                if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                  en.slowTimer = Math.max(en.slowTimer, 0.5);
                  en.slowPct = Math.max(en.slowPct, 0.35);
                  en.silenceTimer = Math.max(en.silenceTimer, 0.4);
                  this.damageEnemy(en, z.damage, Math.atan2(en.y - z.y, en.x - z.x), 0, false, true);
                  this.shadowAssistTimers.set(en.id, 5.0);
                }
              }
            }
          }
        }
        if (z.life > 0) keep.push(z);
        else {
          this.spawnSpriteEffect('si_yingren_k04', z.x, z.y, 0, 2.28, false, false, '10000108', undefined, z.owner, 1.0);
        }
      }
    }
    this.zones = keep;
  }

  private applyDoraemonMarkToFighter(
    target: Player,
    attacker: Player | null,
    kind: 'e' | 'space',
    fromX: number,
    fromY: number
  ): void {
    if (target.hp <= 0) return;
    const res = applyDoraemonMark(target, kind);
    if (!res.pairedTriggered) return;
    const fxOwner = attacker ? this.getActorOwnerKey(attacker) : 'player';
    this.spawnSpriteEffect('lanpangzi_bullet_blow', target.x, target.y, 0, 0.92, false, false, '10000080', undefined, fxOwner, 1, undefined, true);
    this.spawnSpriteEffect('si_lanpangzi022', target.x, target.y, 0, 0.95, false, false, '10000080', undefined, fxOwner, 1, undefined, true);
    this.spawnBurst(target.x, target.y, 20, '#38bdf8', 65, 240, 3.8, true);
    this.spawnBurst(target.x, target.y, 14, '#e879f9', 55, 200, 3.2, true);
    this.spawnFloatingText(target.x, target.y - 40, 'PHẢN ỨNG CẶP ĐÔI · ĐỊNH THÂN!', '#f472b6', 1.15);
    this.sfx.playDoraemonReaction(0.9 * this.getSpatialAudioScale(target.x, target.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
    this.damageFighter(target, attacker, res.trueDamage, fromX, fromY, {
      knockback: 45,
      isCrit: true,
      isSkill: true,
      isTrueDamage: true,
      rootDuration: res.rootDuration,
    });
  }

  private applyDoraemonMarkToEnemy(target: Enemy, kind: 'e' | 'space'): void {
    if (target.aiState === 'ko' || target.hp <= 0) return;
    const res = applyDoraemonMark(target, kind);
    if (!res.pairedTriggered) return;
    target.rootTimer = Math.max(target.rootTimer, res.rootDuration);
    target.vx = 0;
    target.vy = 0;
    this.spawnSpriteEffect('lanpangzi_bullet_blow', target.x, target.y, 0, 0.92, false, false, '10000080', undefined, 'player', 1, undefined, true);
    this.spawnSpriteEffect('si_lanpangzi022', target.x, target.y, 0, 0.95, false, false, '10000080', undefined, 'player', 1, undefined, true);
    this.spawnBurst(target.x, target.y, 20, '#38bdf8', 65, 240, 3.8, true);
    this.spawnBurst(target.x, target.y, 14, '#e879f9', 55, 200, 3.2, true);
    this.spawnFloatingText(target.x, target.y - 40, 'PHẢN ỨNG CẶP ĐÔI · ĐỊNH THÂN!', '#f472b6', 1.15);
    this.sfx.playDoraemonReaction(0.9 * this.getSpatialAudioScale(target.x, target.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
    this.damageEnemy(target, res.trueDamage, 0, 45, true, true);
  }

  private detonateDoraemonSpaceOrb(proj: Projectile): void {
    if (proj.doraemonCueZoneId !== undefined) {
      this.zones = this.zones.filter((z) => z.id !== proj.doraemonCueZoneId);
    }
    const ownerActor = this.resolveProjectileOwnerActor(proj);
    const owner: 'player' | 'bot' = ownerActor ? this.getActorOwnerKey(ownerActor) : (proj.fromPlayer ? 'player' : 'bot');
    const radius = 168;
    this.spawnSpriteEffect('si_lanpangzi02', proj.x, proj.y, 0, 0.88, false, false, '10000080', undefined, owner, 1, undefined, true);
    this.spawnSpriteEffect('si_lanpangzi021', proj.x, proj.y, 0, 0.92, false, false, '10000080', undefined, owner, 1, undefined, false);
    this.spawnBurst(proj.x, proj.y, 28, '#818cf8', 85, 310, 4.4, true);
    this.spawnBurst(proj.x, proj.y, 18, '#38bdf8', 60, 240, 3.6, true);
    this.sfx.playDoraemonSpace(0.95 * this.getSpatialAudioScale(proj.x, proj.y, SKILL_AUDIO_AUDIBLE_DISTANCE));

    if (this.isPvpCombat || this.isMultiHeroMode()) {
      const targets = ownerActor ? this.getHostileFighters(ownerActor) : [];
      for (const target of targets) {
        if (Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
          const d = Math.hypot(proj.x - target.x, proj.y - target.y);
          const beamAng = Math.atan2(target.y - proj.y, target.x - proj.x);
          this.spawnSpriteEffect(
            'si_lanpangzi022_beam',
            (proj.x + target.x) * 0.5,
            (proj.y + target.y) * 0.5,
            beamAng,
            clamp(Math.max(90, d) / 250, 0.52, 0.96),
            false,
            false,
            '10000080',
            undefined,
            owner,
            1.25,
            undefined,
            false,
            undefined,
            0.65
          );
          if (d > 16) {
            const pullAng = Math.atan2(proj.y - target.y, proj.x - target.x);
            const pullDest = this.computeWorldSafeMoveDest(
              target.x,
              target.y,
              Math.cos(pullAng),
              Math.sin(pullAng),
              Math.min(125, d * 0.72),
              target.radius
            );
            target.x = pullDest.x;
            target.y = pullDest.y;
          }
          const landed = this.damageFighter(target, ownerActor ?? null, proj.damage, proj.x, proj.y, {
            knockback: 0,
            isCrit: true,
            isSkill: true,
          });
          if (landed && ownerActor?.heroId === 'doraemon') {
            this.applyDoraemonMarkToFighter(target, ownerActor, 'space', proj.x, proj.y);
          }
        }
      }
    } else if (proj.fromPlayer) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        const d = Math.hypot(en.x - proj.x, en.y - proj.y);
        if (d <= radius + en.radius) {
          const pullAng = Math.atan2(proj.y - en.y, proj.x - en.x);
          const beamAng = Math.atan2(en.y - proj.y, en.x - proj.x);
          this.spawnSpriteEffect(
            'si_lanpangzi022_beam',
            (proj.x + en.x) * 0.5,
            (proj.y + en.y) * 0.5,
            beamAng,
            clamp(Math.max(90, d) / 250, 0.52, 0.96),
            false,
            false,
            '10000080',
            undefined,
            owner,
            1.25,
            undefined,
            false,
            undefined,
            0.65
          );
          if (d > 16) {
            const pullDest = this.computeWorldSafeMoveDest(
              en.x,
              en.y,
              Math.cos(pullAng),
              Math.sin(pullAng),
              Math.min(125, d * 0.72),
              en.radius
            );
            en.x = pullDest.x;
            en.y = pullDest.y;
          }
          this.damageEnemy(en, proj.damage, pullAng, 0, true, true);
          if (en.hp > 0 && this.player.heroId === 'doraemon') {
            this.applyDoraemonMarkToEnemy(en, 'space');
          }
        }
      }
    }

    if (!this.isPvpCombat) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    }
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.38);
  }

  private spawnDoraemonPortal(proj: Projectile): void {
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';
    const power = proj.powerSnapshot ?? 44;
    const portalId = this.nextId++;
    this.pushZone({
      id: portalId,
      kind: 'doraemonPortal',
      owner,
      ownerActorId: proj.ownerActorId,
      x: proj.x,
      y: proj.y,
      radius: 72,
      delay: 0,
      life: 4.0,
      maxLife: 4.0,
      detonated: true,
      damage: 0,
      power,
      tickTimer: 0,
      ticksLeft: 0,
    });
    this.spawnSpriteEffect(
      'si_lanpangzi01',
      proj.x,
      proj.y,
      0,
      0.92,
      false,
      true,
      '10000080',
      undefined,
      owner,
      1,
      undefined,
      false,
      portalId,
      4.0
    );
    this.spawnBurst(proj.x, proj.y, 16, '#e879f9', 50, 190, 3.2, true);
    this.sfx.playDoraemonPortal(0.85 * this.getSpatialAudioScale(proj.x, proj.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
  }

  private detonateApocMissile(proj: Projectile): void {
    const dist = Math.hypot(proj.x - proj.startX, proj.y - proj.startY);
    const distRatio = Math.min(1, Math.max(0, dist / 210));
    const basePow = proj.powerSnapshot ?? proj.damage / 2.03;
    const dmg = computeApocMissileDamage(basePow, dist);
    const radius = proj.explosionRadius ?? 120;
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';

    this.spawnSpriteEffect(
      'si_tianqi01_blow',
      proj.x,
      proj.y,
      0,
      0.92 + distRatio * 0.36,
      false,
      false,
      '10000072',
      undefined,
      owner,
      1.15
    );
    this.spawnSpriteEffect(
      'skill_tianqi03',
      proj.x,
      proj.y,
      0,
      0.85 + distRatio * 0.32,
      false,
      false,
      '10000072',
      undefined,
      owner,
      0.85
    );
    this.spawnSpriteEffect(
      'slow01',
      proj.x,
      proj.y,
      0,
      1.25 + distRatio * 0.35,
      false,
      false,
      '10000072',
      undefined,
      owner,
      1.35
    );
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + 0.35;
      this.spawnSpriteEffect(
        'tianqi02_blow',
        proj.x + Math.cos(ang) * radius * 0.62,
        proj.y + Math.sin(ang) * radius * 0.62,
        ang,
        0.48,
        false,
        false,
        '10000072',
        undefined,
        owner,
        1.1
      );
    }
    this.spawnBurst(proj.x, proj.y, 24, '#f97316', 75, 290, 4.2, true);
    this.spawnBurst(proj.x, proj.y, 18, '#38bdf8', 65, 260, 3.8, true);
    this.spawnBurst(proj.x, proj.y, 12, '#fef08a', 45, 210, 3.0, true);

    if (this.isPvpCombat || this.isMultiHeroMode()) {
      const attacker = this.resolveProjectileOwnerActor(proj);
      const targets = attacker ? this.getHostileFighters(attacker) : [];
      for (const target of targets) {
        if (Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
          const landed = this.damageFighter(target, attacker, dmg, proj.x, proj.y, {
            knockback: 200,
            isCrit: true,
            isSkill: true,
            stunDuration: 0.5,
          });
          if (landed) {
            this.spawnSpriteEffect('slow', target.x, target.y, 0, 0.55, false, false, '10000072');
            this.spawnSpriteEffect('tianqi02_blow', target.x, target.y, 0, 0.5, false, false, '10000072');
          }
        }
      }
    } else if (proj.fromPlayer) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - proj.x, en.y - proj.y) <= radius + en.radius) {
          en.stunTimer = Math.max(en.stunTimer, 0.5);
          this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.55, false, false, '10000072');
          this.spawnSpriteEffect('tianqi02_blow', en.x, en.y, 0, 0.5, false, false, '10000072');
          this.damageEnemy(en, dmg, Math.atan2(en.y - proj.y, en.x - proj.x), 200, true, true);
        }
      }
    }
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
  }

  private spawnThorField(x: number, y: number, power: number, owner: 'player' | 'bot', ownerActorId?: number): void {
    this.pushZone({
      id: this.nextId++,
      kind: 'thorField',
      owner,
      ownerActorId,
      x,
      y,
      radius: 192,
      delay: 0,
      life: 4.0,
      maxLife: 4.0,
      detonated: true,
      damage: Math.round(power * 0.85),
      power,
      tickTimer: 0.9,
      ticksLeft: 4,
    });
    this.spawnSpriteEffect('si_leishenk', x, y, 0, 1.05, false, false, '10000039');
  }

  private detonateThorHammer(proj: Projectile): void {
    const power = proj.powerSnapshot ?? proj.damage / 1.7;
    const radius = proj.explosionRadius ?? 192;
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';

    this.spawnSpriteEffect('normal_bullet_blow02', proj.x, proj.y, 0, 1.25, false, false, '10000039');
    this.spawnSpriteEffect('slow01', proj.x, proj.y, 0, 1.65, false, false, '10000039');
    this.spawnThorElectricBurst(proj.x, proj.y, 'heavy');
    this.sfx.playThorHammerDetonate(
      (proj.fromPlayer ? 0.42 : 0.25) *
        this.getSpatialAudioScale(proj.x, proj.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
    );

    const attacker = this.resolveProjectileOwnerActor(proj);
    if (this.isPvpCombat || this.isMultiHeroMode()) {
      const targets = attacker ? this.getHostileFighters(attacker) : [];
      for (const target of targets) {
        if (Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
          this.damageFighter(target, attacker, proj.damage, proj.x, proj.y, {
            knockback: 140,
            isCrit: true,
            isSkill: true,
            appliesThorPassive: attacker?.heroId === 'thor',
          });
        }
      }
    } else if (proj.fromPlayer) {
      const isThorActor = this.player.heroId === 'thor';
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - proj.x, en.y - proj.y) <= radius + en.radius) {
          this.damageEnemy(
            en,
            proj.damage,
            Math.atan2(en.y - proj.y, en.x - proj.x),
            140,
            true,
            true,
            { appliesThorPassive: isThorActor }
          );
        }
      }
    }
    this.spawnThorField(proj.x, proj.y, power, owner, proj.ownerActorId);
    if (!this.isPvpCombat) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
    }
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
  }

  private detonateNarutoShuriken(proj: Projectile): void {
    const power = proj.powerSnapshot ?? Math.round(proj.damage / 3.5);
    const radius = proj.explosionRadius ?? 144;
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';
    const cat = getTankCatalog('naruto');

    const vortexZoneId = this.nextId++;
    this.spawnSpriteEffect('skill_xuanwo_k01', proj.x, proj.y, 0, 0.98, false, false, '10000044', undefined, owner);
    this.spawnSpriteEffect('si_xuanwo_k01', proj.x, proj.y, 0, 1.05, false, true, '10000044', undefined, owner, 1, undefined, false, vortexZoneId, 4.0);
    this.spawnBurst(proj.x, proj.y, 24, '#f97316', 75, 290, 4.2, true);
    this.spawnBurst(proj.x, proj.y, 16, '#fef08a', 55, 220, 3.2, true);
    this.playSpatialClip(cat?.sounds.r, proj.fromPlayer ? 0.85 : 0.55, proj);

    if (this.isPvpCombat || this.isMultiHeroMode()) {
      const attacker = this.resolveProjectileOwnerActor(proj);
      const targets = attacker ? this.getHostileFighters(attacker) : [];
      for (const target of targets) {
        if (Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
          target.narutoEMarkTimer = Math.max(target.narutoEMarkTimer, 1.0);
          this.spawnSpriteEffect('slow01', target.x, target.y, 0, 0.85, false, false, '10000044');
          this.damageFighter(target, attacker, proj.damage, proj.x, proj.y, {
            knockback: 95,
            isCrit: true,
            isSkill: true,
            slowDuration: 2.0,
            slowPct: 0.5,
          });
        }
      }
    } else if (proj.fromPlayer) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - proj.x, en.y - proj.y) <= radius + en.radius) {
          en.narutoEMarkTimer = Math.max(en.narutoEMarkTimer, 1.0);
          en.slowTimer = Math.max(en.slowTimer, 2.0);
          en.slowPct = Math.max(en.slowPct, 0.5);
          this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.85, false, false, '10000044');
          this.damageEnemy(
            en,
            proj.damage,
            Math.atan2(en.y - proj.y, en.x - proj.x),
            95,
            true,
            true
          );
        }
      }
    }

    this.pushZone({
      id: vortexZoneId,
      kind: 'narutoVortex',
      owner,
      ownerActorId: proj.ownerActorId,
      x: proj.x,
      y: proj.y,
      radius,
      delay: 0,
      life: 4.0,
      maxLife: 4.0,
      detonated: true,
      damage: Math.max(2, Math.round(power * 0.5)),
      power,
      tickTimer: 0.5,
      ticksLeft: 8,
    });
    if (!this.isPvpCombat) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
    }
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
  }

  private isUnitInKamuiStasis(x: number, y: number): boolean {
    for (const z of this.zones) {
      if (z.kind !== 'kakashiKamui' || z.detonated || z.delay > 0 || z.life <= 0) continue;
      if (Math.hypot(x - z.x, y - z.y) <= z.radius) {
        return true;
      }
    }
    return false;
  }

  private breakKakashiStealth(actor: Player): void {
    if (actor.heroId === 'kakashi' && actor.kakashiStealthTimer > 0) {
      actor.kakashiStealthTimer = 0;
    }
  }

  private grantKakashiEmpower(actor: Player): void {
    actor.kakashiEmpowerTimer = 5.0;
    if (!actor.isBot) {
      this.playerBasicAttackDisplayRange = resolveEffectiveBasicAttackRange(actor);
    }
    const owner = this.getActorOwnerKey(actor);
    this.spriteEffects = this.spriteEffects.filter(
      (fx) => !(fx.attachTag === 'kakashiEmpower' && fx.attachOwner === owner)
    );
    this.spawnSpriteEffect('buff_xielunyan', actor.x, actor.y, 0, 0.68, true, true, '10000055', 'kakashiEmpower', owner, 1, undefined, true);
  }

  private applyKakashiSkillPassiveOnEnemy(attacker: Player, en: Enemy): void {
    const effAtk = getKakashiEffectivePower(attacker);
    const bonusTrue = computeKakashiSkillPassiveTrueDamage(effAtk);
    grantKakashiMasteryStack(attacker);
    this.damageEnemy(en, bonusTrue, Math.atan2(en.y - attacker.y, en.x - attacker.x), 0, false, false, {
      isTrueDamage: true,
      isPassiveTrueDmg: true,
      suppressHitVfx: true,
    });
    this.spawnFloatingText(
      attacker.x,
      attacker.y - 38,
      `ẤN KÝ ×${attacker.kakashiPassiveStacks} (+10 MP)`,
      '#fde047',
      0.95
    );
    this.emitHud(true);
  }

  private applyKakashiSkillPassiveOnFighter(attacker: Player, victim: Player): void {
    const effAtk = getKakashiEffectivePower(attacker);
    const bonusTrue = computeKakashiSkillPassiveTrueDamage(effAtk);
    grantKakashiMasteryStack(attacker);
    this.damageFighter(victim, attacker, bonusTrue, attacker.x, attacker.y, {
      knockback: 0,
      isSkill: false,
      isTrueDamage: true,
      isPassiveTrueDmg: true,
      suppressHitVfx: true,
    });
    this.spawnFloatingText(
      attacker.x,
      attacker.y - 38,
      `ẤN KÝ ×${attacker.kakashiPassiveStacks} (+10 MP)`,
      '#fde047',
      0.95
    );
    this.emitHud(true);
  }

  private triggerKakashiThunderStrike(actor: Player, tx: number, ty: number, power: number): void {
    if (actor.hp <= 0) return;
    const owner = this.getActorOwnerKey(actor);
    const cat = getTankCatalog('kakashi');
    const trueDmg = Math.max(1, Math.round(power));
    this.spawnSpriteEffect('leiqie', tx, ty, 0, 1.05, false, false, '10000055', undefined, owner, 1, undefined, true);
    this.spawnSpriteEffect('si_fuzhirenzhe_r02', tx, ty, actor.facingAngle, 1.02, false, false, '10000055', undefined, owner, 1, undefined, true);
    this.spawnBurst(tx, ty, 24, '#38bdf8', 75, 270, 4.0, true);
    this.spawnBurst(tx, ty, 12, '#e0f2fe', 55, 210, 3.0, true);
    this.playSpatialClip(cat?.sounds.rProjectile, actor.isBot ? 0.45 : 0.72, { x: tx, y: ty });

    let anyHit = false;
    const radius = 126;
    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(actor)) {
        if (Math.hypot(opp.x - tx, opp.y - ty) <= radius + opp.radius) {
          anyHit = true;
          this.damageFighter(opp, actor, trueDmg, tx, ty, {
            knockback: 90,
            isCrit: true,
            isSkill: false,
            isTrueDamage: true,
            stunDuration: 0.25,
          });
        }
      }
    } else if (!actor.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        const d = Math.hypot(en.x - tx, en.y - ty);
        if (d <= radius + en.radius) {
          anyHit = true;
          if (!this.isUnitInKamuiStasis(en.x, en.y)) {
            en.stunTimer = Math.max(en.stunTimer, 0.25);
          }
          const ang = d > 1 ? Math.atan2(en.y - ty, en.x - tx) : actor.facingAngle;
          this.damageEnemy(en, trueDmg, ang, 90, true, false, {
            isTrueDamage: true,
          });
        }
      }
    }
    if (anyHit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
    }
  }

  private detonateKakashiKamui(z: ZoneEffect): void {
    const ownerActor = this.resolveZoneOwnerActor(z);
    const cat = getTankCatalog('kakashi');
    this.spriteEffects = this.spriteEffects.filter((fx) => fx.attachZoneId !== z.id);
    this.spawnSpriteEffect('si_fuzhirenzhe_k03', z.x, z.y, 0, 1.18, false, false, '10000055', undefined, z.owner, 1, undefined, true);
    this.spawnBurst(z.x, z.y, 28, '#818cf8', 85, 310, 4.4, true);
    this.spawnBurst(z.x, z.y, 16, '#38bdf8', 60, 240, 3.4, true);
    this.playSpatialClip(cat?.sounds.r, z.owner === 'bot' ? 0.55 : 0.85, z);
    if (!ownerActor || ownerActor.hp <= 0) return;
    const effPower = ownerActor.heroId === 'kakashi' ? getKakashiEffectivePower(ownerActor) : getPlayerPower(ownerActor);
    const blastDmg = Math.max(1, Math.round(effPower * 3.39));

    let anyHit = false;
    if (this.isPvpCombat || this.isMultiHeroMode()) {
      for (const opp of this.getHostileFighters(ownerActor)) {
        if (Math.hypot(opp.x - z.x, opp.y - z.y) <= z.radius + opp.radius) {
          anyHit = true;
          this.damageFighter(opp, ownerActor, blastDmg, z.x, z.y, {
            knockback: 180,
            isCrit: true,
            isSkill: true,
            slowDuration: 2.0,
            slowPct: 0.5,
          });
        }
      }
    } else if (!ownerActor.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        const d = Math.hypot(en.x - z.x, en.y - z.y);
        if (d <= z.radius + en.radius) {
          anyHit = true;
          en.slowTimer = Math.max(en.slowTimer, 2.0);
          en.slowPct = Math.max(en.slowPct, 0.5);
          const ang = d > 1 ? Math.atan2(en.y - z.y, en.x - z.x) : ownerActor.facingAngle;
          this.damageEnemy(en, blastDmg, ang, 180, true, true);
        }
      }
    }
    if (anyHit) {
      if (!this.isPvpCombat) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
      }
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.4);
    }
  }

  private resolveProjectileVsFighter(
    proj: Projectile,
    victim: Player,
    attacker: Player | null
  ): boolean {
    if (proj.passThroughUnits) return false;
    if (victim.hp <= 0 || proj.hitIds?.has(victim.id)) return false;
    const parryPad = victim.heroId === 'zoro' && victim.parryTimer > 0 ? 48 : 0;
    const dist = Math.hypot(victim.x - proj.x, victim.y - proj.y);
    if (dist > victim.radius + proj.radius + parryPad) return false;

    if (proj.isApocMissile) {
      this.detonateApocMissile(proj);
      return true;
    }
    if (proj.tankId === '10000039' && proj.explosionRadius === 192) {
      this.detonateThorHammer(proj);
      return true;
    }
    if (proj.isNarutoShuriken) {
      this.detonateNarutoShuriken(proj);
      return true;
    }

    if (!proj.hitIds) proj.hitIds = new Set<number>();
    proj.hitIds.add(victim.id);
    const ang = Math.atan2(proj.vy, proj.vx);

    let actualDmg = proj.damage;
    let narutoLifesteal = 0;
    if ((proj.isNarutoBasic || proj.isNarutoEnhanced) && attacker && attacker.heroId === 'naruto') {
      const flightDist = Math.hypot(proj.x - proj.startX, proj.y - proj.startY);
      const nineTails = attacker.narutoNineTailsTimer > 0;
      const vortexMarked = victim.narutoEMarkTimer > 0;
      const basePow = proj.powerSnapshot ?? getPlayerPower(attacker);
      if (proj.isNarutoEnhanced) {
        actualDmg = computeNarutoEnhancedShotDamage(basePow, flightDist, nineTails, vortexMarked);
      } else {
        actualDmg = Math.max(1, Math.round(basePow * (nineTails ? 1.5 : 1) * (vortexMarked ? 1.5 : 1)));
      }
      if (nineTails) narutoLifesteal = 0.5;
      applyNarutoBasicHitPassive(attacker, victim);
      const cloneRes = applyNarutoCloneStack(victim);
      if (cloneRes.triggered) {
        actualDmg += cloneRes.trueDamage;
        this.spawnSpriteEffect('yingfenshenjiansu', victim.x, victim.y, 0, 1.05, false, false, '10000044');
        this.spawnSpriteEffect('slow01', victim.x, victim.y, 0, 0.88, false, false, '10000044');
        this.spawnBurst(victim.x, victim.y, 14, '#fb923c', 55, 210, 3.4, true);
        this.spawnFloatingText(victim.x, victim.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
      }
    }

    if (proj.pelletBudget && proj.pelletCap !== undefined) {
      const used = proj.pelletBudget.get(victim.id) ?? 0;
      const rem = Math.max(0, proj.pelletCap - used);
      actualDmg = Math.min(actualDmg, rem);
      proj.pelletBudget.set(victim.id, used + actualDmg);
    }

    if (proj.knockbackDist && proj.knockbackDist > 0 && victim.iframeTimer <= 0 && !(victim.heroId === 'zoro' && victim.parryTimer > 0)) {
      const dest = this.computeWorldSafeMoveDest(
        victim.x,
        victim.y,
        Math.cos(ang),
        Math.sin(ang),
        proj.knockbackDist,
        victim.radius
      );
      victim.x = dest.x;
      victim.y = dest.y;
    }

    let landed = true;
    if (actualDmg > 0 || (victim.heroId === 'zoro' && victim.parryTimer > 0) || (victim.heroId === 'sasuke' && (victim.sasukeCounterStanceTimer > 0 || victim.sasukeWardCount > 0))) {
      const isShadowOrb = Boolean(proj.isShadowEmpoweredOrb);
      landed = this.damageFighter(victim, attacker, actualDmg, proj.x, proj.y, {
        knockback: proj.knockbackDist ? 120 : 0,
        knockbackDist: proj.knockbackDist,
        hitstopSec: 0,
        isBasicAttack: Boolean(proj.isBasicAttack),
        isCrit: Boolean(proj.isCrit),
        isSkill: Boolean(proj.isSkill || proj.appliesThorPassive || proj.appliesOniMark || (!proj.isBasicAttack && proj.appliesAmaterasu) || proj.pierce || proj.explosionRadius),
        lifesteal: isShadowOrb ? 0.25 : narutoLifesteal > 0 ? narutoLifesteal : undefined,
        appliesThorPassive: proj.appliesThorPassive,
        appliesAmaterasu: proj.appliesAmaterasu,
        amaterasuForm: proj.amaterasuForm,
        trueDmgMissingPct: proj.trueDmgMissingPct,
        stunDuration: proj.stunDuration,
        slowDuration: proj.slowDuration,
        slowPct: proj.slowPct,
        appliesOniMark: proj.appliesOniMark,
      });
      if (landed && attacker) {
        if (proj.isKurumiBasic && attacker.heroId === 'kurumi') {
          attacker.qCd = Math.max(0, attacker.qCd - 0.5);
        }
        if (proj.isShadowBasic && attacker.heroId === 'shadowblade') {
          attacker.mana = Math.min(attacker.maxMana, attacker.mana + 5);
          this.shadowAssistTimers.set(victim.id, 5.0);
        }
        if (isShadowOrb && attacker.heroId === 'shadowblade') {
          attacker.mana = Math.min(attacker.maxMana, attacker.mana + 10);
          this.shadowAssistTimers.set(victim.id, 5.0);
          const orbOwner = this.getActorOwnerKey(attacker);
          this.spawnSpriteEffect('buff_yingren_e02', victim.x, victim.y, ang, 0.95, false, false, '10000108', undefined, orbOwner, 1.2);
          this.spawnSpriteEffect('skill_yingren_e01', victim.x, victim.y, ang, 0.75, false, false, '10000108', undefined, orbOwner, 1.25);
        }
        if (proj.isThachSpaceArrow) {
          proj.damage = Math.max(1, Math.round(proj.damage * 0.75));
        }
      }
    }

    if (landed && proj.impactAnim) {
      const fxOwner = attacker ? this.getActorOwnerKey(attacker) : (proj.fromPlayer ? 'player' : 'bot');
      this.spawnSpriteEffect(
        proj.impactAnim,
        victim.x,
        victim.y,
        ang,
        proj.impactAnimScale ?? 0.44,
        false,
        false,
        proj.tankId,
        undefined,
        fxOwner,
        1,
        undefined,
        Boolean(proj.isSpherical)
      );
      if (proj.tankId === '10000039') {
        this.spawnThorElectricBurst(victim.x, victim.y, proj.chainCount !== undefined ? 'medium' : 'light');
      }
    }

    // Panda E aura reflects energy back at nearby ranged attackers in PvP
    if (
      victim.heroId === 'panda' &&
      victim.pandaAura &&
      attacker &&
      attacker.hp > 0 &&
      Math.hypot(attacker.x - victim.x, attacker.y - victim.y) <= 440
    ) {
      const reflectDmg = Math.max(2, Math.round(getPlayerPower(victim) * 0.5));
      this.damageFighter(attacker, victim, reflectDmg, victim.x, victim.y, {
        knockback: 40,
        isSkill: true,
      });
    }

    return !proj.pierce;
  }

  private updateProjectiles(dt: number): void {
    const survivors: Projectile[] = [];
    for (const proj of this.projectiles) {
      if (proj.homingTargetId !== undefined) {
        let target: { x: number; y: number } | undefined;
        if (this.isMultiHeroMode()) {
          const attacker = this.resolveProjectileOwnerActor(proj);
          const cand = this.getActorById(proj.homingTargetId);
          if (cand && cand.hp > 0 && (!attacker || isHostile(attacker, cand))) {
            target = cand;
          }
        } else if (this.isPvpCombat) {
          const cand = proj.fromPlayer ? this.bot : this.player;
          if (cand && cand.id === proj.homingTargetId && cand.hp > 0) {
            target = cand;
          }
        } else {
          target = this.enemies.find((e) => e.id === proj.homingTargetId && e.aiState !== 'ko');
        }
        if (target) {
          const ang = Math.atan2(target.y - proj.y, target.x - proj.x);
          proj.vx = Math.cos(ang) * proj.speed;
          proj.vy = Math.sin(ang) * proj.speed;
        }
      }

      const prevX = proj.x;
      const prevY = proj.y;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;
      proj.elapsed += dt;
      if (
        proj.maxRange !== undefined &&
        Math.hypot(proj.x - proj.startX, proj.y - proj.startY) >= proj.maxRange
      ) {
        proj.life = 0;
      }

      const isChopperSphereWave = proj.tankId === '10000029' && Boolean(proj.pierce && proj.knockbackDist);
      if (proj.isApocMissile) {
        this.spawnParticle(
          proj.x,
          proj.y,
          (this.vfxRng.next() - 0.5) * 90,
          (this.vfxRng.next() - 0.5) * 90,
          4.2,
          this.vfxRng.next() < 0.5 ? '#38bdf8' : '#f97316',
          0.24,
          true,
          0.1
        );
        this.spawnParticle(
          proj.x,
          proj.y,
          (this.vfxRng.next() - 0.5) * 60,
          (this.vfxRng.next() - 0.5) * 60,
          3.0,
          '#fef08a',
          0.16,
          true,
          0.12
        );
      } else if (isChopperSphereWave) {
        this.spawnParticle(
          proj.x + (this.vfxRng.next() - 0.5) * 38,
          proj.y + (this.vfxRng.next() - 0.5) * 38,
          (this.vfxRng.next() - 0.5) * 75,
          (this.vfxRng.next() - 0.5) * 75,
          3.8,
          this.vfxRng.next() < 0.5 ? '#f472b6' : '#34d399',
          0.24,
          true,
          0.1
        );
        if (this.vfxRng.next() < 0.5) {
          this.spawnParticle(
            proj.x + (this.vfxRng.next() - 0.5) * 26,
            proj.y + (this.vfxRng.next() - 0.5) * 26,
            (this.vfxRng.next() - 0.5) * 50,
            (this.vfxRng.next() - 0.5) * 50,
            2.8,
            '#fde047',
            0.18,
            true,
            0.12
          );
        }
      } else if (proj.isNarutoEnhanced) {
        const spd = Math.max(1, Math.hypot(proj.vx, proj.vy));
        const backX = -proj.vx / spd;
        const backY = -proj.vy / spd;
        const perpX = -backY;
        const perpY = backX;
        const lateral = (this.vfxRng.next() - 0.5) * 28;
        this.spawnParticle(
          proj.x + perpX * lateral,
          proj.y + perpY * lateral,
          backX * (110 + this.vfxRng.next() * 80) + (this.vfxRng.next() - 0.5) * 35,
          backY * (110 + this.vfxRng.next() * 80) + (this.vfxRng.next() - 0.5) * 35,
          3.8,
          this.vfxRng.next() < 0.45 ? '#fef08a' : '#f97316',
          0.22,
          true,
          0.1
        );
        if (this.vfxRng.next() < 0.7) {
          this.spawnParticle(
            proj.x + perpX * (this.vfxRng.next() - 0.5) * 20,
            proj.y + perpY * (this.vfxRng.next() - 0.5) * 20,
            backX * 70,
            backY * 70,
            2.6,
            '#fb923c',
            0.16,
            true,
            0.12
          );
        }
      } else if (proj.isKakashiQShot) {
        this.spawnParticle(
          proj.x + (this.vfxRng.next() - 0.5) * 18,
          proj.y + (this.vfxRng.next() - 0.5) * 18,
          (this.vfxRng.next() - 0.5) * 60,
          (this.vfxRng.next() - 0.5) * 60,
          3.2,
          proj.isKakashiThirdQShot ? '#ef4444' : '#38bdf8',
          0.18,
          true,
          0.1
        );
      } else if (this.vfxRng.next() < 0.65) {
        this.spawnParticle(
          proj.x,
          proj.y,
          (this.vfxRng.next() - 0.5) * 35,
          (this.vfxRng.next() - 0.5) * 35,
          proj.fromPlayer ? 3.0 : 2.4,
          proj.color,
          0.18,
          true,
          0.1
        );
      }

      let hitWall = false;
      if (!proj.throughWalls) {
        if (this.segmentBlockedByWorld(prevX, prevY, proj.x, proj.y, proj.radius * 0.5)) {
          hitWall = true;
        }
      }

      let consumed = hitWall;

      if (!hitWall && (this.isPvpCombat || this.isMultiHeroMode())) {
        if (this.isMultiHeroMode()) {
          const attacker = this.resolveProjectileOwnerActor(proj);
          if (attacker && !proj.passThroughUnits) {
            for (const clone of this.narutoClones) {
              if (clone.hp <= 0 || clone.life <= 0) continue;
              const master = this.resolveCloneMasterActor(clone);
              if (!master || !isHostile(attacker, master)) continue;
              if (proj.hitIds?.has(clone.id)) continue;
              if (Math.hypot(clone.x - proj.x, clone.y - proj.y) <= clone.radius + proj.radius) {
                if (!proj.hitIds) proj.hitIds = new Set<number>();
                proj.hitIds.add(clone.id);
                this.damageNarutoClone(clone, proj.damage, proj.x, proj.y);
                if (!proj.pierce) {
                  consumed = true;
                  break;
                }
              }
            }
          }
          if (!consumed && attacker) {
            for (const candidate of this.actors) {
              if (candidate.hp <= 0 || !isHostile(attacker, candidate)) continue;
              if (this.resolveProjectileVsFighter(proj, candidate, attacker)) {
                consumed = true;
                // Thor Q Chain Lightning bounce across hostile fighters in 3v3 (up to 5 targets, -25% per bounce)
                if (
                  proj.chainCount !== undefined &&
                  proj.chainMax !== undefined &&
                  proj.chainCount < proj.chainMax
                ) {
                  let nextTarget: Player | null = null;
                  let bestD = Infinity;
                  for (const cand of this.actors) {
                    if (cand.hp <= 0 || !isHostile(attacker, cand) || proj.hitIds?.has(cand.id)) continue;
                    const d = Math.hypot(cand.x - candidate.x, cand.y - candidate.y);
                    if (d <= 210 && d < bestD) {
                      bestD = d;
                      nextTarget = cand;
                    }
                  }
                  if (nextTarget) {
                    this.spawnThorLightningArc(candidate.x, candidate.y, nextTarget.x, nextTarget.y);
                    this.sfx.playThorChainBounce(
                      (proj.fromPlayer ? 0.75 : 0.45) *
                        this.getSpatialAudioScale(candidate.x, candidate.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
                    );
                    const nextAng = Math.atan2(nextTarget.y - candidate.y, nextTarget.x - candidate.x);
                    survivors.push({
                      ...proj,
                      id: this.nextId++,
                      x: candidate.x,
                      y: candidate.y,
                      vx: Math.cos(nextAng) * proj.speed,
                      vy: Math.sin(nextAng) * proj.speed,
                      damage: Math.max(1, Math.round(proj.damage * 0.75)),
                      life: 1.0,
                      maxLife: 1.0,
                      homingTargetId: nextTarget.id,
                      ownerActorId: proj.ownerActorId,
                      chainCount: proj.chainCount + 1,
                      hitIds: new Set(proj.hitIds),
                      elapsed: 0,
                    });
                  }
                }
                if (!proj.pierce) break;
              }
            }
          }
        } else {
          const oppOwner: 'player' | 'bot' = proj.fromPlayer ? 'bot' : 'player';
          if (!proj.passThroughUnits) {
            for (const clone of this.narutoClones) {
              if (clone.owner !== oppOwner || clone.hp <= 0 || clone.life <= 0) continue;
              if (proj.hitIds?.has(clone.id)) continue;
              if (Math.hypot(clone.x - proj.x, clone.y - proj.y) <= clone.radius + proj.radius) {
                proj.hitIds?.add(clone.id);
                this.damageNarutoClone(clone, proj.damage, proj.x, proj.y);
                if (!proj.pierce) {
                  consumed = true;
                  break;
                }
              }
            }
          }
          const victim = proj.fromPlayer ? this.bot : this.player;
          const attacker = proj.fromPlayer ? this.player : this.bot;
          if (!consumed && victim && this.resolveProjectileVsFighter(proj, victim, attacker)) {
            consumed = true;
          }
        }
      } else if (!hitWall && proj.fromPlayer && !proj.passThroughUnits) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (proj.hitIds?.has(en.id)) continue;
          if (Math.hypot(en.x - proj.x, en.y - proj.y) <= en.radius + proj.radius + 4) {
            const ang = Math.atan2(proj.vy, proj.vx);

            if (proj.isApocMissile) {
              consumed = true;
              this.detonateApocMissile(proj);
              break;
            }
            if (proj.tankId === '10000039' && proj.explosionRadius === 192) {
              consumed = true;
              this.detonateThorHammer(proj);
              break;
            }
            if (proj.isNarutoShuriken) {
              consumed = true;
              this.detonateNarutoShuriken(proj);
              break;
            }

            proj.hitIds?.add(en.id);

            let actualDmg = proj.damage;
            let narutoLifesteal = 0;
            if ((proj.isNarutoBasic || proj.isNarutoEnhanced) && this.player.heroId === 'naruto') {
              const flightDist = Math.hypot(proj.x - proj.startX, proj.y - proj.startY);
              const nineTails = this.player.narutoNineTailsTimer > 0;
              const vortexMarked = en.narutoEMarkTimer > 0;
              const basePow = proj.powerSnapshot ?? getPlayerPower(this.player);
              if (proj.isNarutoEnhanced) {
                actualDmg = computeNarutoEnhancedShotDamage(basePow, flightDist, nineTails, vortexMarked);
              } else {
                actualDmg = Math.max(1, Math.round(basePow * (nineTails ? 1.5 : 1) * (vortexMarked ? 1.5 : 1)));
              }
              if (nineTails) narutoLifesteal = 0.5;
              applyNarutoBasicHitPassive(this.player);
              const cloneRes = applyNarutoCloneStack(en);
              if (cloneRes.triggered) {
                actualDmg += cloneRes.trueDamage;
                this.spawnSpriteEffect('yingfenshenjiansu', en.x, en.y, 0, 1.05, false, false, '10000044');
                this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.88, false, false, '10000044');
                this.spawnBurst(en.x, en.y, 14, '#fb923c', 55, 210, 3.4, true);
                this.spawnFloatingText(en.x, en.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
              }
            }
            if (proj.pelletBudget && proj.pelletCap !== undefined) {
              const used = proj.pelletBudget.get(en.id) ?? 0;
              const rem = Math.max(0, proj.pelletCap - used);
              actualDmg = Math.min(actualDmg, rem);
              proj.pelletBudget.set(en.id, used + actualDmg);
            }

            if (proj.explosionRadius && !proj.isApocMissile) {
              for (const other of this.enemies) {
                if (other.aiState === 'ko') continue;
                const d = Math.hypot(other.x - proj.x, other.y - proj.y);
                if (d <= proj.explosionRadius) {
                  const dmg = other === en ? actualDmg : Math.round(actualDmg * 0.65);
                  this.damageEnemy(other, dmg, ang, 240, false, true);
                }
              }
              this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
              this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
              this.sfx.playHit(true, this.getSpatialAudioScale(en.x, en.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
            } else {
              if (proj.slowDuration && proj.slowDuration > 0) {
                en.slowTimer = Math.max(en.slowTimer, proj.slowDuration);
                en.slowPct = Math.max(en.slowPct, proj.slowPct ?? 0.4);
              }
              if (proj.stunDuration && proj.stunDuration > 0) {
                en.stunTimer = Math.max(en.stunTimer, proj.stunDuration);
              }
              if (proj.knockbackDist && proj.knockbackDist > 0) {
                const dest = this.computeWorldSafeMoveDest(
                  en.x,
                  en.y,
                  Math.cos(ang),
                  Math.sin(ang),
                  proj.knockbackDist,
                  en.radius
                );
                en.x = dest.x;
                en.y = dest.y;
              }
              if (proj.appliesOniMark) {
                en.oniMarkTimer = 3.0;
              }
              if (proj.isZoroBasic && en.oniMarkTimer > 0 && this.player.heroId === 'zoro') {
                const heal = triggerZoroOniMarkHit(this.player);
                en.oniMarkTimer = 3.0;
                this.spawnSpriteEffect(
                  'skill_suolong01',
                  en.x,
                  en.y,
                  0,
                  0.96,
                  false,
                  false,
                  '10000077',
                  undefined,
                  proj.fromPlayer ? 'player' : 'bot',
                  1,
                  undefined,
                  false
                );
                const zCat = getTankCatalog('zoro');
                this.playSpatialClip(zCat?.sounds.basicImpact, 0.55, en);
                this.spawnFloatingText(this.player.x, this.player.y - 30, `+${heal} HP`, '#4ade80', 0.95);
              }
              if (proj.isPandaBasic && this.player.heroId === 'panda') {
                const heal = Math.max(2, Math.round(this.player.maxHp * 0.015));
                this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
              }

              if (proj.isKurumiBasic && this.player.heroId === 'kurumi') {
                this.player.qCd = Math.max(0, this.player.qCd - 0.5);
              }
              if (proj.isShadowBasic && this.player.heroId === 'shadowblade') {
                this.player.mana = Math.min(this.player.maxMana, this.player.mana + 5);
                this.shadowAssistTimers.set(en.id, 5.0);
              }
              if (proj.isShadowEmpoweredOrb && this.player.heroId === 'shadowblade') {
                this.player.mana = Math.min(this.player.maxMana, this.player.mana + 10);
                this.shadowAssistTimers.set(en.id, 5.0);
                this.spawnSpriteEffect('buff_yingren_e02', en.x, en.y, ang, 1.15, false, false, '10000108', undefined, 'player', 1.2);
                this.spawnSpriteEffect('skill_yingren_e01', en.x, en.y, ang, 0.95, false, false, '10000108', undefined, 'player', 1.25);
              }

              if (actualDmg > 0) {
                this.damageEnemy(
                  en,
                  actualDmg,
                  ang,
                  proj.knockbackDist ? 120 : 140,
                  Boolean(proj.isCrit),
                  Boolean(proj.isSkill || proj.appliesThorPassive || proj.appliesOniMark || proj.appliesAmaterasu || proj.pierce),
                  {
                    appliesThorPassive: proj.appliesThorPassive,
                    appliesAmaterasu: proj.appliesAmaterasu,
                    amaterasuForm: proj.amaterasuForm,
                    amaterasuPower: proj.powerSnapshot,
                    lifesteal: proj.isShadowEmpoweredOrb ? 0.25 : narutoLifesteal > 0 ? narutoLifesteal : undefined,
                    trueDmgMissingPct: proj.trueDmgMissingPct,
                  }
                );
                if (proj.isThachSpaceArrow) {
                  proj.damage = Math.max(1, Math.round(proj.damage * 0.75));
                }
              }

              // Shadowblade Q empowered orb bounce (up to 4 targets, ×0.75 per bounce, radius 96, through walls)
              if (
                proj.isShadowEmpoweredOrb &&
                proj.shadowBounceCount !== undefined &&
                proj.shadowBounceMax !== undefined &&
                proj.shadowBounceCount < proj.shadowBounceMax
              ) {
                let nextTarget: Enemy | null = null;
                let bestD = 300;
                for (const cand of this.enemies) {
                  if (cand.aiState === 'ko' || proj.hitIds?.has(cand.id)) continue;
                  const d = Math.hypot(cand.x - en.x, cand.y - en.y);
                  if (d <= bestD) {
                    bestD = d;
                    nextTarget = cand;
                  }
                }
                if (nextTarget) {
                  const nextAng = Math.atan2(nextTarget.y - en.y, nextTarget.x - en.x);
                  this.projectiles.push({
                    ...proj,
                    id: this.nextId++,
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(nextAng) * proj.speed,
                    vy: Math.sin(nextAng) * proj.speed,
                    damage: Math.max(1, Math.round(proj.damage * 0.75)),
                    life: 1.0,
                    maxLife: 1.0,
                    homingTargetId: nextTarget.id,
                    shadowBounceCount: proj.shadowBounceCount + 1,
                    hitIds: new Set(proj.hitIds),
                    elapsed: 0,
                  });
                }
              }

              if (proj.impactAnim) {
                this.spawnSpriteEffect(
                  proj.impactAnim,
                  en.x,
                  en.y,
                  ang,
                  proj.impactAnimScale ?? 0.44,
                  false,
                  false,
                  proj.tankId,
                  undefined,
                  'player',
                  1,
                  undefined,
                  Boolean(proj.isSpherical)
                );
              }
              if (proj.tankId === '10000039') {
                this.spawnThorElectricBurst(en.x, en.y, proj.chainCount !== undefined ? 'medium' : 'light');
              }

              // Thor Q Chain Lightning bounce (up to 5 targets, -25% per bounce)
              if (proj.chainCount !== undefined && proj.chainMax !== undefined && proj.chainCount < proj.chainMax) {
                let nextTarget: Enemy | null = null;
                let bestD = Infinity;
                for (const cand of this.enemies) {
                  if (cand.aiState === 'ko' || proj.hitIds?.has(cand.id)) continue;
                  const d = Math.hypot(cand.x - en.x, cand.y - en.y);
                  if (d <= 210 && d < bestD) {
                    bestD = d;
                    nextTarget = cand;
                  }
                }
                if (nextTarget) {
                  this.spawnThorLightningArc(en.x, en.y, nextTarget.x, nextTarget.y);
                  this.sfx.playThorChainBounce(
                    (proj.fromPlayer ? 0.75 : 0.45) *
                      this.getSpatialAudioScale(en.x, en.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
                  );
                  const nextAng = Math.atan2(nextTarget.y - en.y, nextTarget.x - en.x);
                  this.projectiles.push({
                    ...proj,
                    id: this.nextId++,
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(nextAng) * proj.speed,
                    vy: Math.sin(nextAng) * proj.speed,
                    damage: Math.max(1, Math.round(proj.damage * 0.75)),
                    life: 1.0,
                    maxLife: 1.0,
                    homingTargetId: nextTarget.id,
                    chainCount: proj.chainCount + 1,
                    hitIds: new Set(proj.hitIds),
                    elapsed: 0,
                  });
                }
              }
            }

            if (!proj.pierce) {
              consumed = true;
              break;
            }
          }
        }
      } else if (!hitWall && !proj.fromPlayer) {
        const p = this.player;
        for (const clone of this.narutoClones) {
          if (clone.owner !== 'player' || clone.hp <= 0 || clone.life <= 0) continue;
          if (Math.hypot(clone.x - proj.x, clone.y - proj.y) <= clone.radius + proj.radius) {
            consumed = true;
            this.damageNarutoClone(clone, proj.damage, proj.x, proj.y);
            break;
          }
        }
        const parryPad = p.heroId === 'zoro' && p.parryTimer > 0 ? 48 : 0;
        const d = Math.hypot(p.x - proj.x, p.y - proj.y);
        if (!consumed && d <= p.radius + proj.radius + parryPad) {
          consumed = true;
          this.damageFighter(p, null, proj.damage, proj.x, proj.y);
          // Panda E aura reflects energy back at nearby ranged attackers
          if (p.heroId === 'panda' && p.pandaAura) {
            const reflectDmg = Math.max(2, Math.round(getPlayerPower(p) * 0.5));
            const attacker = this.enemies.find(
              (e) => e.aiState !== 'ko' && e.kind === 'acolyte' && Math.hypot(e.x - p.x, e.y - p.y) <= 360
            );
            if (attacker) {
              this.damageEnemy(
                attacker,
                reflectDmg,
                Math.atan2(attacker.y - p.y, attacker.x - p.x),
                40,
                false,
                true
              );
            }
          }
        }
      }

      if (consumed) {
        this.spawnBurst(proj.x, proj.y, 12, proj.color, 60, 210, 3.2, true);
        if (isChopperSphereWave) {
          const chopperOwner = proj.fromPlayer ? 'player' : 'bot';
          this.spawnSpriteEffect('skill_xiaolimao01', proj.x, proj.y, 0, 1.1, false, false, '10000029', undefined, chopperOwner, 0.85, undefined, true);
          this.spawnSpriteEffect('normal_bullet_blow02', proj.x, proj.y, 0, 1.08, false, false, '10000029');
          this.spawnBurst(proj.x, proj.y, 16, '#f472b6', 60, 230, 3.8, true);
        }
      } else if (proj.life <= 0) {
        if (proj.targetX !== undefined && proj.targetY !== undefined) {
          proj.x = proj.targetX;
          proj.y = proj.targetY;
        }
        if (proj.isApocMissile) {
          this.detonateApocMissile(proj);
        } else if (proj.tankId === '10000039' && proj.explosionRadius === 192) {
          this.detonateThorHammer(proj);
        } else if (proj.isNarutoShuriken) {
          this.detonateNarutoShuriken(proj);
        } else if (proj.isDoraemonSpaceOrb) {
          this.detonateDoraemonSpaceOrb(proj);
        } else if (proj.isDoraemonPortalShot) {
          this.spawnDoraemonPortal(proj);
        } else if (isChopperSphereWave) {
          const chopperOwner = proj.fromPlayer ? 'player' : 'bot';
          this.spawnSpriteEffect('skill_xiaolimao01', proj.x, proj.y, 0, 1.1, false, false, '10000029', undefined, chopperOwner, 0.85, undefined, true);
          this.spawnSpriteEffect('normal_bullet_blow02', proj.x, proj.y, 0, 1.08, false, false, '10000029');
          this.spawnSpriteEffect('slow01', proj.x, proj.y, 0, 1.24, false, false, '10000029');
          this.spawnBurst(proj.x, proj.y, 16, '#f472b6', 60, 230, 3.8, true);
          this.spawnBurst(proj.x, proj.y, 10, '#34d399', 50, 190, 3.2, true);
        }
      } else {
        const bounds = this.getActiveWorldBounds();
        if (
          proj.x > bounds.minX &&
          proj.x < bounds.maxX &&
          proj.y > bounds.minY &&
          proj.y < bounds.maxY
        ) {
          survivors.push(proj);
        }
      }
    }
    this.projectiles = survivors;
  }

  private updateVFX(dt: number): void {
    let slashWrite = 0;
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life > 0) this.slashes[slashWrite++] = s;
    }
    this.slashes.length = slashWrite;

    let ghostWrite = 0;
    for (let i = 0; i < this.afterImages.length; i++) {
      const g = this.afterImages[i];
      g.alpha -= dt * 2.5;
      if (g.alpha > 0) this.afterImages[ghostWrite++] = g;
    }
    this.afterImages.length = ghostWrite;

    const keepFx: SpriteEffect[] = [];
    for (let fxi = 0; fxi < this.spriteEffects.length; fxi++) {
      const fx = this.spriteEffects[fxi];
      if (fx.attachCloneId !== undefined) {
        let linkedClone: (typeof this.narutoClones)[number] | undefined;
        for (let ci = 0; ci < this.narutoClones.length; ci++) {
          const c = this.narutoClones[ci];
          if (c.id === fx.attachCloneId && c.life > 0) {
            linkedClone = c;
            break;
          }
        }
        if (!linkedClone) continue;
        if (fx.attachTag === 'narutoDash' && linkedClone.forcedMotion?.kind !== 'narutoDash') continue;
        fx.x = linkedClone.x;
        fx.y = linkedClone.y;
      } else if (fx.attachProjectileId !== undefined) {
        let linked: (typeof this.projectiles)[number] | undefined;
        for (let pi = 0; pi < this.projectiles.length; pi++) {
          const pr = this.projectiles[pi];
          if (pr.id === fx.attachProjectileId) {
            linked = pr;
            break;
          }
        }
        if (!linked) continue;
        fx.x = linked.x;
        fx.y = linked.y;
      } else if (fx.attachToPlayer) {
        const ownerActor = fx.attachOwner === 'bot' ? this.bot : this.player;
        if (!ownerActor || ownerActor.hp <= 0) continue;
        if (fx.attachTag === 'zoroScatter' && ownerActor.scatterShots <= 0) continue;
        if (fx.attachTag === 'zoroParry' && ownerActor.parryTimer <= 0) continue;
        if (fx.attachTag === 'speedBoost' && ownerActor.speedBoostTimer <= 0) continue;
        if (fx.attachTag === 'chopperAura' && !ownerActor.chopperAura) continue;
        if (fx.attachTag === 'pandaShield') {
          if (ownerActor.shield <= 0 || ownerActor.shieldSource !== 'pandaQ') continue;
          if (this.vfxRng.next() < 0.28) {
            const ang = this.vfxRng.next() * Math.PI * 2;
            const r = 18 + this.vfxRng.next() * 14;
            this.spawnParticle(
              ownerActor.x + Math.cos(ang) * r,
              ownerActor.y + Math.sin(ang) * r,
              (this.vfxRng.next() - 0.5) * 24,
              -52 - this.vfxRng.next() * 48,
              2.8,
              this.vfxRng.next() < 0.5 ? '#a9e871' : '#b9ec8b',
              0.42,
              true,
              0.18
            );
          }
        }
        if (fx.attachTag === 'pandaAura' && !ownerActor.pandaAura) continue;
        if (fx.attachTag === 'pandaRoll' && ownerActor.forcedMotion?.kind !== 'pandaRoll') continue;
        if (fx.attachTag === 'narutoNineTails') {
          if (ownerActor.narutoNineTailsTimer <= 0) continue;
          fx.angle = ownerActor.facingAngle;
          // Stream fiery 3D Kurama chakra embers backward into the 9 tails
          if (this.vfxRng.next() < 0.72) {
            const spread = (this.vfxRng.next() - 0.5) * 0.95;
            const tailAng = ownerActor.facingAngle + Math.PI + spread;
            const speed = 70 + this.vfxRng.next() * 110;
            this.spawnParticle(
              ownerActor.x + Math.cos(tailAng) * (10 + this.vfxRng.next() * 24),
              ownerActor.y + Math.sin(tailAng) * (10 + this.vfxRng.next() * 24),
              Math.cos(tailAng) * speed,
              Math.sin(tailAng) * speed,
              this.vfxRng.next() < 0.4 ? 4.0 : 3.0,
              this.vfxRng.next() < 0.4 ? '#fef08a' : '#f97316',
              0.28,
              true,
              0.12
            );
          }
        }
        if (fx.attachTag === 'narutoQBuff' && (ownerActor.narutoShots <= 0 || ownerActor.narutoQBuffTimer <= 0)) continue;
        if (fx.attachTag === 'narutoDash' && ownerActor.forcedMotion?.kind !== 'narutoDash') continue;
        if (fx.attachTag === 'kakashiQBuff' && (ownerActor.kakashiQShots <= 0 || ownerActor.kakashiQBuffTimer <= 0)) continue;
        if (fx.attachTag === 'kakashiEmpower' && ownerActor.kakashiEmpowerTimer <= 0) continue;
        if (fx.attachTag === 'kakashiDash' && ownerActor.forcedMotion?.kind !== 'kakashiDash') continue;
        if (fx.attachTag === 'doraemonFlight' && ownerActor.doraemonFlightTimer <= 0) continue;
        if (fx.attachTag === 'luffyShield') {
          if (ownerActor.shield <= 0 || ownerActor.shieldSource !== 'luffyR') continue;
          if (this.vfxRng.next() < 0.35) {
            const ang = this.vfxRng.next() * Math.PI * 2;
            const r = 18 + this.vfxRng.next() * 14;
            this.spawnParticle(
              ownerActor.x + Math.cos(ang) * r,
              ownerActor.y + Math.sin(ang) * r,
              (this.vfxRng.next() - 0.5) * 28,
              -55 - this.vfxRng.next() * 55,
              2.6,
              this.vfxRng.next() < 0.5 ? '#c49cff' : '#e5d4ff',
              0.28,
              true,
              0.15
            );
          }
        }
        if (fx.attachTag === 'luffyGear5Vortex') {
          if (!ownerActor.luffyGear5Active || ownerActor.luffyGear5Elapsed >= LUFFY_GEAR5_DIVE_END) continue;
          const g5Kin = computeLuffyGear5Kinematics(
            true,
            ownerActor.luffyGear5Elapsed,
            ownerActor.luffyGear5StartX,
            ownerActor.luffyGear5StartY,
            ownerActor.luffyGear5TargetX,
            ownerActor.luffyGear5TargetY,
            ownerActor.facingAngle
          );
          const backAng = g5Kin.aimAngle + Math.PI;
          const backDist2D = (1.6 + g5Kin.armPullback * 2.2) * 14;
          fx.x = ownerActor.x + Math.cos(backAng) * backDist2D;
          fx.y = ownerActor.y + Math.sin(backAng) * backDist2D;
          fx.elevationMeters = Math.max(1.2, g5Kin.liftMeters + 1.0);
          fx.scale = 0.6 + g5Kin.fistScale * 0.25;
          continue;
        }
        if (fx.attachTag === 'luffyInvuln' && ownerActor.iframeTimer <= 0) continue;
        if (fx.attachTag === 'sasukeSusanoo' && ownerActor.sasukeSusanooTimer <= 0) continue;
        if (fx.attachTag === 'sasukeCounter' && ownerActor.sasukeCounterStanceTimer <= 0) continue;
        fx.x = ownerActor.x;
        fx.y = ownerActor.y - (fx.attachTag === 'zoroScatter' ? ZORO_Q_VFX_Y_OFFSET : 0);
      }
      if (fx.attachZoneId !== undefined) {
        let linkedZoneFound = false;
        for (let zi = 0; zi < this.zones.length; zi++) {
          const z = this.zones[zi];
          if (z.id === fx.attachZoneId && z.life > 0) {
            linkedZoneFound = true;
            break;
          }
        }
        if (!linkedZoneFound) continue;
      }
      const def = resolveTankAnim(fx.anim, fx.tankId);
      if (!def || def.frames.length === 0) continue;
      const duration = def.frames.length / def.fps;
      const qRingDuration =
        fx.attachTag === 'narutoQBuff'
          ? Math.min(def.frames.length, NARUTO_Q_RING_LOOP_FRAMES) / def.fps
          : undefined;
      if (advanceSpriteEffectLifetime(fx, dt, duration, qRingDuration)) {
        keepFx.push(fx);
      }
    }
    this.spriteEffects = keepFx;

    if (this.luffyGear5Craters.length > 0) {
      const keepCraters: LuffyGear5CraterState[] = [];
      for (const cr of this.luffyGear5Craters) {
        cr.elapsed += dt;
        if (cr.elapsed < cr.duration) {
          keepCraters.push(cr);
        }
      }
      this.luffyGear5Craters = keepCraters;
    }

    let ftWrite = 0;
    const ftDrag = Math.pow(0.15, dt);
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= ftDrag;
      ft.life -= dt;
      if (ft.life > 0) this.floatingTexts[ftWrite++] = ft;
    }
    this.floatingTexts.length = ftWrite;

    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      const dragFactor = Math.pow(pt.drag, dt);
      pt.vx *= dragFactor;
      pt.vy *= dragFactor;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    const keepAtlas: ActiveAtlasFx[] = [];
    for (let i = 0; i < this.atlasFx.length; i++) {
      const fx = this.atlasFx[i];
      fx.elapsed += dt;
      if (fx.elapsed >= fx.duration) continue;
      if (fx.attachToActor) {
        const ownerActor = fx.owner === 'bot' ? this.bot : this.player;
        if (!ownerActor || ownerActor.hp <= 0 || !ownerActor.comboRuntime) continue;
        fx.x = ownerActor.x;
        fx.y = ownerActor.y;
        fx.angle = ownerActor.comboRuntime.aimAngle;
      }
      keepAtlas.push(fx);
    }
    this.atlasFx = keepAtlas;
  }

  private updateCamera(dt: number): void {
    const lookAheadX = clamp((this.mouseWorldX - this.player.x) * 0.14, -95, 95);
    const lookAheadY = clamp((this.mouseWorldY - this.player.y) * 0.14, -65, 65);
    const bounds = this.getActiveWorldBounds();
    const padX = Math.min(this.viewW * 0.35, (bounds.maxX - bounds.minX) * 0.45);
    const padY = Math.min(this.viewH * 0.35, (bounds.maxY - bounds.minY) * 0.45);
    const targetX = clamp(this.player.x + lookAheadX, bounds.minX + padX, bounds.maxX - padX);
    const targetY = clamp(this.player.y + lookAheadY, bounds.minY + padY, bounds.maxY - padY);
    this.cameraX = lerp(this.cameraX, targetX, clamp(dt * 8.5, 0, 1));
    this.cameraY = lerp(this.cameraY, targetY, clamp(dt * 8.5, 0, 1));
  }

  private lastMeterHp = -1;
  private lastMeterGhost = -1;
  private lastMeterMana = -1;

  private updateDirectMeterRefs(): void {
    const refs = this.callbacks.onMeterRefs;
    if (!refs) return;
    const p = this.player;
    const hpR = clamp(p.hp / p.maxHp, 0, 1);
    const ghostR = clamp(p.ghostHp / p.maxHp, 0, 1);
    const manaR = clamp(p.mana / p.maxMana, 0, 1);

    if (Math.abs(hpR - this.lastMeterHp) > 0.002) {
      this.lastMeterHp = hpR;
      const hpEl = refs.hpFill();
      if (hpEl) hpEl.style.transform = `scaleX(${hpR})`;
    }
    if (Math.abs(ghostR - this.lastMeterGhost) > 0.002) {
      this.lastMeterGhost = ghostR;
      const ghostEl = refs.hpGhost();
      if (ghostEl) ghostEl.style.transform = `scaleX(${ghostR})`;
    }
    if (Math.abs(manaR - this.lastMeterMana) > 0.002) {
      this.lastMeterMana = manaR;
      const manaEl = refs.manaFill();
      if (manaEl) manaEl.style.transform = `scaleX(${manaR})`;
    }
  }

  private emitHud(force: boolean): void {
    const p = this.player;
    let nearbyChestLabel = '';
    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) <= 72) {
        nearbyChestLabel = `[${formatKeyCodeLabel(this.keyBindings.openChest)}] Mở Rương · ${ch.label}`;
        break;
      }
    }

    const botSnapshot =
      this.isPvpCombat && this.bot
        ? {
            heroId: this.bot.heroId,
            zoroSkin: this.bot.zoroSkin,
            hp: Math.round(this.bot.hp),
            maxHp: this.bot.maxHp,
            shield: Math.round(this.bot.shield),
            mana: Math.round(this.bot.mana),
            maxMana: this.bot.maxMana,
            stunned: this.bot.stunTimer > 0,
            rooted: this.bot.rootTimer > 0,
            silenced: this.bot.silenceTimer > 0,
            auraActive: Boolean(
              this.bot.chopperAura ||
                this.bot.pandaAura ||
                this.bot.narutoNineTailsTimer > 0 ||
                this.bot.kakashiEmpowerTimer > 0 ||
                this.bot.kakashiQShots > 0 ||
                this.bot.doraemonFlightTimer > 0 ||
                this.bot.doraemonPortalTimer > 0 ||
                this.bot.luffyChannelTimer > 0 ||
                this.bot.sasukeSusanooTimer > 0 ||
                this.bot.sasukeCounterStanceTimer > 0 ||
                this.bot.sasukeStealthTimer > 0 ||
                this.bot.sasukeWardCount > 0
            ),
            parryActive: this.bot.parryTimer > 0,
          }
        : null;

    let activePlayerClone: (typeof this.narutoClones)[number] | undefined;
    for (let i = 0; i < this.narutoClones.length; i++) {
      const c = this.narutoClones[i];
      if (c.owner === 'player' && c.life > 0) {
        activePlayerClone = c;
        break;
      }
    }
    let teamAliveCounts: { blue: number; red: number } | undefined;
    if (this.isMultiHeroMode()) {
      let blue = 0;
      let red = 0;
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i];
        if (a.hp <= 0) continue;
        const t = teamOf(a);
        if (t === 'blue') blue += 1;
        else if (t === 'red') red += 1;
      }
      teamAliveCounts = { blue, red };
    }
    let aliveEnemies = 0;
    if (!teamAliveCounts && !this.isPvpCombat) {
      for (let i = 0; i < this.enemies.length; i++) {
        if (this.enemies[i].aiState !== 'ko') aliveEnemies += 1;
      }
    }
    let openedChests = 0;
    for (let i = 0; i < this.chests.length; i++) {
      if (this.chests[i].opened) openedChests += 1;
    }
    let kakashiKamuiActive = false;
    if (p.heroId === 'kakashi') {
      for (let i = 0; i < this.zones.length; i++) {
        const z = this.zones[i];
        if (
          z.kind === 'kakashiKamui' &&
          (z.ownerActorId !== undefined ? z.ownerActorId === p.id : z.owner === 'player') &&
          z.delay <= 0 &&
          z.life > 0
        ) {
          kakashiKamuiActive = true;
          break;
        }
      }
    }
    const hud: HUDState = {
      phase: this.phase,
      mode: this.mode,
      heroId: p.heroId,
      zoroSkin: p.zoroSkin,
      botHeroId: this.legacyBot?.heroId ?? this.selectedBotHero,
      bot: botSnapshot,
      teamAlive: teamAliveCounts,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      shield: Math.round(p.shield),
      stamina: Math.round(p.stamina),
      maxStamina: p.maxStamina,
      mana: Math.round(p.mana),
      maxMana: p.maxMana,
      swordLevel: p.swordLevel,
      wave: this.wave,
      maxWaves: MAX_WAVES,
      enemiesRemaining: teamAliveCounts
        ? teamAliveCounts.red
        : this.isPvpCombat
          ? this.bot && this.bot.hp > 0
            ? 1
            : 0
          : aliveEnemies,
      kills: this.kills,
      chestsOpened: openedChests,
      totalChests: this.chests.length,
      elapsedSeconds: Math.round(this.elapsedRunSeconds),
      muted: this.sfx.isMuted(),
      bannerText: this.bannerText,
      nearbyChestLabel,
      qCd: Number(p.qCd.toFixed(1)),
      qMaxCd: p.qMaxCd,
      qCharges: p.qCharges,
      qMaxCharges: p.qMaxCharges,
      qRechargeTimer: Number(p.qRechargeTimer.toFixed(1)),
      eCd: Number(p.eCd.toFixed(1)),
      eMaxCd: p.eMaxCd,
      eCharges: p.eCharges,
      eMaxCharges: p.eMaxCharges,
      eRechargeTimer: Number(p.eRechargeTimer.toFixed(1)),
      rCd: Number(p.rCd.toFixed(1)),
      rMaxCd: p.rMaxCd,
      rCharges: p.rCharges,
      rMaxCharges: p.rMaxCharges,
      rRechargeTimer: Number(p.rRechargeTimer.toFixed(1)),
      healCd: Number(p.healCd.toFixed(1)),
      healMaxCd: p.healMaxCd,
      flashCd: Number(p.flashCd.toFixed(1)),
      flashMaxCd: p.flashMaxCd,
      dodgeCd: Number(Math.max(0, p.dashCooldown).toFixed(1)),
      dodgeMaxCd: DODGE_COOLDOWN_SEC,
      scatterShots: p.scatterShots,
      parryActive: p.parryTimer > 0,
      reflectCharges: p.reflectCharges,
      apocBurstReady: p.apocBurstReady,
      apocCastBurstCount: p.apocCastBurstCount,
      auraActive: Boolean(
        p.chopperAura ||
          p.pandaAura ||
          p.narutoNineTailsTimer > 0 ||
          p.kakashiEmpowerTimer > 0 ||
          p.kakashiQShots > 0 ||
          p.doraemonFlightTimer > 0 ||
          p.doraemonPortalTimer > 0 ||
          p.luffyChannelTimer > 0 ||
          p.sasukeSusanooTimer > 0 ||
          p.sasukeCounterStanceTimer > 0 ||
          p.sasukeStealthTimer > 0 ||
          p.sasukeWardCount > 0
      ),
      narutoShots: 0,
      narutoCloneActive: Boolean(activePlayerClone),
      narutoCloneTimer: activePlayerClone ? Number(activePlayerClone.life.toFixed(1)) : 0,
      narutoNineTailsActive: p.narutoNineTailsTimer > 0,
      kakashiQShots: p.kakashiQShots,
      kakashiBorrowedHeroId: p.kakashiBorrowedHeroId,
      kakashiCopyReady:
        p.heroId === 'kakashi' &&
        (p.kakashiBorrowedHeroId !== null ||
          findKakashiCopyTarget(
            p,
            this.mode,
            this.mouseWorldX,
            this.mouseWorldY,
            this.isMultiHeroMode()
              ? this.pickAimedHostileInRange(p, this.mouseWorldX, this.mouseWorldY, 212)
              : this.isPvpCombat
                ? this.getOpponentFighter(p)
                : null,
            this.enemies
          ) !== null),
      kakashiEmpowerActive: p.kakashiEmpowerTimer > 0,
      kakashiStacks: p.kakashiPassiveStacks,
      kakashiKamuiActive,
      doraemonFlightActive: p.doraemonFlightTimer > 0,
      doraemonPortalActive: p.doraemonPortalTimer > 0,
      luffyChanneling: p.luffyChannelTimer > 0,
      luffyGear5Active: p.luffyGear5Active,
      sasukeSusanooActive: p.sasukeSusanooTimer > 0,
      sasukeIndraReady: p.sasukeIndraReadyTimer > 0,
      sasukeCounterStanceActive: p.sasukeCounterStanceTimer > 0,
      sasukeCounterReady: p.sasukeCounterMarkTimer > 0,
      sasukeStealthActive: p.sasukeStealthTimer > 0,
      sasukeWards: p.sasukeWardCount,
      silenceActive: p.silenceTimer > 0,
      rootActive: p.rootTimer > 0,
      aimingSlot: this.skillAimState.active ? this.skillAimState.slot : null,
      aimCanceled: this.skillAimState.active && this.skillAimState.isCanceled,
    };

    const rogueModalSig = hud.levelUpModal
      ? `${hud.levelUpModal.pendingCount}:${hud.levelUpModal.gold ?? 0}:${hud.levelUpModal.rerollCount ?? 0}:${hud.levelUpModal.minRarity ?? 'common'}:${hud.levelUpModal.choices.map((c) => `${c.id}-${c.rarity}-${c.value}`).join(',')}`
      : 'nomodal';
    const shopSig = hud.shopHud
      ? `${hud.shopHud.stage ?? 0}:${hud.shopHud.open ? 1 : 0}:${hud.shopHud.gold}:${hud.shopHud.items.map((it) => `${it.id}-${it.purchased ? 1 : 0}`).join(',')}`
      : 'noshop';
    const pactSig = hud.pendingBloodPact ? `${hud.pendingBloodPact.shrineId}:${hud.pendingBloodPact.currentHp}` : 'nopact';
    const synSig = hud.activeSynergies ? hud.activeSynergies.map((s) => s.id).join(',') : '';
    const bossSig = hud.bossHud
      ? `${hud.bossHud.id}:${hud.bossHud.hp}:${hud.bossHud.phase}:${hud.bossHud.stagger ?? 0}:${hud.bossHud.staggerBroken ? 1 : 0}`
      : 'noboss';
    const summarySig = hud.rogueliteSummary
      ? `${hud.rogueliteSummary.victory ? 1 : 0}:${hud.rogueliteSummary.totalRuns}:${hud.rogueliteSummary.totalGold}`
      : 'nosum';
    const lockSig = hud.skillLocks
      ? `${hud.skillLocks.q ? 1 : 0}${hud.skillLocks.e ? 1 : 0}${hud.skillLocks.r ? 1 : 0}`
      : 'nolock';
    const questSig = hud.stageHud?.quests
      ? hud.stageHud.quests
          .map((q) => `${q.id}:${q.current}/${q.target}:${q.done ? 1 : 0}:${q.pinned ? 1 : 0}:${q.distM}`)
          .join(',')
      : '';
    const stageSig = hud.stageHud
      ? `${hud.stageHud.stage}|${hud.stageHud.biome}|${hud.stageHud.portalOpen ? 1 : 0}|${hud.stageHud.fadeAlpha}|${hud.stageHud.objectiveText}|${questSig}`
      : 'nostage';
    const hubSig = hud.hubHud
      ? `${hud.hubHud.inHub ? 1 : 0}|${hud.hubHud.metaGold}|${hud.hubHud.nearbyNpcId ?? ''}|${hud.hubHud.activeNpcModal ?? ''}|${hud.hubHud.nearbyVillageNpcId ?? ''}|${hud.hubHud.activeVillageNpcModal ?? ''}|${hud.hubHud.nearbyFarmPlotId ?? ''}|${hud.hubHud.nearbyTreeId ?? ''}|${hud.hubHud.nearbyOreId ?? ''}|${hud.hubHud.currentDistrictId ?? ''}|${hud.hubHud.onRoadBuff ? 1 : 0}|${hud.hubHud.villageWaypoints ? hud.hubHud.villageWaypoints.map((w) => (w.unlocked ? '1' : '0')).join('') : ''}|${hud.hubHud.mealBuffActive ? 1 : 0}|${hud.hubHud.materials ? `${hud.hubHud.materials.wood},${hud.hubHud.materials.rice},${hud.hubHud.materials.herb},${hud.hubHud.materials.ore},${hud.hubHud.materials.resin}` : ''}|${hud.hubHud.seeds ? `${hud.hubHud.seeds.rice},${hud.hubHud.seeds.herb}` : ''}|${hud.hubHud.farmPlots ? hud.hubHud.farmPlots.map((p) => `${p.crop ?? ''}${p.stage}`).join(',') : ''}|${hud.hubHud.lumberNodes ? hud.hubHud.lumberNodes.map((n) => `${n.hp}:${n.regrowSec > 0 ? 1 : 0}`).join(',') : ''}|${hud.hubHud.oreNodes ? hud.hubHud.oreNodes.map((o) => `${o.hp}:${o.regrowSec > 0 ? 1 : 0}`).join(',') : ''}|${hud.hubHud.potionBelt.join(',')}|${Math.ceil(hud.hubHud.activePotionBuffTimer)}|${hud.hubHud.bonusDmgPct}|${hud.hubHud.bonusFlatDmg}`
      : 'nohub';
    const rogueSig = hud.roguelite
      ? `${hud.roguelite.wave}|${hud.roguelite.waveState}|${hud.roguelite.remainingEnemies}|${Math.ceil(hud.roguelite.restTimer)}|${hud.roguelite.level}|${hud.roguelite.exp}|${hud.roguelite.gold}|${hud.roguelite.combo ?? 0}|${hud.roguelite.overdrive ?? 0}|${hud.roguelite.overdriveActive ? 1 : 0}|${hud.roguelite.overdriveRemaining ?? 0}|${hud.roguelite.pendingLevelUps}|${hud.rogueliteStats?.totalUpgradesPicked ?? 0}|${rogueModalSig}|${shopSig}|${pactSig}|${synSig}|${bossSig}|${summarySig}|${lockSig}|${stageSig}|${hubSig}|${hud.roguelite.activeBuff?.kind ?? ''}|${Math.ceil(hud.roguelite.activeBuff?.remaining ?? 0)}|${hud.roguelite.bannerText}`
      : 'norogue';

    const botSig = botSnapshot
      ? `${botSnapshot.heroId}|${botSnapshot.hp}|${botSnapshot.shield}|${botSnapshot.mana}|${botSnapshot.stunned}|${botSnapshot.rooted}|${botSnapshot.silenced}|${botSnapshot.auraActive}|${botSnapshot.parryActive}`
      : 'nobot';

    const sig = `${hud.phase}|${hud.mode}|${hud.heroId}|${hud.zoroSkin}|${hud.botHeroId}|${botSig}|${rogueSig}|${hud.hp}|${hud.shield}|${hud.mana}|${hud.swordLevel}|${hud.wave}|${hud.enemiesRemaining}|${hud.kills}|${hud.chestsOpened}|${hud.elapsedSeconds}|${hud.muted}|${hud.bannerText}|${hud.nearbyChestLabel}|${hud.qCd}|${hud.qCharges}|${hud.eCd}|${hud.eCharges}|${hud.rCd}|${hud.rCharges}|${hud.healCd}|${hud.flashCd}|${hud.dodgeCd ?? 0}|${hud.dodgeMaxCd ?? 0}|${hud.scatterShots}|${hud.parryActive}|${hud.reflectCharges}|${hud.apocBurstReady}|${hud.apocCastBurstCount}|${hud.auraActive}|${hud.narutoCloneActive}|${hud.narutoCloneTimer}|${hud.narutoNineTailsActive}|${hud.kakashiQShots}|${hud.kakashiBorrowedHeroId}|${hud.kakashiCopyReady}|${hud.kakashiEmpowerActive}|${hud.kakashiStacks}|${hud.kakashiKamuiActive}|${hud.doraemonFlightActive}|${hud.doraemonPortalActive}|${hud.luffyChanneling}|${hud.luffyGear5Active}|${hud.sasukeSusanooActive}|${hud.sasukeIndraReady}|${hud.sasukeCounterStanceActive}|${hud.sasukeCounterReady}|${hud.sasukeStealthActive}|${hud.sasukeWards}|${hud.silenceActive}|${hud.rootActive}|${hud.aimingSlot ?? ''}|${hud.aimCanceled}`;
    if (force || sig !== this.lastHudSignature) {
      this.lastHudSignature = sig;
      this.callbacks.onHudChange(hud);
    }
  }

  private renderFrame(): void {
    if (this.externalRenderActive || !this.renderer || !this.ctx) return;
    const effectiveTrauma = this.screenShakeEnabled ? this.shakeTrauma : 0;
    const shakeMag = effectiveTrauma * effectiveTrauma * 13;
    const shakeX = (this.vfxRng.next() * 2 - 1) * shakeMag;
    const shakeY = (this.vfxRng.next() * 2 - 1) * shakeMag;

    this.renderer.render(this.ctx, {
      time: this.simTime,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeX,
      shakeY,
      viewW: this.viewW,
      viewH: this.viewH,
      world: this.world,
      player: this.player,
      bot: this.bot,
      enemies: this.enemies,
      chests: this.chests,
      projectiles: this.projectiles,
      slashes: this.slashes,
      afterImages: this.afterImages,
      spriteEffects: this.spriteEffects,
      zones: this.zones,
      narutoClones: this.narutoClones,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      isPlaying: this.phase === 'playing',
    });
  }

  // ============================================================================
  // 3D HD-2D Bridge API (Read-only Zero-GC Snapshot + External Aim & Colliders)
  // ============================================================================

  public isSkillAiming(): boolean {
    return this.skillAimState.active;
  }

  public setAimPoint(x2d: number, y2d: number): void {
    this.externalAimActive = true;
    this.externalAimX = x2d;
    this.externalAimY = y2d;
    this.mouseWorldX = x2d;
    this.mouseWorldY = y2d;
    if (this.skillAimState.active && this.skillAimState.inputSource === 'keyboard') {
      this.updateSkillAimGeometry();
    }
  }

  public clearAimPoint(): void {
    this.externalAimActive = false;
  }

  public setCameraYawOffset(yawRad: number): void {
    this.externalCamYaw = yawRad;
  }

  public setScreenShakeEnabled(enabled: boolean): void {
    this.screenShakeEnabled = enabled;
    if (!enabled) {
      this.shakeTrauma = 0;
    }
  }

  public setExternalRenderMode(active: boolean): void {
    this.externalRenderActive = active;
    if (!active) {
      this.externalAimActive = false;
      this.externalCamYaw = 0;
    }
  }

  public triggerExternalMouseButton(button: 0 | 2): void {
    if (this.phase !== 'playing') return;
    if (button === 2 && this.skillAimState.active) {
      this.cancelSkillAim();
      return;
    }
    if (button === 2) {
      if (this.isPlayerSkillUnlocked('e')) {
        this.justPressed.add('MouseRight');
      }
    }
  }

  public releaseExternalMouseButton(_button: 0 | 2): void {
    // Mouse is not used for basic attacks
  }

  private getActiveWorldBounds(): WorldBounds2D {
    if (this.isHistoryMode && this.historyBounds) {
      return this.historyBounds;
    }
    if (this.external3DConfig?.enabled) {
      return this.external3DConfig.bounds;
    }
    return this.default2DBounds;
  }

  private computeWorldSafeMoveDest(
    startX: number,
    startY: number,
    dirX: number,
    dirY: number,
    maxDist: number,
    radius: number
  ): { x: number; y: number } {
    const cfg = this.external3DConfig;
    const bounds = this.getActiveWorldBounds();
    if (!cfg || !cfg.enabled) {
      return computeObstacleSafeDestination(
        startX,
        startY,
        dirX,
        dirY,
        maxDist,
        radius,
        this.world.obstacles,
        bounds.minX + bounds.maxX,
        bounds.minY + bounds.maxY
      );
    }
    return this.externalCircleGrid.computeSafeMoveDest(
      startX,
      startY,
      dirX,
      dirY,
      maxDist,
      radius,
      bounds
    );
  }

  private computeWorldBlinkDest(
    startX: number,
    startY: number,
    aimX: number,
    aimY: number,
    maxDist: number,
    radius: number
  ): { x: number; y: number } {
    const cfg = this.external3DConfig;
    const bounds = this.getActiveWorldBounds();
    if (!cfg || !cfg.enabled) {
      return computeBlinkDestination(
        startX,
        startY,
        aimX,
        aimY,
        maxDist,
        radius,
        this.world.obstacles,
        bounds.minX + bounds.maxX,
        bounds.minY + bounds.maxY
      );
    }
    return this.externalCircleGrid.computeBlinkDest(
      startX,
      startY,
      aimX,
      aimY,
      maxDist,
      radius,
      bounds
    );
  }

  private segmentBlockedByWorld(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    pad: number
  ): boolean {
    const cfg = this.external3DConfig;
    if (!cfg || !cfg.enabled) {
      return segmentIntersectsObstacle(x1, y1, x2, y2, this.world.obstacles, pad);
    }
    return this.externalCircleGrid.segmentIntersectsCircles(x1, y1, x2, y2, pad);
  }

  public setExternal3DCollision(config: External3DCollisionConfig | null): void {
    if (config && config.enabled) {
      this.external3DConfig = config;
    } else {
      this.external3DConfig = null;
    }
    if (this.external3DConfig) {
      this.world.obstacles = this.external3DConfig.obstacles;
      this.externalCircleGrid.rebuild(this.external3DConfig.circles);
      this.resolveEntityWorld(this.player, this.player.radius);
      if (this.bot) {
        this.resolveEntityWorld(this.bot, this.bot.radius);
      }
      for (const en of this.enemies) {
        if (en.aiState !== 'ko') {
          const prevX = en.x;
          const prevY = en.y;
          this.resolveEntityWorld(en, en.radius);
          if (en.dummyType && (Math.abs(en.x - prevX) > 0.5 || Math.abs(en.y - prevY) > 0.5)) {
            en.homeX = en.x;
            en.homeY = en.y;
          }
        }
      }
    } else if (this.base2DObstacles.length > 0) {
      this.world.obstacles = this.base2DObstacles;
      this.externalCircleGrid.rebuild([]);
    }
  }

  private resolveEntityWorld(pos: { x: number; y: number }, radius: number): void {
    const cfg = this.external3DConfig;
    const bounds = this.getActiveWorldBounds();
    if (!cfg || !cfg.enabled) {
      resolveCircleObstacles(
        pos,
        radius,
        this.world.obstacles,
        bounds.minX + bounds.maxX,
        bounds.minY + bounds.maxY
      );
      return;
    }

    // O(1) spatial-hash multi-pass resolution against 3D colliders; water is walkable!
    this.externalCircleGrid.resolveCircle(pos, radius, bounds, 2);
  }

  private fillActorSnapshot(src: Player, dst: ActorSnapshot, isBot: boolean): void {
    const rt = src.comboRuntime;
    const heroSpriteDur = getHeroSpriteAttackDuration(src.heroId);
    const inMobaSwing = Boolean(
      src.mobaAutoAttack &&
        (src.mobaAutoAttack.state === 'windup' || src.mobaAutoAttack.state === 'backswing')
    );
    const attackRem = rt
      ? Math.max(0, rt.duration - rt.elapsed)
      : heroSpriteDur > 0
        ? inMobaSwing
          ? src.spriteAttackTimer ?? 0
          : (src.spriteAttackTimer ?? 0) > 0
            ? src.spriteAttackTimer!
            : src.attackTimer
        : src.attackTimer;

    let peak = isBot ? this.botAttackPeak : this.playerAttackPeak;
    if (attackRem <= 0) {
      peak = 0;
    } else if (attackRem > peak) {
      peak = attackRem;
    }
    if (isBot) {
      this.botAttackPeak = peak;
    } else {
      this.playerAttackPeak = peak;
    }

    const attackDuration = rt
      ? isMeleeDuelistHero(src.heroId)
        ? Math.max(0.05, rt.duration, heroSpriteDur)
        : Math.max(0.05, rt.duration)
      : peak > 0
        ? peak
        : heroSpriteDur > 0
          ? heroSpriteDur
          : 0.24;
    const attackProgress = rt
      ? clamp(rt.elapsed / attackDuration, 0, 1)
      : attackRem > 0 && attackDuration > 0
        ? clamp(1 - attackRem / attackDuration, 0, 1)
        : 0;

    let animState: SnapshotAnimState = 'idle';
    if (src.hp <= 0) {
      animState = 'ko';
    } else if (attackRem > 0) {
      animState = 'attack';
    } else if (src.stunTimer > 0 && src.hitFlashTimer > 0) {
      animState = 'hit';
    } else if (src.isMoving) {
      animState = 'running';
    }

    dst.id = src.id;
    dst.isBot = isBot;
    dst.team = teamOf(src);
    dst.controllerKind = controllerOf(src);
    dst.heroId = src.heroId;
    dst.tankId = src.tankId;
    dst.zoroSkin = src.zoroSkin;
    dst.x = src.x;
    dst.y = src.y;
    dst.vx = src.vx;
    dst.vy = src.vy;
    dst.radius = src.radius;
    dst.hp = src.hp;
    dst.maxHp = src.maxHp;
    dst.shield = src.shield;
    dst.mana = src.mana;
    dst.maxMana = src.maxMana;
    dst.facingAngle = src.facingAngle;
    dst.aimAngle = src.facingAngle;
    dst.walkDist = src.walkDist;
    dst.moveAnimTime = src.moveAnimTime;
    dst.isMoving = src.isMoving;
    dst.animState = animState;
    dst.attackProgress = attackProgress;
    dst.attackTimer = attackRem;
    dst.attackDuration = attackDuration;
    dst.flashTimer = src.hitFlashTimer;
    dst.whiteFlash = src.whiteFlashTimer > 0;
    dst.spriteTiltRad = src.spriteTiltRad;
    dst.spriteLiftMeters = src.spriteLiftMeters;
    dst.dashTimer = src.dashTimer;
    dst.stunTimer = src.stunTimer;
    dst.rootTimer = src.rootTimer;
    dst.silenceTimer = src.silenceTimer;
    dst.iframeTimer = Math.max(0, src.iframeTimer);
    dst.parryActive = src.parryTimer > 0;
    dst.auraActive = Boolean(
      src.chopperAura ||
        src.pandaAura ||
        src.narutoNineTailsTimer > 0 ||
        src.kakashiEmpowerTimer > 0 ||
        src.kakashiQShots > 0 ||
        src.doraemonFlightTimer > 0 ||
        src.doraemonPortalTimer > 0 ||
        src.luffyChannelTimer > 0 ||
        src.sasukeSusanooTimer > 0 ||
        src.sasukeCounterStanceTimer > 0 ||
        src.sasukeStealthTimer > 0 ||
        src.sasukeWardCount > 0
    );
    dst.doraemonFlightActive = src.doraemonFlightTimer > 0;
    dst.doraemonPortalActive = src.doraemonPortalTimer > 0;
    dst.luffyChanneling = src.luffyChannelTimer > 0;
    const g5Kin = computeLuffyGear5Kinematics(
      src.luffyGear5Active,
      src.luffyGear5Elapsed,
      src.luffyGear5StartX,
      src.luffyGear5StartY,
      src.luffyGear5TargetX,
      src.luffyGear5TargetY,
      src.facingAngle
    );
    dst.luffyGear5Active = g5Kin.active;
    dst.luffyGear5Phase = g5Kin.phase;
    dst.luffyGear5Elapsed = src.luffyGear5Active ? src.luffyGear5Elapsed : 0;
    dst.luffyGear5LiftMeters = g5Kin.liftMeters;
    dst.luffyGear5FistScale = g5Kin.fistScale;
    dst.luffyGear5ArmPullback = g5Kin.armPullback;
    dst.luffyGear5WhiteBlend = g5Kin.whiteBlend;
    dst.luffyGear5ChakraIntensity = g5Kin.chakraIntensity;
    dst.luffyGear5CartoonTiltRad = g5Kin.cartoonTiltRad;
    dst.luffyGear5VortexIntensity = g5Kin.vortexIntensity;
    dst.luffyGear5FistVisible = g5Kin.fistVisible;
    dst.luffyGear5AimAngle = g5Kin.aimAngle;
    dst.luffyGear5TargetX = src.luffyGear5TargetX;
    dst.luffyGear5TargetY = src.luffyGear5TargetY;
    dst.sasukeSusanooActive = src.sasukeSusanooTimer > 0;
    dst.sasukeStealthActive = src.sasukeStealthTimer > 0;
    dst.sasukeCounterStanceActive = src.sasukeCounterStanceTimer > 0;
    dst.sasukeWards = src.sasukeWardCount;
    dst.sasukeCounterTargetId = src.sasukeCounterTargetId;
    dst.sasukeCounterMarkTimer = src.sasukeCounterMarkTimer;
    dst.sasukeEMarkTimer = src.sasukeEMarkTimer;
    dst.amaterasuTimer = src.amaterasuTimer;
    dst.kakashiStealthActive = src.heroId === 'kakashi' && src.kakashiStealthTimer > 0;
    dst.kakashiVanishActive = src.heroId === 'kakashi' && src.kakashiVanishTimer > 0;
    dst.kakashiStasisActive = src.hp > 0 && this.isUnitInKamuiStasis(src.x, src.y);
    dst.squashX = src.squashX;
    dst.squashY = src.squashY;
    const basicStats = resolveActorBasicAttackStats(src);
    dst.swordLevel = src.swordLevel;
    const levelFields = buildLevelSnapshotFields(this.mode, src);
    dst.level = levelFields.level;
    dst.xp = levelFields.xp;
    dst.xpToNext = levelFields.xpToNext;
    dst.levelUpTimer = levelFields.levelUpTimer;
    dst.basicAttackArchetype = basicStats.archetype;
    dst.basicAttackType = basicStats.type;
    dst.basicAttackConeDeg = basicStats.coneDeg;
    dst.basicAttackDashRange = basicStats.dashWorld;
    dst.basicAttackWidth = basicStats.widthWorld;
    dst.basicAttackRange = !isBot
      ? this.getActorDisplayBasicAttackRange(src)
      : basicStats.rangeWorld;
    dst.basicAttackRingAlpha =
      !isBot && this.phase === 'playing' && src.hp > 0
        ? computeBasicAttackRingAlpha(this.basicAttackRingTimer)
        : 0;
  }

  public getSnapshot(): Readonly<GameWorldSnapshot> {
    const snap = this._snapshot;
    snap.simTime = this.simTime;
    snap.phase = this.phase;
    snap.mode = this.mode;
    snap.wave = this.wave;
    snap.cameraX = this.cameraX;
    snap.cameraY = this.cameraY;
    snap.shakeTrauma = this.screenShakeEnabled ? this.shakeTrauma : 0;
    snap.mouseWorldX = this.mouseWorldX;
    snap.mouseWorldY = this.mouseWorldY;

    // Sync active skill targeting snapshot (zero-GC)
    const dstAim = this.snapshotSkillAimObj;
    const srcAim = this.skillAimState;
    dstAim.active = srcAim.active;
    dstAim.slot = srcAim.slot;
    dstAim.type = srcAim.type;
    dstAim.castRange = srcAim.castRange;
    dstAim.width = srcAim.width;
    dstAim.angleDeg = srcAim.angleDeg;
    dstAim.radius = srcAim.radius;
    dstAim.requiresTarget = srcAim.requiresTarget;
    dstAim.originX = srcAim.originX;
    dstAim.originY = srcAim.originY;
    dstAim.targetX = srcAim.targetX;
    dstAim.targetY = srcAim.targetY;
    dstAim.aimAngle = srcAim.aimAngle;
    dstAim.isCanceled = srcAim.isCanceled;
    dstAim.inputSource = srcAim.inputSource;
    dstAim.targetedEnemyIds = srcAim.targetedEnemyIds;

    // Sync pooled skill cast rings (zero-GC)
    this.snapshotCastRingsOut.length = 0;
    for (let i = 0; i < this.skillCastRingPool.length; i++) {
      const r = this.skillCastRingPool[i];
      if (!r.active) continue;
      const out = this.snapshotCastRingPool[this.snapshotCastRingsOut.length];
      out.active = true;
      out.x = r.x;
      out.y = r.y;
      out.radius = r.radius;
      out.opacity = r.opacity;
      out.scaleMultiplier = r.scaleMultiplier;
      out.color = r.color;
      out.variant = r.variant;
      out.rotation = r.rotation;
      this.snapshotCastRingsOut.push(out);
    }

    this.fillActorSnapshot(this.player, this.snapshotPlayerObj, false);
    if (this.bot) {
      this.fillActorSnapshot(this.bot, this.snapshotBotObj, true);
      snap.bot = this.snapshotBotObj;
    } else {
      snap.bot = null;
    }
    this.snapshotHeroesOut.length = 0;
    for (let i = 0; i < this.actors.length; i++) {
      const actor = this.actors[i];
      let dst = this.snapshotHeroPool[i];
      if (!dst) {
        dst = { ...this.snapshotPlayerObj };
        this.snapshotHeroPool[i] = dst;
      }
      this.fillActorSnapshot(actor, dst, Boolean(actor.isBot));
      this.snapshotHeroesOut.push(dst);
    }

    // Naruto Shadow Clones (reused pool)
    this.snapshotClonesOut.length = 0;
    for (let i = 0; i < this.narutoClones.length; i++) {
      const c = this.narutoClones[i];
      let dst = this.snapshotClonePool[i];
      if (!dst) {
        dst = {
          id: 0,
          owner: 'player',
          heroId: 'naruto',
          x: 0,
          y: 0,
          facingAngle: 0,
          walkDist: 0,
          moveAnimTime: 0,
          isMoving: false,
          animState: 'idle',
          attackProgress: 0,
          hp: 75,
          maxHp: 75,
          hitFlashTimer: 0,
          life: 0,
          maxLife: 5,
          squashX: 1,
          squashY: 1,
          nineTailsActive: false,
        };
        this.snapshotClonePool[i] = dst;
      }
      const animInfo = resolveNarutoCloneAnimState(c);
      const masterActor = this.resolveCloneMasterActor(c);
      dst.id = c.id;
      dst.owner = c.owner;
      dst.heroId = 'naruto';
      dst.x = c.x;
      dst.y = c.y;
      dst.facingAngle = c.facingAngle;
      dst.walkDist = c.walkDist;
      dst.moveAnimTime = c.moveAnimTime;
      dst.isMoving = c.isMoving;
      dst.animState = animInfo.animState;
      dst.attackProgress = animInfo.attackProgress;
      dst.hp = c.hp;
      dst.maxHp = c.maxHp;
      dst.hitFlashTimer = c.hitFlashTimer;
      dst.life = c.life;
      dst.maxLife = c.maxLife;
      dst.squashX = c.squashX;
      dst.squashY = c.squashY;
      dst.nineTailsActive = Boolean(masterActor && masterActor.narutoNineTailsTimer > 0);
      this.snapshotClonesOut.push(dst);
    }

    // Kurumi Time Clones (reused in snapshotClonesOut with heroId='kurumi')
    for (let i = 0; i < this.kurumiClones.length; i++) {
      const c = this.kurumiClones[i];
      const poolIdx = this.narutoClones.length + i;
      let dst = this.snapshotClonePool[poolIdx];
      if (!dst) {
        dst = {
          id: 0,
          owner: 'player',
          heroId: 'kurumi',
          x: 0,
          y: 0,
          facingAngle: 0,
          walkDist: 0,
          moveAnimTime: 0,
          isMoving: false,
          animState: 'idle',
          attackProgress: 0,
          hp: 100,
          maxHp: 100,
          hitFlashTimer: 0,
          life: 0,
          maxLife: 8,
          squashX: 1,
          squashY: 1,
          nineTailsActive: false,
        };
        this.snapshotClonePool[poolIdx] = dst;
      }
      dst.id = c.id;
      dst.owner = c.owner;
      dst.heroId = 'kurumi';
      dst.x = c.x;
      dst.y = c.y;
      dst.facingAngle = c.facingAngle;
      dst.walkDist = 0;
      dst.moveAnimTime = 0;
      dst.isMoving = false;
      dst.animState = 'idle';
      dst.attackProgress = 0;
      dst.hp = c.hp;
      dst.maxHp = c.maxHp;
      dst.hitFlashTimer = 0;
      dst.life = c.life;
      dst.maxLife = 8;
      dst.squashX = 1;
      dst.squashY = 1;
      dst.nineTailsActive = false;
      this.snapshotClonesOut.push(dst);
    }

    // Shadowblade Allied Shadow Clones (passive: summon on kill, max 3 active)
    for (let i = 0; i < this.shadowClones.length; i++) {
      const c = this.shadowClones[i];
      const poolIdx = this.narutoClones.length + this.kurumiClones.length + i;
      let dst = this.snapshotClonePool[poolIdx];
      if (!dst) {
        dst = {
          id: 0,
          owner: 'player',
          heroId: 'shadowblade',
          x: 0,
          y: 0,
          facingAngle: 0,
          walkDist: 0,
          moveAnimTime: 0,
          isMoving: false,
          animState: 'idle',
          attackProgress: 0,
          hp: 100,
          maxHp: 100,
          hitFlashTimer: 0,
          life: 0,
          maxLife: 20,
          squashX: 1,
          squashY: 1,
          nineTailsActive: false,
        };
        this.snapshotClonePool[poolIdx] = dst;
      }
      dst.id = c.id;
      dst.owner = c.owner;
      dst.heroId = 'shadowblade';
      dst.x = c.x;
      dst.y = c.y;
      dst.facingAngle = c.facingAngle;
      dst.walkDist = c.walkDist;
      dst.moveAnimTime = 0;
      dst.isMoving = c.isMoving;
      dst.animState = c.animState;
      dst.attackProgress =
        c.attackAnimTimer > 0 ? clamp(1 - c.attackAnimTimer / 0.34, 0, 1) : 0;
      dst.hp = c.hp;
      dst.maxHp = c.maxHp;
      dst.hitFlashTimer = 0;
      dst.life = c.life;
      dst.maxLife = c.maxLife;
      dst.squashX = 1;
      dst.squashY = 1;
      dst.nineTailsActive = false;
      this.snapshotClonesOut.push(dst);
    }

    // Shadowblade active E tether links (reused pool)
    this.snapshotShadowLinksOut.length = 0;
    for (let i = 0; i < this.shadowLinks.length; i++) {
      const link = this.shadowLinks[i];
      const caster = this.getActorById(link.ownerActorId) ?? (link.owner === 'player' ? this.player : this.bot);
      if (!caster || caster.hp <= 0 || link.life <= 0) continue;
      let tx = 0;
      let ty = 0;
      let found = false;
      if (link.targetIsFighter) {
        const opp = this.getActorById(link.targetId);
        if (opp && opp.hp > 0) {
          tx = opp.x;
          ty = opp.y;
          found = true;
        }
      } else {
        const en = this.enemies.find((e) => e.id === link.targetId && e.aiState !== 'ko');
        if (en) {
          tx = en.x;
          ty = en.y;
          found = true;
        }
      }
      if (!found) continue;
      let dst = this.snapshotShadowLinkPool[this.snapshotShadowLinksOut.length];
      if (!dst) {
        dst = { id: 0, owner: 'player', x1: 0, y1: 0, x2: 0, y2: 0, life: 0 };
        this.snapshotShadowLinkPool[this.snapshotShadowLinksOut.length] = dst;
      }
      dst.id = link.id;
      dst.owner = link.owner;
      dst.x1 = caster.x;
      dst.y1 = caster.y;
      dst.x2 = tx;
      dst.y2 = ty;
      dst.life = link.life;
      this.snapshotShadowLinksOut.push(dst);
    }

    // Enemies (reused pool)
    this.snapshotEnemiesOut.length = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      let dst = this.snapshotEnemyPool[i];
      if (!dst) {
        dst = {
          id: 0,
          kind: 'slime',
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          radius: 16,
          hp: 0,
          maxHp: 1,
          aimAngle: 0,
          walkDist: 0,
          animState: 'idle',
          attackProgress: 0,
          flashTimer: 0,
          whiteFlash: false,
          koTimer: 0,
          squashX: 1,
          squashY: 1,
          stunTimer: 0,
          rootTimer: 0,
          silenceTimer: 0,
          amaterasuTimer: 0,
          sasukeEMarkTimer: 0,
          stasisActive: false,
        };
        this.snapshotEnemyPool[i] = dst;
      }
      let eAnim: SnapshotAnimState = 'idle';
      let eProg = 0;
      if (en.aiState === 'ko') {
        eAnim = 'ko';
      } else if (en.aiState === 'attack' || en.aiState === 'windup') {
        eAnim = 'attack';
        eProg = clamp(1 - en.stateTimer / 0.45, 0, 1);
      } else if (en.hitFlashTimer > 0 && en.stunTimer > 0) {
        eAnim = 'hit';
      } else if (Math.hypot(en.vx, en.vy) > 4) {
        eAnim = 'running';
      }
      dst.id = en.id;
      dst.kind = en.kind;
      dst.x = en.x;
      dst.y = en.y;
      dst.vx = en.vx;
      dst.vy = en.vy;
      dst.radius = en.radius;
      dst.hp = en.hp;
      dst.maxHp = en.maxHp;
      dst.aimAngle = en.aimAngle;
      dst.walkDist = en.walkDist;
      dst.animState = eAnim;
      dst.attackProgress = eProg;
      dst.flashTimer = en.hitFlashTimer;
      dst.whiteFlash = en.whiteFlashTimer > 0;
      dst.koTimer = en.koTimer;
      dst.squashX = en.squashX;
      dst.squashY = en.squashY;
      dst.stunTimer = en.stunTimer;
      dst.rootTimer = en.rootTimer;
      dst.silenceTimer = en.silenceTimer;
      dst.amaterasuTimer = en.amaterasuTimer;
      dst.sasukeEMarkTimer = en.sasukeEMarkTimer;
      dst.stasisActive = en.aiState !== 'ko' && this.isUnitInKamuiStasis(en.x, en.y);
      dst.fadeAlpha = en.dummyType ? getTrainingDummyFadeAlpha(en) : 1;
      dst.archetype = en.archetype;
      dst.rogueliteState = en.rogueliteState;
      dst.attackPhase = en.attackPhase;
      dst.isElite = en.isElite;
      dst.telegraphRadius = en.telegraphRadius;
      dst.telegraphProgress = en.telegraphProgress;
      dst.telegraphX = en.telegraphX;
      dst.telegraphY = en.telegraphY;
      dst.bossPhase = en.bossPhase;
      this.snapshotEnemiesOut.push(dst);
    }

    // Projectiles (reused pool)
    this.snapshotProjsOut.length = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      let dst = this.snapshotProjPool[i];
      if (!dst) {
        dst = {
          id: 0,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          radius: 6,
          fromPlayer: true,
          color: '#ffffff',
          coreColor: '#ffffff',
          elapsed: 0,
          life: 0,
          maxLife: 1,
          isApocMissile: false,
          isPandaBasic: false,
          isZoroBasic: false,
          hasTrueDmgMissingPct: false,
          zoroSkin: undefined,
          tankId: undefined,
          bulletUrl: undefined,
          bulletCols: undefined,
          bulletFrameWidth: undefined,
          bulletFrameHeight: undefined,
          bulletFps: undefined,
          bulletRenderWidth: undefined,
          bulletRenderHeight: undefined,
          isSpherical: false,
        };
        this.snapshotProjPool[i] = dst;
      }
      dst.id = pr.id;
      dst.x = pr.x;
      dst.y = pr.y;
      dst.vx = pr.vx;
      dst.vy = pr.vy;
      dst.radius = pr.radius;
      dst.fromPlayer = pr.fromPlayer;
      dst.color = pr.color;
      dst.coreColor = pr.coreColor;
      dst.elapsed = pr.elapsed;
      dst.life = pr.life;
      dst.maxLife = pr.maxLife;
      dst.isApocMissile = Boolean(pr.isApocMissile);
      dst.isPandaBasic = Boolean(pr.isPandaBasic);
      dst.isZoroBasic = Boolean(pr.isZoroBasic);
      dst.hasTrueDmgMissingPct = Boolean(pr.trueDmgMissingPct && pr.trueDmgMissingPct > 0);
      dst.zoroSkin = pr.zoroSkin;
      dst.tankId = pr.tankId;
      dst.bulletUrl = pr.bulletUrl;
      dst.bulletCols = pr.bulletCols;
      dst.bulletFrameWidth = pr.bulletFrameWidth;
      dst.bulletFrameHeight = pr.bulletFrameHeight;
      dst.bulletFps = pr.bulletFps;
      dst.bulletRenderWidth = pr.bulletRenderWidth;
      dst.bulletRenderHeight = pr.bulletRenderHeight;
      dst.isSpherical = Boolean(pr.isSpherical);
      dst.isThachSpaceArrow = Boolean(pr.isThachSpaceArrow);
      dst.isThachQArrow = Boolean(pr.isThachQArrow);
      this.snapshotProjsOut.push(dst);
    }

    // Slashes (reused pool)
    this.snapshotSlashesOut.length = 0;
    for (let i = 0; i < this.slashes.length; i++) {
      const sl = this.slashes[i];
      let dst = this.snapshotSlashPool[i];
      if (!dst) {
        dst = {
          x: 0,
          y: 0,
          angle: 0,
          arc: 0,
          radius: 0,
          comboStep: 0,
          life: 0,
          maxLife: 1,
          swordLevel: 1,
          color: undefined,
        };
        this.snapshotSlashPool[i] = dst;
      }
      dst.x = sl.x;
      dst.y = sl.y;
      dst.angle = sl.angle;
      dst.arc = sl.arc;
      dst.radius = sl.radius;
      dst.comboStep = sl.comboStep;
      dst.life = sl.life;
      dst.maxLife = sl.maxLife;
      dst.swordLevel = sl.swordLevel;
      dst.color = sl.color;
      this.snapshotSlashesOut.push(dst);
    }

    // AfterImages (reused pool)
    this.snapshotAftersOut.length = 0;
    for (let i = 0; i < this.afterImages.length; i++) {
      const af = this.afterImages[i];
      let dst = this.snapshotAfterPool[i];
      if (!dst) {
        dst = { x: 0, y: 0, facingAngle: 0, alpha: 0, tint: '#3bf0e4', heroId: undefined, zoroSkin: undefined };
        this.snapshotAfterPool[i] = dst;
      }
      dst.x = af.x;
      dst.y = af.y;
      dst.facingAngle = af.facingAngle;
      dst.alpha = af.alpha;
      dst.tint = af.tint;
      dst.heroId = af.heroId;
      dst.zoroSkin = af.zoroSkin;
      this.snapshotAftersOut.push(dst);
    }

    // SpriteEffects (reused pool)
    this.snapshotSfxsOut.length = 0;
    for (let i = 0; i < this.spriteEffects.length; i++) {
      const fx = this.spriteEffects[i];
      let dst = this.snapshotSfxPool[i];
      if (!dst) {
        dst = {
          id: 0,
          anim: '',
          tankId: undefined,
          x: 0,
          y: 0,
          angle: 0,
          scale: 1,
          elapsed: 0,
          loop: false,
          isSpherical: false,
          flipY: false,
          tiltRad: undefined,
        };
        this.snapshotSfxPool[i] = dst;
      }
      dst.id = fx.id;
      dst.anim = fx.anim;
      dst.tankId = fx.tankId;
      dst.x = fx.x;
      dst.y = fx.y;
      dst.angle = fx.angle;
      dst.scale = fx.scale;
      dst.elapsed = fx.elapsed;
      dst.loop = Boolean(fx.loop);
      dst.isSpherical = Boolean(fx.isSpherical);
      dst.flipY = Boolean(fx.flipY);
      dst.tiltRad = fx.tiltRad;
      dst.elevationMeters = fx.elevationMeters;
      this.snapshotSfxsOut.push(dst);
    }

    // Zones (reused pool)
    this.snapshotZonesOut.length = 0;
    for (let i = 0; i < this.zones.length; i++) {
      const zn = this.zones[i];
      let dst = this.snapshotZonePool[i];
      if (!dst) {
        dst = {
          id: 0,
          kind: 'thorField',
          owner: 'player',
          x: 0,
          y: 0,
          radius: 0,
          delay: 0,
          life: 0,
          maxLife: 1,
          detonated: false,
        };
        this.snapshotZonePool[i] = dst;
      }
      dst.id = zn.id;
      dst.kind = zn.kind;
      dst.owner = zn.owner;
      dst.x = zn.x;
      dst.y = zn.y;
      dst.facingAngle = zn.facingAngle;
      dst.radius = zn.radius;
      dst.delay = zn.delay;
      dst.life = zn.life;
      dst.maxLife = zn.maxLife;
      dst.detonated = zn.detonated;
      this.snapshotZonesOut.push(dst);
    }

    // Chests (reused pool)
    this.snapshotChestsOut.length = 0;
    for (let i = 0; i < this.chests.length; i++) {
      const ch = this.chests[i];
      let dst = this.snapshotChestPool[i];
      if (!dst) {
        dst = { id: '', x: 0, y: 0, opened: false, openAnim: 0, reward: 'heal' };
        this.snapshotChestPool[i] = dst;
      }
      dst.id = ch.id;
      dst.x = ch.x;
      dst.y = ch.y;
      dst.opened = ch.opened;
      dst.openAnim = ch.openAnim;
      dst.reward = ch.reward;
      this.snapshotChestsOut.push(dst);
    }

    // Active Particles (reused pool)
    this.snapshotParticlesOut.length = 0;
    let pOutIdx = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      let dst = this.snapshotParticlePool[pOutIdx];
      if (!dst) {
        dst = {
          x: 0,
          y: 0,
          size: 2,
          color: '#ffffff',
          alpha: 1,
          life: 0,
          maxLife: 1,
          glow: true,
        };
        this.snapshotParticlePool[pOutIdx] = dst;
      }
      dst.x = pt.x;
      dst.y = pt.y;
      dst.size = pt.size;
      dst.color = pt.color;
      dst.alpha = pt.alpha;
      dst.life = pt.life;
      dst.maxLife = pt.maxLife;
      dst.glow = pt.glow;
      this.snapshotParticlesOut.push(dst);
      pOutIdx++;
    }

    // FloatingTexts (reused pool)
    this.snapshotFloatsOut.length = 0;
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      let dst = this.snapshotFloatPool[i];
      if (!dst) {
        dst = { x: 0, y: 0, text: '', color: '#ffffff', scale: 1, life: 0, maxLife: 1 };
        this.snapshotFloatPool[i] = dst;
      }
      dst.x = ft.x;
      dst.y = ft.y;
      dst.text = ft.text;
      dst.color = ft.color;
      dst.scale = ft.scale;
      dst.life = ft.life;
      dst.maxLife = ft.maxLife;
      this.snapshotFloatsOut.push(dst);
    }

    // AtlasFX 3D quad pool (zero-GC)
    this.snapshotAtlasFxOut.length = 0;
    const atlasCount = Math.min(this.atlasFx.length, ATLAS_FX_MAX_QUADS);
    for (let i = 0; i < atlasCount; i++) {
      const fx = this.atlasFx[i];
      let dst = this.snapshotAtlasFxPool[i];
      if (!dst) {
        dst = {
          id: 0,
          owner: 'player',
          atlas: '',
          frames: undefined,
          fps: 24,
          scaleW: 1,
          scaleH: 1,
          offsetForward: 0,
          offsetRight: 0,
          offsetUp: 0,
          orient: 'billboard',
          attachedMode: 'billboard',
          tint: '#ffffff',
          blend: 'additive',
          loop: false,
          elapsed: 0,
          duration: 0.3,
          opacityStart: 1,
          opacityPeak: 1,
          opacityEnd: 0,
          fadeInRatio: 0,
          fadeOutRatio: 0.25,
          scaleStart: 1,
          scaleEnd: 1,
          flipX: false,
          flipY: false,
          tiltRad: 0,
          angleOffsetRad: 0,
          spinSpeed: 0,
          renderOrder: 9,
          x: 0,
          y: 0,
          angle: 0,
          attachToActor: false,
        };
        this.snapshotAtlasFxPool[i] = dst;
      }
      const l = fx.layer;
      const scaleW = Array.isArray(l.scale) ? l.scale[0] : l.scale;
      const scaleH = Array.isArray(l.scale) ? l.scale[1] : l.scale;
      const op = normalizeOpacityCurve(l.opacity);
      dst.id = fx.id;
      dst.owner = fx.owner;
      dst.atlas = l.atlas;
      dst.frames = l.frames;
      dst.fps = l.fps;
      dst.scaleW = scaleW;
      dst.scaleH = scaleH;
      dst.offsetForward = l.offset?.forward ?? 0;
      dst.offsetRight = l.offset?.right ?? 0;
      dst.offsetUp = l.offset?.up ?? 0;
      dst.orient = l.orient;
      dst.attachedMode = l.attachedMode ?? 'billboard';
      dst.tint = l.tint ?? '#ffffff';
      dst.blend = l.blend;
      dst.loop = Boolean(l.loop);
      dst.elapsed = fx.elapsed;
      dst.duration = fx.duration;
      dst.opacityStart = op.start;
      dst.opacityPeak = op.peak;
      dst.opacityEnd = op.end;
      dst.fadeInRatio = op.fadeInRatio;
      dst.fadeOutRatio = op.fadeOutRatio;
      dst.scaleStart = l.scaleOverTime?.start ?? 1;
      dst.scaleEnd = l.scaleOverTime?.end ?? 1;
      dst.flipX = Boolean(l.flipX);
      dst.flipY = Boolean(l.flipY);
      dst.tiltRad = l.tiltRad ?? 0;
      dst.angleOffsetRad = l.angleOffsetRad ?? 0;
      dst.spinSpeed = l.spinSpeed ?? 0;
      dst.renderOrder = l.renderOrder === 'behindActor' ? 3 : 9;
      dst.x = fx.x;
      dst.y = fx.y;
      dst.angle = fx.angle;
      dst.attachToActor = fx.attachToActor;
      this.snapshotAtlasFxOut.push(dst);
    }

    // Luffy Gear 5 Craters (reused pool)
    this.snapshotGear5CratersOut.length = 0;
    for (let i = 0; i < this.luffyGear5Craters.length; i++) {
      const cr = this.luffyGear5Craters[i];
      let dst = this.snapshotGear5CraterPool[i];
      if (!dst) {
        dst = {
          id: 0,
          x: 0,
          y: 0,
          radius: LUFFY_GEAR5_IMPACT_RADIUS,
          elapsed: 0,
          duration: LUFFY_GEAR5_CRATER_DURATION,
        };
        this.snapshotGear5CraterPool[i] = dst;
      }
      dst.id = cr.id;
      dst.x = cr.x;
      dst.y = cr.y;
      dst.radius = cr.radius;
      dst.elapsed = cr.elapsed;
      dst.duration = cr.duration;
      this.snapshotGear5CratersOut.push(dst);
    }

    if (this.isBrowser) {
      const g5Phase = this.snapshotPlayerObj.luffyGear5Active ? this.snapshotPlayerObj.luffyGear5Phase : '';
      this.setBodyDataset('luffyGear5', g5Phase);
      this.setBodyDataset('luffyGear5Craters', String(this.snapshotGear5CratersOut.length));
    }

    snap.telegraphs = EMPTY_TELEGRAPHS_SNAPSHOT;
    this.stageObjectsOut.length = 0;
    snap.compassTarget = null;
    snap.hubState = undefined;

    return snap;
  }

  public getEngineSummary() {
    const player = this.player;
    const bot = this.bot;
    const sfxObj = this.sfx instanceof SoundFX ? this.sfx : null;
    const outcome: 'win' | 'lose' | 'draw' | null =
      this.phase === 'victory' ? 'win' : this.phase === 'gameover' ? 'lose' : null;
    const round2 = (v: number | undefined): number =>
      Number.isFinite(v) ? Math.round((v as number) * 100) / 100 : 0;
    const dummyCount = this.enemies.filter((e) => e.isDummy).length;
    return {
      heroId: player?.heroId ?? this.selectedHero,
      botHeroId: this.selectedBotHero,
      mode: this.mode,
      skin: player?.zoroSkin ?? this.selectedSkin,
      hp: round2(player?.hp),
      maxHp: round2(player?.maxHp),
      mana: round2(player?.mana),
      maxMana: round2(player?.maxMana),
      level: player?.level ?? 1,
      xp: round2(player?.xp),
      qCd: round2(player?.qCd),
      eCd: round2(player?.eCd),
      rCd: round2(player?.rCd),
      healCd: round2(player?.healCd),
      flashCd: round2(player?.flashCd),
      hitstopTimer: round2(this.hitstopTimer),
      defeatDelayTimer: round2(this.defeatDelayTimer),
      enemyCount: this.enemies.length,
      dummyCount,
      projectileCount: this.projectiles.length,
      zoneCount: this.zones.length,
      floatingTextCount: this.floatingTexts.length,
      botHp: bot ? round2(bot.hp) : null,
      botX: bot ? round2(bot.x) : null,
      botY: bot ? round2(bot.y) : null,
      isMuted: this.sfx.isMuted(),
      activeVoicesCount: sfxObj ? sfxObj.getActiveVoiceCount() : 0,
      decodedAudioCount: sfxObj ? sfxObj.getDecodeStats().decodedCount : 0,
      kills: this.kills,
      elapsedSeconds: Math.max(0, Math.floor(Number.isFinite(this.elapsedRunSeconds) ? this.elapsedRunSeconds : 0)),
      phase: this.phase,
      outcome,
      seed: this.initialSeed,
    };
  }

  public setDeterministicSeed(seed: number): void {
    const normalized = Math.abs(Math.floor(Number.isFinite(seed) ? seed : 123456789)) >>> 0;
    this.initialSeed = normalized;
    this.rng = createRng(normalized);
  }

  public forceMatchEndForTest(outcome: 'win' | 'lose' | 'draw'): void {
    this.clearInputs();
    this.defeatDelayTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.sfx.stopAllVoices();
    if (outcome === 'win') {
      this.phase = 'victory';
      this.syncBodyState('victory');
    } else if (outcome === 'lose') {
      this.phase = 'gameover';
      this.syncBodyState('gameover');
    } else {
      this.phase = 'gameover';
      this.syncBodyState('gameover');
    }
    this.emitHud(true);
  }
}

export function createHeadlessEngine(options: HeadlessEngineOptions = {}): GameEngine {
  const engine = new GameEngine(
    null,
    {
      onHudChange: options.onHudChange ?? (() => {}),
    },
    {
      seed: options.seed ?? 123456789,
      vfxSeed: options.vfxSeed,
      adapter: {
        canvas: null,
        isBrowser: false,
        audio: createNoopAudioSink(),
        input: options.input ?? new ScriptedInputSource([]),
      },
    }
  );
  const mode = options.mode ?? 'training';
  const hero = options.hero ?? 'zoro';
  const botHero = options.botHero ?? 'apocalypse';
  engine.setHeroSelection(hero, options.zoroSkin, mode, botHero);
  if (options.autoStart !== false) {
    engine.startNewGame(hero, options.zoroSkin, mode, botHero);
  }
  return engine;
}
