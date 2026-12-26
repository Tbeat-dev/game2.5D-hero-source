import { useEffect, useRef } from 'react';
import type { MinimapState } from '../game/engine';

interface GameMinimapProps {
  getMinimapState: () => MinimapState;
  isPvp: boolean;
  compact?: boolean;
  inHub?: boolean;
  onOpenZoneMap?: () => void;
}

const MAX_ENEMY_DOTS = 24;
const MAX_CHEST_DOTS = 8;
const MAX_SHRINE_DOTS = 4;
const MAX_GUARD_PACK_DOTS = 6;
const MAX_WAYPOINT_DOTS = 4;

export function GameMinimap({
  getMinimapState,
  isPvp,
  compact = false,
  inHub = false,
  onOpenZoneMap,
}: GameMinimapProps) {
  const playerRingRef = useRef<SVGCircleElement | null>(null);
  const playerDotRef = useRef<SVGCircleElement | null>(null);
  const playerDirRef = useRef<SVGLineElement | null>(null);
  const botDotRef = useRef<SVGCircleElement | null>(null);
  const trainingDecorRef = useRef<SVGGElement | null>(null);
  const citadelDecorRef = useRef<SVGGElement | null>(null);
  const portalPulseRef = useRef<SVGCircleElement | null>(null);
  const portalDotRef = useRef<SVGCircleElement | null>(null);
  const enemyRefs = useRef<(SVGCircleElement | null)[]>([]);
  const chestRefs = useRef<(SVGRectElement | null)[]>([]);
  const shrineRefs = useRef<(SVGCircleElement | null)[]>([]);
  const guardPackRefs = useRef<(SVGCircleElement | null)[]>([]);
  const waypointRefs = useRef<(SVGCircleElement | null)[]>([]);
  const compassGuideRef = useRef<SVGLineElement | null>(null);
  const getStateRef = useRef(getMinimapState);
  getStateRef.current = getMinimapState;
  const inHubRef = useRef(inHub);
  inHubRef.current = inHub;

  useEffect(() => {
    let rafId = 0;
    let lastTick = 0;

    const toSvg = (nx: number, ny: number, worldWidth?: number, worldHeight?: number) => {
      const useAspect =
        (worldWidth !== undefined && worldHeight !== undefined && worldWidth > 1800 && worldHeight > 0) ||
        (inHubRef.current && worldWidth !== undefined && worldHeight !== undefined && worldHeight > 0);
      if (useAspect && worldWidth !== undefined && worldHeight !== undefined) {
        const aspect = worldWidth / worldHeight;
        const mapW = aspect >= 1 ? 100 : 100 * aspect;
        const mapH = aspect >= 1 ? 100 / aspect : 100;
        const ox = 10 + (100 - mapW) * 0.5;
        const oy = 10 + (100 - mapH) * 0.5;
        return {
          x: ox + nx * mapW,
          y: oy + ny * mapH,
        };
      }
      return {
        x: 10 + nx * 100,
        y: 10 + ny * 100,
      };
    };

    const sync = (now: number) => {
      if (now - lastTick >= 48) {
        lastTick = now;
        const st = getStateRef.current();
        const hubActive = false;
        const ww = st.worldWidth;
        const wh = st.worldHeight;
        if (trainingDecorRef.current) {
          const isExpandedArena = ww !== undefined && ww > 1800;
          trainingDecorRef.current.style.display = isExpandedArena ? 'none' : 'inline';
        }
        if (citadelDecorRef.current) {
          citadelDecorRef.current.style.display = 'none';
        }
        const pPos = toSvg(st.playerX, st.playerY, ww, wh);
        if (playerRingRef.current) {
          playerRingRef.current.setAttribute('cx', pPos.x.toFixed(1));
          playerRingRef.current.setAttribute('cy', pPos.y.toFixed(1));
        }
        if (playerDotRef.current) {
          playerDotRef.current.setAttribute('cx', pPos.x.toFixed(1));
          playerDotRef.current.setAttribute('cy', pPos.y.toFixed(1));
        }
        if (playerDirRef.current) {
          const dx = Math.cos(st.playerFacing) * 7.5;
          const dy = Math.sin(st.playerFacing) * 7.5;
          playerDirRef.current.setAttribute('x1', pPos.x.toFixed(1));
          playerDirRef.current.setAttribute('y1', pPos.y.toFixed(1));
          playerDirRef.current.setAttribute('x2', (pPos.x + dx).toFixed(1));
          playerDirRef.current.setAttribute('y2', (pPos.y + dy).toFixed(1));
        }

        if (botDotRef.current) {
          if (st.bot) {
            const bPos = toSvg(st.bot.nx, st.bot.ny, ww, wh);
            botDotRef.current.setAttribute('cx', bPos.x.toFixed(1));
            botDotRef.current.setAttribute('cy', bPos.y.toFixed(1));
            botDotRef.current.style.display = 'inline';
          } else {
            botDotRef.current.style.display = 'none';
          }
        }

        for (let i = 0; i < MAX_ENEMY_DOTS; i++) {
          const el = enemyRefs.current[i];
          if (!el) continue;
          const marker = st.enemies[i];
          if (marker) {
            const pos = toSvg(marker.nx, marker.ny, ww, wh);
            el.setAttribute('cx', pos.x.toFixed(1));
            el.setAttribute('cy', pos.y.toFixed(1));
            el.style.display = 'inline';
          } else {
            el.style.display = 'none';
          }
        }

        const guardPacks = st.guardPacks;
        for (let i = 0; i < MAX_GUARD_PACK_DOTS; i++) {
          const el = guardPackRefs.current[i];
          if (!el) continue;
          const gp = guardPacks?.[i];
          if (gp) {
            const pos = toSvg(gp.nx, gp.ny, ww, wh);
            el.setAttribute('cx', pos.x.toFixed(1));
            el.setAttribute('cy', pos.y.toFixed(1));
            el.style.display = 'inline';
          } else {
            el.style.display = 'none';
          }
        }

        for (let i = 0; i < MAX_CHEST_DOTS; i++) {
          const el = chestRefs.current[i];
          if (!el) continue;
          const ch = st.chests[i];
          if (ch) {
            const pos = toSvg(ch.nx, ch.ny, ww, wh);
            el.setAttribute('x', (pos.x - 2).toFixed(1));
            el.setAttribute('y', (pos.y - 2).toFixed(1));
            el.style.display = 'inline';
          } else {
            el.style.display = 'none';
          }
        }

        const shrines = st.shrines;
        for (let i = 0; i < MAX_SHRINE_DOTS; i++) {
          const el = shrineRefs.current[i];
          if (!el) continue;
          const sh = shrines?.[i];
          if (sh) {
            const pos = toSvg(sh.nx, sh.ny, ww, wh);
            el.setAttribute('cx', pos.x.toFixed(1));
            el.setAttribute('cy', pos.y.toFixed(1));
            el.setAttribute('fill', sh.completed ? '#34D399' : '#22D3EE');
            el.setAttribute('opacity', sh.completed ? '0.65' : '1');
            el.style.display = 'inline';
          } else {
            el.style.display = 'none';
          }
        }

        const waypoints = st.waypoints;
        for (let i = 0; i < MAX_WAYPOINT_DOTS; i++) {
          const el = waypointRefs.current[i];
          if (!el) continue;
          const wp = waypoints?.[i];
          if (wp) {
            const pos = toSvg(wp.nx, wp.ny, ww, wh);
            el.setAttribute('cx', pos.x.toFixed(1));
            el.setAttribute('cy', pos.y.toFixed(1));
            el.setAttribute('fill', wp.unlocked ? '#22d3ee' : '#475569');
            el.setAttribute('stroke', wp.unlocked ? '#fde047' : '#94a3b8');
            el.style.display = 'inline';
          } else {
            el.style.display = 'none';
          }
        }

        if (portalDotRef.current && portalPulseRef.current) {
          const pt = st.portal;
          if (pt) {
            const pos = toSvg(pt.nx, pt.ny, ww, wh);
            portalDotRef.current.setAttribute('cx', pos.x.toFixed(1));
            portalDotRef.current.setAttribute('cy', pos.y.toFixed(1));
            portalDotRef.current.style.display = 'inline';

            if (pt.open) {
              const blink = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.008));
              const pulseR = 4.6 + 2.4 * (0.5 + 0.5 * Math.sin(now * 0.008));
              portalDotRef.current.setAttribute('fill', '#34D399');
              portalDotRef.current.setAttribute('opacity', blink.toFixed(2));
              portalPulseRef.current.setAttribute('cx', pos.x.toFixed(1));
              portalPulseRef.current.setAttribute('cy', pos.y.toFixed(1));
              portalPulseRef.current.setAttribute('r', pulseR.toFixed(1));
              portalPulseRef.current.setAttribute('opacity', (blink * 0.55).toFixed(2));
              portalPulseRef.current.style.display = 'inline';
            } else {
              portalDotRef.current.setAttribute('fill', '#64748B');
              portalDotRef.current.setAttribute('opacity', '0.75');
              portalPulseRef.current.style.display = 'none';
            }
          } else {
            portalDotRef.current.style.display = 'none';
            portalPulseRef.current.style.display = 'none';
          }
        }

        if (compassGuideRef.current) {
          const ct = st.compassTarget;
          if (ct) {
            const tPos = toSvg(ct.nx, ct.ny, ww, wh);
            const guideColor =
              ct.kind === 'portal'
                ? '#2DD4BF'
                : ct.kind === 'shrine'
                  ? '#22D3EE'
                  : ct.kind === 'guard_pack'
                    ? '#F87171'
                    : '#FACC15';
            compassGuideRef.current.setAttribute('x1', pPos.x.toFixed(1));
            compassGuideRef.current.setAttribute('y1', pPos.y.toFixed(1));
            compassGuideRef.current.setAttribute('x2', tPos.x.toFixed(1));
            compassGuideRef.current.setAttribute('y2', tPos.y.toFixed(1));
            compassGuideRef.current.setAttribute('stroke', guideColor);
            compassGuideRef.current.style.display = 'inline';
          } else {
            compassGuideRef.current.style.display = 'none';
          }
        }
      }
      rafId = requestAnimationFrame(sync);
    };

    rafId = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      data-testid="hud-minimap"
      role={onOpenZoneMap ? 'button' : undefined}
      tabIndex={onOpenZoneMap ? 0 : undefined}
      title={onOpenZoneMap ? 'Mở bản đồ khu vực [M]' : undefined}
      onPointerDown={(e) => {
        if (onOpenZoneMap) e.stopPropagation();
      }}
      onClick={(e) => {
        if (!onOpenZoneMap) return;
        e.stopPropagation();
        onOpenZoneMap();
      }}
      onKeyDown={(e) => {
        if (!onOpenZoneMap) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenZoneMap();
        }
      }}
      className={`relative rounded bg-[#07101f]/92 border border-[#38e8ff]/35 overflow-hidden shrink-0 ${
        onOpenZoneMap ? 'cursor-pointer hover:border-[#fde047]/75 transition-colors' : ''
      } ${
        compact
          ? 'w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28'
          : 'w-24 h-24 md:w-32 md:h-32'
      }`}
    >
      <span className="absolute top-1 left-1 w-2 h-2 border-t border-l border-[#E6C875]/80 pointer-events-none" />
      <span className="absolute top-1 right-1 w-2 h-2 border-t border-r border-[#E6C875]/80 pointer-events-none" />
      <span className="absolute bottom-1 left-1 w-2 h-2 border-b border-l border-[#E6C875]/80 pointer-events-none" />
      <span className="absolute bottom-1 right-1 w-2 h-2 border-b border-r border-[#E6C875]/80 pointer-events-none" />

      <svg className="w-full h-full" viewBox="0 0 120 120" fill="none" aria-label="Bản đồ nhỏ">
        {/* Training / PvP / Arena background */}
        <rect
          x="10"
          y="10"
          width="100"
          height="100"
          rx="4"
          stroke="rgba(223,226,237,0.12)"
          strokeWidth="1"
          fill="rgba(7,16,31,0.65)"
        />
        <g ref={trainingDecorRef}>
          <rect
            x="44"
            y="42"
            width="32"
            height="36"
            rx="2"
            stroke="rgba(230,200,117,0.22)"
            strokeWidth="1.2"
            fill="rgba(223,226,237,0.06)"
          />
          <ellipse cx="38.9" cy="74.6" rx="9" ry="7.8" fill="rgba(56,189,248,0.25)" />
          <ellipse cx="83.3" cy="42.3" rx="7.8" ry="6.6" fill="rgba(56,189,248,0.25)" />
        </g>

        {/* Grand Valley hub removed — arena minimap only */}
        <g ref={citadelDecorRef} style={{ display: 'none' }} />

        {/* Unopened Chests (Gold) */}
        {Array.from({ length: MAX_CHEST_DOTS }, (_, i) => (
          <rect
            key={`chest-${i}`}
            ref={(el) => {
              chestRefs.current[i] = el;
            }}
            width="4.2"
            height="4.2"
            rx="0.8"
            fill="#FACC15"
            style={{ display: 'none' }}
          />
        ))}

        {/* Shrines (Cyan) */}
        {Array.from({ length: MAX_SHRINE_DOTS }, (_, i) => (
          <circle
            key={`shrine-${i}`}
            ref={(el) => {
              shrineRefs.current[i] = el;
            }}
            r="3.2"
            fill="#22D3EE"
            stroke="#0F172A"
            strokeWidth="0.9"
            style={{ display: 'none' }}
          />
        ))}

        {/* Waypoints (both Hub & Explore stages) */}
        {Array.from({ length: MAX_WAYPOINT_DOTS }, (_, i) => (
          <circle
            key={`wp-${i}`}
            ref={(el) => {
              waypointRefs.current[i] = el;
            }}
            r="2.8"
            fill="#64748b"
            stroke="#0f172a"
            strokeWidth="0.9"
            style={{ display: 'none' }}
          />
        ))}

        {/* Guard Pack Clusters (Red) */}
        {Array.from({ length: MAX_GUARD_PACK_DOTS }, (_, i) => (
          <circle
            key={`gp-${i}`}
            ref={(el) => {
              guardPackRefs.current[i] = el;
            }}
            r="3.3"
            fill="#EF4444"
            stroke="#7F1D1D"
            strokeWidth="0.9"
            style={{ display: 'none' }}
          />
        ))}

        {/* Enemy Markers */}
        {Array.from({ length: MAX_ENEMY_DOTS }, (_, i) => (
          <circle
            key={`en-${i}`}
            ref={(el) => {
              enemyRefs.current[i] = el;
            }}
            r="2.7"
            fill="#F87171"
            style={{ display: 'none' }}
          />
        ))}

        {/* North Teleport Portal */}
        <circle
          ref={portalPulseRef}
          r="5.5"
          fill="none"
          stroke="#34D399"
          strokeWidth="1.2"
          style={{ display: 'none' }}
        />
        <circle
          ref={portalDotRef}
          r="3.6"
          fill="#34D399"
          stroke="#064E3B"
          strokeWidth="1"
          style={{ display: 'none' }}
        />

        {/* PvP Bot Marker */}
        {isPvp && (
          <circle
            ref={botDotRef}
            r="3.8"
            fill="#F87171"
            stroke="#10131B"
            strokeWidth="1"
            style={{ display: 'none' }}
          />
        )}

        {/* Dashed Guide Line to Active / Pinned Objective */}
        <line
          ref={compassGuideRef}
          stroke="#FACC15"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          strokeLinecap="round"
          opacity="0.88"
          style={{ display: 'none' }}
        />

        {/* Player Facing & Marker */}
        <circle ref={playerRingRef} cx="60" cy="60" r="6" fill="rgba(56,189,248,0.22)" />
        <line
          ref={playerDirRef}
          x1="60"
          y1="60"
          x2="67"
          y2="60"
          stroke="#FFE5A0"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle
          ref={playerDotRef}
          cx="60"
          cy="60"
          r="3.2"
          fill="#FFE5A0"
          stroke="#10131B"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
