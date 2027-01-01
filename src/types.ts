export interface UserProfile {
  ownerId: string;
  displayName: string;
  xp: number;
  dewdrops: number;
  companionId: string;
  themeId: string;
  ownedDecor: string[];
  equippedDecor: string[];
  roomLastCleaned: Record<string, string>;
  updatedAt: string;
}

export interface WinRecord {
  id: string;
  ownerId: string;
  roomId: string;
  mode: 'blitz' | 'after' | 'quick' | 'project';
  durationMin: number;
  xpEarned: number;
  dewdropsEarned: number;
  bonusLabel: string;
  beforeImage: string;
  afterImage: string;
  detectedTasks: string[];
  clutterTags: string[];
  summaryNote: string;
  createdAt: string;
}

export interface QuestRecord {
  id: string;
  ownerId: string;
  title: string;
  xp: number;
  roomId: string;
  tag: string;
  done: boolean;
  completedAt: string;
  createdAt: string;
}

export interface SystemIdeaRecord {
  id: string;
  ownerId: string;
  title: string;
  zone: string;
  frequency: string;
  pattern: string;
  suggestion: string;
  status: 'new' | 'trying' | 'solved';
  createdAt: string;
}

export interface HiddenSpotRecord {
  id: string;
  ownerId: string;
  roomId: string;
  title: string;
  note: string;
  photoImage: string;
  status: 'pinned' | 'done';
  completedAt: string;
  createdAt: string;
}

export interface AiBlitzAnalysis {
  aiMode: 'gemini' | 'smart';
  baseXp: number;
  detectedTasks: string[];
  clutterTags: string[];
  touchedRooms: string[];
  summaryNote: string;
  aiWarning?: string;
}
