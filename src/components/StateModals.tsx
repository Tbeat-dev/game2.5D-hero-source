import type { HUDState } from '../game/types';
import { getHeroSpec } from '../catalog/tanks/registry';
import { AtlasDivider, NavigationBar } from './NavigationBar';

interface StateModalsProps {
  hud: HUDState;
  onResume: () => void;
  onRestart: () => void;
  onOpenHeroSelect: () => void;
  onReturnTraining: () => void;
}

export function StateModals({
  hud,
  onResume,
  onRestart,
  onOpenHeroSelect,
  onReturnTraining,
}: StateModalsProps) {
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const safeElapsed = Math.max(
    0,
    Math.floor(Number.isFinite(hud.elapsedSeconds) ? hud.elapsedSeconds : 0)
  );
  const safeKills = Math.max(
    0,
    Math.floor(Number.isFinite(hud.kills) ? hud.kills : 0)
  );
  const mins = Math.floor(safeElapsed / 60);
  const secs = safeElapsed % 60;
  const timeLabel = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const isPvp = hud.mode === 'pvp';
  const botName = getHeroSpec(hud.botHeroId).name;

  const heading = isPaused
    ? 'Tạm Dừng'
    : isPvp
      ? isVictory
        ? 'Chiến Thắng Đấu Trường 1v1'
        : 'Thất Bại Trong Trận 1v1'
      : isVictory
        ? 'Hoàn Thành Tập Luyện'
        : 'Kết Thúc Tập Luyện';

  const subtitle = isPaused
    ? isPvp
      ? 'Trận đấu 1v1 đang tạm dừng. Sẵn sàng trở lại giao chiến?'
      : 'Phiên tập luyện 3D đang tạm dừng.'
    : isPvp
      ? isVictory
        ? `Bạn đã đánh bại Bot ${botName} trong trận quyết đấu 1v1.`
        : `Bot ${botName} đã giành phần thắng. Hãy điều chỉnh chiến thuật và tái đấu!`
      : 'Sẵn sàng tiếp tục luyện kỹ năng trên bản đồ 3D.';

  return (
    <div
      data-testid="modal-state-backdrop"
      className="fixed inset-0 z-20 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.72)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        data-testid={`modal-${hud.phase}`}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto touch-pan-y overscroll-y-contain mobile-scroll-y rounded-lg border p-6 md:p-7 text-center"
        style={{
          backgroundColor: '#111926',
          borderColor: isVictory ? 'rgba(255, 209, 102, 0.45)' : 'rgba(59, 240, 228, 0.3)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
        }}
      >
        <h2
          id="modal-title"
          data-testid="hud-result-heading"
          className="font-display-serif text-2xl md:text-3xl font-bold tracking-wide mb-2"
          style={{ color: isVictory ? '#ffd166' : isPaused ? '#eef5fc' : '#ff6b81' }}
        >
          {heading}
        </h2>
        <AtlasDivider
          variant={isVictory ? 'divider_lotus' : 'divider_crescent'}
          height={18}
          className="mb-2"
        />
        <p className="text-sm text-[#9eb2c7] mb-6">{subtitle}</p>

        {/* 4 Run Summary Stat Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-[0.85fr_1.45fr_0.75fr_0.85fr] gap-2.5 mb-4">
          <div className="rounded-md bg-[#0b111b] border border-white/10 py-3 px-2">
            <div className="text-[11px] text-[#7f95ab] font-semibold">
              CHẾ ĐỘ
            </div>
            <div data-testid="hud-result-mode" className="text-sm sm:text-base font-bold text-[#f0f6fc] tabular-nums whitespace-nowrap">
              {isPvp ? 'PvP 1v1' : 'Tập luyện'}
            </div>
          </div>
          <div className="rounded-md bg-[#0b111b] border border-white/10 py-3 px-2">
            <div className="text-[11px] text-[#7f95ab] font-semibold">
              ĐỐI THỦ
            </div>
            <div data-testid="hud-result-opponent" className="text-sm sm:text-base font-bold text-[#3bf0e4] tabular-nums whitespace-nowrap">
              {isPvp ? `Bot ${botName}` : 'Trống'}
            </div>
          </div>
          <div className="rounded-md bg-[#0b111b] border border-white/10 py-3 px-2">
            <div className="text-[11px] text-[#7f95ab] font-semibold">
              HẠ GỤC
            </div>
            <div data-testid="hud-result-kills" className="text-sm sm:text-base font-bold text-[#f0f6fc] tabular-nums">
              {safeKills}
            </div>
          </div>
          <div className="rounded-md bg-[#0b111b] border border-white/10 py-3 px-2">
            <div className="text-[11px] text-[#7f95ab] font-semibold">THỜI GIAN</div>
            <div data-testid="hud-result-time" className="text-sm sm:text-base font-bold text-[#ffd166] tabular-nums">{timeLabel}</div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {isPaused && (
            <NavigationBar
              variant="winged"
              selected
              tone="arcane"
              barHeight={48}
              data-testid="btn-resume"
              onClick={onResume}
              className="w-full font-bold text-sm text-[#f4fbff]"
            >
              Tiếp Tục (Esc)
            </NavigationBar>
          )}

          <NavigationBar
            variant={isPaused ? 'capsule_ornate' : 'winged'}
            selected={!isPaused}
            tone={isVictory ? 'gold' : 'arcane'}
            barHeight={48}
            data-start="true"
            data-testid="btn-restart"
            onClick={onRestart}
            className="w-full font-bold text-sm text-[#f4fbff]"
          >
            {isPvp ? 'Chơi Lại 1v1' : 'Đặt Lại Phiên Tập'}
          </NavigationBar>

          <NavigationBar
            variant="capsule_ornate"
            tone="silver"
            barHeight={44}
            data-testid="btn-open-select-modal"
            onClick={onOpenHeroSelect}
            className="w-full font-semibold text-sm text-[#e2ecf7]"
          >
            Đổi Tướng / Skin / Bot
          </NavigationBar>

          {isPvp && (
            <NavigationBar
              variant="capsule_wide"
              tone="silver"
              barHeight={42}
              data-testid="btn-return-training"
              onClick={onReturnTraining}
              className="w-full font-semibold text-sm text-[#6ee7b7]"
            >
              Về Tập Luyện 3D
            </NavigationBar>
          )}
        </div>
      </div>
    </div>
  );
}
