import { useState } from 'react';
import { getHeroSpec } from '../../src/catalog/tanks/registry';
import { HeroPortrait as SvgHeroPortrait } from '../../src/components/HeroPortrait';
import type { HeroId, ZoroSkinId } from '../../src/game/types';

interface HeroPortraitProps {
  heroId: HeroId;
  zoroSkin?: ZoroSkinId;
  className?: string;
}

/**
 * Renders the hero's real painted portrait icon from /heroes/*,
 * falling back seamlessly to the crisp inline SVG portrait if the image fails.
 */
export function HeroPortrait({ heroId, zoroSkin = '593', className = 'w-10 h-10' }: HeroPortraitProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const spec = getHeroSpec(heroId);

  if (imgFailed || !spec.avatarUrl) {
    return <SvgHeroPortrait heroId={heroId} zoroSkin={zoroSkin} className={className} />;
  }

  return (
    <img
      src={spec.avatarUrl}
      alt={spec.name}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`object-cover object-top select-none ${className}`}
      draggable={false}
    />
  );
}
