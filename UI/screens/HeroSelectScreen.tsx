import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  List,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { getHeroSpec, PLAYABLE_HERO_ORDER, type HeroSpec } from '../../src/catalog/tanks/registry';
import { ZORO_SKINS } from '../../src/catalog/zoroCatalog';
import { DEFAULT_BALANCE_CONFIG } from '../../src/game/balance.config';
import { getModeRules } from '../../src/game/modes';
import { formatKeyCodeLabel, type KeyBindings } from '../../src/game/keybindings';
import { getHeroStaticPreviewUrl } from '../../src/game/screenState';
import heroSelectBg from '../../src/assets/images/anime_heroes_sanctum_1797753241983.jpg';
import type { GameMode, HeroId, ZoroSkinId } from '../../src/game/types';
import { AnimeStarDiamondIcon } from '../components/AnimeIcons';
import {
  HERO_FILTER_ROLES,
  HERO_MASTERY_MAP,
  HeroMasteryEmblem,
} from '../components/HeroMasteryEmblem';
import { HeroPortrait } from '../components/HeroPortrait';
import { useViewportLayout } from '../components/useViewportLayout';

function clampRadarPct(n: number): number {
  return Math.max(12, Math.min(100, Math.round(n)));
}

function computeHeroRadarStats(spec: HeroSpec) {
  return {
    offense: clampRadarPct((spec.baseAd / 85) * 85 + (spec.attackCooldown < 0.7 ? 15 : 6)),
    durability: clampRadarPct((spec.baseHp / 950) * 95),
    ability: clampRadarPct((spec.baseAp / 90) * 82 + (spec.baseMana / 550) * 20),
    mobility: clampRadarPct((spec.speed / 260) * 95),
    range: clampRadarPct((spec.attackRange / 460) * 95),
  };
}

interface HeroSelectScreenProps {
  selectedHero: HeroId;
  selectedSkin: ZoroSkinId;
  selectedMode: GameMode;
  selectedBotHero: HeroId;
  keyBindings: KeyBindings;
  onSelectHero: (heroId: HeroId, zoroSkin?: ZoroSkinId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectBotHero: (botHero: HeroId) => void;
  onBack: () => void;
  onStart: () => void;
}

type ViewMode = 'list' | 'detail';
type DetailTab = 'info' | 'skins';
type SkillTabKey = 'P' | 'Q' | 'E' | 'R';
type SortKey = 'mastery' | 'name' | 'role';
type RoleFilterId =
  | 'all'
  | 'tank'
  | 'fighter'
  | 'assassin'
  | 'mage'
  | 'marksman'
  | 'support'
  | 'recommended';

const ROLE_CATEGORIES: { id: RoleFilterId; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'tank', label: 'Đỡ đòn' },
  { id: 'fighter', label: 'Đấu sĩ' },
  { id: 'assassin', label: 'Sát thủ' },
  { id: 'mage', label: 'Pháp sư' },
  { id: 'marksman', label: 'Xạ thủ' },
  { id: 'support', label: 'Trợ thủ' },
  { id: 'recommended', label: 'Gợi ý của tôi' },
];

const SORT_LABELS: Record<SortKey, string> = {
  mastery: 'Thông thạo',
  name: 'Tên A-Z',
  role: 'Vai trò',
};

const HERO_ROLE_COLOR: Record<HeroId, string> = {
  zoro: '#f3d98c',
  panda: '#d4e157',
  luffy: '#f43f6e',
  naruto: '#fb923c',
  kakashi: '#38e8ff',
  sasuke: '#a78bfa',
  thor: '#818cf8',
  doraemon: '#38bdf8',
  apocalypse: '#60a5fa',
  chopper: '#2ee68a',
  kurumi: '#f43f5e',
  thanhgiong: '#fbbf24',
  shadowblade: '#a78bfa',
};

