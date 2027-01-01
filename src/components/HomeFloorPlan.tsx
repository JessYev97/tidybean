import React from 'react';
import { getDaysSince, getQuietBonus, getRoomById, getRoomStatus, type RoomDef } from '../data/homeConfig';

interface HomeFloorPlanProps {
  mapView: 'horseshoe' | 'full';
  roomLastCleaned: Record<string, string>;
  onSelectRoom: (roomId: string) => void;
}

export const HomeFloorPlan: React.FC<HomeFloorPlanProps> = ({
  mapView,
  roomLastCleaned,
  onSelectRoom
}) => {
  const fillFor = (r: RoomDef, isHs: boolean) => {
    const lastIso = roomLastCleaned[r.id];
    const status = getRoomStatus(r, lastIso);
    const days = getDaysSince(lastIso);
    if (status === 'fresh') {
      return isHs
        ? 'color-mix(in srgb, var(--tb-success) 20%, var(--tb-card))'
        : 'color-mix(in srgb, var(--tb-success) 13%, var(--tb-card))';
    }
    if (isHs && days === 1) {
      return 'color-mix(in srgb, var(--tb-primary) 13%, var(--tb-card))';
    }
    if (status === 'unlogged') {
      return isHs
        ? 'color-mix(in srgb, var(--tb-primary) 9%, var(--tb-card))'
        : 'color-mix(in srgb, var(--tb-muted) 7%, var(--tb-card))';
    }
    if (getQuietBonus(r, lastIso) > 0) {
      return 'color-mix(in srgb, var(--tb-warning) 18%, var(--tb-card))';
    }
    return isHs
      ? 'color-mix(in srgb, var(--tb-warning) 15%, var(--tb-card))'
      : 'color-mix(in srgb, var(--tb-muted) 9%, var(--tb-card))';
  };

  const strokeFor = (r: RoomDef, isHs: boolean) => {
    const lastIso = roomLastCleaned[r.id];
    const status = getRoomStatus(r, lastIso);
    const days = getDaysSince(lastIso);
    if (status === 'fresh') return 'var(--tb-success)';
    if (isHs && days === 1) return 'var(--tb-primary)';
    if (status === 'unlogged') return isHs ? 'var(--tb-primary)' : 'var(--tb-border)';
    if (getQuietBonus(r, lastIso) > 0 || isHs) return 'var(--tb-warning)';
    return 'var(--tb-border)';
  };

  const living = getRoomById('living');
  const dining = getRoomById('dining');
  const kitchen = getRoomById('kitchen');

  const hsStatusLabel = (r: RoomDef, freshText: string, compact = false) => {
    const lastIso = roomLastCleaned[r.id];
    const st = getRoomStatus(r, lastIso);
    const days = getDaysSince(lastIso);
    if (st === 'fresh') return freshText;
    if (st === 'unlogged') return compact ? 'Tap' : 'Tap to Blitz';
    if (days === 1) return compact ? 'Yesterday?' : 'Cleaned yesterday · Check in';
    const qb = getQuietBonus(r, lastIso);
    if (days !== null && days >= 2) {
      if (compact) return qb > 0 ? `${days}d · +${qb}` : `Quiet ${days}d`;
      return qb > 0 ? `Quiet ${days} days · +${qb} XP` : `Quiet ${days} days · Tap`;
    }
    return compact ? 'Ready' : 'Ready today · Tap';
  };

  if (mapView === 'horseshoe') {
    return (
      <svg viewBox="0 0 380 248" className="w-full h-auto block" aria-label="Interactive Horseshoe floor plan">
        <defs>
          <marker id="hs-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--tb-primary)" />
          </marker>
        </defs>

        {/* Top Exterior Cues */}
        <text x="114" y="17" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
          🚪 Front Door
        </text>
        <path d="M 94 26 L 94 38 A 14 14 0 0 0 108 26" fill="none" stroke="var(--tb-primary)" strokeWidth="1.8" opacity="0.8" />
        <text x="276" y="17" textAnchor="middle" fontSize="12" fill="var(--tb-muted)">
          Windows
        </text>
        <rect x="216" y="24" width="124" height="4" rx="2" fill="var(--tb-primary)" opacity="0.35" />

        {/* Left Hallway Cue */}
        <text x="14" y="128" fontSize="12" fill="var(--tb-muted)">
          ← Hallway
        </text>

        {/* Large Front Living Room */}
        <g className="hs-zone" onClick={() => onSelectRoom('living')}>
          <rect x="76" y="26" width="290" height="108" rx="14" fill={fillFor(living, true)} stroke={strokeFor(living, true)} strokeWidth="2" />
          <rect x="82" y="54" width="6" height="44" rx="2" fill="var(--tb-fg)" opacity="0.16" />
          <path d="M 230 33 H 352 Q 358 33 358 39 V 84" fill="none" stroke="var(--tb-fg)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" opacity="0.1" />
          <text x="224" y="76" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--tb-fg)">
            🛋️ Front Living Room
          </text>
          <text x="224" y="96" textAnchor="middle" fontSize="12" fill="var(--tb-muted)">
            {hsStatusLabel(living, '✓ Fresh today')}
          </text>
        </g>

        {/* Compact Dining Corner */}
        <g className="hs-zone" onClick={() => onSelectRoom('dining')}>
          <rect x="14" y="138" width="110" height="86" rx="14" fill={fillFor(dining, true)} stroke={strokeFor(dining, true)} strokeWidth="2" />
          <text x="62" y="166" textAnchor="middle" fontSize="16">
            🍽️
          </text>
          <text x="62" y="185" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
            Dining
          </text>
          <text x="62" y="203" textAnchor="middle" fontSize="11" fill="var(--tb-muted)">
            {hsStatusLabel(dining, '✓ Fresh today', true)}
          </text>
        </g>

        {/* Long Skinny Parallel Kitchen */}
        <g className="hs-zone" onClick={() => onSelectRoom('kitchen')}>
          <rect x="132" y="150" width="234" height="74" rx="14" fill={fillFor(kitchen, true)} stroke={strokeFor(kitchen, true)} strokeWidth="2" />
          <rect x="148" y="214" width="202" height="4" rx="2" fill="var(--tb-fg)" opacity="0.13" />
          <text x="258" y="182" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--tb-fg)">
            🍳 Kitchen
          </text>
          <text x="258" y="201" textAnchor="middle" fontSize="12" fill="var(--tb-muted)">
            {hsStatusLabel(kitchen, '✓ Fresh today · Tap anytime')}
          </text>
        </g>

        {/* Half Wall Divider */}
        <rect x="136" y="139" width="230" height="6" rx="3" fill="var(--tb-fg)" opacity="0.45" />
        <rect x="212" y="132" width="74" height="19" rx="9" fill="var(--tb-card)" stroke="var(--tb-border)" strokeWidth="1" />
        <text x="249" y="146" textAnchor="middle" fontSize="12" fontWeight="500" fill="var(--tb-muted)">
          half wall
        </text>

        {/* Curved Horseshoe Flow Arrow */}
        <path
          d="M 168 114 C 116 114, 114 184, 162 184"
          fill="none"
          stroke="var(--tb-primary)"
          strokeWidth="2.4"
          strokeDasharray="5 4"
          strokeLinecap="round"
          markerEnd="url(#hs-arrow)"
          pointerEvents="none"
        />

        <text x="364" y="241" textAnchor="end" fontSize="12" fill="var(--tb-muted)">
          Laundry Room →
        </text>
        <text x="14" y="241" fontSize="12" fill="var(--tb-muted)">
          Tap any zone to blitz
        </text>
      </svg>
    );
  }

  const office = getRoomById('office');
  const bath = getRoomById('bathroom');
  const spare = getRoomById('spare');
  const bed = getRoomById('bedroom');
  const laundry = getRoomById('laundry');

  const subtext = (r: RoomDef) => {
    if (getRoomStatus(r, roomLastCleaned[r.id]) === 'fresh') return '✓ Fresh';
    const b = getQuietBonus(r, roomLastCleaned[r.id]);
    if (b > 0) return `★ +${b}`;
    return 'Ready';
  };

  return (
    <svg viewBox="0 0 400 256" className="w-full h-auto block" aria-label="Interactive full house floor plan">
      <defs>
        <marker id="fh-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--tb-primary)" />
        </marker>
      </defs>

      <text x="176" y="17" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
        🚪 Front
      </text>
      <text x="262" y="17" textAnchor="middle" fontSize="12" fill="var(--tb-muted)">
        Windows
      </text>

      {/* Left Wing */}
      <g className="hs-zone" onClick={() => onSelectRoom('office')}>
        <rect x="8" y="26" width="76" height="86" rx="8" fill={fillFor(office, false)} stroke={strokeFor(office, false)} strokeWidth="1.6" />
        <text x="46" y="65" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
          Office
        </text>
        <text x="46" y="84" textAnchor="middle" fontSize="12" fontWeight="600" fill={getQuietBonus(office, roomLastCleaned.office) > 0 ? 'var(--tb-warning)' : 'var(--tb-success)'}>
          {subtext(office)}
        </text>
      </g>

      <g className="hs-zone" onClick={() => onSelectRoom('bathroom')}>
        <rect x="86" y="26" width="60" height="86" rx="8" fill={fillFor(bath, false)} stroke={strokeFor(bath, false)} strokeWidth="1.6" />
        <text x="116" y="65" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
          Bath
        </text>
        <text x="116" y="84" textAnchor="middle" fontSize="12" fontWeight="600" fill={getRoomStatus(bath, roomLastCleaned.bathroom) === 'fresh' ? 'var(--tb-success)' : 'var(--tb-warning)'}>
          {getRoomStatus(bath, roomLastCleaned.bathroom) === 'fresh' ? '✓' : subtext(bath)}
        </text>
      </g>

      <rect x="8" y="114" width="124" height="26" rx="4" fill="var(--tb-bg)" stroke="var(--tb-border)" strokeWidth="1" strokeDasharray="3 3" />
      <text x="68" y="131" textAnchor="middle" fontSize="12" fill="var(--tb-muted)">
        Hallway →
      </text>

      <g className="hs-zone" onClick={() => onSelectRoom('spare')}>
        <rect x="8" y="142" width="122" height="92" rx="8" fill={fillFor(spare, false)} stroke={strokeFor(spare, false)} strokeWidth="1.6" />
        <text x="69" y="184" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
          Spare Room
        </text>
        <text x="69" y="203" textAnchor="middle" fontSize="12" fontWeight="600" fill={getQuietBonus(spare, roomLastCleaned.spare) > 0 ? 'var(--tb-warning)' : 'var(--tb-success)'}>
          {subtext(spare)}
        </text>
      </g>

      {/* Center Horseshoe */}
      <g className="hs-zone" onClick={() => onSelectRoom('living')}>
        <rect x="148" y="26" width="154" height="114" rx="10" fill={fillFor(living, true)} stroke={strokeFor(living, true)} strokeWidth="2" />
        <text x="225" y="78" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tb-fg)">
          Front Living
        </text>
        <text x="225" y="96" textAnchor="middle" fontSize="11" fill="var(--tb-muted)">
          {hsStatusLabel(living, '✓ Fresh', true)}
        </text>
      </g>

      <g className="hs-zone" onClick={() => onSelectRoom('dining')}>
        <rect x="132" y="144" width="66" height="90" rx="10" fill={fillFor(dining, true)} stroke={strokeFor(dining, true)} strokeWidth="2" />
        <text x="165" y="184" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tb-fg)">
          Dining
        </text>
        <text x="165" y="202" textAnchor="middle" fontSize="10.5" fill="var(--tb-muted)">
          {hsStatusLabel(dining, '✓', true)}
        </text>
      </g>

      <g className="hs-zone" onClick={() => onSelectRoom('kitchen')}>
        <rect x="200" y="148" width="114" height="86" rx="10" fill={fillFor(kitchen, true)} stroke={strokeFor(kitchen, true)} strokeWidth="2" />
        <text x="257" y="186" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tb-fg)">
          Kitchen
        </text>
        <text x="257" y="204" textAnchor="middle" fontSize="11" fill="var(--tb-muted)">
          {hsStatusLabel(kitchen, '✓ Fresh', true)}
        </text>
      </g>

      <rect x="200" y="141" width="104" height="5" rx="2.5" fill="var(--tb-fg)" opacity="0.5" />
      <path d="M 196 122 C 166 122, 164 166, 204 166" fill="none" stroke="var(--tb-primary)" strokeWidth="2" strokeDasharray="4 3" markerEnd="url(#fh-arrow)" pointerEvents="none" />

      {/* Right Wing */}
      <g className="hs-zone" onClick={() => onSelectRoom('bedroom')}>
        <rect x="304" y="26" width="88" height="114" rx="8" fill={fillFor(bed, false)} stroke={strokeFor(bed, false)} strokeWidth="1.6" />
        <text x="348" y="72" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
          Main Bed
        </text>
        <text x="348" y="90" textAnchor="middle" fontSize="12" fontWeight="600" fill={getQuietBonus(bed, roomLastCleaned.bedroom) > 0 ? 'var(--tb-warning)' : 'var(--tb-success)'}>
          {subtext(bed)}
        </text>
        <rect x="312" y="122" width="72" height="13" rx="3" fill="var(--tb-bg)" stroke="var(--tb-border)" strokeWidth="1" />
      </g>

      <g className="hs-zone" onClick={() => onSelectRoom('laundry')}>
        <rect x="316" y="148" width="76" height="86" rx="8" fill={fillFor(laundry, false)} stroke={strokeFor(laundry, false)} strokeWidth="1.6" />
        <text x="354" y="186" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--tb-fg)">
          Laundry
        </text>
        <text x="354" y="204" textAnchor="middle" fontSize="12" fontWeight="600" fill={getQuietBonus(laundry, roomLastCleaned.laundry) > 0 ? 'var(--tb-warning)' : 'var(--tb-success)'}>
          {subtext(laundry)}
        </text>
      </g>

      <text x="8" y="251" fontSize="12" fill="var(--tb-muted)">
        ✓ Fresh · ★ Quiet Bonus XP · Tap any room
      </text>
    </svg>
  );
};
