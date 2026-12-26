import type { HeroId } from '../../src/game/types';

export type MasteryTier = 'legend' | 'epic' | 'elite' | 'adept';

export interface HeroMasteryInfo {
  points: number;
  maxPoints: number; // 0 means maxed legend tier
  tier: MasteryTier;
  pct: number;
  specialty: string;
  recentAdjusted?: boolean;
  recommended?: boolean;
}

/** Deterministic mastery & role metadata mapped strictly to the existing 10-hero roster. */
export const HERO_MASTERY_MAP: Record<HeroId, HeroMasteryInfo> = {
  zoro: {
    points: 673,
    maxPoints: 0,
    tier: 'legend',
    pct: 100,
    specialty: 'Áp sát / Bùng nổ',
    recentAdjusted: true,
    recommended: true,
  },
  naruto: {
    points: 1285,
    maxPoints: 2000,
    tier: 'epic',
    pct: 64,
    specialty: 'Cơ động / Phân thân',
    recentAdjusted: true,
    recommended: true,
  },
  sasuke: {
    points: 1151,
    maxPoints: 2000,
    tier: 'epic',
    pct: 58,
    specialty: 'Dồn sát thương / Khống chế',
    recentAdjusted: true,
    recommended: true,
  },
  thor: {
    points: 1112,
    maxPoints: 2000,
    tier: 'epic',
    pct: 56,
    specialty: 'Cấu rỉa / Choáng diện rộng',
  },
  doraemon: {
    points: 876,
    maxPoints: 2000,
    tier: 'epic',
    pct: 44,
    specialty: 'Kiểm soát / Hỗ trợ',
  },
  luffy: {
    points: 615,
    maxPoints: 2000,
    tier: 'epic',
    pct: 31,
    specialty: 'Đỡ đòn / Đẩy lùi',
    recommended: true,
  },
  apocalypse: {
    points: 987,
    maxPoints: 1000,
    tier: 'elite',
    pct: 99,
    specialty: 'Liên xạ / Cấu rỉa',
    recommended: true,
  },
  panda: {
    points: 916,
    maxPoints: 1000,
    tier: 'elite',
    pct: 92,
    specialty: 'Hút máu / Chống chịu',
  },
  kakashi: {
    points: 822,
    maxPoints: 1000,
    tier: 'elite',
    pct: 82,
    specialty: 'Sao chép / Tàng hình',
  },
  chopper: {
    points: 811,
    maxPoints: 1000,
    tier: 'adept',
    pct: 81,
    specialty: 'Hồi phục / Hộ vệ',
    recommended: true,
  },
  kurumi: {
    points: 940,
    maxPoints: 2000,
    tier: 'epic',
    pct: 47,
    specialty: 'Phân thân / Thời gian',
    recentAdjusted: true,
    recommended: true,
  },
  thanhgiong: {
    points: 980,
    maxPoints: 2000,
    tier: 'epic',
    pct: 49,
    specialty: 'Xuyên thấu / Giải khống',
    recentAdjusted: true,
    recommended: true,
  },
  shadowblade: {
    points: 1020,
    maxPoints: 2000,
    tier: 'epic',
    pct: 51,
    specialty: 'Ám sát / Ảnh Năng',
    recentAdjusted: true,
    recommended: true,
  },
};

export const HERO_FILTER_ROLES: Record<HeroId, string[]> = {
  zoro: ['fighter'],
  panda: ['tank', 'fighter'],
  luffy: ['tank', 'fighter'],
  naruto: ['assassin'],
  kakashi: ['assassin'],
  sasuke: ['assassin'],
  thor: ['mage'],
  doraemon: ['mage', 'support'],
  apocalypse: ['marksman'],
  chopper: ['support'],
  kurumi: ['marksman', 'mage'],
  thanhgiong: ['marksman', 'fighter'],
  shadowblade: ['assassin', 'mage'],
};

/** Compact winged MOBA mastery emblem SVG matching the reference card crests. */
export function HeroMasteryEmblem({
  tier,
  className = 'w-5 h-5',
}: {
  tier: MasteryTier;
  className?: string;
}) {
  const palette =
    tier === 'legend'
      ? { outer: '#f3d98c', mid: '#fff3c4', inner: '#d99e2e', glow: 'rgba(243,217,140,0.55)' }
      : tier === 'epic'
        ? { outer: '#c4b5fd', mid: '#f5d0fe', inner: '#9333ea', glow: 'rgba(192,132,252,0.5)' }
        : tier === 'elite'
          ? { outer: '#7dd3fc', mid: '#e0f2fe', inner: '#2563eb', glow: 'rgba(56,232,255,0.48)' }
          : { outer: '#6ee7b7', mid: '#d1fae5', inner: '#059669', glow: 'rgba(46,230,138,0.45)' };

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ filter: `drop-shadow(0 0 5px ${palette.glow})` }}
    >
      {/* Left & right angled wing chevrons */}
      <path d="M2.5 8.5L7.5 11.5L6.5 19.5L3 14.5L2.5 8.5Z" fill={palette.outer} fillOpacity="0.88" />
      <path d="M25.5 8.5L20.5 11.5L21.5 19.5L25 14.5L25.5 8.5Z" fill={palette.outer} fillOpacity="0.88" />
      {/* Center crest shield */}
      <path
        d="M14 4L20.5 8.2L19 19.2L14 24L9 19.2L7.5 8.2L14 4Z"
        fill={palette.inner}
        stroke={palette.mid}
        strokeWidth="1.2"
      />
      {/* Faceted inner gem */}
      <path d="M14 7.5L17.2 12.2L14 19.2L10.8 12.2L14 7.5Z" fill={palette.mid} fillOpacity="0.92" />
      {tier === 'legend' && (
        <path d="M14 1.8L15.2 4.2L14 5.5L12.8 4.2L14 1.8Z" fill="#fff7d6" />
      )}
    </svg>
  );
}
