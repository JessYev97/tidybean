export type RoomGroup = 'horseshoe' | 'side';

export interface RoomDef {
  id: string;
  name: string;
  short: string;
  group: RoomGroup;
  icon: string;
  note: string;
}

export interface EvolutionStage {
  stage: number;
  name: string;
  minXp: number;
  subtitle: string;
  note: string;
  /** Optional custom art URL for future user illustrations */
  customArtUrl?: string;
}

export interface DecorItem {
  id: string;
  name: string;
  cost: number;
  icon: string;
  desc: string;
}

export interface ThemeOption {
  id: string;
  name: string;
  swatch: string;
  bgPreview: string;
}

export const ROOMS: RoomDef[] = [
  // Core Horseshoe (High Visual Impact)
  { id: 'living', name: 'Front Living Room', short: 'Living Room', group: 'horseshoe', icon: '🛋️', note: 'Large front entry room, couch & TV' },
  { id: 'dining', name: 'Dining Corner', short: 'Dining Corner', group: 'horseshoe', icon: '🍽️', note: 'Small curved nook by the half wall' },
  { id: 'kitchen', name: 'Kitchen', short: 'Kitchen', group: 'horseshoe', icon: '🍳', note: 'Long skinny galley parallel to living' },
  // Tucked-Away Side Rooms (No schedules — scaling Quiet Bonuses!)
  { id: 'office', name: 'Office', short: 'Office', group: 'side', icon: '💻', note: 'Front-left off hallway' },
  { id: 'bedroom', name: 'Main Bedroom', short: 'Main Bedroom', group: 'side', icon: '🛏️', note: 'Off the living room, with closet' },
  { id: 'spare', name: 'Spare Room', short: 'Spare Room', group: 'side', icon: '📦', note: 'Back-left off hallway' },
  { id: 'bathroom', name: 'Bathroom', short: 'Bathroom', group: 'side', icon: '🫧', note: 'Tucked between office & living' },
  { id: 'laundry', name: 'Laundry Room', short: 'Laundry Room', group: 'side', icon: '🧺', note: 'Tucked past the end of the kitchen' }
];

export const EVOLUTIONS: EvolutionStage[] = [
  {
    stage: 1,
    name: 'Baby Bean',
    minXp: 0,
    subtitle: 'Just sprouted · Cozy starter buddy',
    note: 'Tiny round bean with a single tender sprout leaf.'
  },
  {
    stage: 2,
    name: 'Sproutling',
    minXp: 1000,
    subtitle: '~2–3 weeks of steady wins',
    note: 'Grows twin leafy ears, a cheerful scarf, and brighter sparkles.'
  },
  {
    stage: 3,
    name: 'Bloomkin',
    minXp: 3500,
    subtitle: '~2 months of home rhythms',
    note: 'Blossoms with a glowing flower crown and floating petals.'
  },
  {
    stage: 4,
    name: 'Hearth Guardian',
    minXp: 8000,
    subtitle: 'Major milestone · Full sanctuary form',
    note: 'Radiant golden leaf halo & thriving cozy sanctuary. Ready to welcome future custom characters!'
  }
];

export const DECOR_CATALOG: DecorItem[] = [
  { id: 'rug', name: 'Woven Cozy Rug', cost: 0, icon: '🧶', desc: 'A soft landing spot for Bean.' },
  { id: 'plant', name: 'Potted Sprout', cost: 0, icon: '🪴', desc: 'A little leafy roommate.' },
  { id: 'lights', name: 'Fairy Lights', cost: 40, icon: '✨', desc: 'Warm glowing string lights overhead.' },
  { id: 'teacup', name: 'Steaming Teacup', cost: 35, icon: '🍵', desc: 'Chamomile tea for post-blitz calm.' },
  { id: 'bookshelf', name: 'Tiny Bookshelf', cost: 65, icon: '📚', desc: 'Miniature shelf with colorful spines.' },
  { id: 'lamp', name: 'Warm Floor Lamp', cost: 75, icon: '🛋️', desc: 'Casts a soft golden reading glow.' },
  { id: 'art', name: 'Framed Sun Art', cost: 55, icon: '🖼️', desc: 'Cozy wall art (swap for your own art later!).' },
  { id: 'hanging', name: 'Hanging Vine', cost: 80, icon: '🌿', desc: 'Trailing pothos by the window.' }
];

