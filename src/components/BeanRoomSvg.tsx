import React, { useState } from 'react';

interface BeanRoomSvgProps {
  stageIdx: number;
  equippedDecor: string[];
  onPat?: () => void;
}

export const BeanRoomSvg: React.FC<BeanRoomSvgProps> = ({ stageIdx, equippedDecor, onPat }) => {
  const [bouncing, setBouncing] = useState(false);
  const has = (id: string) => equippedDecor.includes(id);

  const handlePat = () => {
    setBouncing(false);
    requestAnimationFrame(() => setBouncing(true));
    setTimeout(() => setBouncing(false), 680);
    onPat?.();
  };

  const bodyScale = stageIdx === 0 ? 0.92 : stageIdx === 1 ? 0.98 : stageIdx === 2 ? 1.03 : 1.06;

  return (
    <svg
      viewBox="0 0 240 136"
      className="w-full h-auto block rounded-xl border tb-border tb-bg"
      aria-label="Bean's cozy nook"
    >
      {/* Wall & Floor */}
      <rect x="0" y="0" width="240" height="96" fill="color-mix(in srgb, var(--tb-primary) 7%, var(--tb-card))" />
      <rect x="0" y="96" width="240" height="40" fill="color-mix(in srgb, var(--tb-warning) 10%, var(--tb-bg))" />
      <line x1="0" y1="96" x2="240" y2="96" stroke="var(--tb-border)" strokeWidth="1.2" />

      {/* Sunlit Window */}
      <rect
        x="172"
        y="18"
        width="48"
        height="44"
        rx="6"
        fill="color-mix(in srgb, var(--tb-primary) 16%, var(--tb-bg))"
        stroke="var(--tb-border)"
        strokeWidth="2"
      />
      <line x1="196" y1="18" x2="196" y2="62" stroke="var(--tb-border)" strokeWidth="1.5" />
      <line x1="172" y1="40" x2="220" y2="40" stroke="var(--tb-border)" strokeWidth="1.5" />

      {/* Framed Sun Art */}
      {has('art') && (
        <g>
          <rect x="26" y="20" width="36" height="28" rx="4" fill="var(--tb-card)" stroke="var(--tb-warning)" strokeWidth="2" />
          <circle cx="44" cy="34" r="7" fill="var(--tb-warning)" opacity="0.75" />
          <path d="M30 44 Q44 36 58 44" stroke="var(--tb-success)" strokeWidth="2" fill="none" />
        </g>
      )}

      {/* Fairy Lights */}
      {has('lights') && (
        <g>
          <path d="M 0 12 Q 60 26 120 14 Q 180 26 240 12" fill="none" stroke="var(--tb-muted)" strokeWidth="1" opacity="0.6" />
          <circle cx="30" cy="18" r="3" fill="#fbbf24" />
          <circle cx="65" cy="20" r="3" fill="#fde047" />
          <circle cx="100" cy="16" r="3" fill="#fbbf24" />
          <circle cx="145" cy="17" r="3" fill="#fde047" />
          <circle cx="182" cy="20" r="3" fill="#fbbf24" />
          <circle cx="216" cy="16" r="3" fill="#fde047" />
        </g>
      )}

      {/* Hanging Vine */}
      {has('hanging') && (
        <g>
          <line x1="186" y1="0" x2="186" y2="20" stroke="var(--tb-muted)" strokeWidth="1.2" />
          <rect x="178" y="20" width="16" height="10" rx="3" fill="var(--tb-warning)" opacity="0.85" />
          <path d="M180 30 Q174 44 180 56" stroke="var(--tb-success)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M192 30 Q198 42 192 52" stroke="var(--tb-success)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="177" cy="40" r="3.5" fill="var(--tb-success)" />
          <circle cx="195" cy="44" r="3.5" fill="var(--tb-success)" />
        </g>
      )}

      {/* Tiny Bookshelf */}
      {has('bookshelf') && (
        <g>
          <rect x="16" y="54" width="46" height="44" rx="4" fill="color-mix(in srgb, var(--tb-warning) 26%, var(--tb-card))" stroke="var(--tb-border)" strokeWidth="1.4" />
          <line x1="16" y1="76" x2="62" y2="76" stroke="var(--tb-border)" strokeWidth="1.4" />
          <rect x="21" y="60" width="6" height="15" rx="1" fill="#e07a5f" />
          <rect x="28" y="62" width="6" height="13" rx="1" fill="#3b82f6" />
          <rect x="35" y="59" width="7" height="16" rx="1" fill="#10b981" />
          <rect x="44" y="63" width="6" height="12" rx="1" fill="#f59e0b" />
          <rect x="22" y="81" width="10" height="14" rx="1" fill="#8b5cf6" />
          <rect x="34" y="83" width="8" height="12" rx="1" fill="#ec4899" />
        </g>
      )}

      {/* Warm Floor Lamp */}
      {has('lamp') && (
        <g>
          <circle cx="212" cy="58" r="22" fill="#fbbf24" opacity="0.16" />
          <line x1="212" y1="62" x2="212" y2="104" stroke="var(--tb-fg)" strokeWidth="2.2" opacity="0.55" />
          <ellipse cx="212" cy="105" rx="9" ry="3" fill="var(--tb-fg)" opacity="0.4" />
          <path d="M200 64 L205 48 H219 L224 64 Z" fill="#f59e0b" opacity="0.9" />
        </g>
      )}

      {/* Woven Rug */}
      {has('rug') && (
        <g>
          <ellipse cx="120" cy="115" rx="58" ry="12" fill="color-mix(in srgb, var(--tb-primary) 18%, transparent)" />
          <ellipse cx="120" cy="115" rx="44" ry="8" fill="none" stroke="var(--tb-primary)" strokeWidth="1" strokeDasharray="4 3" opacity="0.45" />
        </g>
      )}

      {/* Potted Sprout */}
      {has('plant') && (
        <g>
          <rect x="172" y="92" width="18" height="16" rx="3" fill="var(--tb-warning)" opacity="0.82" />
          <circle cx="177" cy="86" r="7" fill="var(--tb-success)" opacity="0.85" />
          <circle cx="185" cy="84" r="6" fill="var(--tb-success)" />
        </g>
      )}

      {/* Steaming Teacup */}
      {has('teacup') && (
        <g>
          <rect x="64" y="106" width="14" height="10" rx="3" fill="var(--tb-card)" stroke="var(--tb-primary)" strokeWidth="1.4" />
          <path d="M78 108 Q82 110 78 113" fill="none" stroke="var(--tb-primary)" strokeWidth="1.4" />
          <path d="M68 102 Q70 98 68 95" fill="none" stroke="var(--tb-muted)" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M73 102 Q75 98 73 95" fill="none" stroke="var(--tb-muted)" strokeWidth="1.2" strokeLinecap="round" />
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
            <circle cx="120" cy="86" r="46" fill="var(--tb-warning)" opacity="0.14" />
            <circle cx="120" cy="86" r="37" fill="var(--tb-success)" opacity="0.12" />
          </>
        )}
        {stageIdx === 2 && <circle cx="120" cy="88" r="38" fill="var(--tb-primary)" opacity="0.11" />}

        {/* Stage 1 Crown */}
        {stageIdx === 0 && (
          <>
            <path d="M120 58 C120 48 128 43 136 45 C134 53 128 58 120 58 Z" fill="var(--tb-primary)" />
            <path d="M120 58 C119 52 114 49 109 51 C111 56 115 58 120 58 Z" fill="color-mix(in srgb, var(--tb-success) 75%, #000)" />
          </>
        )}

        {/* Stage 2 Crown: Sproutling */}
        {stageIdx === 1 && (
          <>
            <path d="M120 56 V42" stroke="var(--tb-success)" strokeWidth="3" strokeLinecap="round" />
            <path d="M120 46 C120 33 134 28 144 33 C140 44 130 48 120 46 Z" fill="var(--tb-primary)" />
            <path d="M120 46 C118 33 104 28 96 34 C100 44 110 48 120 46 Z" fill="var(--tb-success)" />
          </>
        )}

        {/* Stage 3 Crown: Bloomkin */}
        {stageIdx === 2 && (
          <>
            <path d="M120 54 C112 40 96 38 92 46 C100 54 110 56 120 54 Z" fill="var(--tb-success)" />
            <path d="M120 54 C128 40 144 38 148 46 C140 54 130 56 120 54 Z" fill="var(--tb-success)" />
            <circle cx="111" cy="43" r="6" fill="#f472b6" />
            <circle cx="129" cy="43" r="6" fill="#f472b6" />
            <circle cx="120" cy="36" r="6.5" fill="#fb7185" />
            <circle cx="120" cy="44" r="5" fill="#fde047" />
          </>
        )}

        {/* Stage 4 Crown: Hearth Guardian */}
        {stageIdx >= 3 && (
          <>
            <ellipse cx="120" cy="27" rx="22" ry="5" fill="none" stroke="#f59e0b" strokeWidth="2.2" opacity="0.9" />
            <path d="M120 52 C108 36 90 34 86 44 C96 54 108 56 120 52 Z" fill="var(--tb-success)" />
            <path d="M120 52 C132 36 150 34 154 44 C144 54 132 56 120 52 Z" fill="var(--tb-success)" />
            <circle cx="109" cy="42" r="6.5" fill="#fb7185" />
            <circle cx="131" cy="42" r="6.5" fill="#fb7185" />
            <circle cx="120" cy="35" r="7" fill="#f472b6" />
            <circle cx="120" cy="43" r="5.5" fill="#fde047" />
            <path d="M84 62 L86 67 L91 69 L86 71 L84 76 L82 71 L77 69 L82 67 Z" fill="#f59e0b" />
            <path d="M156 58 L158 63 L163 65 L158 67 L156 72 L154 67 L149 65 L154 63 Z" fill="#f59e0b" />
          </>
        )}

        {/* Bean Body */}
        <path d="M120 56 C100 56 90 71 90 89 C90 106 102 116 120 116 C138 116 150 106 150 89 C150 71 140 56 120 56 Z" fill="var(--tb-success)" />
        <ellipse cx="120" cy="96" rx="18" ry="12" fill="#ffffff" opacity="0.22" />

        {/* Cozy Scarf (Stage 2+) */}
        {stageIdx >= 1 && (
          <>
            <path d="M97 98 Q120 107 143 98 Q144 105 120 110 Q96 105 97 98 Z" fill={stageIdx >= 3 ? '#f59e0b' : 'var(--tb-primary)'} opacity="0.9" />
            <path d="M133 102 L140 113 L132 114 L127 104 Z" fill={stageIdx >= 3 ? '#d97706' : 'var(--tb-primary)'} opacity="0.85" />
          </>
        )}

        {/* Cheeks, Eyes, Smile, Arms */}
        <ellipse cx="105" cy="90" rx="5" ry="3" fill="#f87171" opacity="0.48" />
        <ellipse cx="135" cy="90" rx="5" ry="3" fill="#f87171" opacity="0.48" />
        <circle cx="110" cy="83" r="3.2" fill="#1b2a1e" />
        <circle cx="130" cy="83" r="3.2" fill="#1b2a1e" />
        <circle cx="111.1" cy="81.8" r="1.1" fill="#ffffff" />
        <circle cx="131.1" cy="81.8" r="1.1" fill="#ffffff" />
        <path d="M114 89.5 C117 94 123 94 126 89.5" stroke="#1b2a1e" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M92 91 C86 89 85 95 90 97" stroke="#1b2a1e" strokeWidth="2" strokeLinecap="round" opacity="0.45" fill="none" />
        <path d="M148 91 C154 89 155 95 150 97" stroke="#1b2a1e" strokeWidth="2" strokeLinecap="round" opacity="0.45" fill="none" />
      </g>
    </svg>
  );
};
