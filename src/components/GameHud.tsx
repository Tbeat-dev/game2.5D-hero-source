import {
  Compass,
  Droplets,
  FlaskConical,
  Leaf,
  Lock,
  Pickaxe,
  Skull,
  Sparkles,
  Store,
  Trees,
  Wheat,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import type { MinimapState } from '../game/engine';
import { formatKeyCodeLabel, type KeyBindings } from '../game/keybindings';
import { getRpgEffectiveSkillCost } from '../game/rules';
import { getAdaptedHeroSkills } from '../game/skillAdapter';
import { SMART_CAST_THRESHOLD_MS, type SkillSlot } from '../game/skillTargeting';
import type { GameMode, HeroId, HUDState, VillageNpcId } from '../game/types';
import { getHeroSpec } from '../catalog/tanks/registry';
import { AnimePassiveCard } from './AnimePassiveCard';
import { GameMinimap } from './GameMinimap';
import { GoldScoreboard } from './GoldScoreboard';
import { HeroPortrait } from './HeroPortrait';
import { NavigationBar } from './NavigationBar';
import type { MobileControlsMode } from './SettingsModal';
import { VirtualJoystick } from './VirtualJoystick';

const JOYSTICK_MAX_RADIUS_PX = 52;
const JOYSTICK_DRAG_MOVE_THRESHOLD_PX = 10;

const SQUAD_QUICK_SWITCH_HEROES: readonly HeroId[] = ['apocalypse', 'naruto', 'zoro', 'thor'];

interface SkillDragState {
  slot: SkillSlot;
  pointerId: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  startedAt: number;
  inCancel: boolean;
  moved: boolean;
}

interface GameHudProps {
  hud: HUDState;
  keyBindings: KeyBindings;
  hpFillRef: RefObject<HTMLDivElement | null>;
  hpGhostRef: RefObject<HTMLDivElement | null>;
  manaFillRef: RefObject<HTMLDivElement | null>;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onSkillAimStart: (slot: SkillSlot) => boolean;
  onSkillAimMove: (slot: SkillSlot, normX: number, normY: number, isCanceled: boolean) => void;
  onSkillAimRelease: (slot: SkillSlot, smartCast: boolean) => void;
  onSkillAimCancel: () => void;
  onBasicAttackHoldChange: (held: boolean) => void;
  onMoveJoystickChange: (x: number, y: number) => void;
  onTriggerHeal: () => void;
  onTriggerFlash: () => void;
  onTriggerDodge?: () => void;
  onSwitchHero: (heroId: HeroId) => void;
  onOpenHeroSelect: () => void;
  onSwitchMode: (mode: GameMode) => void;
  onPinQuest?: (id: string | null) => void;
  onActivateOverdrive?: () => void;
  onOpenNpcModal?: (id: VillageNpcId | null) => void;
  onInteractHub?: () => void;
  onEnterExpeditionGate?: () => void;
  onUsePotion?: () => void;
  onOpenZoneMap?: () => void;
  onOpenStageShop?: () => void;
  onConfirmBloodPact?: () => void;
  onCancelBloodPact?: () => void;
  mobileControlsMode?: MobileControlsMode;
  getMinimapState: () => MinimapState;
  getFps?: () => number;
}

const SKILL_ARC_LAYOUT: Record<SkillSlot, { stylePos: { left?: number; right?: number; bottom: number }; sizeClass: string; isUlt: boolean }> = {
  q: { stylePos: { left: 26, bottom: 14 }, sizeClass: 'w-[60px] h-[60px]', isUlt: false },
  e: { stylePos: { left: 54, bottom: 96 }, sizeClass: 'w-[60px] h-[60px]', isUlt: false },
  r: { stylePos: { right: 20, bottom: 142 }, sizeClass: 'w-[68px] h-[68px]', isUlt: true },
};

export function GameHud({
  hud,
  keyBindings,
  onToggleMute,
  onTogglePause,
  onRestart,
  onOpenSettings,
  onSkillAimStart,
  onSkillAimMove,
  onSkillAimRelease,
  onSkillAimCancel,
  onBasicAttackHoldChange,
  onMoveJoystickChange,
  onTriggerHeal,
  onTriggerFlash,
  onTriggerDodge,
  onSwitchHero,
  onOpenHeroSelect,
  onSwitchMode,
  onPinQuest,
  onActivateOverdrive,
  onOpenNpcModal,
  onInteractHub,
  onEnterExpeditionGate,
  onUsePotion,
  onOpenZoneMap,
  onOpenStageShop,
  onConfirmBloodPact,
  onCancelBloodPact,
  mobileControlsMode = 'auto',
  getMinimapState,
  getFps,
}: GameHudProps) {
  const [skillDrag, setSkillDrag] = useState<SkillDragState | null>(null);
  const [basicAttackHeld, setBasicAttackHeld] = useState(false);
  const [zoneToast, setZoneToast] = useState<string | null>(null);
  const lastZoneVerRef = useRef<number | null>(null);
  const fpsBadgeRef = useRef<HTMLSpanElement | null>(null);
  const getFpsRef = useRef(getFps);
  getFpsRef.current = getFps;

  const zoneVersion = hud.stageHud?.currentZone?.version;
  const zoneLabel = hud.stageHud?.currentZone?.label;
  useEffect(() => {
    if (zoneVersion === undefined || !zoneLabel) return;
    if (lastZoneVerRef.current === null) {
      lastZoneVerRef.current = zoneVersion;
      return;
    }
    if (zoneVersion !== lastZoneVerRef.current) {
      lastZoneVerRef.current = zoneVersion;
      setZoneToast(zoneLabel);
      const t = window.setTimeout(() => setZoneToast(null), 2000);
      return () => window.clearTimeout(t);
    }
  }, [zoneVersion, zoneLabel]);
  const skillDragRef = useRef<SkillDragState | null>(null);
  const basicAttackPointerIdRef = useRef<number | null>(null);
  const cancelZoneRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateFps = () => {
      const el = fpsBadgeRef.current;
      const reader = getFpsRef.current;
      if (!el || !reader) return;
      const fps = reader();
      const text = fps > 0 ? `${fps}` : '--';
      if (el.textContent !== text) {
        el.textContent = text;
        el.className =
          fps >= 50
            ? 'font-mono text-[11px] font-bold tabular-nums text-[#34D399]'
            : fps >= 30
              ? 'font-mono text-[11px] font-bold tabular-nums text-[#FBBF24]'
              : fps > 0
                ? 'font-mono text-[11px] font-bold tabular-nums text-[#F87171]'
                : 'font-mono text-[11px] font-bold tabular-nums text-[#94A3B8]';
      }
    };
    updateFps();
    const id = window.setInterval(updateFps, 350);
    return () => window.clearInterval(id);
  }, []);

  const onSkillAimCancelRef = useRef(onSkillAimCancel);
  onSkillAimCancelRef.current = onSkillAimCancel;
  const onBasicAttackHoldChangeRef = useRef(onBasicAttackHoldChange);
  onBasicAttackHoldChangeRef.current = onBasicAttackHoldChange;

  useEffect(() => {
    const cancelAllActiveInputs = () => {
      if (skillDragRef.current) {
        skillDragRef.current = null;
        setSkillDrag(null);
      }
      onSkillAimCancelRef.current();
      if (basicAttackPointerIdRef.current !== null) {
        basicAttackPointerIdRef.current = null;
        setBasicAttackHeld(false);
        onBasicAttackHoldChangeRef.current(false);
      }
    };
    const handleVisibility = () => {
      if (document.hidden) cancelAllActiveInputs();
    };
    window.addEventListener('blur', cancelAllActiveInputs);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', cancelAllActiveInputs);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (hud.phase !== 'playing') {
      if (skillDragRef.current) {
        skillDragRef.current = null;
        setSkillDrag(null);
      }
      if (basicAttackPointerIdRef.current !== null) {
        basicAttackPointerIdRef.current = null;
        setBasicAttackHeld(false);
        onBasicAttackHoldChangeRef.current(false);
      }
    }
  }, [hud.phase]);

  const isPointInCancelZone = (clientX: number, clientY: number): boolean => {
    const el = cancelZoneRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const pad = 18;
    return (
      clientX >= rect.left - pad &&
      clientX <= rect.right + pad &&
      clientY >= rect.top - pad &&
      clientY <= rect.bottom + pad
    );
  };

  const handleSkillPointerDown = (
    slot: SkillSlot,
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const started = onSkillAimStart(slot);
    if (!started) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }
    const next: SkillDragState = {
      slot,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      startedAt: performance.now(),
      inCancel: false,
      moved: false,
    };
    skillDragRef.current = next;
    setSkillDrag(next);
  };

  const handleSkillPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = skillDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    const rawDx = e.clientX - drag.startX;
    const rawDy = e.clientY - drag.startY;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(JOYSTICK_MAX_RADIUS_PX, dist);
    const ratio = dist > 0.001 ? clampedDist / dist : 0;
    const clampedDx = rawDx * ratio;
    const clampedDy = rawDy * ratio;
    const normX = clampedDx / JOYSTICK_MAX_RADIUS_PX;
    const normY = clampedDy / JOYSTICK_MAX_RADIUS_PX;
    const inCancel = isPointInCancelZone(e.clientX, e.clientY);
    const moved = drag.moved || dist >= JOYSTICK_DRAG_MOVE_THRESHOLD_PX;

    const next: SkillDragState = {
      ...drag,
      dx: clampedDx,
      dy: clampedDy,
      inCancel,
      moved,
    };
    skillDragRef.current = next;
    setSkillDrag(next);
    onSkillAimMove(drag.slot, normX, normY, inCancel);
  };

  const handleSkillPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = skillDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
    const inCancel = isPointInCancelZone(e.clientX, e.clientY) || drag.inCancel;
    const elapsedMs = performance.now() - drag.startedAt;
    const smartCast = elapsedMs < SMART_CAST_THRESHOLD_MS && !drag.moved;

    skillDragRef.current = null;
    setSkillDrag(null);
    if (inCancel) {
      onSkillAimCancel();
    } else {
      onSkillAimRelease(drag.slot, smartCast);
    }
  };

  const handleSkillPointerCancel = (e?: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = skillDragRef.current;
    if (!drag) return;
    if (e && drag.pointerId !== e.pointerId) return;
    skillDragRef.current = null;
    setSkillDrag(null);
    onSkillAimCancel();
  };

  const handleBasicPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }
    basicAttackPointerIdRef.current = e.pointerId;
    setBasicAttackHeld(true);
    onBasicAttackHoldChange(true);
  };

  const handleBasicPointerRelease = (e?: ReactPointerEvent<HTMLButtonElement>) => {
    if (basicAttackPointerIdRef.current === null) return;
    if (e && basicAttackPointerIdRef.current !== e.pointerId) return;
    if (e) {
      e.preventDefault();
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release failures
      }
    }
    basicAttackPointerIdRef.current = null;
    setBasicAttackHeld(false);
    onBasicAttackHoldChange(false);
  };

  const lowHp = hud.hp > 0 && hud.hp <= Math.round(hud.maxHp * 0.28);
  const isHub = false;
  const isRogueliteRun = false;
  const isHistory = false;
  const spec = getHeroSpec(hud.heroId);
  const adaptedHero = getAdaptedHeroSkills(hud.heroId, hud.zoroSkin);
  const hpRatio = hud.maxHp > 0 ? Math.max(0, Math.min(1, hud.hp / hud.maxHp)) : 0;
  const botSpec = hud.bot ? getHeroSpec(hud.bot.heroId) : null;
  const passiveBasicMode: 'zoroReflect' | 'sasukeCounter' | null =
    hud.heroId === 'zoro' && hud.reflectCharges > 0
      ? 'zoroReflect'
      : hud.heroId === 'sasuke' && hud.sasukeCounterReady
        ? 'sasukeCounter'
        : null;
  const copiedKakashiSkill =
    hud.heroId === 'kakashi' && hud.kakashiBorrowedHeroId
      ? getHeroSpec(hud.kakashiBorrowedHeroId).skills.e
      : null;

  const rCost = getRpgEffectiveSkillCost(
    {
      heroId: hud.heroId,
      sasukeIndraReadyTimer: hud.sasukeIndraReady ? 1 : 0,
      sasukeCounterMarkTimer: hud.sasukeCounterReady ? 1 : 0,
      kakashiBorrowedHeroId: hud.kakashiBorrowedHeroId,
      kakashiKamuiActive: hud.kakashiKamuiActive,
    },
    'r'
  );
  const rReady = hud.rCd <= 0 && (hud.rMaxCharges <= 1 || hud.rCharges > 0) && hud.mana >= rCost;

  const healSweepDeg =
    hud.healCd > 0 && hud.healMaxCd > 0 ? Math.min(360, (hud.healCd / hud.healMaxCd) * 360) : 0;
  const flashSweepDeg =
    hud.flashCd > 0 && hud.flashMaxCd > 0 ? Math.min(360, (hud.flashCd / hud.flashMaxCd) * 360) : 0;
  const dodgeCd = hud.dodgeCd ?? 0;
  const dodgeMaxCd = hud.dodgeMaxCd ?? 2.2;
  const dodgeSweepDeg =
    dodgeCd > 0 && dodgeMaxCd > 0 ? Math.min(360, (dodgeCd / dodgeMaxCd) * 360) : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {lowHp && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px rgba(248, 113, 113, 0.38)',
          }}
        />
      )}

      {/* TOP ROW: Minimap + Quest (Left) | Match Score & Timer (Center) | Controls + Cancel Zone (Right) */}
      <div className="absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-20 flex items-start justify-between gap-1.5 sm:gap-2">
        {/* TOP-LEFT: Live Tactical Minimap */}
        <div className="flex flex-col gap-1 sm:gap-1.5 pointer-events-auto shrink-0" data-hud-control="true">
          {!isHistory && (
            <GameMinimap
              getMinimapState={getMinimapState}
              isPvp={hud.mode === 'pvp'}
              compact
              inHub={Boolean(hud.hubHud?.inHub)}
              onOpenZoneMap={onOpenZoneMap}
            />
          )}
        </div>

        {/* TOP-CENTER: Match Scoreboard (Training/PvP only) OR Citadel Hub Pill OR Unified Roguelite Header */}
        <div className="flex flex-col items-center gap-1 min-w-0">
          <GoldScoreboard
            mode={hud.mode}
            kills={hud.kills}
            enemiesRemaining={hud.enemiesRemaining}
            elapsedSeconds={hud.elapsedSeconds}
            chestsOpened={hud.chestsOpened}
            totalChests={hud.totalChests}
            wave={hud.wave}
            maxWaves={hud.maxWaves}
            swordLevel={hud.swordLevel}
            botName={botSpec?.name}
          />

          {isHub && (
            <div
              data-testid="hub-top-pill"
              data-hud-control="true"
              className="fixed top-[92px] left-2 right-2 mx-auto max-w-[374px] sm:static sm:mt-0 sm:max-w-[540px] pointer-events-auto flex flex-col items-center gap-1 rounded-2xl border border-[#38e8ff]/45 bg-[#07142b]/90 px-2.5 py-1.5 text-[10px] sm:text-xs font-bold text-[#e2e8f0] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              {/* Row 1: District Name + Road Buff + Gold + Optional Rune DMG */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 min-w-0">
                <span className="font-extrabold tracking-wide text-[#fef08a] truncate max-w-[180px] sm:max-w-none">
                  {hud.hubHud?.currentDistrictName || 'Làng Đền Khởi Nguyên'}
                </span>
                {hud.hubHud?.onRoadBuff && (
                  <span
                    data-testid="hub-road-buff-chip"
                    title="Tốc độ di chuyển +25% trên đường làng"
                    className="inline-flex items-center rounded-full border border-emerald-400/60 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-extrabold text-emerald-200 leading-none whitespace-nowrap"
                  >
                    +25%
                  </span>
                )}
                <span className="text-white/25" aria-hidden="true">|</span>
                <span
                  data-testid="hub-meta-gold-chip"
                  className="font-mono text-[#fde047] font-extrabold tabular-nums whitespace-nowrap"
                  title="Vàng Kho"
                >
                  {hud.hubHud?.metaGold ?? 0}V
                </span>
                {hud.hubHud && (hud.hubHud.bonusDmgPct > 0 || hud.hubHud.bonusFlatDmg > 0) && (
                  <span
                    data-testid="hud-rune-dmg-chip"
                    className="inline-flex items-center gap-0.5 rounded-full border border-[#fde047]/55 bg-[#1b1533]/90 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#7dd3fc] leading-none whitespace-nowrap"
                    title="Sát thương khởi đầu từ Trang bị & Rune"
                  >
                    <Sparkles className="w-2.5 h-2.5 text-[#fde047] shrink-0" aria-hidden="true" />
                    <span className="text-[#fde047]">+{hud.hubHud.bonusDmgPct}%</span>
                    <span className="hidden sm:inline">/ +{hud.hubHud.bonusFlatDmg} DMG</span>
                  </span>
                )}
              </div>

              {/* Row 2: Compact Village Materials Bar */}
              {hud.hubHud?.materials && (
                <div
                  data-testid="hub-material-bar"
                  className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono font-bold tabular-nums text-[#e2e8f0]"
                >
                  <span
                    className="inline-flex items-center gap-1 whitespace-nowrap"
                    title={`Lúa: ${hud.hubHud.materials.rice} (Hạt: ${hud.hubHud.seeds?.rice ?? 0})`}
                  >
                    <Wheat className="w-3 h-3 text-[#fde047]" aria-hidden="true" />
                    <span className="text-[#fde047]">{hud.hubHud.materials.rice}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1 whitespace-nowrap"
                    title={`Thảo dược: ${hud.hubHud.materials.herb} (Hạt: ${hud.hubHud.seeds?.herb ?? 0})`}
                  >
                    <Leaf className="w-3 h-3 text-[#4ade80]" aria-hidden="true" />
                    <span className="text-[#4ade80]">{hud.hubHud.materials.herb}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1 whitespace-nowrap"
                    title={`Gỗ: ${hud.hubHud.materials.wood}`}
                  >
                    <Trees className="w-3 h-3 text-[#fbbf24]" aria-hidden="true" />
                    <span className="text-[#fbbf24]">{hud.hubHud.materials.wood}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1 whitespace-nowrap"
                    title={`Quặng Sắt: ${hud.hubHud.materials.ore}`}
                  >
                    <Pickaxe className="w-3 h-3 text-[#93c5fd]" aria-hidden="true" />
                    <span className="text-[#93c5fd]">{hud.hubHud.materials.ore}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1 whitespace-nowrap"
                    title={`Nhựa Linh: ${hud.hubHud.materials.resin}`}
                  >
                    <Droplets className="w-3 h-3 text-[#c084fc]" aria-hidden="true" />
                    <span className="text-[#c084fc]">{hud.hubHud.materials.resin}</span>
                  </span>
                  {hud.hubHud.mealBuffActive && (
                    <span
                      className="rounded px-1.5 py-0.5 text-[9px] font-sans font-extrabold bg-[#fde047]/15 text-[#fde047] border border-[#fde047]/45 leading-none"
                      title="Cơm Nắm Linh Lực: +10% Máu Tối Đa cho chuyến đi hầm ngục tiếp theo"
                    >
                      +10% HP
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {isRogueliteRun && (hud.stageHud || hud.roguelite || hud.bossHud) && (
            <div className="fixed top-[98px] left-2 right-2 mx-auto max-w-[372px] sm:static sm:mt-0 sm:w-[430px] sm:max-w-[460px] flex flex-col items-stretch gap-1 pointer-events-none">
              <div
                data-testid="roguelite-stage-hud"
                data-hud-control="true"
                className="pointer-events-auto w-full rounded-xl bg-[#07142b]/90 border border-[#38e8ff]/40 px-2.5 py-1.5 text-[11px] text-[#e2e8f0] shadow-[0_10px_28px_rgba(0,0,0,0.48)] backdrop-blur-sm"
              >
                {/* Row 1: Unified Màn | Wave/Remaining | Lv | Vàng */}
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0 tabular-nums">
                  <div className="flex items-center gap-1.5 shrink-0">
                    {hud.stageHud && (
                      <>
                        <span
                          data-testid="roguelite-stage-label"
                          className="font-extrabold text-[#f8fafc] whitespace-nowrap"
                        >
                          Màn {hud.stageHud.stage}/{hud.stageHud.totalStages}
                        </span>
                        <span
                          data-testid="roguelite-stage-type"
                          className={`px-1.5 py-0.5 rounded border font-bold text-[10px] leading-none whitespace-nowrap ${
                            hud.stageHud.stageType === 'boss'
                              ? 'bg-rose-500/25 border-rose-400/65 text-rose-200'
                              : hud.stageHud.stageType === 'combat'
                                ? 'bg-amber-500/25 border-amber-400/65 text-amber-200'
                                : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                          }`}
                        >
                          {hud.stageHud.stageType === 'boss'
                            ? 'Boss'
                            : hud.stageHud.stageType === 'combat'
                              ? 'Chiến đấu'
                              : 'Khám phá'}
                        </span>
                      </>
                    )}
                  </div>

                  {hud.roguelite && (
                    <div
                      data-testid="roguelite-hud-strip"
                      className="flex items-center gap-2 shrink-0 text-[11px]"
                    >
                      <span data-testid="roguelite-wave" className="font-bold text-[#fde68a] whitespace-nowrap">
                        W{hud.roguelite.wave}/{hud.roguelite.totalWaves}
                      </span>
                      {hud.roguelite.waveState === 'rest' ? (
                        <span data-testid="roguelite-rest-timer" className="font-bold text-[#34d399] whitespace-nowrap">
                          Nghỉ {Math.ceil(hud.roguelite.restTimer)}s
                        </span>
                      ) : hud.roguelite.waveState === 'boss_ready' ? (
                        <span data-testid="roguelite-boss-ready" className="font-bold text-[#fb7185] whitespace-nowrap">
                          Boss sẵn sàng
                        </span>
                      ) : hud.roguelite.waveState === 'boss_active' ? (
                        <span data-testid="roguelite-boss-active" className="font-bold text-[#fb7185] whitespace-nowrap">
                          Đấu Boss
                        </span>
                      ) : (
                        <span data-testid="roguelite-remaining" className="font-semibold text-[#fca5a5] whitespace-nowrap">
                          Còn {hud.roguelite.remainingEnemies} quái
                        </span>
                      )}
                      <span data-testid="roguelite-level" className="font-mono font-bold text-[#7dd3fc] whitespace-nowrap">
                        Lv.{hud.roguelite.level}
                      </span>
                      <span data-testid="roguelite-gold" className="font-mono font-extrabold text-[#fde047] whitespace-nowrap">
                        {hud.roguelite.gold}G
                      </span>
                    </div>
                  )}
                </div>

                {/* Row 2: EXP bar + Active Buff + Bright Rune Chip */}
                {(hud.roguelite || (hud.hubHud && (hud.hubHud.bonusDmgPct > 0 || hud.hubHud.bonusFlatDmg > 0))) && (
                  <div className="mt-1 flex items-center gap-2 min-w-0">
                    {hud.roguelite && (
                      <div
                        data-testid="roguelite-exp-bar"
                        className="relative flex-1 h-1.5 rounded-full bg-[#101c33] overflow-hidden border border-[#38bdf8]/35"
                      >
                        <div
                          className="h-full bg-gradient-to-r from-[#38bdf8] to-[#818cf8] transition-all duration-150"
                          style={{
                            width: `${
                              hud.roguelite.expToNext > 0
                                ? Math.min(
                                    100,
                                    Math.round((hud.roguelite.exp / hud.roguelite.expToNext) * 100)
                                  )
                                : 100
                            }%`,
                          }}
                        />
                      </div>
                    )}
                    {hud.roguelite?.activeBuff && (
                      <span
                        data-testid="roguelite-active-buff"
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold leading-none shrink-0 tabular-nums border ${
                          hud.roguelite.activeBuff.kind === 'damage'
                            ? 'bg-[#f97316]/20 border-[#f97316]/60 text-[#fdba74]'
                            : 'bg-[#e879f9]/20 border-[#e879f9]/60 text-[#f5d0fe]'
                        }`}
                      >
                        {hud.roguelite.activeBuff.label} {hud.roguelite.activeBuff.remaining.toFixed(0)}s
                      </span>
                    )}
                    {hud.hubHud && (hud.hubHud.bonusDmgPct > 0 || hud.hubHud.bonusFlatDmg > 0) && (
                      <span
                        data-testid="hud-rune-dmg-chip"
                        className="inline-flex items-center gap-1 rounded border border-[#fde047]/55 bg-[#1b1533]/90 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-[#7dd3fc] leading-none shrink-0 whitespace-nowrap"
                        title="Sát thương khởi đầu từ Trang bị & Rune"
                      >
                        <Sparkles className="w-2.5 h-2.5 text-[#fde047] shrink-0" aria-hidden="true" />
                        <span className="text-[#fde047]">+{hud.hubHud.bonusDmgPct}%</span>
                        <span>/ +{hud.hubHud.bonusFlatDmg}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Row 3: Combo / Overdrive (only when active) */}
                {hud.roguelite &&
                  ((hud.roguelite.combo ?? 0) >= 2 ||
                    (hud.roguelite.overdrive ?? 0) > 0 ||
                    hud.roguelite.overdriveActive) && (() => {
                    const combo = hud.roguelite.combo ?? 0;
                    const overdrive = Math.max(0, Math.min(100, hud.roguelite.overdrive ?? 0));
                    const odActive = Boolean(hud.roguelite.overdriveActive);
                    const odRem = hud.roguelite.overdriveRemaining ?? 0;
                    const comboCls =
                      combo >= 12
                        ? 'border-[#fde047]/80 bg-[#fde047]/15 text-[#fef08a]'
                        : combo >= 5
                          ? 'border-[#38e8ff]/65 bg-[#38e8ff]/15 text-[#a5f3fc]'
                          : 'border-[#7dd3fc]/40 bg-[#0f172a]/80 text-[#cbd5e1]';
                    return (
                      <div className="mt-1 flex items-center gap-2">
                        {combo >= 2 && (
                          <span
                            data-testid="roguelite-combo-badge"
                            className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-extrabold leading-none shrink-0 tabular-nums ${comboCls}`}
                          >
                            ×{combo}
                            {combo >= 12 ? ' · +20%' : combo >= 5 ? ' · +10%' : ''}
                          </span>
                        )}
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <span className="font-mono text-[10px] font-bold tracking-wider text-[#38e8ff] shrink-0">
                            {odActive ? `NỘ ${odRem.toFixed(1)}s` : 'NỘ'}
                          </span>
                          <div
                            data-testid="roguelite-overdrive-bar"
                            className={`relative flex-1 h-1.5 rounded-full bg-[#0c1424] overflow-hidden border ${
                              odActive
                                ? 'border-[#fde047]/85 shadow-[0_0_8px_rgba(253,224,71,0.45)]'
                                : overdrive >= 100
                                  ? 'border-[#fde047]/70'
                                  : 'border-[#38e8ff]/35'
                            }`}
                          >
                            <div
                              className={`h-full transition-all duration-100 ${
                                odActive
                                  ? 'bg-gradient-to-r from-[#fde047] via-[#38e8ff] to-[#fde047] animate-pulse'
                                  : overdrive >= 100
                                    ? 'bg-gradient-to-r from-[#38e8ff] to-[#fde047]'
                                    : 'bg-gradient-to-r from-[#0ea5e9] to-[#38e8ff]'
                              }`}
                              style={{ width: `${overdrive}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] font-bold text-[#94a3b8] tabular-nums shrink-0">
                            {overdrive}%
                          </span>
                        </div>
                      </div>
                    );
                  })()}
              </div>
              {hud.bossHud && (() => {
                const boss = hud.bossHud;
                const bossPct = boss.maxHp > 0 ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) : 0;
                const phaseTone =
                  boss.phase === 3
                    ? {
                        border: 'border-rose-500/80 shadow-[0_0_22px_rgba(244,63,94,0.35)]',
                        badge: 'bg-rose-500/25 border-rose-400/70 text-rose-200',
                        fill: 'from-rose-600 via-red-500 to-amber-400',
                        name: 'text-rose-100',
                      }
                    : boss.phase === 2
                      ? {
                          border: 'border-orange-400/75 shadow-[0_0_18px_rgba(249,115,22,0.28)]',
                          badge: 'bg-orange-500/25 border-orange-400/70 text-orange-200',
                          fill: 'from-orange-500 via-amber-500 to-yellow-300',
                          name: 'text-orange-100',
                        }
                      : {
                          border: 'border-amber-400/70 shadow-[0_0_16px_rgba(251,191,36,0.22)]',
                          badge: 'bg-amber-500/20 border-amber-400/60 text-amber-200',
                          fill: 'from-amber-500 via-yellow-400 to-amber-200',
                          name: 'text-amber-100',
                        };
                return (
                  <div
                    data-testid="boss-hp-bar"
                    data-boss-phase={boss.phase}
                    data-hud-control="true"
                    className={`pointer-events-none w-full rounded-md bg-[#0a0f1a]/92 border px-2.5 py-1.5 backdrop-blur-xs ${phaseTone.border}`}
                  >
                <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] leading-none">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      data-testid="boss-hp-name"
                      className={`font-bold tracking-wide truncate ${phaseTone.name}`}
                    >
                      {boss.name}
                    </span>
                    <span
                      data-testid="boss-hp-phase"
                      className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-extrabold shrink-0 ${phaseTone.badge}`}
                    >
                      Phase {boss.phase}
                    </span>
                  </div>
                  <span
                    data-testid="boss-hp-text"
                    className="font-mono text-[10px] font-bold text-[#f8fafc] tabular-nums shrink-0"
                  >
                    {boss.hp.toLocaleString('en-US')}/{boss.maxHp.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2.5 rounded-full bg-[#161e2e] overflow-hidden border border-white/15">
                  <div
                    data-testid="boss-hp-fill"
                    className={`h-full bg-gradient-to-r transition-all duration-150 ${phaseTone.fill}`}
                    style={{ width: `${bossPct}%` }}
                  />
                  {/* Threshold markers at 30% and 65% HP */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-[30%] w-px bg-white/65 pointer-events-none"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-[65%] w-px bg-white/65 pointer-events-none"
                  />
                  </div>
                {typeof boss.maxStagger === 'number' && boss.maxStagger > 0 && (() => {
                  const staggerCur = Math.max(0, boss.stagger ?? 0);
                  const staggerPct = Math.max(0, Math.min(100, (staggerCur / boss.maxStagger) * 100));
                  const broken = !!boss.staggerBroken;
                  return (
                    <div
                      data-testid="boss-stagger-bar"
                      data-stagger-broken={broken ? 'true' : 'false'}
                      className="mt-1 flex items-center gap-1.5"
                    >
                      <span
                        className={`text-[8px] font-extrabold uppercase tracking-wider shrink-0 ${
                          broken ? 'text-amber-300 animate-pulse' : 'text-cyan-300/85'
                        }`}
                      >
                        {broken ? 'CHOÁNG! +40% DMG' : 'GIÁP'}
                      </span>
                      <div className="relative flex-1 h-1 rounded-full bg-[#161e2e] overflow-hidden border border-white/10">
                        <div
                          data-testid="boss-stagger-fill"
                          className={`h-full transition-all duration-100 ${
                            broken
                              ? 'w-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 animate-pulse'
                              : 'bg-gradient-to-r from-cyan-500 via-sky-400 to-cyan-200'
                          }`}
                          style={broken ? undefined : { width: `${staggerPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}
                </div>
              );
            })()}
              {hud.stageHud?.quests && hud.stageHud.quests.length > 0 && null}
          </div>
        )}
        </div>

        {/* TOP-RIGHT: Utility Controls + Settings + Circular Skill Cancel Drop Zone */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto shrink-0" data-hud-control="true">
          <div className="flex items-center gap-0.5 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-switch-mode"
              aria-label={hud.mode === 'training' ? 'Chuyển sang đấu 1v1' : 'Chuyển sang Trường Luyện Tập'}
              title={hud.mode === 'training' ? 'Chuyển sang đấu 1v1' : 'Về Trường Luyện Tập'}
              onClick={(e) => {
                e.currentTarget.blur();
                onSwitchMode(hud.mode === 'training' ? 'pvp' : 'training');
              }}
              className="hud-util-btn h-8 sm:h-10 md:h-11 px-2 sm:px-3 rounded-full bg-[#10131B]/88 border border-[#E6C875]/45 text-[#fef08a] text-[10px] sm:text-xs font-bold tracking-wide whitespace-nowrap flex items-center justify-center hover:border-[#E6C875] hover:bg-[#1a1f2c] cursor-pointer"
            >
              {hud.mode === 'training' ? '→ 1v1' : '→ Tập luyện'}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-open-select"
              aria-label="Chọn tướng, xem kỹ năng và đổi skin"
              title="Chọn tướng / Xem kỹ năng / Skin"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHeroSelect();
              }}
              className="hud-util-btn h-8 sm:h-10 md:h-11 px-2 sm:px-3 rounded-full bg-[#10131B]/88 border border-[#38e8ff]/40 text-[#a5f3fc] text-[10px] sm:text-xs font-bold tracking-wide whitespace-nowrap flex items-center justify-center hover:border-[#38e8ff] hover:bg-[#162030] cursor-pointer"
            >
              Tướng
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-mute"
              aria-label={hud.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              title={hud.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hud-util-btn w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full bg-[#081228]/92 border border-[#38e8ff]/35 text-[#e2e8f0] flex items-center justify-center hover:border-[#fde047] cursor-pointer"
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 010 7" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-pause"
              aria-label="Tạm dừng (Esc)"
              title="Tạm dừng (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="hud-util-btn w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full bg-[#081228]/92 border border-[#38e8ff]/45 text-[#a5f3fc] flex items-center justify-center hover:border-[#fde047] hover:text-[#fef08a] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4 sm:h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>

            {!isHub && !isHistory && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="btn-restart"
                aria-label="Chơi lại"
                title="Chơi lại"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="hud-util-btn w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full bg-[#10131B]/88 border border-[#DFE2ED]/25 text-[#DFE2ED] flex items-center justify-center hover:border-[#E6C875] cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="open-graphics-settings"
              aria-label="Cài đặt"
              title="Cài đặt đồ họa & phím"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="hud-util-btn w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full bg-[#10131B]/88 border border-[#DFE2ED]/25 text-[#DFE2ED] flex items-center justify-center hover:border-[#E6C875] cursor-pointer"
            >
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.84 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>

          <div
            data-testid="hud-fps"
            className="pointer-events-none inline-flex items-center gap-1 rounded px-2 py-0.5 bg-[#0A0F18]/75 border border-[#DFE2ED]/20 leading-none"
            aria-label="FPS hiện tại"
          >
            <span className="text-[9px] font-semibold tracking-wider text-[#94A3B8]">FPS</span>
            <span
              ref={fpsBadgeRef}
              className="font-mono text-[11px] font-bold tabular-nums text-[#94A3B8]"
            >
              --
            </span>
          </div>

          {/* Skill Cancel Drop Zone (visible while dragging any skill) */}
          {skillDrag && (
            <div
              ref={cancelZoneRef}
              data-testid="skill-cancel-zone"
              data-cancel-active={skillDrag.inCancel ? 'true' : 'false'}
              className={`pointer-events-none w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex flex-col items-center justify-center text-[#DFE2ED] transition-transform duration-100 ${
                skillDrag.inCancel
                  ? 'bg-[#F87171]/90 border-white scale-110 shadow-[0_0_24px_rgba(248,113,113,0.9)]'
                  : 'bg-[#F87171]/25 border-[#F87171]'
              }`}
            >
              <svg
                className="w-4 h-4 text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
              <span className="text-[11px] font-bold leading-none mt-0.5">Hủy</span>
            </div>
          )}
        </div>
      </div>

      {/* MIDDLE-RIGHT: Live PvP Bot Status OR 1-4 Hero Quick-Switch Squad Strip (anchored cleanly in middle band) */}
      <div className="hud-squad-scale hud-squad-anchor fixed z-15 pointer-events-none">
        {hud.mode === 'pvp' && hud.bot && botSpec ? (
          <aside
            aria-label="Đối thủ PvP"
            data-hud-control="true"
            className="pointer-events-auto flex flex-col gap-1 px-2.5 py-2 rounded-md bg-[#120e18]/85 border border-[#F87171]/40 min-w-[152px] sm:min-w-[192px]"
          >
            <div className="flex items-center gap-2 pb-1 border-b border-white/10">
              <span data-hero-portrait-slot={hud.bot.heroId} className="shrink-0 rounded-full">
                <HeroPortrait
                  heroId={hud.bot.heroId}
                  zoroSkin={hud.bot.zoroSkin}
                  className="w-7 h-7 rounded-full border border-[#F87171]/60 shrink-0"
                />
              </span>
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-bold text-[#ffe4e9] truncate">
                  BOT · {botSpec.name}
                </div>
                <div className="text-[10px] text-[#fda4af] tabular-nums" data-testid="hud-bot-hp">
                  {hud.bot.hp}/{hud.bot.maxHp} HP
                </div>
              </div>
              {hud.bot.stunned && (
                <span className="ml-auto px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[9px] font-bold text-amber-200">
                  CHOÁNG
                </span>
              )}
            </div>
            <div className="relative h-1.5 bg-[#0A0E15] rounded-full overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#F87171]"
                style={{
                  width: `${Math.round((hud.bot.hp / Math.max(1, hud.bot.maxHp)) * 100)}%`,
                }}
              />
            </div>
            <div className="relative h-1 bg-[#0A0E15] rounded-full overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#38BDF8]"
                style={{
                  width: `${Math.round((hud.bot.mana / Math.max(1, hud.bot.maxMana)) * 100)}%`,
                }}
              />
            </div>
          </aside>
        ) : (
          <aside
            aria-label="Đội hình đổi tướng nhanh"
            data-hud-control="true"
            className="hud-squad-list pointer-events-auto flex flex-col gap-1 sm:gap-1.5"
          >
            {SQUAD_QUICK_SWITCH_HEROES.map((heroId, idx) => {
              const memberSpec = getHeroSpec(heroId);
              const isCurrent = hud.heroId === heroId;
              const barColor =
                hpRatio <= 0.28 ? 'bg-[#F87171]' : isCurrent ? 'bg-[#34D399]' : 'bg-[#7BD0FF]/70';
              return (
                <button
                  key={heroId}
                  type="button"
                  tabIndex={-1}
                  data-testid={`squad-hero-${heroId}`}
                  title={`Phím ${idx + 1}: Đổi sang ${memberSpec.name}`}
                  aria-label={`Đổi tướng ${memberSpec.name} (Phím ${idx + 1})`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSwitchHero(heroId);
                  }}
                  className={`flex flex-col items-center gap-0.5 p-1 rounded border transition-transform cursor-pointer ${
                    isCurrent
                      ? 'bg-[#1C2027]/85 border-[#E6C875]/80 scale-105'
                      : 'bg-[#10131B]/65 border-[#DFE2ED]/18 hover:border-[#DFE2ED]/45'
                  }`}
                >
                  <div
                    data-hero-portrait-slot={heroId}
                    className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden border ${
                      isCurrent ? 'border-[#fde047]/80' : 'border-[#38e8ff]/35'
                    }`}
                  >
                    <HeroPortrait
                      heroId={heroId}
                      zoroSkin={heroId === 'zoro' ? hud.zoroSkin : undefined}
                      className="w-full h-full"
                    />
                    <span className="absolute top-0 left-0 px-1 rounded-br bg-[#0A0E15]/85 font-mono text-[8px] font-bold text-[#FFE5A0] leading-tight">
                      {idx + 1}
                    </span>
                    {isCurrent && rReady && (
                      <span
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#E6C875] border border-[#10131B]"
                        title="Tuyệt chiêu sẵn sàng"
                      />
                    )}
                  </div>
                  <div className="w-8 sm:w-9 h-1 rounded-full bg-[#31353D] overflow-hidden">
                    <div
                      className={`h-full ${barColor}`}
                      style={{ width: isCurrent ? `${Math.round(hpRatio * 100)}%` : '100%' }}
                    />
                  </div>
                </button>
              );
            })}
          </aside>
        )}
      </div>

      {/* BOTTOM EPHEMERAL BANNERS (hidden inside Hub) */}
      {!isHub && !isHistory && (hud.bannerText || hud.nearbyChestLabel) && (
        <div className="hud-banner-anchor pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 max-w-[92vw]">
          {hud.bannerText && (
            <NavigationBar
              as="div"
              variant="sylvan_leaf"
              selected
              tone="gold"
              barHeight={34}
              contentClassName="px-5 sm:px-7"
              className="min-w-[220px] text-[11px] sm:text-xs font-bold text-[#fff3c4] tracking-wide"
            >
              {hud.bannerText}
            </NavigationBar>
          )}
          {hud.nearbyChestLabel && (
            <NavigationBar
              as="div"
              variant="lotus_crest"
              selected
              tone="arcane"
              barHeight={32}
              contentClassName="px-5 sm:px-7"
              className="min-w-[200px] text-[11px] sm:text-xs font-bold text-[#d8fffa]"
            >
              {hud.nearbyChestLabel}
            </NavigationBar>
          )}
        </div>
      )}

      {/* PASSIVE & STATUS BADGES (left-aligned away from center banner, hidden inside Hub) */}
      {!isHub &&
        (hud.scatterShots > 0 ||
          hud.parryActive ||
          hud.reflectCharges > 0 ||
          hud.apocBurstReady ||
          hud.apocCastBurstCount > 0 ||
          hud.narutoCloneActive ||
          hud.narutoNineTailsActive ||
          hud.kakashiBorrowedHeroId !== null ||
          hud.kakashiEmpowerActive ||
          hud.kakashiStacks > 0 ||
          hud.kakashiKamuiActive ||
          hud.doraemonFlightActive ||
          hud.doraemonPortalActive ||
          hud.luffyChanneling ||
          hud.sasukeSusanooActive ||
          hud.sasukeIndraReady ||
          hud.sasukeCounterStanceActive ||
          hud.sasukeCounterReady ||
          hud.sasukeStealthActive ||
          hud.sasukeWards > 0 ||
          hud.silenceActive ||
          hud.rootActive ||
          hud.auraActive) && (
        <div className="pointer-events-none fixed left-2 sm:left-4 bottom-[198px] sm:bottom-[216px] z-20 flex flex-col items-start gap-1 max-w-[210px]">
          <div className="flex flex-col items-start gap-1">
            {hud.silenceActive && (
              <AnimePassiveCard
                theme="violet"
                icon="cc"
                kicker="KHỐNG CHẾ!"
                title="CÂM LẶNG"
                subtitle="KHÓA KỸ NĂNG"
                valueText="BỊ CHẶN"
                progress={100}
              />
            )}
            {hud.rootActive && (
              <AnimePassiveCard
                theme="sky"
                icon="cc"
                kicker="KHỐNG CHẾ!"
                title="ĐỊNH THÂN"
                subtitle="KHÓA DI CHUYỂN"
                valueText="BỊ GIỮ"
                progress={100}
              />
            )}
            {hud.scatterShots > 0 && (
              <AnimePassiveCard
                theme="emerald"
                icon="scatter"
                kicker="NỘI TẠI!"
                title="TÁN XẠ"
                subtitle="ĐÒN ĐÁNH LAN"
                valueText={`${hud.scatterShots}/3 ĐÒN`}
                progress={(hud.scatterShots / 3) * 100}
                stack={`×${hud.scatterShots}`}
              />
            )}
            {hud.narutoCloneActive && (
              <AnimePassiveCard
                testId="hud-naruto-clone-badge"
                theme="amber"
                icon="clone"
                kicker="NỘI TẠI!"
                title="ẢNH PHÂN THÂN"
                subtitle="ĐỒNG HÀNH CHIẾN ĐẤU"
                valueText={`${hud.narutoCloneTimer.toFixed(1)}s`}
                progress={Math.min(100, (hud.narutoCloneTimer / 6) * 100)}
              />
            )}
            {hud.narutoNineTailsActive && (
              <AnimePassiveCard
                theme="amber"
                icon="flame"
                kicker="TRẠNG THÁI!"
                title="CỬU VĨ CUỒNG NỘ"
                subtitle="TĂNG SÁT THƯƠNG"
                valueText="KÍCH HOẠT"
                progress={100}
              />
            )}
            {copiedKakashiSkill && (
              <AnimePassiveCard
                theme="crimson"
                icon="sharingan"
                kicker="SAO CHÉP!"
                title={copiedKakashiSkill.shortName}
                subtitle={`${formatKeyCodeLabel(keyBindings.skillQ)} · 0 MP`}
                valueText="SẴN SÀNG"
                progress={100}
              />
            )}
            {hud.kakashiEmpowerActive && (
              <AnimePassiveCard
                theme="sky"
                icon="lightning"
                kicker="NỘI TẠI!"
                title="LÔI ĐỘN THUẬT"
                subtitle="ĐÁNH THƯỜNG CƯỜNG HÓA"
                valueText="SẴN SÀNG"
                progress={100}
              />
            )}
            {hud.kakashiKamuiActive && (
              <AnimePassiveCard
                theme="violet"
                icon="swirl"
                kicker="TRẠNG THÁI!"
                title="KAMUI"
                subtitle={`${formatKeyCodeLabel(keyBindings.skillR)} ĐỂ HỦY`}
                valueText="MIỄN NHIỄM"
                progress={100}
              />
            )}
            {hud.kakashiStacks > 0 && (
              <AnimePassiveCard
                theme="sky"
                icon="lightning"
                kicker="NỘI TẠI!"
                title="ẤN KÝ"
                subtitle={`+${hud.kakashiStacks * 5}% SÁT THƯƠNG`}
                valueText={`${hud.kakashiStacks}/5 TẦNG`}
                progress={Math.min(100, (hud.kakashiStacks / 5) * 100)}
                stack={`×${hud.kakashiStacks}`}
              />
            )}
            {hud.parryActive && (
              <AnimePassiveCard
                theme="amber"
                icon="shield"
                kicker="PHÒNG THỦ!"
                title="ĐỠ ĐÒN TAM ĐAO"
                subtitle="CHẶN SÁT THƯƠNG"
                valueText="HOẠT ĐỘNG"
                progress={100}
              />
            )}
            {hud.reflectCharges > 0 && (
              <AnimePassiveCard
                theme="amber"
                icon="scatter"
                kicker="NỘI TẠI!"
                title="PHẢN KIẾM"
                subtitle={`ĐÁNH / ${formatKeyCodeLabel(keyBindings.skillR)}`}
                valueText={`${hud.reflectCharges}/3 ĐÒN`}
                progress={Math.min(100, (hud.reflectCharges / 3) * 100)}
                stack={`×${hud.reflectCharges}`}
              />
            )}
            {(hud.apocBurstReady || hud.apocCastBurstCount > 0) && (
              <AnimePassiveCard
                theme="amber"
                icon="flame"
                kicker="NỘI TẠI!"
                title="LIÊN XẠ 3 VIÊN"
                subtitle="XẢ ĐẠN LIÊN HOÀN"
                valueText="SẴN SÀNG"
                progress={100}
                stack={hud.apocCastBurstCount > 0 ? `×${hud.apocCastBurstCount}` : undefined}
              />
            )}
            {hud.doraemonFlightActive && (
              <AnimePassiveCard
                theme="sky"
                icon="wind"
                kicker="TRẠNG THÁI!"
                title="CHONG CHÓNG TRE"
                subtitle="TĂNG TỐC BAY"
                valueText="HOẠT ĐỘNG"
                progress={100}
              />
            )}
            {hud.doraemonPortalActive && (
              <AnimePassiveCard
                theme="violet"
                icon="swirl"
                kicker="TRẠNG THÁI!"
                title="KHÔNG GIAN"
                subtitle="CỔNG THẦN KỲ"
                valueText="HOẠT ĐỘNG"
                progress={100}
              />
            )}
            {hud.luffyChanneling && (
              <AnimePassiveCard
                theme="crimson"
                icon="fist"
                kicker="LIÊN HOÀN!"
                title="CAO SU ĐẤM"
                subtitle="TUNG ĐÒN LIÊN TỤC"
                valueText="HOẠT ĐỘNG"
                progress={100}
              />
            )}
            {hud.sasukeSusanooActive && (
              <AnimePassiveCard
                theme="violet"
                icon="sharingan"
                kicker="TUYỆT KỸ!"
                title="SUSANOO"
                subtitle="HUYẾT NHÃN THẦN UY"
                valueText="HOẠT ĐỘNG"
                progress={100}
              />
            )}
            {hud.sasukeIndraReady && (
              <AnimePassiveCard
                theme="violet"
                icon="lightning"
                kicker="TUYỆT KỸ!"
                title="MŨI TÊN INDRA"
                subtitle={`${formatKeyCodeLabel(keyBindings.skillR)} · 0 MP`}
                valueText="SẴN SÀNG"
                progress={100}
              />
            )}
            {hud.sasukeCounterStanceActive && (
              <AnimePassiveCard
                theme="violet"
                icon="shield"
                kicker="PHẢN ĐÒN!"
                title="THUẤN THÂN"
                subtitle="MIỄN ĐÒN"
                valueText="HOẠT ĐỘNG"
                progress={100}
              />
            )}
            {hud.sasukeCounterReady && (
              <AnimePassiveCard
                theme="violet"
                icon="scatter"
                kicker="NỘI TẠI!"
                title="PHẢN CÔNG"
                subtitle={`ĐÁNH / ${formatKeyCodeLabel(keyBindings.skillE)} · 0 MP`}
                valueText="SẴN SÀNG"
                progress={100}
              />
            )}
            {hud.sasukeStealthActive && (
              <AnimePassiveCard
                theme="violet"
                icon="swirl"
                kicker="TRẠNG THÁI!"
                title="ẨN THÂN"
                subtitle="TÀNG HÌNH"
                valueText="HOẠT ĐỘNG"
                progress={100}
              />
            )}
            {hud.sasukeWards > 0 && (
              <AnimePassiveCard
                theme="crimson"
                icon="sharingan"
                kicker="NỘI TẠI!"
                title="SHARINGAN"
                subtitle="BẢO HỘ NHÃN LỰC"
                valueText={`${hud.sasukeWards}/3 LỚP`}
                progress={Math.min(100, (hud.sasukeWards / 3) * 100)}
                stack={`×${hud.sasukeWards}`}
              />
            )}
            {hud.auraActive &&
              !hud.narutoNineTailsActive &&
              !hud.kakashiEmpowerActive &&
              hud.kakashiBorrowedHeroId === null &&
              !hud.doraemonFlightActive &&
              !hud.doraemonPortalActive &&
              !hud.luffyChanneling &&
              !hud.sasukeSusanooActive &&
              !hud.sasukeCounterStanceActive && (
                <AnimePassiveCard
                  theme="emerald"
                  icon="flame"
                  kicker="TRẠNG THÁI!"
                  title="HÀO QUANG"
                  subtitle="CƯỜNG HÓA CHIẾN ĐẤU"
                  valueText="HOẠT ĐỘNG"
                  progress={100}
                />
              )}
          </div>
        </div>
      )}

      {/* BOTTOM PERIMETER ANCHORS: Independent fixed corners so unscaled flex widths never push controls off narrow viewports */}
      {/* BOTTOM-LEFT: Virtual Movement Joystick returning vector (x, y) */}
      {mobileControlsMode !== 'hidden' && (
        <div
          data-mobile-controls-mode={mobileControlsMode}
          className={`hud-joystick-scale hud-joystick-anchor fixed z-20 pointer-events-none ${
            mobileControlsMode === 'always' ? 'opacity-100 block' : ''
          }`}
          data-hud-control="true"
        >
          <VirtualJoystick
            disabled={hud.phase !== 'playing'}
            onChange={onMoveJoystickChange}
          />
        </div>
      )}

      {/* BOTTOM-RIGHT: Summoner Spells (Hồi Phục / Tốc Biến) + Concentric Arc Combat Cluster */}
      {!isHub && (
      <div
        className="hud-combat-scale hud-combat-anchor fixed z-20 pointer-events-none flex items-end gap-2.5 sm:gap-3"
        data-hud-control="true"
      >
          {/* Summoner Spells */}
          <div className="pointer-events-auto flex flex-col sm:flex-row items-center gap-3.5 sm:gap-3 pb-2.5">
            {/* Hồi Phục */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="summoner-heal-slot"
              aria-label={`Hồi Phục (${formatKeyCodeLabel(keyBindings.spellHeal)})`}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerHeal();
              }}
              style={{
                background:
                  hud.healCd > 0
                    ? 'rgba(16, 19, 27, 0.88)'
                    : 'radial-gradient(circle at 35% 28%, rgba(52,211,153,0.22), rgba(16,19,27,0.88) 72%)',
              }}
              className={`touch-none select-none relative w-[52px] h-[52px] min-w-[52px] min-h-[52px] rounded-full border text-[#34D399] flex items-center justify-center transition-transform duration-100 hover:scale-105 active:scale-95 cursor-pointer ${
                hud.healCd > 0 ? 'border-[#DFE2ED]/20 opacity-85' : 'border-[#34D399]/60'
              }`}
            >
              <span className="absolute inset-1 rounded-full border border-[#DFE2ED]/15 pointer-events-none" />
              <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 bg-[#34D399]/80 pointer-events-none" />
              <svg
                className="w-6 h-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
                <circle cx="12" cy="12" r="6" strokeOpacity="0.45" strokeWidth="1.25" />
              </svg>
              <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded bg-[#31353D] border border-[#34D399]/50 font-mono text-[10px] font-bold text-[#FFE5A0] leading-none">
                {formatKeyCodeLabel(keyBindings.spellHeal)}
              </span>
              {hud.healCd > 0 && (
                <span
                  className="absolute inset-0 rounded-full flex items-center justify-center font-mono text-xs font-bold text-white tabular-nums"
                  style={{
                    background: `conic-gradient(rgba(10,14,21,0.88) ${healSweepDeg}deg, rgba(10,14,21,0.3) 0deg)`,
                  }}
                >
                  {hud.healCd >= 10 ? `${Math.ceil(hud.healCd)}` : hud.healCd.toFixed(1)}
                </span>
              )}
            </button>

            {/* Tốc Biến */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="summoner-flash-slot"
              aria-label={`Tốc Biến (${formatKeyCodeLabel(keyBindings.spellFlash)})`}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerFlash();
              }}
              style={{
                background:
                  hud.flashCd > 0
                    ? 'rgba(16, 19, 27, 0.88)'
                    : 'radial-gradient(circle at 35% 28%, rgba(230,200,117,0.22), rgba(16,19,27,0.88) 72%)',
              }}
              className={`touch-none select-none relative w-[52px] h-[52px] min-w-[52px] min-h-[52px] rounded-full border text-[#E6C875] flex items-center justify-center transition-transform duration-100 hover:scale-105 active:scale-95 cursor-pointer ${
                hud.flashCd > 0 ? 'border-[#DFE2ED]/20 opacity-85' : 'border-[#E6C875]/60'
              }`}
            >
              <span className="absolute inset-1 rounded-full border border-[#DFE2ED]/15 pointer-events-none" />
              <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 bg-[#E6C875]/80 pointer-events-none" />
              <svg
                className="w-6 h-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M13 2L5 13h6l-1 9 9-12h-6l0-8z" />
              </svg>
              <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded bg-[#31353D] border border-[#E6C875]/50 font-mono text-[10px] font-bold text-[#FFE5A0] leading-none">
                {formatKeyCodeLabel(keyBindings.spellFlash)}
              </span>
              {hud.flashCd > 0 && (
                <span
                  className="absolute inset-0 rounded-full flex items-center justify-center font-mono text-xs font-bold text-white tabular-nums"
                  style={{
                    background: `conic-gradient(rgba(10,14,21,0.88) ${flashSweepDeg}deg, rgba(10,14,21,0.3) 0deg)`,
                  }}
                >
                  {hud.flashCd >= 10 ? `${Math.ceil(hud.flashCd)}` : hud.flashCd.toFixed(1)}
                </span>
              )}
            </button>

            {/* Né (Dodge) độc lập — không thay thế Tốc Biến hay Space */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="mobile-dodge-btn"
              data-hud-control="true"
              aria-label={`Né (${formatKeyCodeLabel(keyBindings.dodge)})`}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                onTriggerDodge?.();
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                // Triggered cleanly on pointerDown; ignore synthetic duplicate click
                if (e.detail === 0) onTriggerDodge?.();
              }}
              onContextMenu={(e) => e.preventDefault()}
              style={{
                background:
                  dodgeCd > 0
                    ? 'rgba(16, 19, 27, 0.88)'
                    : 'radial-gradient(circle at 35% 28%, rgba(56,189,248,0.28), rgba(16,19,27,0.9) 72%)',
              }}
              className={`touch-none select-none relative w-[52px] h-[52px] min-w-[52px] min-h-[52px] rounded-full border text-[#7BD0FF] flex flex-col items-center justify-center transition-transform duration-100 hover:scale-105 active:scale-95 cursor-pointer ${
                dodgeCd > 0 ? 'border-[#DFE2ED]/20 opacity-85' : 'border-[#38BDF8]/70'
              }`}
            >
              <span className="absolute inset-1 rounded-full border border-[#DFE2ED]/15 pointer-events-none" />
              <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 bg-[#7BD0FF]/85 pointer-events-none" />
              <svg
                className="w-5 h-5 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h12" />
                <path d="M13 6l6 6-6 6" />
                <path d="M3 8h5M3 16h5" strokeOpacity="0.55" />
              </svg>
              <span className="text-[8px] font-extrabold leading-none text-[#BAE6FD] pointer-events-none">
                Né
              </span>
              <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded bg-[#31353D] border border-[#38BDF8]/55 font-mono text-[9px] font-bold text-[#BAE6FD] leading-none pointer-events-none">
                {formatKeyCodeLabel(keyBindings.dodge)}
              </span>
              {dodgeCd > 0 && (
                <span
                  className="absolute inset-0 rounded-full flex items-center justify-center font-mono text-xs font-bold text-white tabular-nums pointer-events-none"
                  style={{
                    background: `conic-gradient(rgba(10,14,21,0.88) ${dodgeSweepDeg}deg, rgba(10,14,21,0.3) 0deg)`,
                  }}
                >
                  {dodgeCd.toFixed(1)}
                </span>
              )}
            </button>
          </div>

          {/* Concentric Arc Skill Cluster + Astrolabe Basic Attack */}
          <div className="relative pointer-events-auto w-[238px] h-[222px] shrink-0">
            {/* Decorative Concentric Arc */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 238 222"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M56 178 A 110 110 0 0 1 186 44"
                stroke="rgba(230,200,117,0.32)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <path
                d="M46 184 A 120 120 0 0 1 192 34"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="1"
              />
            </svg>

            {/* Skill Slots Q / E / R */}
            {(['q', 'e', 'r'] as const).map((slot) => {
              const sk = adaptedHero.skills[slot];
              const borrowedE =
                hud.heroId === 'kakashi' && slot === 'q' && hud.kakashiBorrowedHeroId
                  ? getHeroSpec(hud.kakashiBorrowedHeroId).skills.e
                  : null;
              const isKamuiRecast =
                hud.heroId === 'kakashi' && slot === 'r' && hud.kakashiKamuiActive;
              const displayShortName = borrowedE
                ? borrowedE.shortName
                : isKamuiRecast
                  ? 'Hủy Kamui'
                  : sk.shortName;
              const cost = getRpgEffectiveSkillCost(
                {
                  heroId: hud.heroId,
                  sasukeIndraReadyTimer: hud.sasukeIndraReady ? 1 : 0,
                  sasukeCounterMarkTimer: hud.sasukeCounterReady ? 1 : 0,
                  kakashiBorrowedHeroId: hud.kakashiBorrowedHeroId,
                  kakashiKamuiActive: hud.kakashiKamuiActive,
                },
                slot
              );
              const cd = slot === 'q' ? hud.qCd : slot === 'e' ? hud.eCd : hud.rCd;
              const maxCd =
                slot === 'q' ? hud.qMaxCd : slot === 'e' ? hud.eMaxCd : hud.rMaxCd;
              const charges =
                slot === 'q' ? hud.qCharges : slot === 'e' ? hud.eCharges : hud.rCharges;
              const maxCharges =
                slot === 'q' ? hud.qMaxCharges : slot === 'e' ? hud.eMaxCharges : hud.rMaxCharges;
              const rechargeTimer =
                slot === 'q'
                  ? hud.qRechargeTimer
                  : slot === 'e'
                    ? hud.eRechargeTimer
                    : hud.rRechargeTimer;
              const iconUrl = borrowedE
                ? borrowedE.iconUrl ?? spec.avatarUrl
                : sk.iconUrl ?? spec.avatarUrl;
              const onCd =
                !borrowedE && !isKamuiRecast && (cd > 0 || (maxCharges > 1 && charges <= 0));
              const needsCopyTarget =
                hud.heroId === 'kakashi' &&
                slot === 'q' &&
                !borrowedE &&
                !onCd &&
                !hud.kakashiCopyReady;
              const noMana =
                hud.mana < cost &&
                !(hud.heroId === 'zoro' && slot === 'r' && hud.reflectCharges > 0);
              const boundCode =
                slot === 'q'
                  ? keyBindings.skillQ
                  : slot === 'e'
                    ? keyBindings.skillE
                    : keyBindings.skillR;
              const keyLabel = formatKeyCodeLabel(boundCode);

              const isLocked = false;
              const unlockWave = hud.skillLocks?.unlockWave[slot] ?? (slot === 'r' ? 6 : 3);
              const unlockLabel = hud.skillLocks?.unlockLabel?.[slot] ?? `W${unlockWave}`;
              const isAimingThis = !isLocked && hud.aimingSlot === slot;
              const isDraggingThis = !isLocked && skillDrag?.slot === slot;
              const isCancelHighlight =
                isAimingThis && (hud.aimCanceled || Boolean(skillDrag?.inCancel));

              const layout = SKILL_ARC_LAYOUT[slot];
              const cdDisplay = cd > 0 ? cd : rechargeTimer;
              const sweepDeg =
                !isLocked && onCd && maxCd > 0 ? Math.min(360, (cdDisplay / maxCd) * 360) : 0;

              // Requirement #8: Never let inline radial-gradient mask Low-MP color shift
              const bgStyle = isLocked
                ? { backgroundColor: '#0A0E15' }
                : isCancelHighlight
                  ? { backgroundColor: '#7F1D1D' }
                  : isAimingThis
                    ? { backgroundColor: '#0C4A6E' }
                    : noMana && !onCd
                      ? { backgroundColor: '#384A63' }
                      : onCd
                        ? { backgroundColor: '#0A0E15' }
                        : layout.isUlt
                          ? {
                              backgroundColor: '#10131B',
                              backgroundImage:
                                'radial-gradient(circle at 35% 25%, rgba(255,229,160,0.26), rgba(16,19,27,0.88) 72%)',
                            }
                          : {
                              backgroundColor: '#10131B',
                              backgroundImage:
                                'radial-gradient(circle at 32% 28%, rgba(123,208,255,0.16), rgba(16,19,27,0.86) 72%)',
                            };

              return (
                <div
                  key={slot}
                  style={layout.stylePos}
                  className="absolute"
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid={`skill-slot-${slot}`}
                    data-low-mp={noMana ? 'true' : 'false'}
                    data-skill-locked={isLocked ? 'true' : 'false'}
                    aria-disabled={isLocked ? 'true' : undefined}
                    aria-label={
                      isLocked
                        ? `${displayShortName} (Mở ở ${unlockLabel})`
                        : `${displayShortName} (${keyLabel})`
                    }
                    title={isLocked ? `Mở khóa ở ${unlockLabel}` : undefined}
                    onPointerDown={(e) => {
                      if (isLocked) return;
                      handleSkillPointerDown(slot, e);
                    }}
                    onPointerMove={handleSkillPointerMove}
                    onPointerUp={handleSkillPointerUp}
                    onPointerCancel={handleSkillPointerCancel}
                    onLostPointerCapture={() => handleSkillPointerCancel()}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleSkillPointerCancel();
                    }}
                    style={bgStyle}
                    className={`pointer-events-auto touch-none select-none relative ${layout.sizeClass} min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center transition-transform duration-100 ${
                      isLocked
                        ? 'cursor-not-allowed border border-[#475569]/50 text-[#94A3B8]/60 opacity-85'
                        : isCancelHighlight
                          ? 'cursor-pointer border-2 border-[#F87171] ring-2 ring-[#F87171]/80 text-white scale-95'
                          : isAimingThis
                            ? 'cursor-pointer border-2 border-[#7BD0FF] ring-2 ring-[#38BDF8]/80 text-white scale-110'
                            : noMana && !onCd
                              ? 'cursor-pointer border-2 border-[#4A5E78] text-[#DFE2ED]/45'
                              : layout.isUlt && !onCd
                                ? 'cursor-pointer ulti-ready-glow border-2 border-[#E6C875] text-[#FFE5A0] hover:scale-105'
                                : onCd
                                  ? 'cursor-pointer border border-[#DFE2ED]/20 text-[#DFE2ED]/50'
                                  : 'cursor-pointer border border-[#DFE2ED]/45 text-[#DFE2ED] hover:border-[#E6C875] hover:scale-105'
                    }`}
                  >
                    <span
                      className={`absolute inset-1 rounded-full border pointer-events-none ${
                        layout.isUlt && !isLocked ? 'border-[#FFE5A0]/55' : 'border-[#DFE2ED]/15'
                      }`}
                    />
                    {layout.isUlt ? (
                      <>
                        <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-[#FFE5A0] border border-[#10131B] pointer-events-none" />
                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 bg-[#E6C875] pointer-events-none" />
                        <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rotate-45 bg-[#E6C875] pointer-events-none" />
                        <span className="absolute -right-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rotate-45 bg-[#E6C875] pointer-events-none" />
                      </>
                    ) : (
                      <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 bg-[#E6C875]/75 pointer-events-none" />
                    )}

                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={displayShortName}
                        draggable={false}
                        className={`w-[72%] h-[72%] rounded-full object-cover pointer-events-none ${
                          isLocked
                            ? 'opacity-20 grayscale'
                            : onCd
                              ? 'opacity-25 grayscale'
                              : noMana || needsCopyTarget
                                ? 'opacity-40 grayscale'
                                : 'opacity-90'
                        }`}
                      />
                    ) : (
                      <span className="text-xs font-extrabold pointer-events-none">{keyLabel}</span>
                    )}

                    {/* Keybind Pill */}
                    <span
                      className={`absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded font-mono text-[10px] font-bold leading-none pointer-events-none ${
                        isLocked
                          ? 'bg-[#1E293B] border border-[#475569]/60 text-[#94A3B8]'
                          : layout.isUlt
                            ? 'bg-[#FFE5A0] text-[#3D2F00]'
                            : 'bg-[#31353D] border border-[#E6C875]/60 text-[#FFE5A0]'
                      }`}
                    >
                      {keyLabel}
                    </span>

                    {/* MP Cost Badge */}
                    {!isLocked && !onCd && (
                      <span
                        className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full font-mono text-[9px] font-bold tabular-nums leading-none pointer-events-none border ${
                          noMana
                            ? 'bg-[#263244] border-[#4A5E78] text-[#94A3B8]'
                            : needsCopyTarget
                              ? 'bg-[#1C2027] border-[#E6C875]/60 text-[#FFE5A0]'
                              : 'bg-[#10131B]/95 border-[#38BDF8]/45 text-[#7BD0FF]'
                        }`}
                      >
                        {needsCopyTarget ? 'MT' : `${cost}`}
                      </span>
                    )}

                    {/* Charges Counter */}
                    {!isLocked && maxCharges > 1 && (
                      <span className="absolute -top-1.5 -left-1 px-1 py-0.5 rounded-full bg-[#10131B] border border-[#E6C875]/75 font-mono text-[9px] font-extrabold text-[#FFE5A0] tabular-nums leading-none pointer-events-none">
                        {charges}
                      </span>
                    )}

                    {/* Roguelite Stage/Wave Lock Overlay */}
                    {isLocked && (
                      <span
                        data-testid={`skill-lock-badge-${slot}`}
                        className="absolute inset-0 rounded-full bg-[#070B12]/78 flex flex-col items-center justify-center gap-0.5 pointer-events-none"
                      >
                        <Lock className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                        <span className="font-mono text-[9px] font-extrabold text-[#CBD5E1] leading-none tabular-nums">
                          {unlockLabel}
                        </span>
                      </span>
                    )}

                    {/* Cooldown Conic Sweep */}
                    {!isLocked && onCd && (
                      <span
                        className="absolute inset-0 rounded-full flex items-center justify-center font-mono text-xs sm:text-sm font-extrabold text-white tabular-nums pointer-events-none"
                        style={{
                          background: `conic-gradient(rgba(10,14,21,0.88) ${sweepDeg}deg, rgba(10,14,21,0.28) 0deg)`,
                        }}
                      >
                        {cdDisplay >= 10 ? `${Math.ceil(cdDisplay)}` : cdDisplay.toFixed(1)}
                      </span>
                    )}
                  </button>

                  {/* Pointer Drag Aiming Mini-Joystick */}
                  {isDraggingThis && skillDrag && (
                    <div
                      aria-hidden="true"
                      data-testid="skill-joystick"
                      className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 z-30 flex items-center justify-center ${
                        skillDrag.inCancel
                          ? 'border-[#F87171]/90 bg-[#F87171]/15'
                          : 'border-[#7BD0FF]/90 bg-[#38BDF8]/15'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-full border-2 shadow-lg ${
                          skillDrag.inCancel
                            ? 'bg-[#F87171]/90 border-white'
                            : 'bg-[#38BDF8]/90 border-white'
                        }`}
                        style={{
                          transform: `translate(${skillDrag.dx}px, ${skillDrag.dy}px)`,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Astrolabe Basic Attack Medallion */}
            <div
              style={{ right: 10, bottom: 10 }}
              className="absolute w-[104px] h-[104px] flex items-center justify-center pointer-events-none"
            >
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 104 104"
                fill="none"
                aria-hidden="true"
              >
                <polygon
                  points="52,3 101,52 52,101 3,52"
                  stroke="rgba(230,200,117,0.42)"
                  strokeWidth="1"
                />
                <polygon
                  points="52,11 93,52 52,93 11,52"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="1"
                />
                <line x1="52" y1="0" x2="52" y2="104" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                <line x1="0" y1="52" x2="104" y2="52" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
              </svg>
              <button
                type="button"
                tabIndex={-1}
                data-testid="mobile-basic-attack-btn"
                data-passive-mode={passiveBasicMode ?? 'none'}
                aria-label={
                  passiveBasicMode === 'zoroReflect'
                    ? `Phản Kiếm ×${hud.reflectCharges} (Nhấn Đánh hoặc ${formatKeyCodeLabel(keyBindings.skillR)})`
                    : passiveBasicMode === 'sasukeCounter'
                      ? `Phản Công (Nhấn Đánh hoặc ${formatKeyCodeLabel(keyBindings.skillE)})`
                      : `Đánh thường (Giữ ${formatKeyCodeLabel(keyBindings.basicAttack)})`
                }
                onPointerDown={handleBasicPointerDown}
                onPointerUp={handleBasicPointerRelease}
                onPointerCancel={handleBasicPointerRelease}
                onLostPointerCapture={() => handleBasicPointerRelease()}
                onContextMenu={(e) => e.preventDefault()}
                style={{
                  background:
                    passiveBasicMode === 'zoroReflect'
                      ? 'radial-gradient(circle at 32% 28%, rgba(251,191,36,0.48), rgba(66,32,6,0.94) 76%)'
                      : passiveBasicMode === 'sasukeCounter'
                        ? 'radial-gradient(circle at 32% 28%, rgba(192,132,252,0.48), rgba(46,16,101,0.94) 76%)'
                        : basicAttackHeld
                          ? 'radial-gradient(circle at 32% 28%, rgba(230,200,117,0.34), rgba(20,53,72,0.95) 74%)'
                          : 'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.18), rgba(16,19,27,0.88) 74%)',
                }}
                className={`pointer-events-auto touch-none select-none cursor-pointer relative w-[88px] h-[88px] min-w-[56px] min-h-[56px] rounded-full border-2 text-[#DFE2ED] flex flex-col items-center justify-center transition-transform duration-100 ${
                  passiveBasicMode === 'zoroReflect'
                    ? 'border-[#fde68a] ring-2 ring-[#fbbf24]/90 shadow-[0_0_20px_rgba(251,191,36,0.55)]'
                    : passiveBasicMode === 'sasukeCounter'
                      ? 'border-[#e9d5ff] ring-2 ring-[#a855f7]/90 shadow-[0_0_20px_rgba(168,85,247,0.55)]'
                      : basicAttackHeld
                        ? 'border-[#FFE5A0] ring-2 ring-[#38BDF8]/80 scale-95'
                        : 'border-[#DFE2ED]/55 hover:border-[#E6C875]'
                } ${basicAttackHeld ? 'scale-95' : ''}`}
              >
                <span className="absolute inset-1.5 rounded-full border border-[#E6C875]/35 pointer-events-none" />
                {passiveBasicMode === 'zoroReflect' && (
                  <span
                    data-testid="mobile-basic-passive-charges"
                    className="absolute -top-1 -right-0.5 px-1.5 py-0.5 rounded-full bg-[#fef08a] text-[#422006] border border-[#b45309] font-mono text-[10px] font-black leading-none tabular-nums shadow pointer-events-none"
                  >
                    ×{hud.reflectCharges}
                  </span>
                )}
                <svg
                  className="w-9 h-9 pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 3l2 2-10 10-2-2L19 3z" />
                  <path d="M7 13l4 4M4.5 19.5l3.5-3.5" />
                  <path d="M15 4l-1.5 1.5M19.5 8.5L18 10" stroke="#FFE5A0" />
                  <path
                    d="M6 7l1 1.5L8.5 9 7 9.5 6 11 5.5 9.5 4 9l1.5-.5L6 7z"
                    stroke="#FFE5A0"
                    strokeWidth="1.2"
                  />
                </svg>
                <span
                  className={`font-extrabold leading-none pointer-events-none mt-0.5 ${
                    passiveBasicMode ? 'text-[9px] tracking-tight' : 'text-[10px]'
                  } ${
                    passiveBasicMode === 'zoroReflect'
                      ? 'text-[#fef08a]'
                      : passiveBasicMode === 'sasukeCounter'
                        ? 'text-[#f3e8ff]'
                        : 'text-[#FFE5A0]'
                  }`}
                >
                  {passiveBasicMode === 'zoroReflect'
                    ? 'Phản Kiếm'
                    : passiveBasicMode === 'sasukeCounter'
                      ? 'Phản Công'
                      : 'Đánh'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
