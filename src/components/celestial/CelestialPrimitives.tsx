/**
 * Lightweight ornate antique-gold corner brackets framing full-screen views.
 */
interface CelestialCornerFrameProps {
  className?: string;
}

export function CelestialCornerFrame({ className = '' }: CelestialCornerFrameProps) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 w-full h-full z-10 ${className}`}
      viewBox="0 0 1600 900"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="caFrameGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff1b8" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#f6d06b" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#b98524" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      <rect
        x="12"
        y="12"
        width="1576"
        height="876"
        fill="none"
        stroke="url(#caFrameGold)"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path d="M12 68 L12 12 L78 12" fill="none" stroke="url(#caFrameGold)" strokeWidth="2.5" />
      <path d="M20 46 L20 20 L52 20" fill="none" stroke="url(#caFrameGold)" strokeOpacity="0.55" strokeWidth="1" />
      <path d="M1588 68 L1588 12 L1522 12" fill="none" stroke="url(#caFrameGold)" strokeWidth="2.5" />
      <path d="M1580 46 L1580 20 L1548 20" fill="none" stroke="url(#caFrameGold)" strokeOpacity="0.55" strokeWidth="1" />
      <path d="M12 832 L12 888 L78 888" fill="none" stroke="url(#caFrameGold)" strokeWidth="2.5" />
      <path d="M20 854 L20 880 L52 880" fill="none" stroke="url(#caFrameGold)" strokeOpacity="0.55" strokeWidth="1" />
      <path d="M1588 832 L1588 888 L1522 888" fill="none" stroke="url(#caFrameGold)" strokeWidth="2.5" />
      <path d="M1580 854 L1580 880 L1548 880" fill="none" stroke="url(#caFrameGold)" strokeOpacity="0.55" strokeWidth="1" />
    </svg>
  );
}
