import React, { useState } from 'react';
import { ROOM_BACKDROPS } from '../data/homeConfig';

interface BeanRoomSvgProps {
  stageIdx: number;
  equippedDecor: string[];
  onPat?: () => void;
}

export const BeanRoomSvg: React.FC<BeanRoomSvgProps> = ({ stageIdx, equippedDecor, onPat }) => {
  const [bouncing, setBouncing] = useState(false);
  const has = (id: string) => equippedDecor.includes(id);

  // Determine active backdrop (default to Cozy Twilight if fairy lights/lamp are on and no explicit backdrop selected yet, else Sunlit Cream)
  const explicitBgId = equippedDecor.find((id) => id.startsWith('bg-'));
  const activeBgId = explicitBgId || (has('lights') || has('lamp') ? 'bg-dusk' : 'bg-cream');
  const backdrop = ROOM_BACKDROPS.find((b) => b.id === activeBgId) || ROOM_BACKDROPS[0];
  const isDark = backdrop.isDark;

  const handlePat = () => {
    setBouncing(false);
    requestAnimationFrame(() => setBouncing(true));
    setTimeout(() => setBouncing(false), 680);
    onPat?.();
  };

  const bodyScale = stageIdx === 0 ? 0.92 : stageIdx === 1 ? 0.98 : stageIdx === 2 ? 1.03 : 1.06;

  // Palette adapted cleanly to light vs dark room backdrops
  const wallFill = backdrop.wallColor;
  const floorFill = backdrop.floorColor;
  const trimStroke = isDark ? 'rgba(255,255,255,0.14)' : 'var(--tb-border)';
  const windowGlassFill =
    activeBgId === 'bg-starry'
      ? '#0b1024'
      : activeBgId === 'bg-forest'
      ? '#0f201b'
      : activeBgId === 'bg-hearth'
      ? '#1d1419'
      : activeBgId === 'bg-dusk'
      ? '#18182b'
      : 'color-mix(in srgb, var(--tb-primary) 16%, var(--tb-bg))';

  const fairyBulbs = [
    { x: 24, y: 17, c: '#fbbf24' },
    { x: 56, y: 21, c: '#fde68a' },
    { x: 92, y: 17, c: '#fbbf24' },
    { x: 132, y: 16, c: '#fef08a' },
    { x: 168, y: 20, c: '#fbbf24' },
    { x: 204, y: 18, c: '#fde68a' },
    { x: 228, y: 14, c: '#fbbf24' }
  ];

  return (
    <svg
      viewBox="0 0 240 136"
      className="w-full h-auto block rounded-xl border tb-border"
      aria-label={`Bean's cozy nook (${backdrop.name})`}
    >
      <defs>
        <radialGradient id="tb-bulb-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde047" stopOpacity={isDark ? '0.65' : '0.32'} />
          <stop offset="55%" stopColor="#fbbf24" stopOpacity={isDark ? '0.25' : '0.1'} />
          <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tb-lamp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity={isDark ? '0.52' : '0.22'} />
          <stop offset="65%" stopColor="#f59e0b" stopOpacity={isDark ? '0.16' : '0.06'} />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tb-hearth-glow" cx="50%" cy="85%" r="60%">
          <stop offset="0%" stopColor="#f97316" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Cozy Wall & Floor */}
      <rect x="0" y="0" width="240" height="96" fill={wallFill} />
      <rect x="0" y="96" width="240" height="40" fill={floorFill} />
      <line x1="0" y1="96" x2="240" y2="96" stroke={trimStroke} strokeWidth="1.2" />

      {/* Backdrop-Specific Atmospheric Details */}
      {activeBgId === 'bg-starry' && (
        <g opacity="0.85">
          <circle cx="18" cy="30" r="1.1" fill="#fef08a" />
          <circle cx="44" cy="14" r="0.9" fill="#e0f2fe" />
          <circle cx="78" cy="32" r="1.2" fill="#fde68a" />
          <circle cx="106" cy="24" r="0.8" fill="#ffffff" />
          <circle cx="144" cy="28" r="1.1" fill="#fef08a" />
          <circle cx="156" cy="12" r="0.9" fill="#e0f2fe" />
          <circle cx="96" cy="46" r="0.8" fill="#fde68a" opacity="0.7" />
          <circle cx="136" cy="44" r="0.9" fill="#ffffff" opacity="0.7" />
          <path d="M 70 10 L 71.2 13 L 74 14.2 L 71.2 15.4 L 70 18.4 L 68.8 15.4 L 66 14.2 L 68.8 13 Z" fill="#fef08a" opacity="0.9" />
          <path d="M 150 42 L 151 44.5 L 153.5 45.5 L 151 46.5 L 150 49 L 149 46.5 L 146.5 45.5 L 149 44.5 Z" fill="#e0f2fe" opacity="0.85" />
        </g>
      )}

      {activeBgId === 'bg-forest' && (
        <g opacity="0.9">
          <circle cx="42" cy="46" r="4.5" fill="#bef264" opacity="0.16" />
          <circle cx="42" cy="46" r="1.5" fill="#d9f99d" />
          <circle cx="94" cy="32" r="5" fill="#bef264" opacity="0.16" />
          <circle cx="94" cy="32" r="1.6" fill="#d9f99d" />
          <circle cx="152" cy="40" r="4" fill="#bef264" opacity="0.16" />
          <circle cx="152" cy="40" r="1.3" fill="#d9f99d" />
        </g>
      )}

      {activeBgId === 'bg-hearth' && (
        <rect x="0" y="0" width="240" height="136" fill="url(#tb-hearth-glow)" />
      )}

      {/* Window (with crescent moon & stars on dark backdrops!) */}
      <rect x="172" y="18" width="48" height="44" rx="6" fill={windowGlassFill} stroke={trimStroke} strokeWidth="2" />
      {isDark && (
        <g>
          {/* Crescent Moon */}
          <path d="M206 27 A6 6 0 1 0 212 36 A4.8 4.8 0 1 1 206 27 Z" fill="#fef08a" opacity="0.95" />
          <circle cx="182" cy="27" r="1" fill="#ffffff" opacity="0.85" />
          <circle cx="190" cy="33" r="0.9" fill="#fef08a" opacity="0.8" />
          <circle cx="184" cy="50" r="0.9" fill="#e0f2fe" opacity="0.7" />
        </g>
      )}
      <line x1="196" y1="18" x2="196" y2="62" stroke={trimStroke} strokeWidth="1.5" />
      <line x1="172" y1="40" x2="220" y2="40" stroke={trimStroke} strokeWidth="1.5" />

      {/* Framed Sun Art */}
      {has('art') && (
        <g>
          <rect
            x="26"
            y="22"
            width="36"
            height="28"
            rx="4"
            fill={isDark ? '#1e2433' : 'var(--tb-card)'}
            stroke="var(--tb-warning)"
            strokeWidth="2"
          />
          <circle cx="44" cy="36" r="7" fill="#fbbf24" opacity="0.82" />
          <path d="M30 46 Q44 38 58 46" stroke="var(--tb-success)" strokeWidth="2" fill="none" />
        </g>
      )}

      {/* Fairy Lights — REAL GLOW HALOS! */}
      {has('lights') && (
        <g>
          <path
            d="M 0 12 Q 56 27 118 15 Q 178 26 240 12"
            fill="none"
            stroke={isDark ? 'rgba(255,255,255,0.35)' : 'var(--tb-muted)'}
            strokeWidth="1.1"
          />
          {fairyBulbs.map((b, i) => (
            <g key={i}>
              <circle cx={b.x} cy={b.y} r={isDark ? 13 : 8} fill="url(#tb-bulb-glow)" />
              <circle cx={b.x} cy={b.y} r="3.2" fill={b.c} />
              <circle cx={b.x} cy={b.y} r="1.4" fill="#ffffff" opacity="0.85" />
            </g>
          ))}
        </g>
      )}

      {/* Hanging Vine */}
      {has('hanging') && (
        <g>
          <line x1="186" y1="0" x2="186" y2="20" stroke={trimStroke} strokeWidth="1.4" />
          <rect x="178" y="20" width="16" height="10" rx="3" fill="var(--tb-warning)" opacity="0.9" />
          <path d="M180 30 Q174 44 180 56" stroke="#5bb374" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M192 30 Q198 42 192 52" stroke="#5bb374" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="177" cy="40" r="3.5" fill="#6bc484" />
          <circle cx="195" cy="44" r="3.5" fill="#6bc484" />
        </g>
      )}

      {/* Tiny Bookshelf */}
      {has('bookshelf') && (
        <g>
          <rect
            x="16"
            y="54"
            width="46"
            height="44"
            rx="4"
            fill={isDark ? '#3a2d28' : 'color-mix(in srgb, var(--tb-warning) 26%, var(--tb-card))'}
            stroke={trimStroke}
            strokeWidth="1.4"
          />
          <line x1="16" y1="76" x2="62" y2="76" stroke={trimStroke} strokeWidth="1.4" />
          <rect x="21" y="60" width="6" height="15" rx="1" fill="#e07a5f" />
          <rect x="28" y="62" width="6" height="13" rx="1" fill="#60a5fa" />
          <rect x="35" y="59" width="7" height="16" rx="1" fill="#34d399" />
          <rect x="44" y="63" width="6" height="12" rx="1" fill="#fbbf24" />
          <rect x="22" y="81" width="10" height="14" rx="1" fill="#a78bfa" />
          <rect x="34" y="83" width="8" height="12" rx="1" fill="#f472b6" />
        </g>
      )}

      {/* Warm Floor Lamp — Glowing Reading Cone! */}
      {has('lamp') && (
        <g>
          <circle cx="212" cy="60" r={isDark ? 36 : 24} fill="url(#tb-lamp-glow)" />
          {isDark && (
            <polygon points="201,64 223,64 236,106 188,106" fill="#fde68a" opacity="0.11" />
          )}
          <line x1="212" y1="62" x2="212" y2="104" stroke={isDark ? '#cbd5e1' : 'var(--tb-fg)'} strokeWidth="2.2" opacity="0.7" />
          <ellipse cx="212" cy="105" rx="9" ry="3" fill={isDark ? '#cbd5e1' : 'var(--tb-fg)'} opacity="0.5" />
          <path d="M200 64 L205 48 H219 L224 64 Z" fill="#fbbf24" opacity="0.95" />
        </g>
      )}

      {/* Woven Rug */}
      {has('rug') && (
        <g>
          <ellipse
            cx="120"
            cy="115"
            rx="58"
            ry="12"
            fill={isDark ? 'rgba(134, 239, 172, 0.14)' : 'color-mix(in srgb, var(--tb-primary) 18%, transparent)'}
          />
          <ellipse
            cx="120"
            cy="115"
            rx="44"
            ry="8"
            fill="none"
            stroke={isDark ? 'rgba(253, 224, 71, 0.32)' : 'var(--tb-primary)'}
            strokeWidth="1"
            strokeDasharray="4 3"
            opacity="0.7"
          />
        </g>
      )}

      {/* Potted Sprout */}
      {has('plant') && (
        <g>
          <rect x="172" y="92" width="18" height="16" rx="3" fill="#d98943" opacity="0.9" />
          <circle cx="177" cy="86" r="7" fill="#529e68" />
          <circle cx="185" cy="84" r="6" fill="#64b87c" />
        </g>
      )}

      {/* Steaming Teacup */}
      {has('teacup') && (
        <g>
          <rect
            x="64"
            y="106"
            width="14"
            height="10"
            rx="3"
            fill={isDark ? '#f8fafc' : 'var(--tb-card)'}
            stroke="var(--tb-primary)"
            strokeWidth="1.4"
          />
          <path d="M78 108 Q82 110 78 113" fill="none" stroke="var(--tb-primary)" strokeWidth="1.4" />
          <path d="M68 102 Q70 98 68 95" fill="none" stroke={isDark ? 'rgba(255,255,255,0.55)' : 'var(--tb-muted)'} strokeWidth="1.2" strokeLinecap="round" />
          <path d="M73 102 Q75 98 73 95" fill="none" stroke={isDark ? 'rgba(255,255,255,0.55)' : 'var(--tb-muted)'} strokeWidth="1.2" strokeLinecap="round" />
        </g>
      )}

      {/* Bean Character (4 Evolution Stages) */}
      <g
        onClick={handlePat}
        className={`${bouncing ? 'bean-bounce' : 'bean-idle'} cursor-pointer`}
        transform={`translate(120, 114) scale(${bodyScale}) translate(-120, -114)`}
        role="button"
        aria-label="Pat Bean"
      >
        {stageIdx === 3 && (
          <>
            <circle cx="120" cy="86" r="46" fill="#fbbf24" opacity={isDark ? '0.2' : '0.14'} />
            <circle cx="120" cy="86" r="37" fill="#4ade80" opacity={isDark ? '0.18' : '0.12'} />
          </>
        )}
        {stageIdx === 2 && <circle cx="120" cy="88" r="38" fill="#86efac" opacity={isDark ? '0.16' : '0.11'} />}

        {/* Stage 1 Crown */}
        {stageIdx === 0 && (
          <>
            <path d="M120 58 C120 48 128 43 136 45 C134 53 128 58 120 58 Z" fill="#63b07c" />
            <path d="M120 58 C119 52 114 49 109 51 C111 56 115 58 120 58 Z" fill="#3e7c52" />
          </>
        )}

        {/* Stage 2 Crown: Sproutling */}
        {stageIdx === 1 && (
          <>
            <path d="M120 56 V42" stroke="#5eb076" strokeWidth="3" strokeLinecap="round" />
            <path d="M120 46 C120 33 134 28 144 33 C140 44 130 48 120 46 Z" fill="#6ec288" />
            <path d="M120 46 C118 33 104 28 96 34 C100 44 110 48 120 46 Z" fill="#529e68" />
          </>
        )}

        {/* Stage 3 Crown: Bloomkin */}
        {stageIdx === 2 && (
          <>
            <path d="M120 54 C112 40 96 38 92 46 C100 54 110 56 120 54 Z" fill="#529e68" />
            <path d="M120 54 C128 40 144 38 148 46 C140 54 130 56 120 54 Z" fill="#529e68" />
            <circle cx="111" cy="43" r="6" fill="#f472b6" />
            <circle cx="129" cy="43" r="6" fill="#f472b6" />
            <circle cx="120" cy="36" r="6.5" fill="#fb7185" />
            <circle cx="120" cy="44" r="5" fill="#fde047" />
          </>
        )}

        {/* Stage 4 Crown: Hearth Guardian */}
        {stageIdx >= 3 && (
          <>
            <ellipse cx="120" cy="27" rx="22" ry="5" fill="none" stroke="#fbbf24" strokeWidth="2.2" opacity="0.95" />
            <path d="M120 52 C108 36 90 34 86 44 C96 54 108 56 120 52 Z" fill="#529e68" />
            <path d="M120 52 C132 36 150 34 154 44 C144 54 132 56 120 52 Z" fill="#529e68" />
            <circle cx="109" cy="42" r="6.5" fill="#fb7185" />
            <circle cx="131" cy="42" r="6.5" fill="#fb7185" />
            <circle cx="120" cy="35" r="7" fill="#f472b6" />
            <circle cx="120" cy="43" r="5.5" fill="#fde047" />
            <path d="M84 62 L86 67 L91 69 L86 71 L84 76 L82 71 L77 69 L82 67 Z" fill="#fde047" />
            <path d="M156 58 L158 63 L163 65 L158 67 L156 72 L154 67 L149 65 L154 63 Z" fill="#fde047" />
          </>
        )}

        {/* Bean Body */}
        <path d="M120 56 C100 56 90 71 90 89 C90 106 102 116 120 116 C138 116 150 106 150 89 C150 71 140 56 120 56 Z" fill="#529e68" />
        <ellipse cx="120" cy="96" rx="18" ry="12" fill="#ffffff" opacity="0.24" />

        {/* Cozy Scarf (Stage 2+) */}
        {stageIdx >= 1 && (
          <>
            <path d="M97 98 Q120 107 143 98 Q144 105 120 110 Q96 105 97 98 Z" fill={stageIdx >= 3 ? '#f59e0b' : '#e07a5f'} opacity="0.95" />
            <path d="M133 102 L140 113 L132 114 L127 104 Z" fill={stageIdx >= 3 ? '#d97706' : '#c85e43'} opacity="0.9" />
          </>
        )}

        {/* Cheeks, Eyes, Smile, Arms */}
        <ellipse cx="105" cy="90" rx="5" ry="3" fill="#f87171" opacity="0.52" />
        <ellipse cx="135" cy="90" rx="5" ry="3" fill="#f87171" opacity="0.52" />
        <circle cx="110" cy="83" r="3.2" fill="#1b2a1e" />
        <circle cx="130" cy="83" r="3.2" fill="#1b2a1e" />
        <circle cx="111.1" cy="81.8" r="1.1" fill="#ffffff" />
        <circle cx="131.1" cy="81.8" r="1.1" fill="#ffffff" />
        <path d="M114 89.5 C117 94 123 94 126 89.5" stroke="#1b2a1e" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M92 91 C86 89 85 95 90 97" stroke={isDark ? '#86efac' : '#1b2a1e'} strokeWidth="2" strokeLinecap="round" opacity="0.55" fill="none" />
        <path d="M148 91 C154 89 155 95 150 97" stroke={isDark ? '#86efac' : '#1b2a1e'} strokeWidth="2" strokeLinecap="round" opacity="0.55" fill="none" />
      </g>
    </svg>
  );
};
