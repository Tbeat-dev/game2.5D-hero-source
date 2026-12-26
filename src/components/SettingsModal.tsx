import { Settings, SlidersHorizontal, Smartphone, Volume2, VolumeX, Wrench, X } from 'lucide-react';

export type MobileControlsMode = 'auto' | 'always' | 'hidden';

export const UI_MUTED_STORAGE_KEY = 'sylvan-sanctum-ui-muted-v1';
export const MOBILE_CONTROLS_STORAGE_KEY = 'sylvan-sanctum-mobile-controls-v1';

export function loadSavedUiMuted(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(UI_MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveUiMuted(muted: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(UI_MUTED_STORAGE_KEY, muted ? '1' : '0');
    }
  } catch {
    // ignore storage errors
  }
}

export function loadSavedMobileControlsMode(): MobileControlsMode {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(MOBILE_CONTROLS_STORAGE_KEY) : null;
    if (raw === 'always' || raw === 'hidden' || raw === 'auto') return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveMobileControlsMode(mode: MobileControlsMode): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MOBILE_CONTROLS_STORAGE_KEY, mode);
    }
  } catch {
    // ignore storage errors
  }
}

interface SettingsModalProps {
  open: boolean;
  muted: boolean;
  devToolsEnabled: boolean;
  mobileControlsMode: MobileControlsMode;
  onToggleMute: () => void;
  onToggleDevTools: () => void;
  onChangeMobileControlsMode: (mode: MobileControlsMode) => void;
  onOpenAdvancedGraphics?: () => void;
  onClose: () => void;
}

const MOBILE_OPTIONS: { id: MobileControlsMode; label: string }[] = [
  { id: 'auto', label: 'Tự động' },
  { id: 'always', label: 'Luôn hiện' },
  { id: 'hidden', label: 'Ẩn' },
];

export function SettingsModal({
  open,
  muted,
  devToolsEnabled,
  mobileControlsMode,
  onToggleMute,
  onToggleDevTools,
  onChangeMobileControlsMode,
  onOpenAdvancedGraphics,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050a18]/78 backdrop-blur-sm p-2 sm:p-4 select-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cài đặt"
        className="w-full max-w-[400px] flex flex-col rounded-2xl border border-[#38e8ff]/50 bg-[#081228]/96 shadow-[0_18px_60px_rgba(0,0,0,0.72)] overflow-hidden"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-[#0b1836]/90">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38e8ff]/45 bg-[#38e8ff]/15 text-[#38e8ff]">
              <Settings className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-sm sm:text-base font-extrabold text-white">Cài đặt</h2>
          </div>
          <button
            type="button"
            data-testid="btn-close-settings-modal"
            aria-label="Đóng"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#cbd5e1] hover:border-[#38e8ff]/70 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Audio Mute Toggle (independent of [M] ZoneMapModal) */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#0b1836]/75 px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#38e8ff] shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">Âm thanh</div>
                <div className="text-[10px] text-[#94a3b8]">Lưu tự động (độc lập phím M)</div>
              </div>
            </div>
            <button
              type="button"
              data-testid="btn-settings-toggle-mute"
              aria-pressed={!muted}
              onClick={onToggleMute}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                muted
                  ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                  : 'border-[#38e8ff]/65 bg-[#38e8ff]/20 text-[#a5f3fc]'
              }`}
            >
              {muted ? 'Đang tắt' : 'Đang bật'}
            </button>
          </div>

          {/* Dev Tools Toggle (synced with MainLobbyOverlay) */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#0b1836]/75 px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Wrench
                className={`w-4 h-4 shrink-0 ${devToolsEnabled ? 'text-[#fde047]' : 'text-[#64748b]'}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">Dev Tools</div>
                <div className="text-[10px] text-[#94a3b8]">Hiện bảng debug Wave/Quái/MOBA</div>
              </div>
            </div>
            <button
              type="button"
              data-testid="btn-settings-toggle-devtools"
              aria-pressed={devToolsEnabled}
              onClick={onToggleDevTools}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                devToolsEnabled
                  ? 'border-[#fde047]/70 bg-[#fde047]/20 text-[#fef08a]'
                  : 'border-white/15 bg-white/5 text-[#94a3b8]'
              }`}
            >
              {devToolsEnabled ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          {/* Mobile Touch Controls */}
          <div className="rounded-xl border border-white/12 bg-[#0b1836]/75 px-3 py-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#38e8ff] shrink-0" aria-hidden="true" />
              <div>
                <div className="text-xs font-bold text-white">Nút cảm ứng Mobile</div>
                <div className="text-[10px] text-[#94a3b8]">Cần gạt di chuyển trên HUD</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {MOBILE_OPTIONS.map((opt) => {
                const active = mobileControlsMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`btn-mobile-controls-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => onChangeMobileControlsMode(opt.id)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#38e8ff]/80 bg-[#38e8ff]/20 text-[#e0f2fe]'
                        : 'border-white/10 bg-[#050a18]/70 text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {onOpenAdvancedGraphics && (
            <button
              type="button"
              data-testid="btn-open-advanced-graphics"
              onClick={onOpenAdvancedGraphics}
              className="flex items-center justify-center gap-2 w-full rounded-xl border border-[#fde047]/35 bg-[#0b1836]/80 px-3 py-2.5 text-xs font-bold text-[#fde047] hover:border-[#fde047]/75 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đồ họa &amp; Phím tắt nâng cao</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
