import type { GameMode } from '../game/types';

interface GoldScoreboardProps {
  mode: GameMode;
  kills: number;
  enemiesRemaining: number;
  elapsedSeconds: number;
  chestsOpened: number;
  totalChests: number;
  wave: number;
  maxWaves: number;
  swordLevel: number;
  botName?: string;
}

const ARC_CIRCUMFERENCE = 2 * Math.PI * 42; // 263.89

function resolveMatchPhase(elapsedSeconds: number): {
  label: string;
  stops: readonly [string, string, string];
} {
  if (elapsedSeconds < 180) {
    return { label: 'ĐẦU TRẬN', stops: ['#a7f3d0', '#10b981', '#065f46'] };
  }
  if (elapsedSeconds < 480) {
    return { label: 'GIỮA TRẬN', stops: ['#fef08a', '#f59e0b', '#78350f'] };
  }
  return { label: 'CUỐI TRẬN', stops: ['#fecaca', '#ef4444', '#7f1d1d'] };
}

export function GoldScoreboard({
  mode,
  kills,
  enemiesRemaining,
  elapsedSeconds,
  chestsOpened,
  totalChests,
  wave,
  maxWaves,
  swordLevel,
  botName,
}: GoldScoreboardProps) {
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const timeLabel = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const phase = resolveMatchPhase(elapsedSeconds);

  // Subtle clock progress sweep filling every 10 minutes
  const progress = Math.min(1, (elapsedSeconds % 600) / 600);
  const dashOffset = ARC_CIRCUMFERENCE * (1 - Math.max(0.08, progress));

  const rightTeamLabel =
    mode === 'pvp' ? (botName ? botName.toUpperCase() : 'ĐỊCH') : 'HÌNH NHÂN';
  const modeBadge = mode === 'pvp' ? 'PvP 1v1' : 'Tập luyện';

  return (
    <div
      data-hud-control="true"
      data-testid="hud-match-bar"
      className="hud-scoreboard-wrap pointer-events-auto shrink-0 select-none fixed top-[50px] right-2 w-[186px] sm:static sm:w-[235px] md:w-[275px] lg:w-[300px] sm:-mt-0.5"
    >
      <svg
        viewBox="0 0 880 172"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Tỷ số trận đấu: Phe ta ${kills}, đối thủ ${enemiesRemaining}, thời gian ${timeLabel}`}
      >
        <defs>
          <linearGradient id="sbGoldBevel" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff4b8" />
            <stop offset="28%" stopColor="#e8bc55" />
            <stop offset="62%" stopColor="#a77424" />
            <stop offset="100%" stopColor="#56370a" />
          </linearGradient>

          <linearGradient id="sbWingGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff7d1" />
            <stop offset="40%" stopColor="#e4b756" />
            <stop offset="78%" stopColor="#94651c" />
            <stop offset="100%" stopColor="#4e3108" />
          </linearGradient>

          <linearGradient id="sbDarkSteel" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#182733" />
            <stop offset="52%" stopColor="#101b24" />
            <stop offset="100%" stopColor="#0c151c" />
          </linearGradient>

          <linearGradient id="sbBlueAccent" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="55%" stopColor="#1ee6a8" />
            <stop offset="100%" stopColor="#24e5ff" />
          </linearGradient>

          <radialGradient id="sbBlueGlow" cx="72%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#1ee6a8" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#0c151c" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="sbRedAccent" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ff7b54" />
            <stop offset="50%" stopColor="#ff4757" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>

          <radialGradient id="sbRedGlow" cx="28%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#ff4757" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#0c151c" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="sbPhaseGem" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={phase.stops[0]} />
            <stop offset="50%" stopColor={phase.stops[1]} />
            <stop offset="100%" stopColor={phase.stops[2]} />
          </linearGradient>

        </defs>

        {/* Left & Right Wings */}
        <g>
          {/* Left Wing (PHE TA) */}
          <polygon
            points="62,28 380,28 388,92 128,92 94,76"
            fill="url(#sbGoldBevel)"
            stroke="#3e2708"
            strokeWidth="2"
          />
          <polygon points="72,33 374,33 381,87 132,87 100,72" fill="url(#sbDarkSteel)" />
          <polygon points="72,33 374,33 381,87 132,87 100,72" fill="url(#sbBlueGlow)" />
          <line
            x1="76"
            y1="35"
            x2="370"
            y2="35"
            stroke="url(#sbBlueAccent)"
            strokeWidth="3"
          />
          <g transform="translate(64, 52)">
            <polygon
              points="0,-10 9,0 0,10 -9,0"
              fill="url(#sbGoldBevel)"
              stroke="#3d270a"
              strokeWidth="1"
            />
            <polygon points="0,-6 5,0 0,6 -5,0" fill="url(#sbBlueAccent)" />
          </g>

          {/* Right Wing (ĐỊCH) */}
          <polygon
            points="818,28 500,28 492,92 752,92 786,76"
            fill="url(#sbGoldBevel)"
            stroke="#3e2708"
            strokeWidth="2"
          />
          <polygon points="808,33 506,33 499,87 748,87 780,72" fill="url(#sbDarkSteel)" />
          <polygon points="808,33 506,33 499,87 748,87 780,72" fill="url(#sbRedGlow)" />
          <line
            x1="804"
            y1="35"
            x2="510"
            y2="35"
            stroke="url(#sbRedAccent)"
            strokeWidth="3"
          />
          <g transform="translate(816, 52)">
            <polygon
              points="0,-10 9,0 0,10 -9,0"
              fill="url(#sbGoldBevel)"
              stroke="#3d270a"
              strokeWidth="1"
            />
            <polygon points="0,-6 5,0 0,6 -5,0" fill="url(#sbRedAccent)" />
          </g>
        </g>

        {/* Left Side Content (PHE TA + Score) */}
        <g>
          <g transform="translate(106, 48)">
            <path
              d="M10 1 L19 4.5 V10.5 C19 15.2 15.2 19 10 21 C4.8 19 1 15.2 1 10.5 V4.5 Z"
              fill="url(#sbBlueAccent)"
              stroke="#07131a"
              strokeWidth="1.2"
            />
          </g>
          <text
            x="134"
            y="65"
            textAnchor="start"
            fontFamily="Montserrat, Be Vietnam Pro, sans-serif"
            fontWeight="800"
            fontSize="16"
            letterSpacing="1.2"
            fill="#e6fff7"
          >
            PHE TA
          </text>
          <text
            key={`kills-${kills}`}
            x="322"
            y="75"
            textAnchor="middle"
            fontFamily="Montserrat, sans-serif"
            fontWeight="900"
            fontSize="44"
            fill="url(#sbBlueAccent)"
            stroke="#051318"
            strokeWidth="3.5"
            paintOrder="stroke"
            style={{ fontVariantNumeric: 'tabular-nums' }}
            className="sb-score-pop"
          >
            {kills}
          </text>
        </g>

        {/* Right Side Content (ĐỊCH + Score) */}
        <g>
          <text
            key={`enemies-${enemiesRemaining}`}
            x="558"
            y="75"
            textAnchor="middle"
            fontFamily="Montserrat, sans-serif"
            fontWeight="900"
            fontSize="44"
            fill="url(#sbRedAccent)"
            stroke="#1c0609"
            strokeWidth="3.5"
            paintOrder="stroke"
            style={{ fontVariantNumeric: 'tabular-nums' }}
            className="sb-score-pop"
          >
            {enemiesRemaining}
          </text>
          <text
            x="746"
            y="65"
            textAnchor="end"
            fontFamily="Montserrat, Be Vietnam Pro, sans-serif"
            fontWeight="800"
            fontSize="16"
            letterSpacing="1.2"
            fill="#ffeaea"
          >
            {rightTeamLabel}
          </text>
          <g transform="translate(754, 48)">
            <path
              d="M10 1 L19 4.5 V10.5 C19 15.2 15.2 19 10 21 C4.8 19 1 15.2 1 10.5 V4.5 Z"
              fill="url(#sbRedAccent)"
              stroke="#1a0608"
              strokeWidth="1.2"
            />
          </g>
        </g>

        {/* Sub-stats Grooves */}
        <g>
          {/* Left Groove */}
          <polygon
            points="122,94 374,94 364,124 142,124"
            fill="url(#sbGoldBevel)"
            stroke="#3b2507"
            strokeWidth="1.4"
          />
          <polygon points="126,97 370,97 361,121 145,121" fill="#0d171f" />
          {/* Weapon Level */}
          <g transform="translate(154, 101)">
            <path d="M6 1 L10 3 V11 L12 14 H0 L2 11 V3 Z" fill="#1ee6a8" />
            <text
              x="18"
              y="13"
              fontFamily="Montserrat, sans-serif"
              fontWeight="700"
              fontSize="13"
              fill="#d1fae5"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`LV ${swordLevel}`}
            </text>
          </g>
          {/* Chests */}
          <g transform="translate(232, 101)">
            <circle cx="7" cy="8" r="6" fill="#facc15" stroke="#713f12" strokeWidth="1" />
            <text
              x="18"
              y="13"
              fontFamily="Montserrat, sans-serif"
              fontWeight="700"
              fontSize="13"
              fill="#fef08a"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`${chestsOpened}/${totalChests}`}
            </text>
          </g>
          {/* Kills Badge */}
          <g transform="translate(310, 101)">
            <polygon points="7,0 13,7 7,15 1,7" fill="#38bdf8" />
            <text
              x="19"
              y="13"
              fontFamily="Montserrat, sans-serif"
              fontWeight="700"
              fontSize="13"
              fill="#bae6fd"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {kills}
            </text>
          </g>

          {/* Right Groove */}
          <polygon
            points="758,94 506,94 516,124 738,124"
            fill="url(#sbGoldBevel)"
            stroke="#3b2507"
            strokeWidth="1.4"
          />
          <polygon points="754,97 510,97 519,121 735,121" fill="#0d171f" />
          {/* Wave */}
          <g transform="translate(540, 101)">
            <path d="M6 1 L10 3 V11 L12 14 H0 L2 11 V3 Z" fill="#ff4757" />
            <text
              x="18"
              y="13"
              fontFamily="Montserrat, sans-serif"
              fontWeight="700"
              fontSize="13"
              fill="#fecdd3"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`ĐỢT ${wave}/${maxWaves}`}
            </text>
          </g>
          {/* Mode */}
          <g transform="translate(650, 101)">
            <polygon points="7,0 13,7 7,15 1,7" fill="#fb7185" />
            <text
              x="19"
              y="13"
              fontFamily="Be Vietnam Pro, sans-serif"
              fontWeight="700"
              fontSize="12.5"
              fill="#fecdd3"
            >
              {mode === 'pvp' ? '1v1' : 'LUYỆN'}
            </text>
          </g>
        </g>

        {/* Bottom Personal Bar (KDA / Chests / Mode) */}
        <g className="hidden sm:inline">
          <polygon
            points="300,135 580,135 566,162 314,162"
            fill="url(#sbGoldBevel)"
            stroke="#3b2507"
            strokeWidth="1.2"
          />
          <polygon points="304,138 576,138 563,159 317,159" fill="#0b141c" />
          <text
            x="384"
            y="153"
            textAnchor="middle"
            fontFamily="Montserrat, sans-serif"
            fontWeight="700"
            fontSize="12"
            fill="#f8fafc"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {`HẠ ${kills}`}
          </text>
          <line x1="432" y1="142" x2="432" y2="156" stroke="#e8bc55" strokeOpacity="0.35" strokeWidth="1" />
          <text
            x="498"
            y="153"
            textAnchor="middle"
            fontFamily="Be Vietnam Pro, sans-serif"
            fontWeight="700"
            fontSize="11.5"
            fill="#fde68a"
          >
            {modeBadge}
          </text>
        </g>

        {/* Center Winged Timer Medallion */}
        <g>
          <g>
            <path
              d="M396 92 C372 78, 358 52, 356 26 C374 36, 388 52, 396 68 C384 58, 372 48, 366 38 C374 62, 384 78, 396 92 Z"
              fill="url(#sbWingGold)"
              stroke="#4f330b"
              strokeWidth="1"
            />
            <path
              d="M484 92 C508 78, 522 52, 524 26 C506 36, 492 52, 484 68 C496 58, 508 48, 514 38 C506 62, 496 78, 484 92 Z"
              fill="url(#sbWingGold)"
              stroke="#4f330b"
              strokeWidth="1"
            />
          </g>

          <circle cx="440" cy="70" r="54" fill="url(#sbGoldBevel)" stroke="#3d270a" strokeWidth="2.2" />
          <circle cx="440" cy="70" r="46" fill="#0d171f" stroke="#7c5419" strokeWidth="1.6" />

          <circle cx="440" cy="70" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3.5" />
          <circle
            cx="440"
            cy="70"
            r="42"
            fill="none"
            stroke="url(#sbPhaseGem)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={ARC_CIRCUMFERENCE.toFixed(1)}
            strokeDashoffset={dashOffset.toFixed(1)}
            transform="rotate(-90 440 70)"
          />

          <text
            x="440"
            y="72"
            textAnchor="middle"
            fontFamily="Montserrat, sans-serif"
            fontWeight="900"
            fontSize="25"
            letterSpacing="0.6"
            fill="#fff7d1"
            style={{ fontVariantNumeric: 'tabular-nums' }}
            data-testid="hud-match-timer"
          >
            {timeLabel}
          </text>

          <text
            x="440"
            y="92"
            textAnchor="middle"
            fontFamily="Be Vietnam Pro, sans-serif"
            fontWeight="700"
            fontSize="9.5"
            letterSpacing="1"
            fill="#fde68a"
          >
            {phase.label}
          </text>

          <g transform="translate(440, 15)">
            <polygon
              points="0,-13 11,0 0,13 -11,0"
              fill="url(#sbGoldBevel)"
              stroke="#3d270a"
              strokeWidth="1.1"
            />
            <polygon points="0,-8.5 7,0 0,8.5 -7,0" fill="url(#sbPhaseGem)" />
          </g>
          <g transform="translate(440, 124)">
            <polygon
              points="0,-10 9,0 0,10 -9,0"
              fill="url(#sbGoldBevel)"
              stroke="#3d270a"
              strokeWidth="1"
            />
            <polygon points="0,-6 5.5,0 0,6 -5.5,0" fill="url(#sbPhaseGem)" />
          </g>
        </g>
      </svg>
    </div>
  );
}
