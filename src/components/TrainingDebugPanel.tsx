import { useState } from 'react';
import { exportBalanceJson } from '../game/balance.config';
import type { TrainingDebugStatsSnapshot } from '../game/trainingDebug';
import type { TrainingDummyType } from '../game/trainingDummies';

interface TrainingDebugPanelProps {
  visible: boolean;
  snapshot: TrainingDebugStatsSnapshot | null;
  onLevelUpOne: () => void;
  onGrantXp: (amount: number) => void;
  onResetLevel: () => void;
  onRespawnAllDummies: () => void;
  onAddDummyAtAim: (type: TrainingDummyType) => void;
  onRemoveNearestDummy: () => void;
  onFullRestore: () => void;
  onResetCooldowns: () => void;
  onToggleMaxCdr: () => void;
  onToggleMaxTenacity: () => void;
  onApplySelfCc: (type: 'stun' | 'slow' | 'silence', duration: number) => void;
  onSetBalanceOverride: (path: string, value: number) => void;
  onResetBalanceOverrides: () => void;
}

const DUMMY_LABELS: Record<TrainingDummyType, string> = {
  standard: 'Tiêu chuẩn',
  tank: 'Trâu',
  mobile: 'Di động',
};

export function TrainingDebugPanel({
  visible,
  snapshot,
  onLevelUpOne,
  onGrantXp,
  onResetLevel,
  onRespawnAllDummies,
  onAddDummyAtAim,
  onRemoveNearestDummy,
  onFullRestore,
  onResetCooldowns,
  onToggleMaxCdr,
  onToggleMaxTenacity,
  onApplySelfCc,
  onSetBalanceOverride,
  onResetBalanceOverrides,
}: TrainingDebugPanelProps) {
  const [dummyType, setDummyType] = useState<TrainingDummyType>('standard');
  const [copied, setCopied] = useState(false);

  if (!visible || !snapshot) return null;

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(exportBalanceJson());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      data-testid="training-debug-panel"
      className="fixed top-[156px] left-3 z-40 max-h-[calc(100vh-10.75rem)] w-80 overflow-y-auto rounded-lg border border-amber-400/25 bg-slate-950/94 p-2.5 font-mono text-[11px] leading-snug text-slate-100 shadow-xl select-none"
    >
      {/* Chỉ số hiện tại */}
      <div className="mb-2 grid grid-cols-2 gap-x-2 gap-y-0.5 border-b border-white/10 pb-2">
        <span className="text-slate-400">Cấp / XP</span>
        <span className="text-right font-semibold text-amber-300">
          Lv.{snapshot.level} ({Math.floor(snapshot.xp)}/{snapshot.xpToNext || 'MAX'})
        </span>
        <span className="text-slate-400">AD / HP / MP</span>
        <span className="text-right">
          {snapshot.ad} / {snapshot.maxHp} / {snapshot.maxMana}
        </span>
        <span className="text-slate-400">CDR</span>
        <span className="text-right text-cyan-300">
          {Math.round(snapshot.cdrPct)}% / {snapshot.cdrCapPct}%
        </span>
        <span className="text-slate-400">Tenacity</span>
        <span className="text-right text-purple-300">
          {Math.round(snapshot.tenacityPct)}% / {snapshot.tenacityCapPct}%
        </span>
        <span className="text-slate-400">CD Q / E / R</span>
        <span className="text-right">
          {snapshot.qMaxCd.toFixed(1)}s / {snapshot.eMaxCd.toFixed(1)}s / {snapshot.rMaxCd.toFixed(1)}s
        </span>
        <span className="text-slate-400">DPS (5s)</span>
        <span className="text-right font-bold text-emerald-300">
          {snapshot.dps5s.toFixed(1)}
        </span>
      </div>

      {/* Cấp độ */}
      <div className="mb-2">
        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
          Cấp độ
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onLevelUpOne}
            className="flex-1 cursor-pointer rounded bg-amber-500/20 px-1.5 py-1 text-[10px] font-semibold hover:bg-amber-500/35"
          >
            +1 Cấp
          </button>
          <button
            type="button"
            onClick={() => onGrantXp(100)}
            className="flex-1 cursor-pointer rounded bg-amber-500/20 px-1.5 py-1 text-[10px] font-semibold hover:bg-amber-500/35"
          >
            +100 XP
          </button>
          <button
            type="button"
            onClick={onResetLevel}
            className="flex-1 cursor-pointer rounded bg-white/10 px-1.5 py-1 text-[10px] hover:bg-white/20"
          >
            Về Cấp 1
          </button>
        </div>
      </div>

      {/* Hình nhân */}
      <div className="mb-2">
        <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
          <span>Hình nhân</span>
          <span className="text-slate-400">({snapshot.dummyCount})</span>
        </div>
        <div className="mb-1 flex gap-1">
          {(['standard', 'tank', 'mobile'] as TrainingDummyType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setDummyType(t)}
              className={`flex-1 cursor-pointer rounded px-1 py-0.5 text-[10px] ${
                dummyType === t
                  ? 'bg-amber-400/30 font-bold text-amber-100 ring-1 ring-amber-400/60'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {DUMMY_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onRespawnAllDummies}
            className="flex-1 cursor-pointer rounded bg-white/10 px-1 py-1 text-[10px] hover:bg-white/20"
          >
            Hồi sinh tất cả
          </button>
          <button
            type="button"
            onClick={() => onAddDummyAtAim(dummyType)}
            className="flex-1 cursor-pointer rounded bg-emerald-500/20 px-1 py-1 text-[10px] font-semibold hover:bg-emerald-500/35"
          >
            + Tại điểm ngắm
          </button>
          <button
            type="button"
            onClick={onRemoveNearestDummy}
            className="flex-1 cursor-pointer rounded bg-rose-500/20 px-1 py-1 text-[10px] hover:bg-rose-500/35"
          >
            Xóa gần nhất
          </button>
        </div>
      </div>

      {/* Nhân vật & Trần chỉ số */}
      <div className="mb-2">
        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
          Nhân vật
        </div>
        <div className="mb-1 flex gap-1">
          <button
            type="button"
            onClick={onFullRestore}
            className="flex-1 cursor-pointer rounded bg-sky-500/20 px-1.5 py-1 text-[10px] font-semibold hover:bg-sky-500/35"
          >
            Hồi đầy HP/MP
          </button>
          <button
            type="button"
            onClick={onResetCooldowns}
            className="flex-1 cursor-pointer rounded bg-sky-500/20 px-1.5 py-1 text-[10px] font-semibold hover:bg-sky-500/35"
          >
            Đặt lại CD
          </button>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onToggleMaxCdr}
            className={`flex-1 cursor-pointer rounded px-1.5 py-1 text-[10px] font-semibold ${
              snapshot.maxCdrActive
                ? 'bg-cyan-500/40 text-cyan-100 ring-1 ring-cyan-300'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            CDR tối đa: {snapshot.maxCdrActive ? 'BẬT' : 'TẮT'}
          </button>
          <button
            type="button"
            onClick={onToggleMaxTenacity}
            className={`flex-1 cursor-pointer rounded px-1.5 py-1 text-[10px] font-semibold ${
              snapshot.maxTenacityActive
                ? 'bg-purple-500/40 text-purple-100 ring-1 ring-purple-300'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            Tenacity max: {snapshot.maxTenacityActive ? 'BẬT' : 'TẮT'}
          </button>
        </div>
      </div>

      {/* Khống chế thử nghiệm */}
      <div className="mb-2">
        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
          Tự áp CC (2s)
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => onApplySelfCc('stun', 2)}
            className="flex-1 cursor-pointer rounded bg-yellow-500/20 px-1 py-1 text-[10px] hover:bg-yellow-500/35"
          >
            Choáng 2s
          </button>
          <button
            type="button"
            onClick={() => onApplySelfCc('slow', 2)}
            className="flex-1 cursor-pointer rounded bg-blue-500/20 px-1 py-1 text-[10px] hover:bg-blue-500/35"
          >
            Làm chậm 2s
          </button>
          <button
            type="button"
            onClick={() => onApplySelfCc('silence', 2)}
            className="flex-1 cursor-pointer rounded bg-fuchsia-500/20 px-1 py-1 text-[10px] hover:bg-fuchsia-500/35"
          >
            Câm lặng 2s
          </button>
        </div>
      </div>

      {/* Cân bằng */}
      <div className="border-t border-white/10 pt-2">
        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
          Cân bằng (phiên hiện tại)
        </div>
        <div className="mb-1 flex items-center justify-between gap-1">
          <span className="text-slate-300">Sát thương x{snapshot.damageMultiplier.toFixed(1)}</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() =>
                onSetBalanceOverride(
                  'globals.damageMultiplier',
                  Math.max(0.2, Number((snapshot.damageMultiplier - 0.2).toFixed(2)))
                )
              }
              className="w-6 cursor-pointer rounded bg-white/10 py-0.5 hover:bg-white/20"
            >
              -
            </button>
            <button
              type="button"
              onClick={() =>
                onSetBalanceOverride(
                  'globals.damageMultiplier',
                  Math.min(5, Number((snapshot.damageMultiplier + 0.2).toFixed(2)))
                )
              }
              className="w-6 cursor-pointer rounded bg-white/10 py-0.5 hover:bg-white/20"
            >
              +
            </button>
          </div>
        </div>

        <div className="mb-1 flex items-center justify-between gap-1">
          <span className="text-slate-300">Hồi chiêu x{snapshot.cooldownScale.toFixed(1)}</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() =>
                onSetBalanceOverride(
                  'globals.cooldownScale',
                  Math.max(0.1, Number((snapshot.cooldownScale - 0.1).toFixed(2)))
                )
              }
              className="w-6 cursor-pointer rounded bg-white/10 py-0.5 hover:bg-white/20"
            >
              -
            </button>
            <button
              type="button"
              onClick={() =>
                onSetBalanceOverride(
                  'globals.cooldownScale',
                  Math.min(3, Number((snapshot.cooldownScale + 0.1).toFixed(2)))
                )
              }
              className="w-6 cursor-pointer rounded bg-white/10 py-0.5 hover:bg-white/20"
            >
              +
            </button>
          </div>
        </div>

        <div className="mb-2 flex items-center justify-between gap-1">
          <span className="text-slate-300">HP chuẩn: {snapshot.standardDummyMaxHp}</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() =>
                onSetBalanceOverride(
                  'trainingDummies.types.standard.maxHp',
                  Math.max(100, snapshot.standardDummyMaxHp - 250)
                )
              }
              className="w-6 cursor-pointer rounded bg-white/10 py-0.5 hover:bg-white/20"
            >
              -
            </button>
            <button
              type="button"
              onClick={() =>
                onSetBalanceOverride(
                  'trainingDummies.types.standard.maxHp',
                  snapshot.standardDummyMaxHp + 250
                )
              }
              className="w-6 cursor-pointer rounded bg-white/10 py-0.5 hover:bg-white/20"
            >
              +
            </button>
          </div>
        </div>

        <div className="flex gap-1">
          <button
            type="button"
            onClick={onResetBalanceOverrides}
            className="flex-1 cursor-pointer rounded bg-white/10 px-1.5 py-1 text-[10px] hover:bg-white/20"
          >
            Đặt lại mặc định
          </button>
          <button
            type="button"
            onClick={handleCopyConfig}
            className="flex-1 cursor-pointer rounded bg-emerald-500/25 px-1.5 py-1 text-[10px] font-semibold hover:bg-emerald-500/40"
          >
            {copied ? 'Đã chép!' : 'Sao chép config'}
          </button>
        </div>
      </div>
    </div>
  );
}
