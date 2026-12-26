import { useEffect, useState } from 'react';
import { Check, Shield, Sparkles, Sword, Wind, Crosshair, X } from 'lucide-react';
import {
  HERO_REGISTRY,
  PLAYABLE_HERO_ORDER,
} from '../catalog/tanks/registry';
import { ZORO_SKIN_LIST, type ZoroSkinId } from '../catalog/zoroCatalog';
import type { HeroId } from '../game/types';

interface HeroSelectDrawerProps {
  open: boolean;
  currentHeroId: HeroId;
  currentZoroSkin: ZoroSkinId;
  onApplyHero: (heroId: HeroId, zoroSkin: ZoroSkinId) => void;
  onClose: () => void;
}

const MAX_HP_REF = 800;
const MAX_DMG_REF = 75;
const MAX_SPD_REF = 250;
const MAX_RNG_REF = 600;

function HeroPortraitSlot({
  heroId,
  name,
  avatarUrl,
  color,
  accent,
  sizeClass = 'w-11 h-11',
}: {
  heroId: HeroId;
  name: string;
  avatarUrl?: string;
  color: string;
  accent: string;
  sizeClass?: string;
}) {
  const [imgErr, setImgErr] = useState(false);
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  useEffect(() => {
    setImgErr(false);
  }, [avatarUrl]);

  return (
    <span
      data-hero-portrait-slot={heroId}
      className={`relative ${sizeClass} rounded-xl border border-[#38e8ff]/45 overflow-hidden shrink-0 flex items-center justify-center font-black text-white shadow-inner`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${accent}cc, ${color} 72%, #050a18 100%)`,
      }}
    >
      {avatarUrl && !imgErr ? (
        <img
          src={avatarUrl}
          alt={name}
          draggable={false}
          onError={() => setImgErr(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="text-sm sm:text-base drop-shadow">{initial}</span>
      )}
    </span>
  );
}

function StatBar({
  label,
  value,
  max,
  color,
  icon,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  icon: React.ReactNode;
}) {
  const pct = Math.max(8, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="flex items-center gap-1 w-14 text-[#94a3b8] shrink-0 font-semibold">
        {icon}
        <span>{label}</span>
      </span>
      <div className="flex-1 h-1.5 rounded-full bg-[#0f172a] border border-white/10 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-200"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="w-8 text-right font-mono font-bold text-[#e2e8f0] tabular-nums shrink-0">
        {Math.round(value)}
      </span>
    </div>
  );
}

export function HeroSelectDrawer({
  open,
  currentHeroId,
  currentZoroSkin,
  onApplyHero,
  onClose,
}: HeroSelectDrawerProps) {
  const [previewHero, setPreviewHero] = useState<HeroId>(currentHeroId);
  const [previewSkin, setPreviewSkin] = useState<ZoroSkinId>(currentZoroSkin);

  useEffect(() => {
    if (open) {
      setPreviewHero(currentHeroId);
      setPreviewSkin(currentZoroSkin);
    }
  }, [open, currentHeroId, currentZoroSkin]);

  if (!open) return null;

  const spec = HERO_REGISTRY[previewHero];
  const primaryDmg = spec.attackSchool === 'energy' ? Math.max(spec.baseAp, spec.baseAd) : spec.baseAd;
  const isAlreadyEquipped =
    previewHero === currentHeroId && (previewHero !== 'zoro' || previewSkin === currentZoroSkin);

  return (
    <div
      data-testid="hero-select-drawer"
      className="fixed inset-0 z-40 flex items-center justify-center sm:justify-end bg-[#050a18]/72 backdrop-blur-sm p-2 sm:p-4 select-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chọn tướng & Skin"
        className="w-full max-w-[540px] max-h-[90dvh] flex flex-col rounded-2xl border border-[#38e8ff]/50 bg-[#081228]/96 shadow-[0_18px_60px_rgba(0,0,0,0.75)] overflow-hidden"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-[#0b1836]/90">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#fde047]/50 bg-[#fde047]/15 text-[#fde047] shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                Tướng &amp; Skin ({PLAYABLE_HERO_ORDER.length} tướng)
              </h2>
              <p className="text-[10px] text-[#a5f3fc]/80 truncate">
                Chọn tướng &amp; trang phục — mở sẵn toàn bộ kỹ năng
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="btn-close-hero-drawer"
            aria-label="Đóng"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#cbd5e1] hover:border-[#38e8ff]/70 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
          {/* Hero Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PLAYABLE_HERO_ORDER.map((hid) => {
              const h = HERO_REGISTRY[hid];
              const selected = hid === previewHero;
              const active = hid === currentHeroId;
              return (
                <button
                  key={hid}
                  type="button"
                  data-testid={`hero-card-${hid}`}
                  onClick={() => setPreviewHero(hid)}
                  className={`relative flex sm:flex-col items-center gap-2 sm:gap-1 rounded-xl border p-2 text-left sm:text-center transition-all cursor-pointer min-w-0 ${
                    selected
                      ? 'border-[#fde047]/85 bg-[#102552]/90 shadow-[0_0_16px_rgba(56,232,255,0.28)]'
                      : 'border-white/12 bg-[#0b1836]/65 hover:border-[#38e8ff]/50'
                  }`}
                >
                  <HeroPortraitSlot
                    heroId={hid}
                    name={h.name}
                    avatarUrl={h.avatarUrl}
                    color={h.color}
                    accent={h.accent}
                    sizeClass="w-10 h-10 sm:w-11 sm:h-11"
                  />
                  <div className="min-w-0 flex-1 sm:flex-none sm:w-full">
                    <div className="text-[11px] font-bold text-white truncate">{h.name}</div>
                    <div className="text-[9px] text-[#94a3b8] truncate">
                      {h.role === 'marksman' ? 'Xạ thủ' : h.role === 'mage' ? 'Pháp sư' : 'Đấu sĩ'}
                    </div>
                  </div>
                  {active && (
                    <span
                      className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#38e8ff] text-[#050a18]"
                      title="Đang sử dụng"
                    >
                      <Check className="w-2.5 h-2.5" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Detail Panel */}
          <div className="rounded-xl border border-[#38e8ff]/35 bg-[#0b1836]/80 p-3 space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <HeroPortraitSlot
                  heroId={previewHero}
                  name={spec.name}
                  avatarUrl={spec.avatarUrl}
                  color={spec.color}
                  accent={spec.accent}
                  sizeClass="w-12 h-12"
                />
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-black text-[#fef08a] truncate">
                    {spec.name}
                  </div>
                  <div className="text-[11px] text-[#a5f3fc] truncate">{spec.roleLabel}</div>
                </div>
              </div>
              <button
                type="button"
                data-testid="btn-apply-hero"
                onClick={() => {
                  onApplyHero(previewHero, previewSkin);
                  onClose();
                }}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  isAlreadyEquipped
                    ? 'border-[#38e8ff]/50 bg-[#38e8ff]/15 text-[#a5f3fc] hover:bg-[#38e8ff]/25'
                    : 'border-[#fde047]/80 bg-gradient-to-r from-[#133263] to-[#1d4580] text-[#fef08a] hover:border-[#38e8ff]'
                }`}
              >
                {isAlreadyEquipped ? 'Đang chọn' : 'Chọn tướng'}
              </button>
            </div>

            {/* Compact Stat Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
              <StatBar
                label="HP"
                value={spec.baseHp}
                max={MAX_HP_REF}
                color="#34d399"
                icon={<Shield className="w-3 h-3 text-[#34d399]" aria-hidden="true" />}
              />
              <StatBar
                label="DMG"
                value={primaryDmg}
                max={MAX_DMG_REF}
                color="#fb923c"
                icon={<Sword className="w-3 h-3 text-[#fb923c]" aria-hidden="true" />}
              />
              <StatBar
                label="Tốc"
                value={spec.speed}
                max={MAX_SPD_REF}
                color="#38bdf8"
                icon={<Wind className="w-3 h-3 text-[#38bdf8]" aria-hidden="true" />}
              />
              <StatBar
                label="Tầm"
                value={spec.attackRange}
                max={MAX_RNG_REF}
                color="#fde047"
                icon={<Crosshair className="w-3 h-3 text-[#fde047]" aria-hidden="true" />}
              />
            </div>

            {/* Skin Selector (read directly from catalog) */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                Trang phục (Catalog)
              </div>
              {previewHero === 'zoro' ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {ZORO_SKIN_LIST.map((skin) => {
                    const active = previewSkin === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        data-testid={`hero-skin-zoro-${skin.id}`}
                        onClick={() => setPreviewSkin(skin.id)}
                        className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer min-w-0 ${
                          active
                            ? 'border-[#fde047]/80 bg-[#fde047]/15 text-[#fef08a]'
                            : 'border-white/10 bg-[#050a18]/65 text-[#cbd5e1] hover:border-[#38e8ff]/50'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                          style={{ backgroundColor: skin.accentColor }}
                        />
                        <span className="text-[11px] font-bold truncate">{skin.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#050a18]/60 px-2.5 py-1.5 text-[11px] text-[#cbd5e1]">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: spec.accent }}
                  />
                  <span>Mặc định · {spec.title}</span>
                </div>
              )}
            </div>

            {/* Skill Kit Preview (all unlocked in PvP & Training) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#a5f3fc]">
                <span>Bộ kỹ năng</span>
                <span className="font-mono text-[#94a3b8]">Q · E · R</span>
              </div>
              <div
                data-testid={`hero-skills-preview-${previewHero}`}
                className="grid grid-cols-3 gap-2"
              >
                {(['q', 'e', 'r'] as const).map((slot) => {
                  const sk = spec.skills[slot];
                  return (
                    <div
                      key={slot}
                      data-testid={`hero-skill-${previewHero}-${slot}`}
                      className="rounded-lg border border-[#38e8ff]/40 bg-[#0e2249]/70 p-2 text-center"
                    >
                      <div className="flex items-center justify-center gap-1 mb-0.5">
                        <span className="rounded px-1.5 py-0.5 font-mono text-[10px] font-black bg-[#050a18] border border-white/15 text-[#fde047] leading-none">
                          {slot.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-[10px] font-bold text-white truncate" title={sk.name}>
                        {sk.shortName}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
