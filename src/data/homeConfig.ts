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

export interface RoomBackdrop {
  id: string;
  name: string;
  cost: number;
  icon: string;
  desc: string;
  wallColor: string;
  floorColor: string;
  isDark: boolean;
}

export const ROOM_BACKDROPS: RoomBackdrop[] = [
  { id: 'bg-cream',  name: 'Sunlit Cream',        cost: 0,  icon: '☀️', desc: 'Bright warm morning walls.',                  wallColor: '#f3f2ec', floorColor: '#ebe1cf', isDark: false },
  { id: 'bg-dusk',   name: 'Cozy Twilight',       cost: 0,  icon: '🌆', desc: 'Soft dark evening nook — makes lights pop!',  wallColor: '#252338', floorColor: '#1b1929', isDark: true },
  { id: 'bg-starry', name: 'Starry Night',        cost: 45, icon: '🌌', desc: 'Midnight indigo with twinkling stars & moon.', wallColor: '#131a33', floorColor: '#0e1427', isDark: true },
  { id: 'bg-forest', name: 'Midnight Greenhouse', cost: 60, icon: '🌲', desc: 'Deep pine sanctuary with glowing fireflies.', wallColor: '#162b24', floorColor: '#1b221a', isDark: true },
  { id: 'bg-hearth', name: 'Warm Fireside',       cost: 55, icon: '🕯️', desc: 'Snug deep cocoa cabin with amber glow.',      wallColor: '#2c1e1a', floorColor: '#201512', isDark: true }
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

export function getDaysSince(isoTimestamp?: string): number | null {
  if (!isoTimestamp) return null;
  const cleaned = new Date(isoTimestamp);
  if (Number.isNaN(cleaned.getTime())) return null;
  const now = new Date();
  const cleanedDay = new Date(cleaned.getFullYear(), cleaned.getMonth(), cleaned.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = Math.round((today - cleanedDay) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function getRoomStatus(room: RoomDef, lastCleanedIso?: string): 'unlogged' | 'fresh' | 'ready' | 'quiet' {
  const days = getDaysSince(lastCleanedIso);
  if (days === null) return 'unlogged';
  if (room.group === 'horseshoe') {
    if (days === 0) return 'fresh';
    return 'ready';
  }
  if (days <= 2) return 'fresh';
  return 'quiet';
}

export function getQuietBonus(room: RoomDef, lastCleanedIso?: string): number {
  const days = getDaysSince(lastCleanedIso);
  if (days === null || days < 3) return 0;
  if (room.group === 'horseshoe') {
    return Math.min(60, days * 10);
  }
  return Math.min(100, days * 10);
}

export function formatQuietLabel(room: RoomDef, lastCleanedIso?: string): string {
  const days = getDaysSince(lastCleanedIso);
  if (days === null) return 'Not logged yet';
  if (days === 0) return 'Tidied today';
  if (days === 1) return 'Tidied yesterday';
  if (getRoomStatus(room, lastCleanedIso) === 'fresh') return `Tidied ${days} days ago`;
  return `Quiet ${days} days`;
}

export function makeStarterRoomTimestamps(): Record<string, string> {
  return {};
}

export function makeAllFreshTimestamps(): Record<string, string> {
  const now = new Date().toISOString();
  const map: Record<string, string> = {};
  for (const r of ROOMS) {
    map[r.id] = now;
  }
  return map;
}

export const STARTER_QUESTS = [
  { title: 'Horseshoe Reset: Clear Dining Corner', xp: 55, roomId: 'dining', tag: 'Horseshoe Core' },
  { title: 'Quiet Bonus Rescue: Laundry Room (10m)', xp: 75, roomId: 'laundry', tag: 'Tucked-Away Bonus' },
  { title: 'Kitchen Counter & Sink Shine', xp: 50, roomId: 'kitchen', tag: 'Horseshoe Core' },
  { title: 'Daily Anchor: Vitamins & Water', xp: 25, roomId: '', tag: 'Self-Care' }
];

export interface HiddenMissionPrompt {
  id: string;
  roomId: string;
  title: string;
  hint: string;
  xp: number;
  dewdrops: number;
}

export const HIDDEN_MISSION_PROMPTS: HiddenMissionPrompt[] = [
  { id: 'hm-k1', roomId: 'kitchen', title: 'One kitchen cabinet shelf', hint: 'Just one shelf — toss expired items & stack neatly.', xp: 65, dewdrops: 45 },
  { id: 'hm-k2', roomId: 'kitchen', title: 'Kitchen junk drawer rescue', hint: '5-minute sort: keep what you use, toss stray rubber bands & receipts.', xp: 60, dewdrops: 45 },
  { id: 'hm-k3', roomId: 'kitchen', title: 'Under the kitchen sink', hint: 'Pull out bottles, quick wipe, put only what belongs back.', xp: 70, dewdrops: 50 },
  { id: 'hm-k4', roomId: 'kitchen', title: 'One fridge door shelf', hint: 'Clear old condiments & wipe sticky rings — super satisfying!', xp: 55, dewdrops: 40 },
  { id: 'hm-l1', roomId: 'living', title: 'Under couch cushions & throw basket', hint: 'Rescue stray socks, pens, and crumbs hiding out of sight.', xp: 55, dewdrops: 40 },
  { id: 'hm-d1', roomId: 'dining', title: 'Clear one mail / paper stack', hint: 'Recycle junk mail and put keepers in one neat spot.', xp: 55, dewdrops: 40 },
  { id: 'hm-b1', roomId: 'bathroom', title: 'Under the bathroom vanity', hint: 'Toss empty bottles & group daily essentials together.', xp: 65, dewdrops: 45 },
  { id: 'hm-o1', roomId: 'office', title: 'One desk drawer or cable tangle', hint: 'Untangle cords or clear just the top drawer — zero perfection needed.', xp: 65, dewdrops: 45 },
  { id: 'hm-m1', roomId: 'bedroom', title: 'Nightstand drawer or closet floor', hint: 'Clear hidden bedside clutter or line up shoes on the closet floor.', xp: 60, dewdrops: 45 },
  { id: 'hm-ln1', roomId: 'laundry', title: 'Detergent shelf & stray sock bin', hint: 'Wipe drips, toss empty jugs, and pair up lonely socks.', xp: 65, dewdrops: 50 },
  { id: 'hm-s1', roomId: 'spare', title: 'One box or corner in the Spare Room', hint: 'Don’t touch the whole room — just sort one single bin or corner!', xp: 75, dewdrops: 55 }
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
