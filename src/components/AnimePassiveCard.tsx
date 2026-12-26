import type { ReactNode } from 'react';

export type AnimePassiveTheme = 'emerald' | 'amber' | 'sky' | 'violet' | 'crimson';

export type AnimePassiveIconId =
  | 'scatter'
  | 'clone'
  | 'flame'
  | 'lightning'
  | 'sharingan'
  | 'swirl'
  | 'shield'
  | 'wind'
  | 'fist'
  | 'cc';

export interface AnimePassiveCardProps {
  theme: AnimePassiveTheme;
  icon: AnimePassiveIconId;
  kicker?: string;
  title: string;
  subtitle: string;
  valueText: string;
  /** Progress bar fill percentage in [0, 100]. */
  progress: number;
  /** Optional big right-side stack badge (e.g. "×3"). */
  stack?: string;
  testId?: string;
}

function renderIcon(icon: AnimePassiveIconId): ReactNode {
  switch (icon) {
    case 'scatter':
      // Exact 5-ray burst slash SVG matching the Anime Shonen emerald template.
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="14" cy="50" r="8" style={{ fill: 'var(--pl)' }} opacity="0.9" />
          <path d="M14 50 L20 12 L14 19 L23 6 L28 21 L23 14 Z" fill="#fff" />
          <path d="M15 50 L44 16 L36 19 L52 9 L46 27 L43 19 Z" fill="#fff" />
          <path d="M15 49 L32 14 L26 19 L37 8 L37 22 L33 17 Z" style={{ fill: 'var(--pl)' }} />
          <path d="M16 51 L52 30 L44 28 L57 25 L48 37 L49 32 Z" style={{ fill: 'var(--pl)' }} />
          <path d="M17 52 L50 44 L44 40 L56 41 L46 50 L48 45 Z" style={{ fill: 'var(--p)' }} />
        </svg>
      );
    case 'lightning':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M38 6 L14 34 H30 L24 58 L50 28 H34 Z" fill="#fff" />
          <path d="M35 12 L19 32 H32 L27 51 L45 30 H32 Z" style={{ fill: 'var(--pl)' }} />
          <path d="M34 18 L24 31 H33 L29 44 L41 31 H32 Z" style={{ fill: 'var(--p)' }} />
        </svg>
      );
    case 'sharingan':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="22" style={{ fill: 'var(--p)' }} stroke="#fff" strokeWidth="3" />
          <circle cx="32" cy="32" r="12" stroke="#09090b" strokeWidth="3" fill="none" />
          <circle cx="32" cy="32" r="5" fill="#09090b" />
          <circle cx="32" cy="18" r="3.5" fill="#09090b" />
          <circle cx="20" cy="39" r="3.5" fill="#09090b" />
          <circle cx="44" cy="39" r="3.5" fill="#09090b" />
        </svg>
      );
    case 'clone':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="22" cy="24" r="8" fill="#fff" opacity="0.7" />
          <path d="M10 52 C10 38 34 38 34 52 Z" fill="#fff" opacity="0.7" />
          <circle cx="38" cy="20" r="10" style={{ fill: 'var(--pl)' }} stroke="#fff" strokeWidth="2.5" />
          <path d="M22 54 C22 35 54 35 54 54 Z" style={{ fill: 'var(--p)' }} stroke="#fff" strokeWidth="2.5" />
        </svg>
      );
    case 'flame':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M34 6 C36 18 52 22 50 38 C49 50 41 56 32 56 C21 56 14 48 14 37 C14 27 22 21 25 14 C27 21 31 21 34 6 Z"
            style={{ fill: 'var(--p)' }}
            stroke="#fff"
            strokeWidth="2.5"
          />
          <path
            d="M33 20 C35 28 43 32 41 42 C40 48 36 52 32 52 C27 52 23 47 23 41 C23 34 29 30 33 20 Z"
            style={{ fill: 'var(--pl)' }}
          />
        </svg>
      );
    case 'swirl':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="22" stroke="#fff" strokeWidth="4" strokeDasharray="16 8" opacity="0.85" />
          <circle cx="32" cy="32" r="13" style={{ stroke: 'var(--pl)' }} strokeWidth="4" />
          <circle cx="32" cy="32" r="6" style={{ fill: 'var(--p)' }} />
        </svg>
      );
    case 'shield':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M32 8 L52 16 V32 C52 44 43 52 32 56 C21 52 12 44 12 32 V16 Z"
            style={{ fill: 'var(--p)' }}
            stroke="#fff"
            strokeWidth="3"
          />
          <path d="M32 14 L46 20 V31 C46 40 39 46 32 50 Z" style={{ fill: 'var(--pl)' }} opacity="0.85" />
        </svg>
      );
    case 'wind':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M10 24 H40 C48 24 48 12 40 12" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path d="M8 34 H50 C57 34 57 44 48 44" style={{ stroke: 'var(--pl)' }} strokeWidth="5" strokeLinecap="round" />
          <path d="M16 44 H36" style={{ stroke: 'var(--p)' }} strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case 'fist':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="14" y="20" width="36" height="28" rx="9" style={{ fill: 'var(--p)' }} stroke="#fff" strokeWidth="3" />
          <path d="M22 20 V34 M32 18 V34 M42 20 V34" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <path d="M16 37 H30" style={{ stroke: 'var(--pl)' }} strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'cc':
      return (
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <polygon points="32,8 56,52 8,52" style={{ fill: 'var(--p)' }} stroke="#fff" strokeWidth="3" />
          <rect x="29" y="22" width="6" height="16" rx="2" fill="#fff" />
          <circle cx="32" cy="45" r="3.5" fill="#fff" />
        </svg>
      );
  }
}

/**
 * Anime Shonen styled HUD passive / status card.
 * Faithfully implements the `.st-anime` / `.an-box` visual language with
 * speedlines, hard comic border, slanted frame, progress track, and stack badge.
 */
export function AnimePassiveCard({
  theme,
  icon,
  kicker = 'NỘI TẠI!',
  title,
  subtitle,
  valueText,
  progress,
  stack,
  testId,
}: AnimePassiveCardProps) {
  const clampedProgress = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : 0));

  return (
    <div className="st-anime" data-theme={theme} data-testid={testId}>
      <div className="an-box">
        <div className="an-speedlines" aria-hidden="true" />
        <div className="an-icon">{renderIcon(icon)}</div>
        <div className="relative flex-1 min-w-0">
          <div className="an-kicker">{kicker}</div>
          <div className="an-title">{title}</div>
          <div className="an-track">
            <div className="an-fill" style={{ width: `${clampedProgress}%` }} />
          </div>
          <div className="an-meta">
            <span className="truncate">{subtitle}</span>
            <span className="tabular-nums shrink-0">{valueText}</span>
          </div>
        </div>
        {stack && <div className="an-stack">{stack}</div>}
      </div>
    </div>
  );
}
