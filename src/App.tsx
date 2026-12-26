import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { TrainingDebugPanel } from './components/TrainingDebugPanel';
import { trainingSnapshotsEqual, type TrainingDebugStatsSnapshot } from './game/trainingDebug';
import { GameHud } from './components/GameHud';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { HeroSelectDrawer } from './components/HeroSelectDrawer';
import { MainLobbyOverlay } from './components/MainLobbyOverlay';
import { MobaDebugOverlay } from './components/MobaDebugOverlay';
import { PauseModal } from './components/PauseModal';
import {
  SettingsModal,
  loadSavedMobileControlsMode,
  loadSavedUiMuted,
  saveMobileControlsMode,
  saveUiMuted,
  type MobileControlsMode,
} from './components/SettingsModal';
import { StateModals } from './components/StateModals';
import { WorldLoadOverlay } from './components/WorldLoadOverlay';
import { PreMatchVsScreen } from './components/celestial/PreMatchVsScreen';
import { HeroSelectScreen } from '../UI';
import { isFullscreenActive, toggleAppFullscreen } from './utils/fullscreen';
import type { MobaAutoAttackDebugSnapshot } from './game/basicAutoAttack';
import { GameEngine, type MinimapState } from './game/engine';
import {
  FLASH_SPELL_COOLDOWN,
  HEAL_SPELL_COOLDOWN,
  type KeyBindings,
  loadSavedKeyBindings,
  saveKeyBindings,
} from './game/keybindings';
import {
  collectAllUiAndIconUrls,
  globalAssetLoader,
} from './game/assetLoader';
import { collectMatchVfxManifest, collectPresentHeroIds } from './game/heroVfxManifest';
import { MatchResourceLoader } from './game/matchResourceLoader';
import { globalPerfMetrics } from './game/perfMetrics';
import {
  getActiveRafCount,
  installRafCounter,
  parseE2eSeed,
  resolveRuntimeE2eEnabled,
  type E2eTestHookApi,
} from './game/e2eHook';
import { copyUiLogReport, globalUiLog, installUiLogCapture } from './game/uiLog';
import {
  type LobbyPreferences,
  loadLobbyPreferences,
  resolveBootTargetScreen,
  saveLobbyPreferences,
  type Screen,
} from './game/screenState';
import { PLAYABLE_HERO_ORDER } from './catalog/tanks/registry';
import type { GameMode, HeroId, HUDState, ZoroSkinId } from './game/types';

declare const __APP_VERSION__: string;
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
import {
  type CameraPresetId,
  type ChunkDebugStats,
  FIXED_CAMERA_Y_ANGLE_DEG,
  GRAPHICS_PRESETS,
  type GraphicsSettings,
  MAX_CAMERA_Y_ANGLE_DEG,
  MAX_CAMERA_Y_YAW_DEG,
  MAX_RENDER_DISTANCE_M,
  MIN_CAMERA_Y_ANGLE_DEG,
  MIN_CAMERA_Y_YAW_DEG,
  MIN_RENDER_DISTANCE_M,
  type WorldLoadProgress,
  WorldRenderer,
} from './render3d/WorldRenderer';

const GFX_STORAGE_KEY = 'sylvan-sanctum-gfx-v1';

function loadSavedGraphicsSettings(): GraphicsSettings {
  try {
    const raw = localStorage.getItem(GFX_STORAGE_KEY);
    if (!raw) return { ...GRAPHICS_PRESETS.medium };
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const preset =
      parsed.preset === 'low' || parsed.preset === 'medium' || parsed.preset === 'high'
        ? parsed.preset
        : 'medium';
    const base = GRAPHICS_PRESETS[preset];
    const distRaw =
      typeof parsed.renderDistanceMeters === 'number'
        ? parsed.renderDistanceMeters
        : base.renderDistanceMeters;
    const renderDistanceMeters = Math.max(
      MIN_RENDER_DISTANCE_M,
      Math.min(MAX_RENDER_DISTANCE_M, Math.round(distRaw))
    );
    const shadows =
      parsed.shadows === 'off' || parsed.shadows === 'low' || parsed.shadows === 'high'
        ? parsed.shadows
        : base.shadows;
    const resolutionScale =
      typeof parsed.resolutionScale === 'number'
        ? Math.max(0.5, Math.min(1.0, parsed.resolutionScale))
        : base.resolutionScale;
    const brazierLights =
      typeof parsed.brazierLights === 'boolean' ? parsed.brazierLights : base.brazierLights;
    const screenShake =
      typeof parsed.screenShake === 'boolean' ? parsed.screenShake : false;
    const unlockYAxis =
      typeof parsed.unlockYAxis === 'boolean' ? parsed.unlockYAxis : base.unlockYAxis;
    const cameraYOffsetDeg = FIXED_CAMERA_Y_ANGLE_DEG;
    const yawDegRaw =
      typeof parsed.cameraYYawDeg === 'number' ? parsed.cameraYYawDeg : base.cameraYYawDeg;
    const cameraYYawDeg = Math.max(
      MIN_CAMERA_Y_YAW_DEG,
      Math.min(MAX_CAMERA_Y_YAW_DEG, Math.round(yawDegRaw))
    );
    return {
      preset,
      renderDistanceMeters,
      shadows,
      resolutionScale,
      brazierLights,
      screenShake,
      unlockYAxis,
      cameraYOffsetDeg,
      cameraYYawDeg,
    };
  } catch {
    return { ...GRAPHICS_PRESETS.medium };
  }
}

