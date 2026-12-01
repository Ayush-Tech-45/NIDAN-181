import type { GeographicHotspot, RiskTier } from '../../types/nidan';

interface HotspotMapSvgProps {
  hotspots: GeographicHotspot[];
  selectedId: string | null;
  onSelect: (hotspot: GeographicHotspot) => void;
  heightClass?: string;
}

const RISK_STYLES: Record<
  RiskTier,
  { fill: string; ring: string; textClass: string }
> = {
  Critical: {
    fill: '#f43f5e',
    ring: 'rgba(244, 63, 94, 0.28)',
    textClass: 'text-rose-300',
  },
  High: {
    fill: '#f59e0b',
    ring: 'rgba(245, 158, 11, 0.26)',
    textClass: 'text-amber-300',
  },
  Moderate: {
    fill: '#8b5cf6',
    ring: 'rgba(139, 92, 246, 0.26)',
    textClass: 'text-violet-300',
  },
  Low: {
    fill: '#22d3ee',
    ring: 'rgba(34, 211, 238, 0.24)',
    textClass: 'text-cyan-300',
  },
};

export function HotspotMapSvg({
  hotspots,
  selectedId,
  onSelect,
  heightClass = 'h-72',
}: HotspotMapSvgProps) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-800/80 bg-[#070C1A]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 px-4 py-2.5 text-xs text-slate-400">
        <span>Regional Hotspot Topology (Synthetic Zones)</span>
        <div className="flex flex-wrap items-center gap-3">
          {(['Critical', 'High', 'Moderate', 'Low'] as RiskTier[]).map((tier) => (
            <span key={tier} className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: RISK_STYLES[tier].fill }}
                aria-hidden="true"
              />
              <span className={RISK_STYLES[tier].textClass}>{tier}</span>
            </span>
          ))}
        </div>
      </div>

      <div className={`relative w-full ${heightClass}`}>
        <svg
          viewBox="0 0 100 90"
          className="h-full w-full select-none"
          role="img"
          aria-label="Synthetic regional hotspot map showing district repeat-complaint clusters"
        >
          <defs>
            <pattern
              id="nidan-grid"
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 8 0 L 0 0 0 8"
                fill="none"
                stroke="rgba(148, 163, 184, 0.08)"
                strokeWidth="0.25"
              />
            </pattern>
            <radialGradient id="region-glow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="rgba(124, 58, 237, 0.16)" />
              <stop offset="100%" stopColor="rgba(6, 10, 20, 0)" />
            </radialGradient>
          </defs>

          <rect width="100" height="90" fill="url(#nidan-grid)" />
          <rect width="100" height="90" fill="url(#region-glow)" />

          {/* Stylized synthetic regional boundary polygon */}
          <path
            d="M 14,56 L 20,42 L 32,36 L 42,14 L 56,12 L 60,26 L 86,24 L 91,38 L 76,55 L 70,69 L 54,82 L 38,78 L 28,72 L 13,68 Z"
            fill="rgba(30, 41, 59, 0.42)"
            stroke="rgba(139, 92, 246, 0.45)"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />

          {/* Subtle internal division lines */}
          <path
            d="M 38,38 L 54,52 L 76,55 M 48,14 L 52,44 L 46,78 M 20,52 L 54,52"
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="0.3"
            strokeDasharray="1.2 1.2"
          />

          {/* Corridor links between top hotspot clusters */}
          <line
            x1="24"
            y1="63"
            x2="46"
            y2="54"
            stroke="rgba(34, 211, 238, 0.25)"
            strokeWidth="0.35"
          />
          <line
            x1="46"
            y1="54"
            x2="67"
            y2="55"
            stroke="rgba(34, 211, 238, 0.22)"
            strokeWidth="0.35"
          />
          <line
            x1="46"
            y1="54"
            x2="49"
            y2="18"
            stroke="rgba(139, 92, 246, 0.25)"
            strokeWidth="0.35"
          />

          {hotspots.map((spot) => {
            const style = RISK_STYLES[spot.riskTier];
            const isSelected = spot.id === selectedId;
            const radius =
              spot.riskTier === 'Critical'
                ? 2.6
                : spot.riskTier === 'High'
                  ? 2.2
                  : 1.8;

            return (
              <g
                key={spot.id}
                transform={`translate(${spot.coords.x}, ${spot.coords.y})`}
                className="cursor-pointer"
                onClick={() => onSelect(spot)}
                role="button"
                tabIndex={0}
                aria-label={`${spot.district} — ${spot.riskTier} risk, ${spot.repeatRatePct}% repeat rate`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(spot);
                  }
                }}
              >
                <circle
                  r={isSelected ? radius * 3.1 : radius * 2.2}
                  fill={style.ring}
                  stroke={isSelected ? '#22d3ee' : 'none'}
                  strokeWidth={isSelected ? '0.45' : '0'}
                />
                <circle
                  r={radius}
                  fill={style.fill}
                  stroke="#060A14"
                  strokeWidth="0.45"
                />
                <text
                  x={0}
                  y={radius + 3.4}
                  textAnchor="middle"
                  fill={isSelected ? '#ecfeff' : '#cbd5e1'}
                  fontSize="2.7"
                  fontWeight={isSelected ? '700' : '500'}
                >
                  {spot.district.replace(' (Demo)', '')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
