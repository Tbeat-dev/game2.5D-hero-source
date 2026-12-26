import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** Consistent Japanese anime-fantasy line-art navigation icons */

export function AnimeHeroBladeIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M14.5 3.5L20.5 3.5L20.5 9.5L10.5 19.5L4.5 13.5L14.5 3.5Z" />
      <path d="M7.5 10.5L13.5 16.5" />
      <path d="M4.5 19.5L7.5 16.5" />
      <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function AnimeCrownRankIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M4 17.5L2.5 8.5L7.5 12L12 5L16.5 12L21.5 8.5L20 17.5H4Z" />
      <path d="M5 20.5H19" />
      <path d="M12 12L13.4 14L12 16L10.6 14L12 12Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function AnimeCrestProfileIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="8.5" r="3.4" />
      <path d="M5 19.5C5.6 15.6 8.4 13.5 12 13.5C15.6 13.5 18.4 15.6 19 19.5" />
      <path d="M12 2.5L13 4.2L12 5.2L11 4.2L12 2.5Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function AnimeSquadIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="8" r="3" />
      <circle cx="6.2" cy="10" r="2.2" />
      <circle cx="17.8" cy="10" r="2.2" />
      <path d="M6.8 19C7.3 15.8 9.3 14 12 14C14.7 14 16.7 15.8 17.2 19" />
      <path d="M2.8 18.5C3.1 16.2 4.3 14.8 6.2 14.8" />
      <path d="M21.2 18.5C20.9 16.2 19.7 14.8 17.8 14.8" />
    </svg>
  );
}

export function AnimeRelicShopIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 3L19.5 9.2L12 21L4.5 9.2L12 3Z" />
      <path d="M4.5 9.2H19.5" />
      <path d="M12 3L9 9.2L12 21L15 9.2L12 3Z" />
    </svg>
  );
}

export function AnimeStarDiamondIcon({ className = 'w-3.5 h-3.5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
    </svg>
  );
}

export function AnimeMailScrollIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="5.5" width="18" height="13" rx="1.5" />
      <path d="M3.5 6.5L12 13L20.5 6.5" />
      <path d="M12 10.6L13 12L12 13.4L11 12L12 10.6Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
