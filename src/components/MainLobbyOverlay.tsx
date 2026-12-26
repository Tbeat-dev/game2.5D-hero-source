import {
  Shield,
  Settings,
  User,
  Wrench,
  Sparkles,
  Target,
} from 'lucide-react';

interface MainLobbyOverlayProps {
  playerName: string;
  devToolsEnabled: boolean;
  onToggleDevTools: () => void;
  onEnterTraining: () => void;
  onEnterPvp: () => void;
  onOpenHeroes?: () => void;
  onOpenSettings?: () => void;
}

export function MainLobbyOverlay({
  playerName,
  devToolsEnabled,
  onToggleDevTools,
  onEnterTraining,
  onEnterPvp,
  onOpenHeroes,
  onOpenSettings,
}: MainLobbyOverlayProps) {
  return (
    <div
      data-testid="main-lobby-overlay"
      className="fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-5 overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(11,24,54,0.22) 0%, rgba(5,10,24,0.72) 68%, rgba(5,10,24,0.92) 100%)',
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-2 rounded-full border border-[#38e8ff]/40 bg-[#071127]/85 px-2.5 py-1.5 backdrop-blur-md shadow-lg">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#38e8ff]/15 border border-[#38e8ff]/50 text-[#38e8ff] shrink-0">
              <User className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="text-xs font-bold text-[#e2e8f0] truncate max-w-[110px] sm:max-w-[160px]">
              {playerName}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="btn-lobby-settings"
          aria-label="Cài đặt"
          title="Cài đặt"
          onClick={() => onOpenSettings?.()}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#38e8ff]/35 bg-[#071127]/85 text-[#a5f3fc] hover:border-[#38e8ff] hover:text-white transition-colors cursor-pointer backdrop-blur-md"
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Center CTA Cluster: PvP & Empty Training */}
      <div className="relative flex flex-col items-center justify-center gap-5 px-4 py-6 my-auto">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -inset-y-8 -z-10"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(5,10,24,0.72) 0%, rgba(5,10,24,0.42) 48%, rgba(5,10,24,0) 76%)',
          }}
        />
        <div className="text-center">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-[#fef08a] via-[#fde047] to-[#38e8ff] drop-shadow-[0_4px_18px_rgba(56,232,255,0.28)]">
            ĐẤU TRƯỜNG ANH HÙNG
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-[#cbd5e1]/85">
            Chọn Trường Thử PvP hoặc Trường Luyện Tập rỗng để test tướng
          </p>
        </div>

        <div className="w-full max-w-[340px] sm:max-w-[380px] flex flex-col gap-3">
          <button
            type="button"
            data-testid="btn-enter-pvp"
            onClick={onEnterPvp}
            className="group flex items-center justify-center gap-2.5 w-full rounded-xl border-2 border-rose-400/75 bg-gradient-to-r from-[#2e1024] via-[#4a162b] to-[#2e1024] px-5 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-rose-100 shadow-[0_0_24px_rgba(244,63,94,0.28)] hover:border-rose-300 hover:text-white active:scale-[0.99] transition-all cursor-pointer"
          >
            <Shield className="w-5 h-5 text-rose-300 group-hover:scale-110 transition-transform" aria-hidden="true" />
            <span>Trường Thử PvP (1v1)</span>
          </button>

          <button
            type="button"
            data-testid="btn-return-training"
            onClick={onEnterTraining}
            className="flex items-center justify-center gap-2 w-full rounded-xl border border-[#38e8ff]/60 bg-[#0b1836]/88 px-5 py-3 text-sm font-bold tracking-wide text-[#a5f3fc] hover:bg-[#102552] hover:border-[#38e8ff] hover:text-white active:scale-[0.99] transition-all cursor-pointer backdrop-blur-md"
          >
            <Target className="w-4 h-4 text-[#38e8ff]" aria-hidden="true" />
            <span>Trường Luyện Tập (Rỗng)</span>
          </button>

          <button
            type="button"
            data-testid="btn-lobby-heroes"
            onClick={() => onOpenHeroes?.()}
            className="flex items-center justify-center gap-1.5 w-full rounded-lg border border-[#fde047]/35 bg-[#071127]/78 px-3 py-2.5 text-xs font-bold text-[#fde047] hover:border-[#fde047]/75 hover:text-[#fef08a] transition-colors cursor-pointer backdrop-blur-md"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tướng &amp; Skin</span>
          </button>
        </div>
      </div>

      {/* Footer Bar */}
      <div className="flex items-center justify-between gap-2 text-[10px] text-[#64748b]">
        <span className="truncate">WASD di chuyển · Q/E/R kỹ năng</span>
        <button
          type="button"
          data-testid="btn-toggle-dev-tools"
          aria-pressed={devToolsEnabled}
          title="Bật/tắt công cụ Dev Tools"
          onClick={onToggleDevTools}
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold transition-colors cursor-pointer shrink-0 ${
            devToolsEnabled
              ? 'border-[#fde047]/70 bg-[#fde047]/15 text-[#fde047]'
              : 'border-white/15 bg-[#071127]/80 text-[#64748b] hover:text-[#cbd5e1] hover:border-white/30'
          }`}
        >
          <Wrench className="w-3 h-3" aria-hidden="true" />
          <span>Dev Tools</span>
        </button>
      </div>
    </div>
  );
}