const CARD_BG_MAP: Record<HeroId, string> = {
  zoro: 'radial-gradient(circle at 50% 34%, rgba(52,168,118,0.68) 0%, rgba(16,42,66,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  apocalypse:
    'radial-gradient(circle at 50% 34%, rgba(56,144,232,0.68) 0%, rgba(18,38,76,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  chopper:
    'radial-gradient(circle at 50% 34%, rgba(76,196,138,0.68) 0%, rgba(16,48,58,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  panda:
    'radial-gradient(circle at 50% 34%, rgba(164,186,78,0.62) 0%, rgba(30,44,58,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  thor: 'radial-gradient(circle at 50% 34%, rgba(144,88,242,0.7) 0%, rgba(28,28,74,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  naruto:
    'radial-gradient(circle at 50% 34%, rgba(242,148,48,0.72) 0%, rgba(54,32,52,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  kakashi:
    'radial-gradient(circle at 50% 34%, rgba(86,138,224,0.68) 0%, rgba(20,34,68,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  doraemon:
    'radial-gradient(circle at 50% 34%, rgba(56,178,242,0.72) 0%, rgba(18,42,80,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  luffy:
    'radial-gradient(circle at 50% 34%, rgba(232,74,104,0.72) 0%, rgba(48,22,52,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  sasuke:
    'radial-gradient(circle at 50% 34%, rgba(132,76,226,0.74) 0%, rgba(24,22,64,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  kurumi:
    'radial-gradient(circle at 50% 34%, rgba(225,29,72,0.72) 0%, rgba(46,12,26,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  thanhgiong:
    'radial-gradient(circle at 50% 34%, rgba(245,158,11,0.72) 0%, rgba(62,28,12,0.92) 64%, rgba(8,14,34,0.98) 100%)',
  shadowblade:
    'radial-gradient(circle at 50% 34%, rgba(124,58,237,0.74) 0%, rgba(24,16,58,0.92) 64%, rgba(8,14,34,0.98) 100%)',
};

const HERO_DIFFICULTY_MAP: Record<HeroId, number> = {
  zoro: 76,
  naruto: 70,
  sasuke: 86,
  kakashi: 88,
  thor: 58,
  doraemon: 68,
  luffy: 60,
  apocalypse: 46,
  panda: 52,
  chopper: 38,
  kurumi: 74,
  thanhgiong: 56,
  shadowblade: 82,
};

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

function resolvePosterSprite(heroId: HeroId): string {
  if (heroId === 'doraemon') {
    return '/heroes/doraemon/Sprites/Idle/rotations/south.png';
  }
  return getHeroStaticPreviewUrl(heroId);
}

/** Strip internal trailing numeric IDs like " (351201)" for clean UI display. */
function cleanSkillName(name: string): string {
  return name.replace(/\s*\(\d+\)\s*$/u, '').trim();
}

/** Crisp tapered geometric back arrow matching the reference MOBA headers. */
function SharpBackChevron({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M19 4L6 12L19 20L13.6 12L19 4Z"
        fill="currentColor"
        opacity="0.96"
      />
    </svg>
  );
}

/** 3-segment glowing stat bar matching the Detail reference layout. */
function SegmentedStatBar({
  label,
  value,
  tone = 'cyan',
  compact = false,
}: {
  label: string;
  value: number;
  tone?: 'cyan' | 'gold';
  compact?: boolean;
}) {
  const filledUnits = Math.max(0.4, Math.min(3, (value / 100) * 3));
  const fillBg =
    tone === 'gold'
      ? 'linear-gradient(90deg, #d8a24a 0%, #f3d98c 100%)'
      : 'linear-gradient(90deg, #16a5c7 0%, #38e8ff 100%)';
  const glow =
    tone === 'gold' ? '0 0 8px rgba(243,217,140,0.4)' : '0 0 8px rgba(56,232,255,0.42)';

  return (
    <div className="flex flex-col gap-1">
      <span
        className={`text-[#dce7ff] font-medium leading-none tracking-wide ${
          compact ? 'text-[10px]' : 'text-xs'
        }`}
      >
        {label}
      </span>
      <div className={`grid grid-cols-3 gap-1 ${compact ? 'w-[126px]' : 'w-[162px] sm:w-[178px]'}`}>
        {[0, 1, 2].map((segIdx) => {
          const fillPct = Math.max(0, Math.min(1, filledUnits - segIdx)) * 100;
          return (
            <div
              key={segIdx}
              className={`rounded-[2px] bg-[#1a2852]/80 overflow-hidden ${
                compact ? 'h-[5px]' : 'h-[7px]'
              }`}
            >
              {fillPct > 0 && (
                <div
                  className="h-full rounded-[2px] transition-all duration-300"
                  style={{
                    width: `${fillPct}%`,
                    background: fillBg,
                    boxShadow: glow,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HeroSelectScreen({
  selectedHero,
  selectedSkin,
  selectedMode,
  selectedBotHero,
  keyBindings,
  onSelectHero,
  onSelectMode,
  onSelectBotHero,
  onBack,
  onStart,
}: HeroSelectScreenProps) {
  const { isCompactHeight, isMobilePortrait } = useViewportLayout();
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [roleFilter, setRoleFilter] = useState<RoleFilterId>('all');
  const [sortKey, setSortKey] = useState<SortKey>('mastery');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('info');
  const [activeSkillKey, setActiveSkillKey] = useState<SkillTabKey | null>('Q');
  const [loreExpanded, setLoreExpanded] = useState(false);
  const [fullDetailsOpen, setFullDetailsOpen] = useState(false);
  const [botPickerOpen, setBotPickerOpen] = useState(false);
  const [photoMode, setPhotoMode] = useState(false);
  const [failedSprites, setFailedSprites] = useState<Record<string, boolean>>({});
  const [bgFailed, setBgFailed] = useState(false);

  const heroSpec = getHeroSpec(selectedHero);
  const botSpec = getHeroSpec(selectedBotHero);
  const mastery = HERO_MASTERY_MAP[selectedHero];
  const radar = useMemo(() => computeHeroRadarStats(heroSpec), [heroSpec]);
  const roleAccent = HERO_ROLE_COLOR[selectedHero];
  const activeSkinSpec = selectedHero === 'zoro' ? ZORO_SKINS[selectedSkin] : null;
  const stageAccent = activeSkinSpec?.accentColor ?? roleAccent;

  const filteredHeroes = useMemo(() => {
    const base = PLAYABLE_HERO_ORDER.filter((id) => {
      if (roleFilter === 'all') return true;
      if (roleFilter === 'recommended') return Boolean(HERO_MASTERY_MAP[id].recommended);
      return HERO_FILTER_ROLES[id].includes(roleFilter);
    });
    const list = [...base];
    if (sortKey === 'mastery') {
      list.sort((a, b) => {
        const ma = HERO_MASTERY_MAP[a];
        const mb = HERO_MASTERY_MAP[b];
        if (ma.tier === 'legend' && mb.tier !== 'legend') return -1;
        if (mb.tier === 'legend' && ma.tier !== 'legend') return 1;
        return mb.points - ma.points;
      });
    } else if (sortKey === 'name') {
      list.sort((a, b) => getHeroSpec(a).name.localeCompare(getHeroSpec(b).name));
    } else {
      list.sort((a, b) => getHeroSpec(a).roleLabel.localeCompare(getHeroSpec(b).roleLabel));
    }
    return list;
  }, [roleFilter, sortKey]);

  const skillEntries = useMemo(
    () => [
      {
        slot: 'P' as const,
        keyLabel: 'NT',
        name: cleanSkillName(heroSpec.passiveName),
        cooldown: 'Nội tại',
        cost: 'Miễn phí',
        iconUrl: heroSpec.passiveIconUrl ?? heroSpec.avatarUrl,
        description: heroSpec.passiveSummary,
      },
      {
        slot: 'Q' as const,
        keyLabel: formatKeyCodeLabel(keyBindings.skillQ),
        name: cleanSkillName(heroSpec.skills.q.name),
        cooldown: heroSpec.skills.q.cooldownLabel,
        cost: heroSpec.skills.q.costLabel,
        iconUrl: heroSpec.skills.q.iconUrl,
        description: heroSpec.skills.q.description,
      },
      {
        slot: 'E' as const,
        keyLabel: formatKeyCodeLabel(keyBindings.skillE),
        name: cleanSkillName(heroSpec.skills.e.name),
        cooldown: heroSpec.skills.e.cooldownLabel,
        cost: heroSpec.skills.e.costLabel,
        iconUrl: heroSpec.skills.e.iconUrl,
        description: heroSpec.skills.e.description,
      },
      {
        slot: 'R' as const,
        keyLabel: formatKeyCodeLabel(keyBindings.skillR),
        name: cleanSkillName(heroSpec.skills.r.name),
        cooldown: heroSpec.skills.r.cooldownLabel,
        cost: heroSpec.skills.r.costLabel,
        iconUrl: heroSpec.skills.r.iconUrl,
        description: heroSpec.skills.r.description,
      },
    ],
    [heroSpec, keyBindings]
  );

  const activeSkill = activeSkillKey
    ? skillEntries.find((s) => s.slot === activeSkillKey) ?? null
    : null;

  const openHeroDetail = (heroId: HeroId) => {
    onSelectHero(heroId);
    setDetailTab('info');
    setActiveSkillKey('Q');
    setLoreExpanded(false);
    setBotPickerOpen(false);
    setPhotoMode(false);
    setViewMode('detail');
  };

  const cycleDetailHero = (delta: number) => {
    const idx = PLAYABLE_HERO_ORDER.indexOf(selectedHero);
    const nextIdx = (idx + delta + PLAYABLE_HERO_ORDER.length) % PLAYABLE_HERO_ORDER.length;
    onSelectHero(PLAYABLE_HERO_ORDER[nextIdx]);
    setActiveSkillKey('Q');
  };

  const cycleActiveSkill = () => {
    const order: SkillTabKey[] = ['P', 'Q', 'E', 'R'];
    const currIdx = activeSkillKey ? order.indexOf(activeSkillKey) : -1;
    setActiveSkillKey(order[(currIdx + 1) % order.length]);
  };

  const heroEpithet = heroSpec.title.split('·')[0]?.trim() || heroSpec.roleLabel;
  const spriteUrl = resolvePosterSprite(selectedHero);
  const recentHeroes: HeroId[] = ['zoro', 'naruto', 'sasuke'];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (fullDetailsOpen) {
          e.preventDefault();
          setFullDetailsOpen(false);
          return;
        }
        if (botPickerOpen) {
          e.preventDefault();
          setBotPickerOpen(false);
          return;
        }
        if (sortMenuOpen) {
          e.preventDefault();
          setSortMenuOpen(false);
          return;
        }
        if (helpOpen) {
          e.preventDefault();
          setHelpOpen(false);
          return;
        }
        if (photoMode) {
          e.preventDefault();
          setPhotoMode(false);
          return;
        }
        if (viewMode === 'detail') {
          e.preventDefault();
          setViewMode('list');
          return;
        }
        e.preventDefault();
        onBack();
        return;
      }

      if (isEditable || fullDetailsOpen || botPickerOpen || sortMenuOpen || helpOpen) {
        return;
      }

      if (viewMode === 'detail' && !photoMode) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const idx = PLAYABLE_HERO_ORDER.indexOf(selectedHero);
          const nextIdx = (idx - 1 + PLAYABLE_HERO_ORDER.length) % PLAYABLE_HERO_ORDER.length;
          onSelectHero(PLAYABLE_HERO_ORDER[nextIdx]);
          setActiveSkillKey('Q');
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          const idx = PLAYABLE_HERO_ORDER.indexOf(selectedHero);
          const nextIdx = (idx + 1) % PLAYABLE_HERO_ORDER.length;
          onSelectHero(PLAYABLE_HERO_ORDER[nextIdx]);
          setActiveSkillKey('Q');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    fullDetailsOpen,
    botPickerOpen,
    sortMenuOpen,
    helpOpen,
    photoMode,
    viewMode,
    selectedHero,
    onBack,
    onSelectHero,
  ]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-testid="title-overlay"
        className="fixed inset-0 z-10 overflow-hidden bg-[#06091f] text-[#f5f7ff] ui-font-sans select-none flex flex-col"
      >
        <AnimatePresence mode="wait">
          {viewMode === 'list' ? (
            /* ================================================================
               VIEW 1: <ANH HÙNG> — DANH SÁCH (matched to reference 1)
               ================================================================ */
            <motion.div
              key="hero-list-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              {/* Deep sapphire-indigo anime sanctuary backdrop */}
              {!bgFailed && (
                <img
                  src={heroSelectBg}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={() => setBgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-28 saturate-[1.15] z-0 pointer-events-none"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 z-[1] pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse 64% 62% at 24% 18%, rgba(56,112,240,0.22) 0%, rgba(12,18,56,0) 70%), radial-gradient(ellipse 56% 52% at 86% 84%, rgba(128,84,220,0.22) 0%, rgba(8,12,36,0) 74%), linear-gradient(135deg, rgba(10,16,52,0.92) 0%, rgba(15,24,68,0.88) 46%, rgba(8,12,38,0.95) 100%)',
                }}
              />

              {/* Top Bar */}
              <header
                className={`relative z-30 flex items-center justify-between gap-2 shrink-0 ui-safe-top ${
                  isCompactHeight ? 'h-11 px-3' : 'h-12 sm:h-14 px-3 sm:px-6'
                }`}
              >
                <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
                  <button
                    type="button"
                    data-testid="select-back-btn"
                    onClick={onBack}
                    aria-label="Quay lại trận"
                    className="w-8 h-8 flex items-center justify-center text-[#dce7ff] hover:text-[#f3d98c] transition-colors cursor-pointer shrink-0"
                  >
                    <SharpBackChevron className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>

                  <h1
                    className={`ui-font-condensed font-bold text-[#f3d98c] tracking-wide whitespace-nowrap leading-none ${
                      isCompactHeight ? 'text-lg' : 'text-xl sm:text-2xl'
                    }`}
                  >
                    Danh sách
                  </h1>

                  <button
                    type="button"
                    aria-label="Hướng dẫn danh sách anh hùng"
                    onClick={() => setHelpOpen((o) => !o)}
                    className="hidden sm:flex w-6 h-6 rounded-full text-[#a6b9db] hover:text-[#fff0bd] items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>

                  {/* Pill: Điều chỉnh gần đây with 3 mini avatars */}
                  <button
                    type="button"
                    onClick={() => openHeroDetail(recentHeroes[0])}
                    className="hidden md:inline-flex items-center gap-2 h-8 pl-1 pr-3 rounded-full border border-[#7dd3fc]/30 bg-[#122052]/70 hover:border-[#38e8ff]/70 text-xs text-[#dce7ff] transition-colors cursor-pointer shrink-0"
                  >
                    <span className="flex items-center -space-x-1.5">
                      {recentHeroes.map((hId) => (
                        <span
                          key={hId}
                          className="w-6 h-6 rounded-full overflow-hidden border border-[#f3d98c]/70 bg-[#080f26] inline-block"
                        >
                          <HeroPortrait heroId={hId} className="w-full h-full" />
                        </span>
                      ))}
                    </span>
                    <span className="whitespace-nowrap">Điều chỉnh gần đây</span>
                  </button>
                </div>

                {/* Right controls: Owned counter, Realm pill, Sort dropdown */}
                <div className="flex items-center gap-2 sm:gap-3.5 shrink-0 whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5 text-[#dce7ff] text-xs sm:text-sm ui-font-mono font-semibold tabular-nums">
                    <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#7dd3fc]" />
                    <span>
                      {PLAYABLE_HERO_ORDER.length}/{PLAYABLE_HERO_ORDER.length}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRoleFilter('recommended')}
                    className="hidden sm:inline-flex items-center gap-1.5 h-7 px-3 rounded-full border border-[#7dd3fc]/28 bg-[#122052]/65 hover:border-[#38e8ff]/65 text-xs text-[#9ed8ff] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#38e8ff]" />
                    <span>Thánh Địa</span>
                  </button>

                  {/* Sort pill dropdown */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((o) => !o)}
                      className={`inline-flex items-center gap-1.5 rounded-full border border-[#7dd3fc]/32 bg-[#162762]/80 hover:border-[#38e8ff]/75 text-[#e6efff] transition-colors cursor-pointer ${
                        isCompactHeight ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3.5 text-xs'
                      }`}
                    >
                      <span>{SORT_LABELS[sortKey]}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-[#7dd3fc]" />
                    </button>

                    <AnimatePresence>
                      {sortMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -6, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.96 }}
                          transition={{ duration: 0.14 }}
                          className="absolute right-0 top-full mt-1.5 w-36 ui-anime-glass rounded-lg py-1 z-50"
                        >
                          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => {
                                setSortKey(k);
                                setSortMenuOpen(false);
                              }}
                              className={`w-full px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                sortKey === k
                                  ? 'text-[#f3d98c] bg-[#38e8ff]/12 font-semibold'
                                  : 'text-[#dce7ff] hover:bg-white/8'
                              }`}
                            >
                              {SORT_LABELS[k]}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </header>

              {/* Help tooltip popover */}
              <AnimatePresence>
                {helpOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="absolute top-14 left-12 z-40 max-w-xs ui-anime-glass rounded-lg p-3 text-xs text-[#d6e4ff] shadow-xl"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="leading-relaxed">
                        Chọn vai trò bên trái để lọc nhanh. Bấm vào bất kỳ thẻ anh hùng nào để mở màn hình <strong className="text-[#f3d98c]">Chi tiết</strong> xem chỉ số, kỹ năng và trang phục.
                      </p>
                      <button
                        type="button"
                        aria-label="Đóng hướng dẫn"
                        onClick={() => setHelpOpen(false)}
                        className="text-[#a6b9db] hover:text-white cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Body: Left Role Sidebar + Right Hero Portrait Grid */}
              <div
                className={`relative z-20 flex-1 min-h-0 flex ${
                  isMobilePortrait ? 'flex-col gap-2.5 px-3 pb-3 pt-1' : 'flex-row gap-3 sm:gap-5 px-3 sm:px-6 pb-3 sm:pb-5 pt-1'
                }`}
              >
                {/* Left Role Sidebar (vertical on desktop/landscape, horizontal on mobile portrait) */}
                <aside
                  aria-label="Lọc theo vai trò anh hùng"
                  className={`shrink-0 ${
                    isMobilePortrait
                      ? 'flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5'
                      : isCompactHeight
                        ? 'w-[132px] flex flex-col justify-center gap-0.5 overflow-y-auto no-scrollbar'
                        : 'w-[148px] lg:w-[168px] flex flex-col gap-1.5 pt-2 overflow-y-auto no-scrollbar'
                  }`}
                >
                  {ROLE_CATEGORIES.map((cat) => {
                    const active = roleFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setRoleFilter(cat.id)}
                        className={`relative flex items-center transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                          isMobilePortrait
                            ? `h-8 px-3 rounded-full text-xs ${
                                active
                                  ? 'bg-gradient-to-r from-[#2563eb] to-[#38e8ff]/70 text-white font-semibold shadow-[0_0_14px_rgba(56,232,255,0.4)]'
                                  : 'bg-[#121e4a]/75 text-[#a6b9db] border border-white/10'
                              }`
                            : isCompactHeight
                              ? `h-8 px-2 gap-1.5 text-[11.5px] text-left rounded-md ${
                                  active
                                    ? 'text-white font-bold'
                                    : 'text-[#a6b9db] hover:text-white'
                                }`
                              : `h-10 px-3 gap-3 text-sm text-left rounded-md ${
                                  active
                                    ? 'text-white font-bold'
                                    : 'text-[#a6b9db] hover:text-white'
                                }`
                        }`}
                      >
                        {/* Iconic luminous blue horizontal beam for active desktop/landscape tab */}
                        {!isMobilePortrait && active && (
                          <motion.span
                            layoutId="hero-role-active-glow"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 -z-10 rounded-md"
                            style={{
                              background:
                                'linear-gradient(90deg, rgba(56,189,248,0.12) 0%, rgba(37,99,235,0.42) 38%, rgba(56,232,255,0.18) 68%, transparent 100%)',
                              boxShadow: 'inset 2px 0 0 #38e8ff, 0 0 18px rgba(56,189,248,0.28)',
                            }}
                          />
                        )}

                        {!isMobilePortrait && (
                          <span className="w-4 h-4 flex items-center justify-center shrink-0">
                            {cat.id === 'all' && active ? (
                              <LayoutGrid className="w-4 h-4 text-white drop-shadow-[0_0_8px_rgba(56,232,255,0.85)]" />
                            ) : (
                              <span
                                className={`rounded-full transition-all ${
                                  active
                                    ? 'w-2 h-2 bg-[#38e8ff] shadow-[0_0_8px_#38e8ff]'
                                    : 'w-1.5 h-1.5 bg-[#5b88cf]/70'
                                }`}
                              />
                            )}
                          </span>
                        )}
                        <span className="truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </aside>

                {/* Right Main Grid of Tall Hero Cards */}
                <div className="flex-1 min-w-0 overflow-y-auto ui-scroll mobile-scroll-y pr-0.5 sm:pr-2">
                  {filteredHeroes.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-[#a6b9db]">
                      <p className="text-sm">Chưa có tướng nào trong vai trò này.</p>
                      <button
                        type="button"
                        onClick={() => setRoleFilter('all')}
                        className="px-4 py-1.5 rounded-full border border-[#38e8ff]/50 text-xs text-[#38e8ff] hover:bg-[#38e8ff]/12 cursor-pointer"
                      >
                        Xem tất cả
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`grid pb-4 ${
                        isCompactHeight
                          ? 'grid-cols-4 sm:grid-cols-5 gap-2.5'
                          : isMobilePortrait
                            ? 'grid-cols-2 gap-3'
                            : 'grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4'
                      }`}
                    >
                      {filteredHeroes.map((heroId) => {
                        const spec = getHeroSpec(heroId);
                        const m = HERO_MASTERY_MAP[heroId];
                        const isSelected = heroId === selectedHero;
                        const broken = Boolean(failedSprites[heroId]);

                        return (
                          <motion.button
                            key={heroId}
                            type="button"
                            data-testid={`hero-card-${heroId}`}
                            whileHover={{ y: -4, scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                            onClick={() => openHeroDetail(heroId)}
                            className={`group relative aspect-[3/4.05] rounded-[6px] overflow-hidden text-left cursor-pointer border transition-shadow ${
                              isSelected
                                ? 'border-[#f3d98c] shadow-[0_0_24px_rgba(243,217,140,0.4),0_12px_28px_rgba(3,6,20,0.75)]'
                                : 'border-[#f3d98c]/35 hover:border-[#f3d98c]/85 hover:shadow-[0_12px_28px_rgba(3,6,20,0.78),0_0_18px_rgba(56,232,255,0.28)]'
                            }`}
                          >
                            {/* Rich role-tinted illustration backdrop */}
                            <div
                              className="absolute inset-0"
                              style={{ background: CARD_BG_MAP[heroId] }}
                            />

                            {/* Subtle sunlit diagonal rim */}
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 opacity-30 group-hover:opacity-50 transition-opacity"
                              style={{
                                background:
                                  'linear-gradient(155deg, rgba(255,244,210,0.32) 0%, transparent 40%, rgba(56,232,255,0.16) 100%)',
                              }}
                            />

                            {/* Small gold top-edge accent indicator */}
                            {isSelected && (
                              <AnimeStarDiamondIcon
                                className="absolute top-2 right-2 w-3.5 h-3.5 text-[#fff0bd] z-10 drop-shadow-[0_0_6px_rgba(243,217,140,0.9)]"
                              />
                            )}

                            {/* Centered hero visual */}
                            <div className="relative z-10 w-full h-full flex items-center justify-center pt-3 pb-14 px-2">
                              {broken ? (
                                <HeroPortrait
                                  heroId={heroId}
                                  zoroSkin={heroId === 'zoro' ? selectedSkin : undefined}
                                  className="w-20 h-20 rounded-xl shadow-2xl"
                                />
                              ) : (
                                <img
                                  src={resolvePosterSprite(heroId)}
                                  alt={spec.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedSprites((prev) => ({ ...prev, [heroId]: true }))
                                  }
                                  className={`w-auto object-contain [image-rendering:pixelated] drop-shadow-[0_12px_20px_rgba(0,0,0,0.82)] transition-transform duration-300 group-hover:scale-110 ${
                                    isCompactHeight ? 'h-[68%]' : 'h-[72%]'
                                  }`}
                                />
                              )}
                            </div>

                            {/* Bottom dark vignette + Hero Name + Mastery emblem & progress bar */}
                            <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#080d22] via-[#0c1330]/92 to-transparent pt-8 pb-2 px-2 sm:px-2.5 flex flex-col gap-1">
                              <div
                                className={`text-center font-bold text-[#f5f7ff] group-hover:text-[#fff0bd] transition-colors leading-tight truncate ${
                                  isCompactHeight
                                    ? 'text-xs'
                                    : isMobilePortrait
                                      ? 'text-sm'
                                      : 'text-sm sm:text-base'
                                }`}
                              >
                                {spec.name}
                              </div>

                              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                                <HeroMasteryEmblem
                                  tier={m.tier}
                                  className={isCompactHeight ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'}
                                />
                                <span
                                  className={`ui-font-mono font-semibold tabular-nums leading-none ${
                                    m.tier === 'legend' ? 'text-[#f3d98c]' : 'text-[#dbe7ff]'
                                  } ${isCompactHeight ? 'text-[10px]' : 'text-[11px]'}`}
                                >
                                  {m.maxPoints === 0 ? m.points : `${m.points}/${m.maxPoints}`}
                                </span>
                              </div>
                            </div>

                            {/* Razor-thin bottom mastery progress bar */}
                            <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/15 z-20">
                              <div
                                className="h-full transition-all duration-300"
                                style={{
                                  width: `${m.pct}%`,
                                  background:
                                    m.tier === 'legend'
                                      ? 'linear-gradient(90deg, #f59e0b 0%, #fff0bd 100%)'
                                      : m.tier === 'epic'
                                        ? 'linear-gradient(90deg, #6366f1 0%, #38e8ff 100%)'
                                        : 'linear-gradient(90deg, #2563eb 0%, #38e8ff 100%)',
                                }}
                              />
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : (
            /* ================================================================
               VIEW 2: <CHI TIẾT> — HERO DETAIL (matched to reference 2)
               ================================================================ */
            <motion.div
              key="hero-detail-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              {/* Deep midnight royal-blue flowing silk background */}
              {!bgFailed && (
                <img
                  src={heroSelectBg}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={() => setBgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-18 saturate-[1.2] z-0 pointer-events-none"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 z-[1] pointer-events-none"
                style={{
                  background: `
                    radial-gradient(ellipse 52% 68% at 54% 48%, ${stageAccent}24 0%, rgba(16,24,84,0.28) 42%, rgba(3,5,22,0) 78%),
                    radial-gradient(ellipse 46% 60% at 32% 72%, rgba(68,94,255,0.26) 0%, rgba(3,5,22,0) 72%),
                    radial-gradient(ellipse 42% 48% at 80% 34%, rgba(124,78,240,0.22) 0%, rgba(3,5,22,0) 74%),
                    linear-gradient(110deg, #03061a 0%, #060d34 45%, #040826 100%)
                  `,
                }}
              />

              {/* Subtle diagonal silk wave arcs mirroring the reference energy veil */}
              <svg
                aria-hidden="true"
                viewBox="0 0 1600 900"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full z-[1] opacity-40"
              >
                <defs>
                  <linearGradient id="silkA" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0" />
                    <stop offset="45%" stopColor="#6366f1" stopOpacity="0.45" />
                    <stop offset="75%" stopColor="#a78bfa" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#38e8ff" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="silkB" x1="15%" y1="100%" x2="85%" y2="10%">
                    <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0" />
                    <stop offset="50%" stopColor="#818cf8" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#f3d98c" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M280 900 C460 660, 420 420, 740 240 C920 140, 1080 180, 1220 0"
                  stroke="url(#silkA)"
                  strokeWidth="88"
                  fill="none"
                />
                <path
                  d="M520 900 C660 620, 700 440, 960 290 C1120 190, 1280 140, 1460 20"
                  stroke="url(#silkB)"
                  strokeWidth="52"
                  fill="none"
                />
                <path
                  d="M240 900 C440 620, 560 440, 880 280 C1060 190, 1220 120, 1380 0"
                  stroke="rgba(186,230,253,0.18)"
                  strokeWidth="1.5"
                  fill="none"
                />
              </svg>

              {/* Floating Minimal Top Bar */}
              <header
                className={`relative z-30 flex items-center justify-between gap-2 shrink-0 ui-safe-top ${
                  isCompactHeight ? 'h-11 px-3' : 'h-12 sm:h-14 px-3 sm:px-6'
                }`}
              >
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    data-testid="detail-back-list-btn"
                    onClick={() => setViewMode('list')}
                    aria-label="Quay lại danh sách anh hùng"
                    className="w-8 h-8 flex items-center justify-center text-[#dce7ff] hover:text-[#f3d98c] transition-colors cursor-pointer shrink-0"
                  >
                    <SharpBackChevron className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>
                  <h1
                    className={`ui-font-condensed font-bold text-[#f3d98c] tracking-wide whitespace-nowrap leading-none ${
                      isCompactHeight ? 'text-lg' : 'text-xl sm:text-2xl'
                    }`}
                  >
                    Chi tiết
                  </h1>
                </div>

                <div className="text-[11px] font-semibold text-[#9fb3c8] uppercase tracking-wider whitespace-nowrap">
                  {selectedMode === 'pvp' ? 'Chế độ: PvP 1v1' : 'Chế độ: Tập luyện 3D'}
                </div>
              </header>

              {/* CENTER STAGE: Luminous Pedestal + Large Hero Figure + Cycle Chevrons */}
              <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center">
                <div
                  className={`relative flex flex-col items-center justify-center ${
                    isMobilePortrait
                      ? '-translate-y-16'
                      : isCompactHeight
                        ? 'translate-y-1'
                        : 'translate-y-4'
                  }`}
                >
                  {/* Soft hero aura */}
                  <div
                    aria-hidden="true"
                    className={`rounded-full absolute blur-2xl opacity-50 ${
                      isCompactHeight
                        ? 'w-44 h-44'
                        : isMobilePortrait
                          ? 'w-52 h-52'
                          : 'w-80 h-80'
                    }`}
                    style={{
                      background: `radial-gradient(circle, ${stageAccent}66 0%, transparent 72%)`,
                    }}
                  />

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${selectedHero}-${selectedSkin}`}
                      initial={{ opacity: 0, scale: 0.9, y: 14 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.94, y: -10 }}
                      transition={{ duration: 0.28, ease: EASE_OUT }}
                      className="relative z-10 flex items-center justify-center ui-anime-hero-float"
                    >
                      {failedSprites[selectedHero] ? (
                        <HeroPortrait
                          heroId={selectedHero}
                          zoroSkin={selectedHero === 'zoro' ? selectedSkin : undefined}
                          className={
                            isCompactHeight
                              ? 'w-28 h-28 rounded-2xl shadow-2xl'
                              : isMobilePortrait
                                ? 'w-32 h-32 rounded-2xl shadow-2xl'
                                : 'w-52 h-52 rounded-2xl shadow-2xl'
                          }
                        />
                      ) : (
                        <img
                          src={spriteUrl}
                          alt={heroSpec.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedSprites((prev) => ({ ...prev, [selectedHero]: true }))
                          }
                          className={`w-auto object-contain [image-rendering:pixelated] drop-shadow-[0_24px_38px_rgba(0,0,0,0.85)] ${
                            isCompactHeight
                              ? 'h-[155px]'
                              : isMobilePortrait
                                ? 'h-[180px]'
                                : 'h-[260px] lg:h-[310px]'
                          }`}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>

                  {/* Luminous elliptical stage halo anchored directly under the hero */}
                  <div
                    aria-hidden="true"
                    className={`relative pointer-events-none -mt-3 sm:-mt-5 ${
                      isCompactHeight
                        ? 'w-44 h-10'
                        : isMobilePortrait
                          ? 'w-52 h-11'
                          : 'w-72 lg:w-[340px] h-16'
                    }`}
                  >
                    <div
                      className="absolute inset-0 rounded-[50%] blur-md opacity-80"
                      style={{
                        background: `radial-gradient(ellipse at center, ${stageAccent}52 0%, rgba(56,232,255,0.18) 48%, transparent 74%)`,
                      }}
                    />
                    <svg
                      viewBox="0 0 320 64"
                      className="relative w-full h-full overflow-visible"
                      fill="none"
                    >
                      <ellipse
                        cx="160"
                        cy="34"
                        rx="144"
                        ry="20"
                        stroke="rgba(56,232,255,0.38)"
                        strokeWidth="1.2"
                      />
                      <ellipse
                        cx="160"
                        cy="34"
                        rx="108"
                        ry="13"
                        stroke={stageAccent}
                        strokeOpacity="0.58"
                        strokeWidth="1.4"
                        strokeDasharray="18 10 42 12"
                      />
                      <ellipse
                        cx="160"
                        cy="34"
                        rx="56"
                        ry="6.5"
                        fill="rgba(56,232,255,0.12)"
                      />
                    </svg>
                  </div>

                  {/* Subtle hero cycle arrows flanking the center pedestal */}
                  {!photoMode && (
                    <>
                      <button
                        type="button"
                        aria-label="Anh hùng trước"
                        onClick={() => cycleDetailHero(-1)}
                        className={`pointer-events-auto absolute top-1/2 -translate-y-1/2 z-20 w-8 h-12 flex items-center justify-center text-[#dce7ff]/60 hover:text-[#f3d98c] transition-colors cursor-pointer ${
                          isCompactHeight
                            ? '-left-10'
                            : isMobilePortrait
                              ? '-left-12'
                              : '-left-16 lg:-left-20'
                        }`}
                      >
                        <ChevronLeft className="w-7 h-7" strokeWidth={1.6} />
                      </button>
                      <button
                        type="button"
                        aria-label="Anh hùng tiếp theo"
                        onClick={() => cycleDetailHero(1)}
                        className={`pointer-events-auto absolute top-1/2 -translate-y-1/2 z-20 w-8 h-12 flex items-center justify-center text-[#dce7ff]/60 hover:text-[#f3d98c] transition-colors cursor-pointer ${
                          isCompactHeight
                            ? '-right-10'
                            : isMobilePortrait
                              ? '-right-12'
                              : '-right-16 lg:-right-20'
                        }`}
                      >
                        <ChevronRight className="w-7 h-7" strokeWidth={1.6} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* MAIN CONTENT LAYER */}
              {!photoMode && (
                <div
                  className={`pointer-events-none relative z-20 flex-1 min-h-0 flex ${
                    isMobilePortrait
                      ? 'flex-col justify-end px-4 pb-2 gap-3 overflow-y-auto no-scrollbar'
                      : 'flex-row items-center justify-between px-4 sm:px-10 lg:px-14 pb-2'
                  }`}
                >
                  {/* LEFT FLOATING INFO STACK (matches reference 2 left column) */}
                  <div
                    className={`pointer-events-auto flex flex-col ${
                      isMobilePortrait
                        ? 'order-2 gap-2.5 bg-[#050a22]/72 backdrop-blur-md border border-[#7dd3fc]/20 rounded-xl p-3'
                        : isCompactHeight
                          ? 'gap-1.5 max-w-[235px]'
                          : 'gap-3 max-w-[290px] lg:max-w-[320px]'
                    }`}
                  >
                    {/* Tabs: Chi tiết | Tr.phục */}
                    <div className="flex items-center gap-6 border-b border-white/10 pb-1.5">
                      {(
                        [
                          { id: 'info', label: 'Chi tiết' },
                          { id: 'skins', label: 'Tr.phục' },
                        ] as const
                      ).map((t) => {
                        const active = detailTab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setDetailTab(t.id)}
                            className={`relative pb-1 font-semibold transition-colors cursor-pointer ${
                              isCompactHeight ? 'text-xs' : 'text-sm'
                            } ${active ? 'text-[#f3d98c]' : 'text-[#a6b9db] hover:text-white'}`}
                          >
                            {t.label}
                            {active && (
                              <motion.span
                                layoutId="detail-left-tab-underline"
                                className="absolute -bottom-[7px] inset-x-0 h-[2px] bg-[#f3d98c] shadow-[0_0_8px_rgba(243,217,140,0.75)]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {detailTab === 'info' ? (
                      <>
                        {/* Sở trường */}
                        <div className="flex items-baseline gap-3">
                          <span
                            className={`text-[#dce7ff] font-semibold shrink-0 ${
                              isCompactHeight ? 'text-[11px]' : 'text-xs sm:text-sm'
                            }`}
                          >
                            Sở trường
                          </span>
                          <span
                            className={`text-[#f3d98c] font-medium truncate ${
                              isCompactHeight ? 'text-[11px]' : 'text-xs sm:text-sm'
                            }`}
                          >
                            {mastery.specialty}
                          </span>
                        </div>

                        {/* 4 Segmented Stat Bars */}
                        <div
                          className={
                            isMobilePortrait
                              ? 'grid grid-cols-2 gap-x-3 gap-y-2'
                              : isCompactHeight
                                ? 'grid grid-cols-2 gap-x-2.5 gap-y-1'
                                : 'flex flex-col gap-2'
                          }
                        >
                          <SegmentedStatBar
                            label="Sinh mệnh"
                            value={radar.durability}
                            compact={isCompactHeight || isMobilePortrait}
                          />
                          <SegmentedStatBar
                            label="Sát thương"
                            value={radar.offense}
                            compact={isCompactHeight || isMobilePortrait}
                          />
                          <SegmentedStatBar
                            label="Hiệu ứng kỹ năng"
                            value={radar.ability}
                            compact={isCompactHeight || isMobilePortrait}
                          />
                          <SegmentedStatBar
                            label="Độ khó"
                            value={HERO_DIFFICULTY_MAP[selectedHero]}
                            tone="gold"
                            compact={isCompactHeight || isMobilePortrait}
                          />
                        </div>

                        {/* Circular Glowing Skill Icons Row + Cycle Icon */}
                        <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                          {skillEntries.map((sk) => {
                            const active = activeSkillKey === sk.slot;
                            return (
                              <button
                                key={sk.slot}
                                type="button"
                                onClick={() =>
                                  setActiveSkillKey(active ? null : sk.slot)
                                }
                                aria-label={`Kỹ năng ${sk.keyLabel}: ${sk.name}`}
                                className={`relative rounded-full p-[2px] transition-all cursor-pointer shrink-0 ${
                                  isCompactHeight ? 'w-8 h-8' : 'w-10 h-10'
                                } ${
                                  active
                                    ? 'bg-gradient-to-br from-[#fff3c4] via-[#f3d98c] to-[#d99e2e] shadow-[0_0_14px_rgba(243,217,140,0.65)] scale-105'
                                    : 'bg-[#f3d98c]/55 hover:bg-[#38e8ff]/80'
                                }`}
                              >
                                <div className="w-full h-full rounded-full overflow-hidden bg-[#060c24] flex items-center justify-center">
                                  {sk.iconUrl ? (
                                    <img
                                      src={sk.iconUrl}
                                      alt={sk.name}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-[10px] font-bold text-[#f3d98c]">
                                      {sk.keyLabel}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            aria-label="Chuyển xem kỹ năng kế tiếp"
                            onClick={cycleActiveSkill}
                            className={`rounded-full flex items-center justify-center text-[#dce7ff] hover:text-[#38e8ff] hover:bg-white/10 transition-colors cursor-pointer ${
                              isCompactHeight ? 'w-7 h-7' : 'w-8 h-8'
                            }`}
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Compact Skill Tooltip Card when a skill circle is selected */}
                        <AnimatePresence mode="wait">
                          {activeSkill && !isCompactHeight && (
                            <motion.div
                              key={`${selectedHero}-${activeSkill.slot}`}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 4 }}
                              transition={{ duration: 0.16 }}
                              className="ui-anime-glass rounded-lg px-3 py-2 text-[11px] leading-snug max-w-[300px]"
                            >
                              <div className="flex items-baseline justify-between gap-2 mb-0.5">
                                <span className="font-bold text-[#f3d98c] truncate">
                                  {activeSkill.keyLabel} · {activeSkill.name}
                                </span>
                                <span className="ui-font-mono text-[10px] text-[#38e8ff] shrink-0">
                                  {activeSkill.cooldown}
                                </span>
                              </div>
                              <p className="text-[#d6e4ff] line-clamp-3">
                                {activeSkill.description}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Lane + Mastery Crest & Points */}
                        {!isCompactHeight && (
                          <div className="flex items-center gap-3 pt-1">
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#f3d98c]/15 border border-[#f3d98c]/45 text-[11px] text-[#f3d98c] font-semibold"
                              title="Vai trò & hệ sát thương"
                            >
                              <Swords className="w-3.5 h-3.5" />
                              {heroSpec.attackSchool === 'physical' ? 'Vật Lý' : 'Năng Lượng'}
                            </span>

                            <div className="flex items-center gap-1.5 text-xs ui-font-mono tabular-nums">
                              <HeroMasteryEmblem tier={mastery.tier} className="w-5 h-5" />
                              <span className="font-bold text-[#f5f7ff]">{mastery.points}</span>
                              {mastery.maxPoints > 0 && (
                                <span className="text-[#9eb5df]">/ {mastery.maxPoints}</span>
                              )}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      /* SKIN TAB (Tr.phục) */
                      <div className="flex flex-col gap-2 max-h-[240px] overflow-y-auto ui-scroll pr-1">
                        {selectedHero === 'zoro' ? (
                          Object.values(ZORO_SKINS).map((skin) => {
                            const active = skin.id === selectedSkin;
                            return (
                              <button
                                key={skin.id}
                                type="button"
                                onClick={() => onSelectHero('zoro', skin.id)}
                                className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#f3d98c]/16 border-[#f3d98c] shadow-[0_0_16px_rgba(243,217,140,0.22)]'
                                    : 'bg-[#09122e]/68 border-[#7dd3fc]/20 hover:border-[#38e8ff]/65'
                                }`}
                              >
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{
                                    backgroundColor: skin.accentColor,
                                    boxShadow: `0 0 8px ${skin.accentColor}`,
                                  }}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold text-[#f5f7ff] truncate">
                                    {skin.name}
                                  </div>
                                  <div className="text-[10px] text-[#a6b9db] truncate">
                                    {skin.subtitle}
                                  </div>
                                </div>
                                {active && (
                                  <span className="text-[10px] font-bold text-[#f3d98c] shrink-0">
                                    Đang dùng
                                  </span>
                                )}
                              </button>
                            );
                          })
                        ) : (
                          <div className="ui-anime-glass rounded-lg p-3 flex flex-col gap-2">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{
                                  backgroundColor: roleAccent,
                                  boxShadow: `0 0 8px ${roleAccent}`,
                                }}
                              />
                              <div>
                                <div className="text-xs font-bold text-[#f5f7ff]">
                                  Trang phục Mặc định
                                </div>
                                <div className="text-[10px] text-[#f3d98c]">Đang trang bị</div>
                              </div>
                            </div>
                            <p className="text-[11px] text-[#a6b9db]">
                              Ngoại trang giới hạn của {heroSpec.name} sẽ sớm ra mắt tại Cửa Hàng Tinh Quang.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* RIGHT FLOATING HERO TITLE BLOCK (matches reference 2 right column) */}
                  <div
                    className={`pointer-events-auto flex flex-col ${
                      isMobilePortrait
                        ? 'order-1 text-center items-center mb-auto pt-1'
                        : 'text-left items-start max-w-[270px] lg:max-w-[320px] pr-2 lg:pr-8 self-center'
                    }`}
                  >
                    <p
                      className={`text-[#dce7ff] tracking-wide leading-tight ${
                        isCompactHeight ? 'text-xs' : 'text-sm sm:text-base'
                      }`}
                    >
                      {heroEpithet}
                    </p>
                    <h2
                      data-testid="selected-hero-name"
                      className={`ui-font-condensed font-bold text-[#f3d98c] leading-none mt-1 drop-shadow-[0_4px_20px_rgba(0,0,0,0.75)] ${
                        isCompactHeight
                          ? 'text-3xl'
                          : isMobilePortrait
                            ? 'text-4xl'
                            : 'text-4xl lg:text-5xl'
                      }`}
                    >
                      {heroSpec.name}
                    </h2>

                    {/* Signature delicate diamond-tipped horizontal divider */}
                    <div
                      aria-hidden="true"
                      className={`flex items-center mt-2.5 ${
                        isMobilePortrait ? 'w-44 justify-center' : 'w-48 lg:w-60'
                      }`}
                    >
                      <span className="flex-1 h-px bg-gradient-to-r from-[#f3d98c]/85 via-[#e2ecff]/60 to-white/25" />
                      <span className="w-1.5 h-1.5 rotate-45 bg-[#e2ecff]/85 shrink-0" />
                    </div>

                    {/* Expandable Lore / Intro Bark Toggle */}
                    <button
                      type="button"
                      onClick={() => setLoreExpanded((o) => !o)}
                      aria-expanded={loreExpanded}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#b9cbee] hover:text-[#f3d98c] transition-colors cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          loreExpanded ? 'rotate-180' : ''
                        }`}
                      />
                      <span>{loreExpanded ? 'Ẩn lời thoại' : 'Lời thoại tướng'}</span>
                    </button>

                    <AnimatePresence>
                      {loreExpanded && (
                        <motion.p
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="text-xs italic text-[#e2ecff]/90 mt-1.5 max-w-[260px] leading-relaxed overflow-hidden"
                        >
                          “{heroSpec.introBark}”
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* BOTTOM ACTION DOCK (matches reference 2 circular outline icon dock) */}
              <footer
                className={`relative z-30 flex items-end justify-between gap-2 shrink-0 ui-safe-bottom ${
                  isCompactHeight ? 'px-4 pb-2 pt-1' : 'px-4 sm:px-8 pb-3 sm:pb-5 pt-2'
                }`}
              >
                {/* Bottom-left: Chi tiết (opens full stats/skills modal) */}
                {!photoMode ? (
                  <button
                    type="button"
                    onClick={() => setFullDetailsOpen(true)}
                    className="group flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span
                      className={`rounded-full border border-white/45 bg-[#08102e]/65 group-hover:border-[#38e8ff] group-hover:bg-[#38e8ff]/15 flex items-center justify-center text-[#f5f7ff] group-hover:text-[#38e8ff] transition-all ${
                        isCompactHeight ? 'w-9 h-9' : 'w-11 h-11'
                      }`}
                    >
                      <List className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#dce7ff] font-medium">
                      Chi tiết
                    </span>
                  </button>
                ) : (
                  <div />
                )}

                {/* Bottom-right: Ảnh | Thử (PVE) | PvP | Vào trận */}
                <div className="flex items-end gap-3 sm:gap-5 relative">
                  <button
                    type="button"
                    onClick={() => setPhotoMode((p) => !p)}
                    className="group flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span
                      className={`rounded-full border flex items-center justify-center transition-all ${
                        isCompactHeight ? 'w-9 h-9' : 'w-11 h-11'
                      } ${
                        photoMode
                          ? 'border-[#f3d98c] bg-[#f3d98c]/20 text-[#f3d98c]'
                          : 'border-white/40 bg-[#08102e]/60 text-[#e6efff] group-hover:border-[#38e8ff] group-hover:text-[#38e8ff]'
                      }`}
                    >
                      <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#dce7ff] font-medium">
                      {photoMode ? 'Hiện UI' : 'Ảnh'}
                    </span>
                  </button>

                  {!photoMode && (
                    <>
                      <button
                        type="button"
                        data-testid="mode-training-btn"
                        onClick={() => {
                          onSelectMode('training');
                          setBotPickerOpen(false);
                        }}
                        className="group flex flex-col items-center gap-1 cursor-pointer"
                        title="Chế độ Luyện tập trên map Vigil Square 3D"
                      >
                        <span
                          className={`rounded-full border flex items-center justify-center transition-all ${
                            isCompactHeight ? 'w-9 h-9' : 'w-11 h-11'
                          } ${
                            selectedMode === 'training'
                              ? 'border-[#34d399] bg-[#34d399]/22 text-[#d1fae5] shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                              : 'border-white/40 bg-[#08102e]/60 text-[#e6efff] group-hover:border-[#34d399]'
                          }`}
                        >
                          <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
                        </span>
                        <span
                          className={`text-[10px] sm:text-[11px] font-medium whitespace-nowrap ${
                            selectedMode === 'training' ? 'text-[#6ee7b7]' : 'text-[#dce7ff]'
                          }`}
                        >
                          Luyện 3D
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="mode-pvp-btn"
                        onClick={() => {
                          onSelectMode('pvp');
                          setBotPickerOpen((o) => !o);
                        }}
                        className="group flex flex-col items-center gap-1 cursor-pointer"
                        title={`Chế độ PvP 1v1 · Đối thủ: ${botSpec.name}`}
                      >
                        <span
                          className={`rounded-full border flex items-center justify-center transition-all ${
                            isCompactHeight ? 'w-9 h-9' : 'w-11 h-11'
                          } ${
                            selectedMode === 'pvp'
                              ? 'border-[#f43f6e] bg-[#f43f6e]/25 text-[#ffd1de] shadow-[0_0_14px_rgba(244,63,110,0.45)]'
                              : 'border-white/40 bg-[#08102e]/60 text-[#e6efff] group-hover:border-[#f43f6e]'
                          }`}
                        >
                          <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                        </span>
                        <span
                          className={`text-[10px] sm:text-[11px] font-medium ${
                            selectedMode === 'pvp' ? 'text-[#ff9fb8]' : 'text-[#dce7ff]'
                          }`}
                        >
                          PvP 1v1
                        </span>
                      </button>

                      <motion.button
                        type="button"
                        data-testid="detail-start-match-btn"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={onStart}
                        className="group flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <span
                          className={`ui-anime-play-plaque rounded-full flex items-center justify-center font-bold ${
                            isCompactHeight ? 'w-10 h-10' : 'w-12 h-12'
                          }`}
                        >
                          <Swords className="w-5 h-5 text-[#081229]" />
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-bold text-[#f3d98c] whitespace-nowrap">
                          {selectedMode === 'pvp' ? `Đấu ${botSpec.name}` : 'Vào Tập 3D'}
                        </span>
                      </motion.button>
                    </>
                  )}

                  {/* Compact PvP opponent selector popover */}
                  <AnimatePresence>
                    {botPickerOpen && selectedMode === 'pvp' && !photoMode && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                        className="absolute bottom-full right-0 mb-3 w-64 ui-anime-glass rounded-xl p-3 z-50"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-[#f3d98c]">
                            Chọn đối thủ Bot 1v1
                          </span>
                          <button
                            type="button"
                            aria-label="Đóng chọn đối thủ"
                            onClick={() => setBotPickerOpen(false)}
                            className="text-[#a6b9db] hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {PLAYABLE_HERO_ORDER.map((id) => {
                            const active = id === selectedBotHero;
                            return (
                              <button
                                key={id}
                                type="button"
                                title={getHeroSpec(id).name}
                                onClick={() => {
                                  onSelectBotHero(id);
                                  setBotPickerOpen(false);
                                }}
                                className={`w-10 h-10 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                                  active
                                    ? 'border-[#f43f6e] ring-1 ring-[#f43f6e]'
                                    : 'border-white/15 hover:border-[#38e8ff]'
                                }`}
                              >
                                <HeroPortrait heroId={id} className="w-full h-full" />
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </footer>

              {/* FULL STATS & SKILLS MODAL (triggered by bottom-left "Chi tiết" button) */}
              <AnimatePresence>
                {fullDetailsOpen && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 bg-[#03061a]/78 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Thông tin chi tiết ${heroSpec.name}`}
                    onMouseDown={(e) => {
                      if (e.target === e.currentTarget) setFullDetailsOpen(false);
                    }}
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94, y: 14 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 10 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="ui-anime-glass rounded-xl w-full max-w-xl max-h-[86dvh] overflow-y-auto ui-scroll p-4 sm:p-6"
                    >
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#f3d98c]/70 shrink-0">
                            <HeroPortrait
                              heroId={selectedHero}
                              zoroSkin={selectedHero === 'zoro' ? selectedSkin : undefined}
                              className="w-full h-full"
                            />
                          </div>
                          <div>
                            <h3 className="ui-font-condensed text-2xl font-bold text-[#f3d98c] leading-none">
                              {heroSpec.name}
                            </h3>
                            <p className="text-xs text-[#a6b9db] mt-1">{heroSpec.title}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label="Đóng bảng chi tiết"
                          onClick={() => setFullDetailsOpen(false)}
                          className="w-8 h-8 hover:bg-white/10 rounded-full flex items-center justify-center text-[#a6b9db] hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Exact numeric base stats */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 my-4">
                        {[
                          {
                            label: 'Máu tối đa',
                            value: Math.round(
                              DEFAULT_BALANCE_CONFIG.heroes[selectedHero].maxHp *
                                getModeRules(selectedMode).hpMultiplier
                            ),
                            color: '#2ee68a',
                          },
                          {
                            label: 'Năng lượng',
                            value: DEFAULT_BALANCE_CONFIG.heroes[selectedHero].maxMana,
                            color: '#38e8ff',
                          },
                          {
                            label: 'Công / Phép',
                            value: `${heroSpec.baseAd}/${heroSpec.baseAp}`,
                            color: '#f3d98c',
                          },
                          { label: 'Tầm / Tốc', value: `${heroSpec.attackRange}/${heroSpec.speed}`, color: '#a78bfa' },
                        ].map((st) => (
                          <div
                            key={st.label}
                            className="bg-[#060c24]/75 border border-white/10 rounded-lg px-2.5 py-2 text-center"
                          >
                            <div className="text-[10px] text-[#a6b9db]">{st.label}</div>
                            <div
                              className="ui-font-mono text-sm font-bold mt-0.5 tabular-nums"
                              style={{ color: st.color }}
                            >
                              {st.value}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* All 4 skills list */}
                      <div className="flex flex-col gap-2.5">
                        {skillEntries.map((sk) => (
                          <div
                            key={sk.slot}
                            className="bg-[#060c24]/65 border border-[#7dd3fc]/18 rounded-lg p-3 flex items-start gap-3"
                          >
                            <div className="w-10 h-10 rounded-full border border-[#f3d98c]/70 overflow-hidden bg-[#04081a] shrink-0 flex items-center justify-center">
                              {sk.iconUrl ? (
                                <img
                                  src={sk.iconUrl}
                                  alt={sk.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-xs font-bold text-[#f3d98c]">
                                  {sk.keyLabel}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-xs sm:text-sm font-bold text-[#f3d98c] truncate">
                                  {sk.keyLabel} · {sk.name}
                                </span>
                                <span className="ui-font-mono text-[10px] text-[#38e8ff] shrink-0">
                                  {sk.cooldown} · {sk.cost}
                                </span>
                              </div>
                              <p className="text-xs text-[#d6e4ff] leading-relaxed mt-1">
                                {sk.description}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