export const THEMES: ThemeOption[] = [
  { id: 'cozy-sage', name: 'Cozy Sage', swatch: '#46735d', bgPreview: '#f6f4ee' },
  { id: 'warm-terracotta', name: 'Terracotta', swatch: '#b85d43', bgPreview: '#faf4ef' },
  { id: 'honey-sunroom', name: 'Honey Sunroom', swatch: '#b57b24', bgPreview: '#fbf8ee' },
  { id: 'cozy-night', name: 'Cozy Night', swatch: '#6db38b', bgPreview: '#171c19' }
];

export function getRoomById(id: string): RoomDef {
  return ROOMS.find((r) => r.id === id) || ROOMS[0];
}

export function getCurrentStageIndex(xp: number): number {
  let idx = 0;
  for (let i = 0; i < EVOLUTIONS.length; i++) {
    if (xp >= EVOLUTIONS[i].minXp) idx = i;
  }
  return idx;
}

export function getDaysSince(isoTimestamp?: string): number {
  if (!isoTimestamp) return 5;
  const diffMs = Date.now() - new Date(isoTimestamp).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function getRoomStatus(room: RoomDef, lastCleanedIso?: string): 'fresh' | 'ready' | 'quiet' {
  const days = getDaysSince(lastCleanedIso);
  if (room.group === 'horseshoe') {
    if (days <= 1) return 'fresh';
    return 'ready';
  }
  if (days <= 2) return 'fresh';
  return 'quiet';
}

export function getQuietBonus(room: RoomDef, lastCleanedIso?: string): number {
  const days = getDaysSince(lastCleanedIso);
  if (room.group === 'horseshoe') {
    return days >= 3 ? Math.min(60, days * 10) : 0;
  }
  if (days < 3) return 0;
  return Math.min(100, days * 10);
}

export function formatQuietLabel(room: RoomDef, lastCleanedIso?: string): string {
  if (!lastCleanedIso) return 'Quiet 5 days';
  const days = getDaysSince(lastCleanedIso);
  if (days === 0) return 'Tidied today';
  if (days === 1) return 'Tidied yesterday';
  if (getRoomStatus(room, lastCleanedIso) === 'fresh') return `Tidied ${days} days ago`;
  return `Quiet ${days} days`;
}

export function makeStarterRoomTimestamps(): Record<string, string> {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return {
    living: new Date(now - 4 * 60 * 60 * 1000).toISOString(),
    dining: new Date(now - 2 * day).toISOString(),
    kitchen: new Date(now - 18 * 60 * 60 * 1000).toISOString(),
    office: new Date(now - 6 * day).toISOString(),
    bedroom: new Date(now - 3 * day).toISOString(),
    spare: new Date(now - 9 * day).toISOString(),
    bathroom: new Date(now - 2 * day).toISOString(),
    laundry: new Date(now - 5 * day).toISOString()
  };
}

export const STARTER_QUESTS = [
  { title: 'Horseshoe Reset: Clear Dining Corner', xp: 55, roomId: 'dining', tag: 'Horseshoe Core' },
  { title: 'Quiet Bonus Rescue: Laundry Room (10m)', xp: 75, roomId: 'laundry', tag: 'Tucked-Away Bonus' },
  { title: 'Kitchen Counter & Sink Shine', xp: 50, roomId: 'kitchen', tag: 'Horseshoe Core' },
  { title: 'Daily Anchor: Vitamins & Water', xp: 25, roomId: '', tag: 'Self-Care' }
];

export const STARTER_SYSTEMS = [
  {
    title: 'Dining Corner "Drop-Zone" Intercept',
    zone: 'Dining Corner (Horseshoe Bend)',
    frequency: 'Starter tip for your layout',
    pattern: 'Because the dining corner sits right where the front living room, hallway, and open kitchen meet, mail, keys, and bags pile up fast and make the whole horseshoe feel tight.',
    suggestion: 'Place a slim catch-all tray + vertical wall mail pocket near the front door / half-wall edge so items stop before reaching the small dining corner.',
    status: 'new' as const
  },
  {
    title: 'Long Kitchen Counter Bottleneck',
    zone: 'Kitchen (Horseshoe)',
    frequency: 'Starter tip for galley kitchens',
    pattern: 'In a long skinny kitchen, even a few mugs and bowls beside the sink take up most of the prep strip whenever the dishwasher is full.',
    suggestion: 'Pair a tiny 3-minute "Unload Dishwasher" anchor with morning coffee so daytime dishes go straight in instead of parking along the counter.',
    status: 'new' as const
  }
];