const INITIAL_HUD: HUDState = {
  phase: 'title',
  mode: 'training',
  heroId: 'zoro',
  zoroSkin: '593',
  botHeroId: 'apocalypse',
  bot: null,
  hp: 120,
  maxHp: 120,
  shield: 0,
  stamina: 100,
  maxStamina: 100,
  mana: 120,
  maxMana: 120,
  swordLevel: 1,
  wave: 1,
  maxWaves: 3,
  enemiesRemaining: 5,
  kills: 0,
  chestsOpened: 0,
  totalChests: 4,
  elapsedSeconds: 0,
  muted: false,
  bannerText: '',
  nearbyChestLabel: '',
  qCd: 0,
  qMaxCd: 10,
  qCharges: 1,
  qMaxCharges: 1,
  qRechargeTimer: 0,
  eCd: 0,
  eMaxCd: 1.5,
  eCharges: 3,
  eMaxCharges: 3,
  eRechargeTimer: 0,
  rCd: 0,
  rMaxCd: 10,
  rCharges: 1,
  rMaxCharges: 1,
  rRechargeTimer: 0,
  healCd: 0,
  healMaxCd: HEAL_SPELL_COOLDOWN,
  flashCd: 0,
  flashMaxCd: FLASH_SPELL_COOLDOWN,
  scatterShots: 0,
  parryActive: false,
  reflectCharges: 0,
  apocBurstReady: false,
  apocCastBurstCount: 0,
  auraActive: false,
  narutoShots: 0,
  narutoCloneActive: false,
  narutoCloneTimer: 0,
  narutoNineTailsActive: false,
  kakashiQShots: 0,
  kakashiBorrowedHeroId: null,
  kakashiCopyReady: false,
  kakashiEmpowerActive: false,
  kakashiStacks: 0,
  kakashiKamuiActive: false,
  doraemonFlightActive: false,
  doraemonPortalActive: false,
  luffyChanneling: false,
  luffyGear5Active: false,
  sasukeSusanooActive: false,
  sasukeIndraReady: false,
  sasukeCounterStanceActive: false,
  sasukeCounterReady: false,
  sasukeStealthActive: false,
  sasukeWards: 0,
  silenceActive: false,
  rootActive: false,
  aimingSlot: null,
  aimCanceled: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const world3dContainerRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const renderer3dRef = useRef<WorldRenderer | null>(null);
  const hpFillRef = useRef<HTMLDivElement | null>(null);
  const hpGhostRef = useRef<HTMLDivElement | null>(null);
  const manaFillRef = useRef<HTMLDivElement | null>(null);
  const lastMatchAssetUrlsRef = useRef<string[]>([]);

  const [lobbyPrefs, setLobbyPrefs] = useState<LobbyPreferences>(() => {
    const saved = loadLobbyPreferences();
    if (typeof window === 'undefined') return saved;
    const params = new URLSearchParams(window.location.search);
    const heroParam = params.get('hero') as HeroId | null;
    const modeParam = params.get('mode');
    const botParam = params.get('bot') as HeroId | null;
    return {
      ...saved,
      lastHero: heroParam && PLAYABLE_HERO_ORDER.includes(heroParam) ? heroParam : saved.lastHero,
      lastMode:
        modeParam === 'pvp'
          ? 'pvp'
          : modeParam === 'training'
            ? 'training'
            : saved.lastMode,
      lastBotHero: botParam && PLAYABLE_HERO_ORDER.includes(botParam) ? botParam : saved.lastBotHero,
    };
  });
  const [screen, setScreen] = useState<Screen>('boot');
  const [bootProgress, setBootProgress] = useState<WorldLoadProgress>({
    percent: 15,
    stageLabel: 'Đang tải giao diện và biểu tượng...',
  });
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [selectedHero, setSelectedHero] = useState<HeroId>(() => lobbyPrefs.lastHero);
  const [selectedSkin, setSelectedSkin] = useState<ZoroSkinId>(() => lobbyPrefs.lastSkin);
  const [selectedMode, setSelectedMode] = useState<GameMode>(() => lobbyPrefs.lastMode);
  const [selectedBotHero, setSelectedBotHero] = useState<HeroId>(() => lobbyPrefs.lastBotHero);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hd2d');
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() =>
    loadSavedGraphicsSettings()
  );
  const [keyBindings, setKeyBindings] = useState<KeyBindings>(() => loadSavedKeyBindings());
  const [graphicsOpen, setGraphicsOpen] = useState(false);
  const [lobbyView, setLobbyView] = useState<'lobby' | 'playing'>(() => {
    if (typeof window === 'undefined') return 'lobby';
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') || params.get('e2e') === '1' ? 'playing' : 'lobby';
  });
  const [devToolsEnabled, setDevToolsEnabled] = useState(false);
  const [heroDrawerOpen, setHeroDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileControlsMode, setMobileControlsMode] = useState<MobileControlsMode>(() =>
    loadSavedMobileControlsMode()
  );
  const [worldReady, setWorldReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState<WorldLoadProgress>({
    percent: 0,
    stageLabel: 'Đang khởi tạo bản đồ 3D...',
  });
  const [world3dError, setWorld3dError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [chunkDebugOpen, setChunkDebugOpen] = useState(false);
  const [chunkDebugStats, setChunkDebugStats] = useState<ChunkDebugStats | null>(null);
  const [mobaDebugOpen, setMobaDebugOpen] = useState(false);
  const [mobaDebugSnap, setMobaDebugSnap] = useState<MobaAutoAttackDebugSnapshot | null>(null);
  const [debugTab, setDebugTab] = useState<'moba' | 'training'>('moba');
  const [trainingDebugSnap, setTrainingDebugSnap] = useState<TrainingDebugStatsSnapshot | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(() =>
    typeof document !== 'undefined' ? isFullscreenActive(document) : false
  );
  const [isFullscreenFallback, setIsFullscreenFallback] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);

  const cameraPresetRef = useRef<CameraPresetId>(cameraPreset);
  cameraPresetRef.current = cameraPreset;
  const graphicsSettingsRef = useRef<GraphicsSettings>(graphicsSettings);
  graphicsSettingsRef.current = graphicsSettings;
  const keyBindingsRef = useRef<KeyBindings>(keyBindings);
  keyBindingsRef.current = keyBindings;
  const selectedHeroRef = useRef<HeroId>(selectedHero);
  selectedHeroRef.current = selectedHero;
  const selectedSkinRef = useRef<ZoroSkinId>(selectedSkin);
  selectedSkinRef.current = selectedSkin;
  const selectedModeRef = useRef<GameMode>(selectedMode);
  selectedModeRef.current = selectedMode;
  const selectedBotHeroRef = useRef<HeroId>(selectedBotHero);
  selectedBotHeroRef.current = selectedBotHero;
  const screenRef = useRef<Screen>(screen);
  screenRef.current = screen;
  const hudRef = useRef<HUDState>(hud);
  hudRef.current = hud;
  const graphicsOpenRef = useRef<boolean>(graphicsOpen);
  graphicsOpenRef.current = graphicsOpen;
  const lobbyViewRef = useRef<'lobby' | 'playing'>(lobbyView);
  lobbyViewRef.current = lobbyView;
  const heroDrawerOpenRef = useRef<boolean>(heroDrawerOpen);
  heroDrawerOpenRef.current = heroDrawerOpen;
  const settingsOpenRef = useRef<boolean>(settingsOpen);
  settingsOpenRef.current = settingsOpen;
  const chunkDebugOpenRef = useRef<boolean>(chunkDebugOpen);
  chunkDebugOpenRef.current = chunkDebugOpen;
  const mobaDebugOpenRef = useRef<boolean>(mobaDebugOpen);
  mobaDebugOpenRef.current = mobaDebugOpen;
  const pendingSeedRef = useRef<number | null>(
    typeof window !== 'undefined' ? parseE2eSeed(window.location.search) : null
  );

  const isGameActive = screen === 'loading' || screen === 'ingame';

  // Log screen transitions and install error/warn/rejection ring buffer capture
  useEffect(() => {
    globalUiLog.push({
      screen,
      action: 'screen_change',
      state: `mode=${selectedModeRef.current},hero=${selectedHeroRef.current},phase=${hudRef.current.phase}`,
      level: 'event',
    });
  }, [screen]);

  useEffect(() => {
    return installUiLogCapture(() => ({
      screen: screenRef.current,
      state: `mode=${selectedModeRef.current},hero=${selectedHeroRef.current},phase=${hudRef.current.phase}`,
    }));
  }, []);

  // Strictly gated E2E hook: ONLY active with VITE_E2E=1 (+ ?e2e=1) or MODE === 'test'
  useEffect(() => {
    if (!resolveRuntimeE2eEnabled()) return;
    const uninstallRaf = installRafCounter();
    const api: E2eTestHookApi = {
      getUiState: () => {
        const openModals: string[] = [];
        if (graphicsOpenRef.current) openModals.push('settings');
        if (chunkDebugOpenRef.current) openModals.push('chunk-debug');
        if (mobaDebugOpenRef.current) openModals.push('moba-debug');
        const p = hudRef.current.phase;
        if (screenRef.current === 'ingame' && (p === 'paused' || p === 'victory' || p === 'gameover')) {
          openModals.push(p);
        }
        return {
          screen: screenRef.current,
          mode: selectedModeRef.current,
          selectedHero: selectedHeroRef.current,
          selectedSkin: selectedSkinRef.current,
          selectedBotHero: selectedBotHeroRef.current,
          phase: p,
          openModals,
          activeRafCount: getActiveRafCount(),
        };
      },
      getEngineSummary: () => {
        const eng = engineRef.current;
        if (!eng) return null;
        return {
          ...eng.getEngineSummary(),
          rafActiveCount: getActiveRafCount(),
        };
      },
      setSeed: (seed: number) => {
        const normalized = Math.abs(Math.floor(Number.isFinite(seed) ? seed : 123456789)) >>> 0;
        pendingSeedRef.current = normalized;
        engineRef.current?.setDeterministicSeed(normalized);
      },
      fastForward: (seconds: number) => {
        const eng = engineRef.current;
        if (!eng || !Number.isFinite(seconds) || seconds <= 0) return;
        const clampedSeconds = Math.min(seconds, 600);
        const stepDt = 1 / 60;
        const steps = Math.max(1, Math.round(clampedSeconds / stepDt));
        for (let i = 0; i < steps; i++) {
          eng.stepExternalFrame(stepDt);
        }
      },
      forceMatchEnd: (outcome) => {
        engineRef.current?.forceMatchEndForTest(outcome);
      },
      skipLoading: () => {
        setWorldReady(true);
        setScreen((curr) => (curr === 'boot' || curr === 'loading' ? 'ingame' : curr));
      },
      listenEvents: (cb) => {
        if (cb) return globalUiLog.subscribe(cb);
        return globalUiLog.getEntries();
      },
      getActiveRafCount,
    };
    (window as unknown as Record<string, unknown>).__TEST__ = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__TEST__;
      uninstallRaf();
    };
  }, []);

  useEffect(() => {
    saveLobbyPreferences(lobbyPrefs);
  }, [lobbyPrefs]);

  useEffect(() => {
    if (screen !== 'ingame') {
      document.body.dataset.state = screen;
    }
  }, [screen]);

  // BOOT PHASE: Load ONLY foundation (fonts + UI key art & hero/skill icons).
  // Match sprites, VFX atlases, shader warmup, and audio decoding are deferred to MatchResourceLoader.
  useEffect(() => {
    if (screen !== 'boot') return;
    let cancelled = false;
    const ac = new AbortController();

    const runBoot = async () => {
      const uiAndIcons = collectAllUiAndIconUrls();

      const fontPromise =
        typeof document !== 'undefined' && 'fonts' in document
          ? Promise.race([
              document.fonts.ready.catch(() => undefined),
              new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
            ])
          : Promise.resolve();

      await Promise.all([
        fontPromise,
        globalAssetLoader.loadBatch(uiAndIcons, {
          stageLabel: 'Đang nạp giao diện và biểu tượng...',
          signal: ac.signal,
          onProgress: (p) => {
            if (cancelled) return;
            setBootProgress({
              percent: Math.max(4, Math.min(96, Math.round(p.percent))),
              stageLabel: `Đang nạp giao diện & biểu tượng (${p.loaded}/${p.total})...`,
            });
          },
        }),
      ]);
      if (cancelled) return;

      setBootProgress({ percent: 100, stageLabel: 'Sẵn sàng!' });
      setScreen(resolveBootTargetScreen(window.location.search));
    };

    void runBoot();
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [screen]);

  useEffect(() => {
    if (!isGameActive) return;
    let tick = 0;
    const id = window.setInterval(() => {
      const eng = engineRef.current;
      if (!eng) return;
      tick += 1;
      const vis = eng.getMobaDebugVisible();
      setMobaDebugOpen((prev) => (prev === vis ? prev : vis));
      if (vis) {
        const supportsDebugTab = selectedMode === 'training';
        if (!supportsDebugTab || debugTab === 'moba') {
          setMobaDebugSnap(eng.getMobaAutoAttackDebugSnapshot());
        } else if (tick % 2 === 0) {
          // Cập nhật tối đa ~5 lần/giây cho tab Luyện tập / Cân bằng
          const nextSnap = eng.getTrainingDebugStatsSnapshot();
          setTrainingDebugSnap((prev) => (trainingSnapshotsEqual(prev, nextSnap) ? prev : nextSnap));
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [isGameActive, selectedMode, debugTab]);

  // Mount GameEngine + WorldRenderer ONLY during 'loading' and 'ingame'.
  // Returning to 'lobby' or 'select' disposes WebGL resources and halts all loops completely.
  useEffect(() => {
    if (!isGameActive) {
      setWorldReady(false);
      setWorld3dError(null);
      setChunkDebugOpen(false);
      setChunkDebugStats(null);
      setMobaDebugOpen(false);
      setMobaDebugSnap(null);
      return;
    }

    const canvas = canvasRef.current;
    const container = world3dContainerRef.current;
    if (!canvas || !container) return;

    let lastHudCommitMs = 0;
    let lastHudPhase: HUDState['phase'] | null = null;
    let lastHudHero: HeroId | null = null;
    let lastLevelUpPending = 0;
    let pendingHud: HUDState | null = null;
    let hudTimerId: number | null = null;
    const commitHud = (next: HUDState) => {
      lastHudCommitMs = performance.now();
      lastHudPhase = next.phase;
      lastHudHero = next.heroId;
      lastLevelUpPending = next.levelUpModal?.pendingCount ?? 0;
      pendingHud = null;
      setHud(next);
      setSelectedHero((prev) => (prev === next.heroId ? prev : next.heroId));
    };

    const engine = new GameEngine(canvas, {
      onHudChange: (next) => {
        const now = performance.now();
        const nextPending = next.levelUpModal?.pendingCount ?? 0;
        const critical =
          next.phase !== lastHudPhase ||
          next.heroId !== lastHudHero ||
          nextPending !== lastLevelUpPending;
        if (critical || now - lastHudCommitMs >= 50) {
          if (hudTimerId !== null) {
            window.clearTimeout(hudTimerId);
            hudTimerId = null;
          }
          commitHud(next);
          return;
        }
        pendingHud = next;
        if (hudTimerId === null) {
          hudTimerId = window.setTimeout(() => {
            hudTimerId = null;
            if (!cancelled && pendingHud) {
              commitHud(pendingHud);
            }
          }, Math.max(8, 50 - (now - lastHudCommitMs)));
        }
      },
      onMeterRefs: {
        hpFill: () => hpFillRef.current,
        hpGhost: () => hpGhostRef.current,
        manaFill: () => manaFillRef.current,
      },
    });
    engine.setKeyBindings(keyBindingsRef.current);
    engine.setHeroSelection(
      selectedHeroRef.current,
      selectedSkinRef.current,
      selectedModeRef.current,
      selectedBotHeroRef.current
    );
    if (pendingSeedRef.current !== null && resolveRuntimeE2eEnabled()) {
      engine.setDeterministicSeed(pendingSeedRef.current);
    }
    engineRef.current = engine;
    engine.startLoop();

    let cancelled = false;
    let rafId: number | null = null;
    let cancelNextFrame: (() => void) | null = null;
    let renderer3d: WorldRenderer | null = null;

    try {
      renderer3d = new WorldRenderer(container);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Trình duyệt không khởi tạo được WebGL 3D';
      setWorldReady(false);
      setWorld3dError(msg);
      return () => {
        cancelled = true;
        engine.destroy();
        engineRef.current = null;
      };
    }

    renderer3dRef.current = renderer3d;
    renderer3d.attachEngine(engine);
    renderer3d.setCameraPreset(cameraPresetRef.current);
    renderer3d.setGraphicsSettings(graphicsSettingsRef.current);
    engine.setScreenShakeEnabled(graphicsSettingsRef.current.screenShake);
    renderer3d.setOnCameraYAnglesChange((pitchDeg, yawDeg) => {
      setGraphicsSettings((prev) =>
        prev.cameraYOffsetDeg === pitchDeg && prev.cameraYYawDeg === yawDeg
          ? prev
          : { ...prev, cameraYOffsetDeg: pitchDeg, cameraYYawDeg: yawDeg }
      );
    });
    engine.setExternalRenderMode(true);

    const domCanvas = renderer3d.getDomElement();
    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (cancelled) return;
      setWorldReady(false);
      setWorld3dError('Kết nối đồ họa WebGL bị gián đoạn. Bấm Thử Lại để khởi động lại.');
    };
    domCanvas.addEventListener('webglcontextlost', onContextLost);

    setWorldReady(false);
    setWorld3dError(null);
    setLoadProgress({ percent: 4, stageLabel: 'Đang khởi tạo cảnh 3D...' });

    let lastTime = performance.now();
    const renderLoop = (now: number) => {
      if (cancelled || !renderer3d) return;
      try {
        const dt = Math.min(Math.max((now - lastTime) / 1000, 0.0001), 0.05);
        lastTime = now;
        engine.stepExternalFrame(dt);
        renderer3d.renderFrameFromEngine(engine, dt);
      } catch (err: unknown) {
        console.error('[RenderLoop] Frame failed:', err);
        const msg = err instanceof Error ? err.message : 'Lỗi kết xuất khung hình 3D';
        setWorld3dError(msg);
        return;
      }
      if (renderer3d.isSoftwareRenderer()) {
        cancelNextFrame = renderer3d.afterDraw(() => {
          if (!cancelled) renderLoop(performance.now());
        });
      } else {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    const matchAbort = new AbortController();
    const matchHeroId = selectedHeroRef.current;
    const matchSkinId = selectedSkinRef.current;
    const matchMode = selectedModeRef.current;
    const matchBotHeroId = selectedBotHeroRef.current;
    const matchAssetReq = {
      heroId: matchHeroId,
      zoroSkin: matchSkinId,
      mode: matchMode,
      botHeroId: matchBotHeroId,
    };
    const matchManifest = collectMatchVfxManifest(matchAssetReq);
    lastMatchAssetUrlsRef.current = [];

    const matchLoader = new MatchResourceLoader({
      loadImages: async (heroes, opts) => {
        const manifest = collectMatchVfxManifest({
          heroId: heroes[0] ?? matchHeroId,
          zoroSkin: opts.zoroSkin,
          mode: matchMode,
          botHeroId: matchBotHeroId,
          extraHeroIds: heroes.slice(1),
        });
        const iconUrls = opts.mapAssets ? [...manifest.iconUrls, ...opts.mapAssets] : manifest.iconUrls;
        await Promise.all([
          globalAssetLoader.loadBatch(iconUrls, {
            stageLabel: 'Đang nạp biểu tượng kỹ năng...',
            signal: opts.signal,
          }),
          renderer3d.prepareMatchImages(heroes, opts.zoroSkin, opts.onProgress, matchMode),
        ]);
      },
      estimateHeroAtlasBytes: (heroId, zoroSkin) =>
        renderer3d.estimateHeroAtlasBytes(heroId, zoroSkin),
      estimateBaseVramBytes: () => renderer3d.estimateBaseVramBytes(),
      warmupHeroRigs: (heroes) => {
        renderer3d.warmupHeroRigsAndPools(heroes);
      },
      uploadAndWarmupShaders: async (heroes, opts) => {
        await renderer3d.uploadAndWarmupMatchShaders(heroes, opts);
      },
      enqueueMatchAudio: (heroes, playerHeroId) => {
        engine.enqueueMatchAudioForHeroes(heroes, playerHeroId ?? matchHeroId);
      },
    });

    const runFullMatchLoad = async () => {
      const presentHeroes = collectPresentHeroIds(matchAssetReq);
      await matchLoader.loadForMatch({
        heroes: presentHeroes,
        playerHeroId: matchHeroId,
        zoroSkin: matchSkinId,
        qualityTier: graphicsSettingsRef.current.preset,
        signal: matchAbort.signal,
        onProgress: (progress) => {
          if (!cancelled) {
            setLoadProgress({
              percent: Math.max(4, Math.min(98, Math.round(progress.percent))),
              stageLabel: progress.stageLabel,
            });
          }
        },
      });
      if (cancelled || !renderer3d) return;

      engine.setExternal3DCollision(renderer3d.buildExternalCollisionConfig());
      engine.startNewGame(matchHeroId, matchSkinId, matchMode, matchBotHeroId);
      if (loadSavedUiMuted() && !hudRef.current.muted) {
        engine.toggleMute();
      }
      renderer3d.requestImmediateSync();
      setLoadProgress({ percent: 100, stageLabel: 'Sẵn sàng chiến đấu!' });
      setWorldReady(true);
      lastTime = performance.now();
      renderLoop(lastTime);
      setScreen('ingame');
    };

    void runFullMatchLoad().catch((err: unknown) => {
      if (cancelled) return;
      console.error('[MatchBoot] load failed:', err);
      const msg = err instanceof Error ? err.message : 'Không tải được map 3D';
      setWorld3dError(msg);
    });

    const activeRenderer = renderer3d;
    const debugApi = {
      getStats: () => activeRenderer.getChunkDebugStats(),
      getPerf: () => activeRenderer.getPerfSnapshot(),
      resetPerf: () => activeRenderer.resetPerfSession(),
      getShaderWarmup: () => activeRenderer.getShaderWarmupSummary(),
      getAudioDecodeStats: () => engine.getAudioDecodeStats(),
      getAssetStats: () => globalAssetLoader.getStats(),
      getPreloadedHeroes: () => activeRenderer.getPreloadedHeroIds(),
      getVfxManifest: () => matchManifest,
      setHeroForPerf: async (heroId: HeroId, mode: GameMode = 'training') => {
        selectedHeroRef.current = heroId;
        setSelectedHero(heroId);
        selectedModeRef.current = mode;
        setSelectedMode(mode);
        await matchLoader.preloadAdditionalHero(heroId, matchSkinId, matchAbort.signal);
        engine.startNewGame(heroId, matchSkinId, mode, matchBotHeroId);
        activeRenderer.requestImmediateSync();
      },
      castSkillForPerf: (slot: 'q' | 'e' | 'r') => {
        const snap = engine.getSnapshot();
        const aimX = snap.player.x + Math.cos(snap.player.facingAngle) * 180;
        const aimY = snap.player.y + Math.sin(snap.player.facingAngle) * 180;
        engine.debugFullRestorePlayer();
        engine.debugResetSkillCooldowns();
        globalPerfMetrics.beginSkillCast(snap.player.heroId, slot);
        return engine.castActorSkill(snap.player.id, slot, aimX, aimY);
      },
      setCulling: (enabled: boolean, bypassFrustum = false) => {
        activeRenderer.setChunkCullingEnabled(enabled, bypassFrustum);
        setChunkDebugStats(activeRenderer.getChunkDebugStats());
      },
      toggleDebug: () => {
        const next = activeRenderer.toggleChunkDebug();
        setChunkDebugOpen(next);
        setChunkDebugStats(next ? activeRenderer.getChunkDebugStats() : null);
        return next;
      },
      setStressVfx: (count: number) => {
        activeRenderer.setDebugStressVfxCount(count);
      },
    };
    (window as unknown as Record<string, unknown>).__sylvanDebug = debugApi;

    return () => {
      cancelled = true;
      matchAbort.abort();
      if (hudTimerId !== null) {
        window.clearTimeout(hudTimerId);
        hudTimerId = null;
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
      cancelNextFrame?.();
      cancelNextFrame = null;
      domCanvas.removeEventListener('webglcontextlost', onContextLost);
      delete (window as unknown as Record<string, unknown>).__sylvanDebug;
      activeRenderer.setOnCameraYAnglesChange(null);
      engine.clearAimPoint();
      engine.setExternalRenderMode(false);
      engine.setExternal3DCollision(null);
      activeRenderer.dispose();
      renderer3dRef.current = null;
      engine.destroy();
      engineRef.current = null;
      if (lastMatchAssetUrlsRef.current.length > 0) {
        globalAssetLoader.disposeUrls(lastMatchAssetUrlsRef.current);
        lastMatchAssetUrlsRef.current = [];
      }
    };
  }, [isGameActive, loadAttempt]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'F3') {
        e.preventDefault();
        const r = renderer3dRef.current;
        if (!r) return;
        const next = r.toggleChunkDebug();
        setChunkDebugOpen(next);
        setChunkDebugStats(next ? r.getChunkDebugStats() : null);
        return;
      }
      if (e.code === 'F8') {
        e.preventDefault();
        void copyUiLogReport(APP_VERSION).then(({ ok }) => {
          setFullscreenNotice(
            ok
              ? 'Đã sao chép nhật ký lỗi UI (F8) vào bộ nhớ tạm.'
              : 'Không thể sao chép nhật ký lỗi tự động.'
          );
        });
        return;
      }
      if (e.code === 'Backquote') {
        e.preventDefault();
        renderer3dRef.current?.toggleAttackZoneDebug();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      const nativeActive = isFullscreenActive(document);
      if (nativeActive) {
        setIsFullscreenFallback(false);
        setIsFullscreen(true);
        setFullscreenNotice(null);
      } else {
        setIsFullscreen(isFullscreenFallback);
      }
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    document.addEventListener('mozfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      document.removeEventListener('mozfullscreenchange', syncFullscreen);
    };
  }, [isFullscreenFallback]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isFullscreen) {
      document.documentElement.dataset.appFullscreen = 'true';
    } else {
      delete document.documentElement.dataset.appFullscreen;
    }
    if (isFullscreenFallback) {
      document.documentElement.dataset.appFullscreenFallback = 'true';
    } else {
      delete document.documentElement.dataset.appFullscreenFallback;
    }
  }, [isFullscreen, isFullscreenFallback]);

  useEffect(() => {
    if (!fullscreenNotice) return;
    const id = window.setTimeout(() => setFullscreenNotice(null), 7000);
    return () => window.clearTimeout(id);
  }, [fullscreenNotice]);

  useEffect(() => {
    if (!isFullscreenFallback) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setIsFullscreenFallback(false);
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isFullscreenFallback]);

  useEffect(() => {
    if (!chunkDebugOpen) return;
    const sync = () => {
      const r = renderer3dRef.current;
      if (r) setChunkDebugStats(r.getChunkDebugStats());
    };
    sync();
    const id = window.setInterval(sync, 250);
    return () => window.clearInterval(id);
  }, [chunkDebugOpen]);

  useEffect(() => {
    renderer3dRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    renderer3dRef.current?.setGraphicsSettings(graphicsSettings);
    engineRef.current?.setScreenShakeEnabled(graphicsSettings.screenShake);
    try {
      localStorage.setItem(GFX_STORAGE_KEY, JSON.stringify(graphicsSettings));
    } catch {
      // Ignore storage quota errors
    }
    setLobbyPrefs((prev) =>
      prev.screenShakeEnabled === graphicsSettings.screenShake
        ? prev
        : { ...prev, screenShakeEnabled: graphicsSettings.screenShake }
    );
  }, [graphicsSettings]);

  useEffect(() => {
    engineRef.current?.setKeyBindings(keyBindings);
    saveKeyBindings(keyBindings);
  }, [keyBindings]);

  useEffect(() => {
    engineRef.current?.setInputPaused(graphicsOpen || heroDrawerOpen || settingsOpen);
  }, [graphicsOpen, heroDrawerOpen, settingsOpen]);

  // Capture-phase Escape priority chain
  useEffect(() => {
    const onCaptureKey = (e: KeyboardEvent) => {
      if (screenRef.current !== 'ingame') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Escape') {
        if (heroDrawerOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          setHeroDrawerOpen(false);
          return;
        }
        if (settingsOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          setSettingsOpen(false);
          return;
        }
        if (graphicsOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          setGraphicsOpen(false);
          return;
        }
        if (lobbyViewRef.current !== 'playing') {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        const ph = hudRef.current.phase;
        if (ph === 'playing' || ph === 'paused') {
          e.preventDefault();
          e.stopPropagation();
          engineRef.current?.togglePause();
          return;
        }
      }
    };
    window.addEventListener('keydown', onCaptureKey, true);
    return () => window.removeEventListener('keydown', onCaptureKey, true);
  }, []);

  const handleUpdateLobbyPrefs = (patch: Partial<LobbyPreferences>) => {
    if (patch.lastMode) {
      setSelectedMode(patch.lastMode);
    }
    if (patch.screenShakeEnabled !== undefined) {
      setGraphicsSettings((g) => ({
        ...g,
        screenShake: patch.screenShakeEnabled!,
      }));
    }
    setLobbyPrefs((prev) => {
      const next = { ...prev, ...patch };
      if (patch.qualityPreference && patch.qualityPreference !== 'auto') {
        setGraphicsSettings((g) => ({
          ...g,
          ...GRAPHICS_PRESETS[patch.qualityPreference as 'low' | 'medium' | 'high'],
          screenShake: g.screenShake,
          unlockYAxis: g.unlockYAxis,
          cameraYOffsetDeg: g.cameraYOffsetDeg,
          cameraYYawDeg: g.cameraYYawDeg,
        }));
      }
      return next;
    });
  };

  const handleSelectHero = (heroId: HeroId, zoroSkin?: ZoroSkinId) => {
    setSelectedHero(heroId);
    if (zoroSkin) {
      setSelectedSkin(zoroSkin);
    }
    setLobbyPrefs((prev) => ({
      ...prev,
      lastHero: heroId,
      lastSkin: zoroSkin ?? prev.lastSkin,
    }));
  };

  const handleSelectMode = (mode: GameMode) => {
    setSelectedMode(mode);
    setLobbyPrefs((prev) => ({ ...prev, lastMode: mode }));
  };

  const handleSelectBotHero = (botHero: HeroId) => {
    setSelectedBotHero(botHero);
    setLobbyPrefs((prev) => ({ ...prev, lastBotHero: botHero }));
  };

  const handleEnterLoading = () => {
    setGraphicsOpen(false);
    setWorldReady(false);
    setWorld3dError(null);
    setLoadProgress({ percent: 4, stageLabel: 'Đang chuẩn bị tài nguyên trận đấu...' });
    setLoadAttempt((prev) => prev + 1);
    setScreen('loading');
  };

  const handleSwitchMode = (targetMode: GameMode) => {
    setGraphicsOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    selectedModeRef.current = targetMode;
    setSelectedMode(targetMode);
    setLobbyPrefs((prev) => ({ ...prev, lastMode: targetMode }));
    setWorldReady(false);
    setWorld3dError(null);
    setLoadProgress({
      percent: 4,
      stageLabel:
        targetMode === 'pvp'
          ? 'Đang khởi tạo Đấu trường 1v1...'
          : 'Đang khởi tạo Trường Luyện Tập...',
    });
    setLoadAttempt((prev) => prev + 1);
    setScreen('loading');
  };

  const handleOpenHeroSelect = () => {
    setGraphicsOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setScreen('select');
  };

  const handleReturnTraining = () => {
    handleSwitchMode('training');
  };

  const handleToggleFullscreen = () => {
    void toggleAppFullscreen(document, isFullscreenFallback, {
      fallbackElement: mainRef.current,
      onScrollHideChrome: () => {
        try {
          window.scrollTo(0, 1);
        } catch {
          // Ignore scroll errors
        }
      },
      onFallbackNotice: (reason) => {
        setFullscreenNotice(
          reason === 'unsupported'
            ? 'Trình duyệt trên thiết bị này không hỗ trợ toàn màn hình web (ví dụ iPhone/iPad Safari). Bấm Chia sẻ → "Thêm vào MH chính" để chơi toàn màn hình.'
            : 'Trình duyệt hoặc khung xem hiện tại đang chặn toàn màn hình. Hãy mở trực tiếp bằng Chrome hoặc Safari.'
        );
      },
    }).then(({ active, usedFallback }) => {
      setIsFullscreenFallback(usedFallback);
      setIsFullscreen(active);
      if (!usedFallback) {
        setFullscreenNotice(null);
      }
    });
  };

  return (
    <MotionConfig reducedMotion="user">
    <main
      ref={mainRef}
      data-screen={screen}
      data-testid={`screen-${screen}`}
      className="relative w-screen h-dvh overflow-hidden bg-[#0c121b]"
    >
      {/* Game canvas & 3D WebGL container ONLY mount during loading & ingame */}
      {isGameActive && (
        <div className="fixed inset-0">
          <canvas
            ref={canvasRef}
            data-testid="game-canvas"
            tabIndex={0}
            className="block w-full h-full outline-none opacity-0 pointer-events-none"
          />
          <div
            ref={world3dContainerRef}
            data-testid="game-3d-container"
            className="fixed inset-0 block pointer-events-auto"
          />
        </div>
      )}

      {fullscreenNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="fullscreen-notice"
          className="fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 w-[min(92vw,26rem)] z-40 pointer-events-none ui-panel-brass rounded-lg flex items-start gap-2.5 px-3.5 py-2.5 text-xs leading-snug text-[#f3efe6]"
        >
          <span className="flex-1">{fullscreenNotice}</span>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setFullscreenNotice(null)}
            className="shrink-0 p-0.5 rounded text-[#a6b4c8] hover:text-white cursor-pointer pointer-events-auto"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {screen === 'select' && (
        <HeroSelectScreen
          selectedHero={selectedHero}
          selectedSkin={selectedSkin}
          selectedMode={selectedMode}
          selectedBotHero={selectedBotHero}
          keyBindings={keyBindings}
          onSelectHero={handleSelectHero}
          onSelectMode={handleSelectMode}
          onSelectBotHero={handleSelectBotHero}
          onBack={handleEnterLoading}
          onStart={handleEnterLoading}
        />
      )}

      {screen === 'ingame' && lobbyView === 'lobby' && (
        <MainLobbyOverlay
          playerName={selectedHero.toUpperCase()}
          devToolsEnabled={devToolsEnabled}
          onToggleDevTools={() => {
            setDevToolsEnabled((prev) => {
              const next = !prev;
              if (!next) {
                engineRef.current?.toggleMobaBasicDebug(false);
                setMobaDebugOpen(false);
              }
              return next;
            });
          }}
          onEnterTraining={() => {
            setLobbyView('playing');
            handleSwitchMode('training');
          }}
          onEnterPvp={() => {
            setLobbyView('playing');
            handleSwitchMode('pvp');
          }}
          onOpenHeroes={() => {
            setHeroDrawerOpen(true);
          }}
          onOpenSettings={() => {
            setSettingsOpen(true);
          }}
        />
      )}

      {screen === 'ingame' && lobbyView === 'playing' && hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          keyBindings={keyBindings}
          hpFillRef={hpFillRef}
          hpGhostRef={hpGhostRef}
          manaFillRef={manaFillRef}
          mobileControlsMode={mobileControlsMode}
          onToggleMute={() => {
            const nextMuted = !hudRef.current.muted;
            engineRef.current?.toggleMute();
            saveUiMuted(nextMuted);
          }}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={() => {
            engineRef.current?.startNewGame(selectedHero, selectedSkin, selectedMode, selectedBotHero);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onSkillAimStart={(slot) => engineRef.current?.startTouchSkillAim(slot) ?? false}
          onSkillAimMove={(slot, nx, ny, canceled) =>
            engineRef.current?.updateTouchSkillAim(slot, nx, ny, canceled)
          }
          onSkillAimRelease={(slot, smartCast) =>
            engineRef.current?.releaseTouchSkillAim(slot, smartCast)
          }
          onSkillAimCancel={() => engineRef.current?.cancelSkillAim()}
          onBasicAttackHoldChange={(held) => engineRef.current?.setMobileBasicAttackHeld(held)}
          onMoveJoystickChange={(x, y) => engineRef.current?.setMobileMoveVector(x, y)}
          onTriggerHeal={() => engineRef.current?.triggerHudHeal()}
          onTriggerFlash={() => engineRef.current?.triggerHudFlash()}
          onTriggerDodge={() => engineRef.current?.triggerHudDodge()}
          onSwitchHero={(heroId) => engineRef.current?.switchPlayerHero(heroId)}
          onOpenHeroSelect={() => setHeroDrawerOpen(true)}
          onSwitchMode={handleSwitchMode}
          getMinimapState={(): MinimapState =>
            engineRef.current?.getMinimapState() ?? {
              playerX: 0.5,
              playerY: 0.5,
              playerFacing: 0,
              bot: null,
              enemies: [],
              chests: [],
            }
          }
          getFps={() => renderer3dRef.current?.getFps() ?? 0}
        />
      )}

      {mobaDebugOpen &&
        devToolsEnabled &&
        lobbyView === 'playing' &&
        screen === 'ingame' &&
        hud.phase !== 'title' &&
        selectedMode === 'training' && (
        <div
          data-testid="training-debug-tabs"
          className="fixed top-[118px] left-3 z-40 flex w-80 items-center gap-1 rounded-lg border border-white/15 bg-slate-950/94 p-1 font-mono text-[10px] shadow-lg select-none"
        >
          <button
            type="button"
            onClick={() => {
              setDebugTab('moba');
              setMobaDebugSnap(engineRef.current?.getMobaAutoAttackDebugSnapshot() ?? null);
            }}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded px-1.5 py-1 font-semibold transition-colors ${
              debugTab === 'moba'
                ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-400/50'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            MOBA Đánh thường
          </button>
          <button
            type="button"
            onClick={() => {
              setDebugTab('training');
              setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
            }}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded px-1.5 py-1 font-semibold transition-colors ${
              debugTab === 'training'
                ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-400/50'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Luyện tập / Cân bằng
          </button>
          <button
            type="button"
            aria-label="Đóng bảng debug"
            onClick={() => {
              engineRef.current?.toggleMobaBasicDebug(false);
              setMobaDebugOpen(false);
            }}
            className="cursor-pointer rounded px-1.5 py-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      <MobaDebugOverlay
        visible={
          mobaDebugOpen &&
          devToolsEnabled &&
          lobbyView === 'playing' &&
          screen === 'ingame' &&
          hud.phase !== 'title' &&
          (selectedMode !== 'training' || debugTab === 'moba')
        }
        snapshot={mobaDebugSnap}
        onSetASOverride={(asOverride, bonusASOverride) => {
          engineRef.current?.setMobaDebugAS(asOverride, bonusASOverride);
          setMobaDebugSnap(engineRef.current?.getMobaAutoAttackDebugSnapshot() ?? null);
        }}
        onClose={() => {
          engineRef.current?.toggleMobaBasicDebug(false);
          setMobaDebugOpen(false);
        }}
      />

      {selectedMode === 'training' && (
        <TrainingDebugPanel
          visible={
            mobaDebugOpen &&
            devToolsEnabled &&
            lobbyView === 'playing' &&
            screen === 'ingame' &&
            hud.phase !== 'title' &&
            debugTab === 'training'
          }
          snapshot={trainingDebugSnap}
          onLevelUpOne={() => {
            engineRef.current?.debugLevelUpOne();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onGrantXp={(amount) => {
            engineRef.current?.debugGrantXp(amount);
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onResetLevel={() => {
            engineRef.current?.debugResetPlayerLevel();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onRespawnAllDummies={() => {
            engineRef.current?.debugRespawnAllDummies();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onAddDummyAtAim={(type) => {
            engineRef.current?.debugAddDummyAtAim(type);
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onRemoveNearestDummy={() => {
            engineRef.current?.debugRemoveNearestDummy();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onFullRestore={() => {
            engineRef.current?.debugFullRestorePlayer();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onResetCooldowns={() => {
            engineRef.current?.debugResetSkillCooldowns();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onToggleMaxCdr={() => {
            engineRef.current?.debugToggleMaxCdr();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onToggleMaxTenacity={() => {
            engineRef.current?.debugToggleMaxTenacity();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onApplySelfCc={(type, duration) => {
            engineRef.current?.debugApplySelfCc(type, duration);
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onSetBalanceOverride={(path, value) => {
            engineRef.current?.debugApplyBalanceOverride(path, value);
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
          onResetBalanceOverrides={() => {
            engineRef.current?.debugResetBalanceOverrides();
            setTrainingDebugSnap(engineRef.current?.getTrainingDebugStatsSnapshot() ?? null);
          }}
        />
      )}

      {screen === 'ingame' && lobbyView === 'playing' && hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => {
            engineRef.current?.startNewGame(selectedHero, selectedSkin, selectedMode, selectedBotHero);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onReturnLobby={() => {
            setLobbyView('lobby');
          }}
        />
      )}

      {screen === 'ingame' && lobbyView === 'playing' && hud.phase !== 'paused' && (
        <StateModals
          hud={hud}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => {
            engineRef.current?.startNewGame(selectedHero, selectedSkin, selectedMode, selectedBotHero);
          }}
          onOpenHeroSelect={() => setHeroDrawerOpen(true)}
          onReturnTraining={handleReturnTraining}
        />
      )}

      <HeroSelectDrawer
        open={heroDrawerOpen}
        currentHeroId={selectedHero}
        currentZoroSkin={selectedSkin}
        onApplyHero={(heroId, zoroSkin) => {
          handleSelectHero(heroId, zoroSkin);
          if (engineRef.current && hud.phase === 'playing') {
            engineRef.current.switchPlayerHero(heroId);
          }
        }}
        onClose={() => setHeroDrawerOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        muted={hud.muted}
        devToolsEnabled={devToolsEnabled}
        mobileControlsMode={mobileControlsMode}
        onToggleMute={() => {
          const nextMuted = !hudRef.current.muted;
          engineRef.current?.toggleMute();
          saveUiMuted(nextMuted);
        }}
        onToggleDevTools={() => {
          setDevToolsEnabled((prev) => {
            const next = !prev;
            if (!next) {
              engineRef.current?.toggleMobaBasicDebug(false);
              setMobaDebugOpen(false);
            }
            return next;
          });
        }}
        onChangeMobileControlsMode={(mode) => {
          setMobileControlsMode(mode);
          saveMobileControlsMode(mode);
        }}
        onOpenAdvancedGraphics={() => {
          setSettingsOpen(false);
          setGraphicsOpen(true);
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <GraphicsSettingsModal
        open={graphicsOpen}
        settings={graphicsSettings}
        keyBindings={keyBindings}
        cameraPreset={cameraPreset}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onChangeCameraPreset={setCameraPreset}
        onChange={setGraphicsSettings}
        onChangeKeyBindings={setKeyBindings}
        onCopyErrorLog={async () => {
          const { ok } = await copyUiLogReport(APP_VERSION);
          return ok;
        }}
        onClose={() => {
          setGraphicsOpen(false);
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        }}
      />

      {chunkDebugOpen && chunkDebugStats && (
        <div
          data-testid="chunk-debug-hud"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none ui-panel rounded-lg px-3.5 py-2 text-[11px] ui-font-mono text-[#f3efe6] tabular-nums"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-[#38bdf8]">
              CHUNK DEBUG ({chunkDebugStats.chunkCullingEnabled ? 'ON' : 'OFF'})
            </span>
            <span>
              Chunks:{' '}
              <strong className="text-white">
                {chunkDebugStats.visibleChunks}/{chunkDebugStats.totalChunks}
              </strong>
            </span>
            <span>
              Pos: ({chunkDebugStats.currentCx}, {chunkDebugStats.currentCz}) · key=
              {chunkDebugStats.currentChunkKey}
            </span>
            <span>
              LOD0:{chunkDebugStats.lod0Chunks} · LOD1:{chunkDebugStats.lod1Chunks} · LOD2:
              {chunkDebugStats.lod2Chunks} · Arena:{chunkDebugStats.arenaChunks}
            </span>
            <span>
              Calls: <strong className="text-[#ffd166]">{chunkDebugStats.drawCalls}</strong>
            </span>
            <span>
              Tris:{' '}
              <strong className="text-[#ffd166]">
                {chunkDebugStats.triangles.toLocaleString('en-US')}
              </strong>
            </span>
            <span>
              FPS: <strong className="text-[#6ee7b7]">{chunkDebugStats.fps}</strong>{' '}
              <span className="text-[#9fb3c8]">({chunkDebugStats.renderMs}ms)</span>
            </span>
            {chunkDebugStats.activeVfxCount > 0 && (
              <span>VFX: {chunkDebugStats.activeVfxCount}</span>
            )}
          </div>
          {chunkDebugStats.perf && (
            <div className="mt-1 flex flex-wrap items-center gap-3 text-[10px] text-[#cbd5e1] border-t border-white/10 pt-1">
              <span>
                Prog:<strong className="text-white">{chunkDebugStats.perf.rendererInfo.programs}</strong>
              </span>
              <span>
                Geo:<strong className="text-white">{chunkDebugStats.perf.rendererInfo.geometries}</strong>
              </span>
              <span>
                Tex:<strong className="text-white">{chunkDebugStats.perf.rendererInfo.textures}</strong>
              </span>
              <span>
                CTex:<strong className="text-amber-200">{chunkDebugStats.perf.canvasTextureTotal}</strong>
                {chunkDebugStats.perf.canvasTextureDuringCast > 0 && (
                  <span className="text-rose-300">(+{chunkDebugStats.perf.canvasTextureDuringCast})</span>
                )}
              </span>
              <span>
                Dec:<strong className="text-cyan-200">{chunkDebugStats.perf.decodeAudioDataTotal}</strong>
                {chunkDebugStats.perf.decodeAudioDataDuringCast > 0 && (
                  <span className="text-rose-300">(+{chunkDebugStats.perf.decodeAudioDataDuringCast})</span>
                )}
              </span>
              <span>
                VRAM:<strong className="text-emerald-200">{chunkDebugStats.perf.estimatedVramMb}MB</strong>
              </span>
              <span>
                ft:<strong className="text-white">{chunkDebugStats.perf.frameTimes.avgMs}</strong>/p95:{chunkDebugStats.perf.frameTimes.p95Ms}/p99:{chunkDebugStats.perf.frameTimes.p99Ms}ms
              </span>
            </div>
          )}
          <div className="mt-1 flex items-center gap-3 text-[10px] text-[#9fb3c8]">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-xs bg-[#22d3ee]" /> Arena
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-xs bg-[#34d399]" /> LOD0 (Đầy đủ)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-xs bg-[#fbbf24]" /> LOD1 (Tắt cỏ)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-xs bg-[#60a5fa]" /> LOD2 (Silhouette)
            </span>
            <span className="ml-auto opacity-75">F3 để ẩn</span>
          </div>
        </div>
      )}

      {screen === 'boot' && (
        <WorldLoadOverlay
          progress={bootProgress}
          ready={false}
          error={null}
          onRetry={() => setScreen('boot')}
        />
      )}

      {screen === 'loading' && (
        <PreMatchVsScreen
          playerName={lobbyPrefs.playerName}
          selectedHero={selectedHero}
          selectedSkin={selectedSkin}
          selectedMode={selectedMode}
          selectedBotHero={selectedBotHero}
          progress={loadProgress}
          ready={worldReady}
          error={world3dError}
          onRetry={() => setLoadAttempt((prev) => prev + 1)}
          onCancel={handleOpenHeroSelect}
        />
      )}

      {screen === 'ingame' && world3dError && (
        <div
          role="alert"
          data-testid="runtime-3d-error"
          className="fixed inset-x-4 top-20 z-50 mx-auto max-w-md rounded-xl border border-rose-500/60 bg-[#0b1018]/95 p-4 text-center text-sm text-rose-100 shadow-2xl"
        >
          <div className="mb-1 font-bold text-rose-300">Lỗi khởi tạo cảnh 3D</div>
          <p className="mb-3 text-xs text-slate-300 break-words">{world3dError}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setWorld3dError(null);
                setLoadAttempt((prev) => prev + 1);
                setScreen('loading');
              }}
              className="rounded-lg border border-amber-400/70 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => {
                setWorld3dError(null);
                setLobbyView('lobby');
              }}
              className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              Về Sảnh Chính
            </button>
          </div>
        </div>
      )}
    </main>
    </MotionConfig>
  );
}
