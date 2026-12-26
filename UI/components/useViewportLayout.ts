import { useEffect, useState } from 'react';

export interface ViewportLayout {
  width: number;
  height: number;
  /** Phone rotated horizontally (e.g. 844x390, 667x375, 915x412). */
  isCompactHeight: boolean;
  /** Narrow portrait phone (e.g. 390x844, 360x780). */
  isMobilePortrait: boolean;
  /** Tablet or tall narrow desktop (640-1023px wide, height > 520px). */
  isTablet: boolean;
  /** Desktop (width >= 1024px and height > 520px). */
  isDesktop: boolean;
  /** Width >= 640px (matches Tailwind `sm:` breakpoint). */
  isSmUp: boolean;
  /** Width >= 1024px (matches Tailwind `lg:` breakpoint). */
  isLgUp: boolean;
}

function readViewport(): ViewportLayout {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 800,
      isCompactHeight: false,
      isMobilePortrait: false,
      isTablet: false,
      isDesktop: true,
      isSmUp: true,
      isLgUp: true,
    };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isCompactHeight = height <= 520;
  const isMobilePortrait = !isCompactHeight && width < 640;
  const isTablet = !isCompactHeight && width >= 640 && width < 1024;
  const isDesktop = !isCompactHeight && width >= 1024;
  return {
    width,
    height,
    isCompactHeight,
    isMobilePortrait,
    isTablet,
    isDesktop,
    isSmUp: width >= 640,
    isLgUp: width >= 1024,
  };
}

/**
 * Tracks both viewport width and height so landscape phones (e.g. 844x390)
 * receive true compact mobile layouts instead of overflowing desktop stacks.
 */
export function useViewportLayout(): ViewportLayout {
  const [layout, setLayout] = useState<ViewportLayout>(readViewport);

  useEffect(() => {
    const sync = () => {
      const next = readViewport();
      setLayout((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.isCompactHeight === next.isCompactHeight &&
        prev.isMobilePortrait === next.isMobilePortrait
          ? prev
          : next
      );
    };
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);

  return layout;
}
