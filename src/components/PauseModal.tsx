import { Home, Pause, Play, RotateCcw, Settings } from 'lucide-react';
import type { HUDState } from '../game/types';

interface PauseModalProps {
  hud: HUDState;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onReturnLobby: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onRestart,
  onOpenSettings,
  onReturnLobby,
}: PauseModalProps) {
  if (hud.phase !== 'paused') return null;

  const stageText = hud.mode === 'pvp' ? 'Đấu Trường 1v1' : 'Trường Luyện Tập';

  return (
    <div
      data-testid="modal-state-backdrop"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050a18]/78 backdrop-blur-sm p-3 select-none"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tạm dừng"
        data-testid="modal-paused"
        className="w-full max-w-[360px] rounded-2xl border border-[#38e8ff]/55 bg-[#081228]/96 shadow-[0_20px_60px_rgba(0,0,0,0.78)] overflow-hidden"
      >
        <div className="flex flex-col items-center gap-1 px-5 pt-5 pb-3 border-b border-white/10 bg-[#0b1836]/85 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#38e8ff]/55 bg-[#38e8ff]/15 text-[#38e8ff] mb-1">
            <Pause className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2
            data-testid="hud-result-heading"
            className="text-lg sm:text-xl font-black tracking-wide text-white"
          >
            TẠM DỪNG
          </h2>
          <div className="text-xs font-bold text-[#a5f3fc]">{stageText}</div>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              data-testid="btn-resume"
              onClick={onResume}
              className="flex items-center justify-center gap-2 w-full rounded-xl border-2 border-[#38e8ff]/80 bg-gradient-to-r from-[#0e2249] to-[#133263] px-4 py-2.5 text-sm font-extrabold text-[#e0f2fe] hover:border-[#fde047] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Tiếp tục (Esc)</span>
            </button>

            <button
              type="button"
              data-testid="btn-restart"
              onClick={onRestart}
              className="flex items-center justify-center gap-2 w-full rounded-xl border border-[#fde047]/55 bg-[#0b1836]/90 px-4 py-2.5 text-sm font-bold text-[#fef08a] hover:border-[#fde047] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Chơi lại</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="btn-pause-settings"
                onClick={onOpenSettings}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0b1836]/75 px-3 py-2 text-xs font-bold text-[#cbd5e1] hover:border-[#38e8ff]/60 hover:text-white cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cài đặt</span>
              </button>

              <button
                type="button"
                data-testid="btn-pause-lobby"
                onClick={onReturnLobby}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0b1836]/75 px-3 py-2 text-xs font-bold text-[#cbd5e1] hover:border-[#fde047]/60 hover:text-white cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Về Sảnh</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
