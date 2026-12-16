import React from 'react';
import type { VehicleCategory, VehicleCustomization } from '../types/game';
import { DEFAULT_CUSTOMIZATION } from '../data/catalog';

interface VehicleArtProps {
  category: VehicleCategory;
  customization?: Partial<VehicleCustomization>;
  isMoving?: boolean;
  isBoosting?: boolean;
  speedRatio?: number;
  className?: string;
}

export const VehicleArt: React.FC<VehicleArtProps> = ({
  category,
  customization,
  isMoving = false,
  isBoosting = false,
  speedRatio = 0.4,
  className = 'w-32 h-14',
}) => {
  const paint = customization?.paint || DEFAULT_CUSTOMIZATION.paint;
  const decal = customization?.decal || DEFAULT_CUSTOMIZATION.decal;
  const wheels = customization?.wheels || DEFAULT_CUSTOMIZATION.wheels;
  const effect = customization?.effect || DEFAULT_CUSTOMIZATION.effect;

  const rimColor =
    wheels === 'gold-forged'
      ? '#FACC15'
      : wheels === 'carbon-aero'
      ? '#334155'
      : wheels === 'turbine'
      ? '#38BDF8'
      : '#CBD5E1';

  const exhaustColor = isBoosting
    ? '#22D3EE'
    : effect === 'cyan-nitro'
    ? '#22D3EE'
    : effect === 'heat-shimmer'
    ? '#FDE047'
    : '#FB923C';

  const showExhaust = isBoosting || (isMoving && effect !== 'none' && speedRatio > 0.1);

  const renderWheel = (cx: number, cy: number, r: number) => (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#0F172A" stroke="#334155" strokeWidth="2" />
      <circle cx={cx} cy={cy} r={r * 0.62} fill="#1E293B" stroke={rimColor} strokeWidth="1.5" />
      {wheels === 'turbine' ? (
        <path
          d={`M ${cx - r * 0.4} ${cy} L ${cx + r * 0.4} ${cy} M ${cx} ${cy - r * 0.4} L ${cx} ${cy + r * 0.4}`}
          stroke={rimColor}
          strokeWidth="1.5"
        />
      ) : (
        <circle cx={cx} cy={cy} r={r * 0.22} fill={rimColor} />
      )}
    </g>
  );

  if (category === 'train') {
    return (
      <svg viewBox="0 0 220 76" className={className} aria-label="Racing train">
        {showExhaust && (
          <g className="animate-exhaust">
            <path
              d={isBoosting ? 'M -12 44 L 24 34 L 24 54 Z' : 'M 2 44 L 24 38 L 24 50 Z'}
              fill={exhaustColor}
              opacity={isBoosting ? 0.95 : 0.75}
            />
            {isBoosting && (
              <path d="M -2 44 L 22 39 L 22 49 Z" fill="#E0F2FE" opacity={0.95} />
            )}
          </g>
        )}
        {/* Track Rail */}
        <line x1="8" y1="68" x2="214" y2="68" stroke="#475569" strokeWidth="2.5" />
        {/* Bullet Body */}
        <path
          d="M 18 58 L 18 24 C 18 18 24 14 34 14 L 146 14 C 174 14 200 30 212 48 C 214 53 210 58 202 58 Z"
          fill={paint}
          stroke="#0F172A"
          strokeWidth="2"
        />
        {/* Roof Pantograph */}
        <path d="M 52 14 L 62 6 L 78 6 L 70 14" fill="none" stroke="#94A3B8" strokeWidth="2" />
        {/* Nose Glass */}
        <path d="M 148 18 L 178 24 L 194 40 L 148 40 Z" fill="#0F172A" opacity="0.92" />
        {/* Side Windows */}
        <rect x="34" y="24" width="22" height="12" rx="2" fill="#0F172A" />
        <rect x="64" y="24" width="22" height="12" rx="2" fill="#0F172A" />
        <rect x="94" y="24" width="22" height="12" rx="2" fill="#0F172A" />
        <rect x="122" y="24" width="18" height="12" rx="2" fill="#0F172A" />
        {/* Decals */}
        {decal === 'racing-stripe' && (
          <path d="M 20 46 L 198 46 L 204 51 L 20 51 Z" fill="#F8FAFC" opacity="0.9" />
        )}
        {decal === 'apex-chevrons' && (
          <path d="M 38 44 L 48 50 L 38 56 M 52 44 L 62 50 L 52 56" fill="none" stroke="#F8FAFC" strokeWidth="3" />
        )}
        {decal === 'checkered-tail' && (
          <g fill="#0F172A" opacity="0.85">
            <rect x="20" y="38" width="6" height="6" />
            <rect x="26" y="44" width="6" height="6" />
            <rect x="20" y="50" width="6" height="6" />
          </g>
        )}
        {decal === 'number-88' && (
          <text x="126" y="54" fill="#0F172A" fontSize="11" fontWeight="800" fontFamily="monospace">
            88
          </text>
        )}
        {/* Headlight */}
        <ellipse cx="204" cy="49" rx="5" ry="2.5" fill="#FEF08A" />
        {renderWheel(46, 61, 7)}
        {renderWheel(66, 61, 7)}
        {renderWheel(148, 61, 7)}
        {renderWheel(168, 61, 7)}
      </svg>
    );
  }

  if (category === 'bike') {
    return (
      <svg viewBox="0 0 180 80" className={className} aria-label="Racing motorcycle">
        {showExhaust && (
          <g className="animate-exhaust">
            <path
              d={isBoosting ? 'M -10 50 L 28 39 L 28 61 Z' : 'M 4 50 L 28 43 L 28 57 Z'}
              fill={exhaustColor}
              opacity={isBoosting ? 0.95 : 0.85}
            />
            {isBoosting && (
              <path d="M 0 50 L 26 44 L 26 56 Z" fill="#E0F2FE" opacity={0.95} />
            )}
          </g>
        )}
        {/* Rear Swingarm & Chassis */}
        <path d="M 44 56 L 82 40 L 116 32 L 134 56" fill="none" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
        {/* Fairing & Tank */}
        <path
          d="M 32 34 L 62 38 L 96 24 L 132 28 L 144 46 L 106 54 L 66 52 Z"
          fill={paint}
          stroke="#0F172A"
          strokeWidth="2"
        />
        {/* Windscreen */}
        <path d="M 114 25 L 128 14 L 138 28 Z" fill="#0F172A" opacity="0.88" />
        {/* Seat */}
        <path d="M 52 34 L 78 36 L 76 42 L 48 40 Z" fill="#0F172A" />
        {/* Decal */}
        {decal !== 'none' && (
          <path d="M 76 34 L 124 34 L 116 42 L 72 42 Z" fill="#F8FAFC" opacity="0.85" />
        )}
        {decal === 'number-88' && (
          <text x="95" y="47" fill="#0F172A" fontSize="10" fontWeight="800" fontFamily="monospace">
            88
          </text>
        )}
        {/* Headlight */}
        <polygon points="140,36 149,39 142,44" fill="#FEF08A" />
        {renderWheel(44, 58, 15)}
        {renderWheel(136, 58, 15)}
      </svg>
    );
  }

  if (category === 'bus') {
    return (
      <svg viewBox="0 0 220 82" className={className} aria-label="Racing coach bus">
        {showExhaust && (
          <g className="animate-exhaust">
            <path
              d={isBoosting ? 'M -14 56 L 20 46 L 20 66 Z' : 'M 0 56 L 20 50 L 20 62 Z'}
              fill={exhaustColor}
              opacity={isBoosting ? 0.95 : 0.78}
            />
            {isBoosting && (
              <path d="M -3 56 L 18 51 L 18 61 Z" fill="#E0F2FE" opacity={0.95} />
            )}
          </g>
        )}
        {/* Coach Body */}
        <path
          d="M 18 62 L 18 22 C 18 16 24 12 32 12 L 184 12 C 198 12 204 22 206 38 L 208 62 Z"
          fill={paint}
          stroke="#0F172A"
          strokeWidth="2"
        />
        {/* Panoramic Windows */}
        <path d="M 28 20 L 188 20 C 196 20 200 26 201 38 L 28 38 Z" fill="#0F172A" opacity="0.92" />
        {/* Window Pillars */}
        <line x1="68" y1="20" x2="68" y2="38" stroke="#334155" strokeWidth="2" />
        <line x1="108" y1="20" x2="108" y2="38" stroke="#334155" strokeWidth="2" />
        <line x1="148" y1="20" x2="148" y2="38" stroke="#334155" strokeWidth="2" />
        {/* Decals */}
        {decal === 'racing-stripe' && (
          <path d="M 20 46 L 206 46 L 206 52 L 20 52 Z" fill="#F8FAFC" opacity="0.9" />
        )}
        {decal === 'apex-chevrons' && (
          <path d="M 86 43 L 98 50 L 86 57 M 102 43 L 114 50 L 102 57" fill="none" stroke="#F8FAFC" strokeWidth="3" />
        )}
        {decal === 'checkered-tail' && (
          <g fill="#0F172A" opacity="0.85">
            <rect x="20" y="42" width="6" height="6" />
            <rect x="26" y="48" width="6" height="6" />
            <rect x="20" y="54" width="6" height="6" />
          </g>
        )}
        {decal === 'number-88' && (
          <text x="166" y="54" fill="#0F172A" fontSize="11" fontWeight="800" fontFamily="monospace">
            88
          </text>
        )}
        <rect x="202" y="48" width="6" height="5" rx="1" fill="#FEF08A" />
        {renderWheel(54, 64, 12)}
        {renderWheel(164, 64, 12)}
      </svg>
    );
  }

  // Default: Sports / Supercar
  return (
    <svg viewBox="0 0 210 76" className={className} aria-label="Racing sports car">
      {showExhaust && (
        <g className="animate-exhaust">
          <path
            d={isBoosting ? 'M -14 49 L 22 38 L 22 60 Z' : 'M 0 49 L 22 42 L 22 56 Z'}
            fill={exhaustColor}
            opacity={isBoosting ? 0.95 : 0.85}
          />
          {isBoosting && (
            <path d="M -3 49 L 20 43 L 20 55 Z" fill="#E0F2FE" opacity={0.95} />
          )}
        </g>
      )}
      {/* Rear Aero Wing */}
      <path d="M 22 24 L 38 24 L 34 36 L 26 36 Z" fill="#0F172A" />
      <rect x="16" y="21" width="24" height="4" rx="1.5" fill={paint} stroke="#0F172A" strokeWidth="1" />
      {/* Supercar Chassis */}
      <path
        d="M 18 54 L 18 39 L 44 34 L 74 20 L 126 20 L 160 35 L 194 40 C 200 42 202 48 200 54 Z"
        fill={paint}
        stroke="#0F172A"
        strokeWidth="2"
      />
      {/* Canopy Glass */}
      <path d="M 76 23 L 122 23 L 146 35 L 62 35 Z" fill="#0F172A" opacity="0.92" />
      {/* Side Air Intake */}
      <path d="M 96 42 L 124 38 L 118 50 L 92 50 Z" fill="#0F172A" opacity="0.7" />
      {/* Decals */}
      {decal === 'racing-stripe' && (
        <path d="M 20 42 L 196 44 L 194 48 L 20 46 Z" fill="#F8FAFC" opacity="0.92" />
      )}
      {decal === 'apex-chevrons' && (
        <path d="M 52 39 L 62 45 L 52 51 M 64 39 L 74 45 L 64 51" fill="none" stroke="#F8FAFC" strokeWidth="3" />
      )}
      {decal === 'checkered-tail' && (
        <g fill="#0F172A" opacity="0.85">
          <rect x="22" y="39" width="5" height="5" />
          <rect x="27" y="44" width="5" height="5" />
          <rect x="22" y="49" width="5" height="5" />
        </g>
      )}
      {decal === 'number-88' && (
        <text x="132" y="49" fill="#0F172A" fontSize="11" fontWeight="800" fontFamily="monospace">
          88
        </text>
      )}
      {/* Headlight & Taillight */}
      <polygon points="184,41 198,43 190,46" fill="#FEF08A" />
      <rect x="18" y="41" width="4" height="6" rx="1" fill="#EF4444" />
      {renderWheel(54, 56, 13)}
      {renderWheel(156, 56, 13)}
    </svg>
  );
};
