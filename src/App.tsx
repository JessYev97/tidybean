import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe
} from 'firebase/firestore';
import {
  Camera,
  Check,
  Home,
  Images,
  Lightbulb,
  Pin,
  Plus,
  Settings,
  Shuffle,
  Sparkles,
  Sprout,
  Trash2
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser
} from './firebase';
import {
  DECOR_CATALOG,
  EVOLUTIONS,
  formatQuietLabel,
  getCurrentStageIndex,
  getDaysSince,
  getQuietBonus,
  getRoomById,
  getRoomStatus,
  HIDDEN_MISSION_PROMPTS,
  makeAllFreshTimestamps,
  makeStarterRoomTimestamps,
  ROOM_BACKDROPS,
  ROOMS,
  STARTER_QUESTS,
  STARTER_SYSTEMS
} from './data/homeConfig';
import { BeanRoomSvg } from './components/BeanRoomSvg';
import { HomeFloorPlan } from './components/HomeFloorPlan';
import { BeforeAfterSlider } from './components/BeforeAfterSlider';
import { BlitzModal, type ActiveMissionContext, type LogMode } from './components/BlitzModal';
import { PinHiddenSpotModal } from './components/PinHiddenSpotModal';
import { SettingsModal } from './components/SettingsModal';
import { CelebrationOverlay, type CelebrationPayload } from './components/CelebrationOverlay';
import {
  playEvolutionFanfare,
  playSparkleChime,
  playWinFanfare,
  unlockCelebrationAudio
} from './utils/celebrationSound';
import type {
  AiBlitzAnalysis,
  HiddenSpotRecord,
  QuestRecord,
  SystemIdeaRecord,
  UserProfile,
  WinRecord
} from './types';

type TabId = 'home' | 'gallery' | 'systems' | 'bean';

const BEAN_CHEERS = [
  'Even a 5-minute tidy makes a real difference!',
  'Zero guilt here — every dish, sock, and wipe counts.',
  'Clear the Horseshoe and the whole house breathes easier!',
  'Every win drops Dewdrops you can spend on my cozy room!'
];

const PREVIEW_PROFILE: UserProfile = {
  ownerId: '',
  displayName: 'Friend',
  xp: 0,
  dewdrops: 80,
  companionId: 'bean',
  themeId: 'cozy-sage',
  ownedDecor: ['rug', 'plant'],
  equippedDecor: ['rug', 'plant'],
  roomLastCleaned: makeStarterRoomTimestamps(),
  updatedAt: new Date().toISOString()
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBanner, setAuthBanner] = useState<{ message: string; needsExternalBrowser?: boolean } | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [mapView, setMapView] = useState<'horseshoe' | 'full'>('horseshoe');
  const [galleryFilter, setGalleryFilter] = useState<'all' | 'horseshoe' | 'side' | 'project'>('all');
  const [beanSubTab, setBeanSubTab] = useState<'decor' | 'evolve'>('decor');
  const [previewStageIdx, setPreviewStageIdx] = useState<number | null>(null);
  const [beanSpeech, setBeanSpeech] = useState('Welcome home! Tap any room in your Horseshoe or start a quick Blitz.');

  const [profile, setProfile] = useState<UserProfile>(PREVIEW_PROFILE);
  const [wins, setWins] = useState<WinRecord[]>([]);
  const [quests, setQuests] = useState<QuestRecord[]>([]);
  const [systems, setSystems] = useState<SystemIdeaRecord[]>([]);
  const [hiddenSpots, setHiddenSpots] = useState<HiddenSpotRecord[]>([]);
  const [missionSeed, setMissionSeed] = useState<number>(0);
  const [showPinnedDrawer, setShowPinnedDrawer] = useState(false);

  const [logModal, setLogModal] = useState<{
    open: boolean;
    mode: LogMode;
    roomId: string;
    missionContext?: ActiveMissionContext | null;
  }>({
    open: false,
    mode: 'blitz',
    roomId: 'dining',
    missionContext: null
  });
  const [pinModal, setPinModal] = useState<{ open: boolean; roomId: string }>({
    open: false,
    roomId: 'kitchen'
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newQuestTitle, setNewQuestTitle] = useState('');
  const [showNewQuestForm, setShowNewQuestForm] = useState(false);
  const [generatingIdea, setGeneratingIdea] = useState(false);

  const [geminiKey, setGeminiKey] = useState<string>(() => {
    try {
      return window.localStorage.getItem('tidybean_gemini_key') || '';
    } catch {
      return '';
    }
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('tidybean_sound_enabled');
      return saved === null ? true : saved !== 'false';
    } catch {
      return true;
    }
  });

  const todayDateKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const [dismissedCheckins, setDismissedCheckins] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`tidybean_checkin_dismissed_${todayDateKey}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);
  const [toast, setToast] = useState<{ title: string; sub: string } | null>(null);

  const handleToggleSound = (enabled: boolean) => {
    setSoundEnabled(enabled);
    try {
      window.localStorage.setItem('tidybean_sound_enabled', enabled ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
    if (enabled) {
      unlockCelebrationAudio();
      playSparkleChime(true);
    }
  };

  const triggerCelebration = (payload: Omit<CelebrationPayload, 'id'>) => {
    if (payload.kind === 'evolution') {
      playEvolutionFanfare(soundEnabled);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([40, 50, 70, 50, 110]);
        } catch {
          // ignore
        }
      }
    } else if (payload.kind === 'win') {
      playWinFanfare(soundEnabled);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([30, 40, 70]);
        } catch {
          // ignore
        }
      }
    } else {
      playSparkleChime(soundEnabled);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([25, 30, 40]);
        } catch {
          // ignore
        }
      }
    }
    setCelebration({ ...payload, id: Date.now() });
  };

  const notify = (title: string, sub: string) => {
    setToast({ title, sub });
    window.setTimeout(() => {
      setToast((prev) => (prev?.title === title ? null : prev));
    }, 3200);
  };

  // Apply selected theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', profile.themeId || 'cozy-sage');
  }, [profile.themeId]);

  // Seed starter profile, quests & systems on first sign-in
  const seedNewUserIfNeeded = async (u: User) => {
    const profileRef = doc(db, 'profiles', u.uid);
    let snap;
    try {
      snap = await getDoc(profileRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `profiles/${u.uid}`);
    }

    if (!snap.exists()) {
      const now = new Date().toISOString();
      const starterProfile: UserProfile = {
        ownerId: u.uid,
        displayName: (u.displayName || 'Friend').slice(0, 100),
        xp: 0,
        dewdrops: 80,
        companionId: 'bean',
        themeId: 'cozy-sage',
        ownedDecor: ['rug', 'plant'],
        equippedDecor: ['rug', 'plant'],
        roomLastCleaned: makeStarterRoomTimestamps(),
        updatedAt: now
      };
      try {
        await setDoc(profileRef, starterProfile);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `profiles/${u.uid}`);
      }

      // Seed starter quests only if user has none
      const existingQuests = await getDocs(
        query(collection(db, 'quests'), where('ownerId', '==', u.uid))
      );
      if (existingQuests.empty) {
        for (const q of STARTER_QUESTS) {
          await addDoc(collection(db, 'quests'), {
            ownerId: u.uid,
            title: q.title,
            xp: q.xp,
            roomId: q.roomId,
            tag: q.tag,
            done: false,
            completedAt: '',
            createdAt: now
          });
        }
      }

      // Seed starter systems only if user has none
      const existingSystems = await getDocs(
        query(collection(db, 'systems'), where('ownerId', '==', u.uid))
      );
      if (existingSystems.empty) {
        for (const s of STARTER_SYSTEMS) {
          await addDoc(collection(db, 'systems'), {
            ownerId: u.uid,
            title: s.title,
            zone: s.zone,
            frequency: s.frequency,
            pattern: s.pattern,
            suggestion: s.suggestion,
            status: s.status,
            createdAt: now
          });
        }
      }
    }
  };

  // Auth listener + strictly scoped Firestore realtime listeners
  useEffect(() => {
    const unsubs: Unsubscribe[] = [];

    const clearListeners = () => {
      while (unsubs.length) {
        const fn = unsubs.pop();
        fn?.();
      }
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      clearListeners();
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setProfile(PREVIEW_PROFILE);
        setWins([]);
        setQuests([]);
        setSystems([]);
        setHiddenSpots([]);
        return;
      }

      setAuthBanner(null);

      seedNewUserIfNeeded(currentUser).catch((err) => {
        console.error('Seed check error:', err);
      });

      // Profile listener
      unsubs.push(
        onSnapshot(
          doc(db, 'profiles', currentUser.uid),
          (docSnap) => {
            if (docSnap.exists()) {
              setProfile(docSnap.data() as UserProfile);
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `profiles/${currentUser.uid}`)
        )
      );

      // Wins listener
      unsubs.push(
        onSnapshot(
          query(collection(db, 'wins'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<WinRecord, 'id'>) }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setWins(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'wins')
        )
      );

      // Quests listener
      unsubs.push(
        onSnapshot(
          query(collection(db, 'quests'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<QuestRecord, 'id'>) }))
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            setQuests(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'quests')
        )
      );

      // Systems listener
      unsubs.push(
        onSnapshot(
          query(collection(db, 'systems'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<SystemIdeaRecord, 'id'>) }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setSystems(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'systems')
        )
      );

      // Hidden Spots listener
      unsubs.push(
        onSnapshot(
          query(collection(db, 'hiddenSpots'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<HiddenSpotRecord, 'id'>) }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setHiddenSpots(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'hiddenSpots')
        )
      );
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, []);

  // Ensure signed in before any write (deferred Google Sign-In)
  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const result = await signInWithGoogle();
    if (!result.user) {
      if (result.errorMessage) {
        setAuthBanner({
          message: result.errorMessage,
          needsExternalBrowser: result.needsExternalBrowser
        });
      }
      return null;
    }
    setAuthBanner(null);
    await seedNewUserIfNeeded(result.user);
    return result.user;
  };

  const handleSaveGeminiKey = (key: string) => {
    setGeminiKey(key);
    try {
      if (key) window.localStorage.setItem('tidybean_gemini_key', key);
      else window.localStorage.removeItem('tidybean_gemini_key');
    } catch {
      // ignore storage errors
    }
  };

  const handleSelectTheme = async (themeId: string) => {
    setProfile((prev) => ({ ...prev, themeId }));
    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'profiles', auth.currentUser.uid), {
          themeId,
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${auth.currentUser.uid}`);
      }
    }
  };

  const handleResetRooms = async (mode: 'clear' | 'fresh-today') => {
    const nextRooms = mode === 'fresh-today' ? makeAllFreshTimestamps() : {};
    setProfile((prev) => ({ ...prev, roomLastCleaned: nextRooms }));
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await updateDoc(doc(db, 'profiles', activeUser.uid), {
        roomLastCleaned: nextRooms,
        updatedAt: new Date().toISOString()
      });
      setSettingsOpen(false);
      notify(
        mode === 'fresh-today' ? 'Baseline Set: All Fresh Today!' : 'Fresh Slate Ready!',
        mode === 'fresh-today'
          ? 'All 8 rooms now start from today'
          : 'Cleared starter dates — rooms will track as you blitz them'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
    }
  };

  const handleAnalyzeBlitz = async (payload: {
    mode: LogMode;
    roomId: string;
    durationMin: number;
    beforeImage: string;
    afterImage: string;
    userNote: string;
    projectTitle?: string;
    tidiedAsWent?: boolean;
  }): Promise<AiBlitzAnalysis | null> => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return null;

    const idToken = await activeUser.getIdToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`
    };
    if (geminiKey) headers['X-Gemini-Key'] = geminiKey;

    const resp = await fetch('/api/analyze-blitz', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    if (!resp.ok) {
      const errBody = await resp.json().catch(() => ({}));
      throw new Error(errBody.error || 'Could not analyze session');
    }
    return (await resp.json()) as AiBlitzAnalysis;
  };

  const handleSaveWin = async (data: {
    mode: LogMode;
    roomId: string;
    durationMin: number;
    xpEarned: number;
    dewdropsEarned: number;
    bonusLabel: string;
    matchedQuestId: string | null;
    completedSpotId: string | null;
    beforeImage: string;
    afterImage: string;
    detectedTasks: string[];
    clutterTags: string[];
    touchedRooms: string[];
    summaryNote: string;
  }) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'wins'), {
        ownerId: activeUser.uid,
        roomId: data.roomId,
        mode: data.mode,
        durationMin: data.durationMin,
        xpEarned: data.xpEarned,
        dewdropsEarned: data.dewdropsEarned,
        bonusLabel: data.bonusLabel,
        beforeImage: data.beforeImage,
        afterImage: data.afterImage,
        detectedTasks: data.detectedTasks,
        clutterTags: data.clutterTags,
        summaryNote: data.summaryNote,
        createdAt: now
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'wins');
    }

    // Update profile XP, Dewdrops & roomLastCleaned
    const prevStage = getCurrentStageIndex(profile.xp);
    const nextXp = profile.xp + data.xpEarned;
    const nextDrops = profile.dewdrops + data.dewdropsEarned;
    const updatedRooms = { ...profile.roomLastCleaned };
    for (const rId of data.touchedRooms) {
      updatedRooms[rId] = now;
    }
    if (data.mode !== 'project' && data.roomId !== 'general') {
      updatedRooms[data.roomId] = now;
    }

    try {
      await updateDoc(doc(db, 'profiles', activeUser.uid), {
        xp: nextXp,
        dewdrops: nextDrops,
        roomLastCleaned: updatedRooms,
        updatedAt: now
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
    }

    // Auto-complete matched Bonus Quest
    if (data.matchedQuestId) {
      try {
        await updateDoc(doc(db, 'quests', data.matchedQuestId), {
          done: true,
          completedAt: now
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `quests/${data.matchedQuestId}`);
      }
    }

    // Auto-complete pinned Hidden Spot if tackled!
    if (data.completedSpotId) {
      try {
        await updateDoc(doc(db, 'hiddenSpots', data.completedSpotId), {
          status: 'done',
          completedAt: now
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hiddenSpots/${data.completedSpotId}`);
      }
    }

    const newStage = getCurrentStageIndex(nextXp);
    const roomLabel = data.roomId === 'general' ? 'Home & Daily Habits' : getRoomById(data.roomId).name;
    const projectName = data.bonusLabel.replace(/^Project:\s*/i, '').split(' · ')[0] || 'Project';
    setBeanSpeech(data.summaryNote);
    if (newStage > prevStage) {
      triggerCelebration({
        kind: 'evolution',
        badge: '🌟',
        title: `Bean Evolved into ${EVOLUTIONS[newStage].name}!`,
        subtitle:
          data.mode === 'project'
            ? `"${projectName}" pushed Bean to Stage ${EVOLUTIONS[newStage].stage}!`
            : `${roomLabel} win pushed Bean to Stage ${EVOLUTIONS[newStage].stage}!`,
        xp: data.xpEarned,
        dewdrops: data.dewdropsEarned
      });
    } else {
      triggerCelebration({
        kind: 'win',
        badge: data.mode === 'project' ? '🎯' : data.mode === 'quick' ? '✨' : '🎆',
        title:
          data.mode === 'project'
            ? `${projectName} Complete!`
            : data.mode === 'quick'
            ? 'Brain Dump Claimed!'
            : `${roomLabel} Complete!`,
        subtitle: data.bonusLabel || 'Saved to your Wins Gallery!',
        xp: data.xpEarned,
        dewdrops: data.dewdropsEarned
      });
    }
    setActiveTab('gallery');
  };

  const handleSaveHiddenPin = async (data: {
    roomId: string;
    title: string;
    note: string;
    photoImage: string;
  }) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'hiddenSpots'), {
        ownerId: activeUser.uid,
        roomId: data.roomId,
        title: data.title,
        note: data.note,
        photoImage: data.photoImage,
        status: 'pinned',
        completedAt: '',
        createdAt: now
      });
      notify('Hidden Spot Pinned 📌', `${data.title} — Bean will shuffle it in later!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'hiddenSpots');
    }
  };

  const handleDeleteHiddenPin = async (spotId: string) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await deleteDoc(doc(db, 'hiddenSpots', spotId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `hiddenSpots/${spotId}`);
    }
  };

  const handleQuickCompleteMission = async (mission: {
    spotId?: string;
    roomId: string;
    title: string;
    xp: number;
    dewdrops: number;
  }) => {
    unlockCelebrationAudio();
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    const room = getRoomById(mission.roomId);

    try {
      await addDoc(collection(db, 'wins'), {
        ownerId: activeUser.uid,
        roomId: mission.roomId,
        mode: 'quick',
        durationMin: 10,
        xpEarned: mission.xp,
        dewdropsEarned: mission.dewdrops,
        bonusLabel: `Secret Side Mission: ${mission.title}`,
        beforeImage: '',
        afterImage: '',
        detectedTasks: [`Secret Side Mission: ${mission.title}`],
        clutterTags: ['Hidden Space'],
        summaryNote: `Awesome! Rescued "${mission.title}" in the ${room.short} for bonus Dewdrops!`,
        createdAt: now
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'wins');
    }

    const prevStage = getCurrentStageIndex(profile.xp);
    const nextXp = profile.xp + mission.xp;
    const updatedRooms = { ...profile.roomLastCleaned, [mission.roomId]: now };
    try {
      await updateDoc(doc(db, 'profiles', activeUser.uid), {
        xp: nextXp,
        dewdrops: profile.dewdrops + mission.dewdrops,
        roomLastCleaned: updatedRooms,
        updatedAt: now
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
    }

    if (mission.spotId) {
      try {
        await updateDoc(doc(db, 'hiddenSpots', mission.spotId), {
          status: 'done',
          completedAt: now
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hiddenSpots/${mission.spotId}`);
      }
    }

    const newStage = getCurrentStageIndex(nextXp);
    setMissionSeed((s) => s + 1);
    setBeanSpeech(`You conquered "${mission.title}"! Extra Dewdrops for my cozy room!`);
    if (newStage > prevStage) {
      triggerCelebration({
        kind: 'evolution',
        badge: '🌟',
        title: `Bean Evolved into ${EVOLUTIONS[newStage].name}!`,
        subtitle: `Secret Mission "${mission.title}" unlocked Stage ${EVOLUTIONS[newStage].stage}!`,
        xp: mission.xp,
        dewdrops: mission.dewdrops
      });
    } else {
      triggerCelebration({
        kind: 'win',
        badge: '🗝️',
        title: 'Secret Side Mission Cleared!',
        subtitle: mission.title,
        xp: mission.xp,
        dewdrops: mission.dewdrops
      });
    }
  };

  const handleToggleQuest = async (q: QuestRecord) => {
    if (!q.done) unlockCelebrationAudio();
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    const markingDone = !q.done;
    try {
      await updateDoc(doc(db, 'quests', q.id), {
        done: markingDone,
        completedAt: markingDone ? now : ''
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quests/${q.id}`);
    }

    if (markingDone) {
      const drops = Math.max(10, Math.round(q.xp * 0.5));
      const prevStage = getCurrentStageIndex(profile.xp);
      const nextXp = profile.xp + q.xp;
      const updatedRooms = { ...profile.roomLastCleaned };
      if (q.roomId) updatedRooms[q.roomId] = now;
      try {
        await updateDoc(doc(db, 'profiles', activeUser.uid), {
          xp: nextXp,
          dewdrops: profile.dewdrops + drops,
          roomLastCleaned: updatedRooms,
          updatedAt: now
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
      }
      const newStage = getCurrentStageIndex(nextXp);
      setBeanSpeech(`Woohoo! You knocked out "${q.title}"!`);
      if (newStage > prevStage) {
        triggerCelebration({
          kind: 'evolution',
          badge: '🌟',
          title: `Bean Evolved into ${EVOLUTIONS[newStage].name}!`,
          subtitle: `Bonus Quest unlocked Stage ${EVOLUTIONS[newStage].stage}!`,
          xp: q.xp,
          dewdrops: drops
        });
      } else {
        triggerCelebration({
          kind: 'mini',
          badge: '🎉',
          title: 'Bonus Quest Complete!',
          subtitle: q.title,
          xp: q.xp,
          dewdrops: drops
        });
      }
    }
  };

  const handleCreateQuest = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newQuestTitle.trim();
    if (!title) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    try {
      await addDoc(collection(db, 'quests'), {
        ownerId: activeUser.uid,
        title: title.slice(0, 120),
        xp: 45,
        roomId: '',
        tag: 'Custom Quest',
        done: false,
        completedAt: '',
        createdAt: new Date().toISOString()
      });
      setNewQuestTitle('');
      setShowNewQuestForm(false);
      notify('Bonus Quest Added', title);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quests');
    }
  };

  const handleDeleteQuest = async (id: string) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await deleteDoc(doc(db, 'quests', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `quests/${id}`);
    }
  };

  const handleDeleteWin = async (id: string) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await deleteDoc(doc(db, 'wins', id));
      notify('Win removed', 'Deleted from your gallery');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `wins/${id}`);
    }
  };

  const handleUpdateSystemStatus = async (s: SystemIdeaRecord, status: 'new' | 'trying' | 'solved') => {
    if (status === 'solved' && s.status !== 'solved') unlockCelebrationAudio();
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    try {
      await updateDoc(doc(db, 'systems', s.id), { status });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `systems/${s.id}`);
    }

    if (status === 'trying') {
      notify('System Active!', `Bean will track ${s.zone} for clutter drops`);
    } else if (status === 'solved' && s.status !== 'solved') {
      const now = new Date().toISOString();
      const prevStage = getCurrentStageIndex(profile.xp);
      const nextXp = profile.xp + 60;
      try {
        await updateDoc(doc(db, 'profiles', activeUser.uid), {
          xp: nextXp,
          dewdrops: profile.dewdrops + 30,
          updatedAt: now
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
      }
      const newStage = getCurrentStageIndex(nextXp);
      if (newStage > prevStage) {
        triggerCelebration({
          kind: 'evolution',
          badge: '🌟',
          title: `Bean Evolved into ${EVOLUTIONS[newStage].name}!`,
          subtitle: `Home System "${s.title}" pushed Bean to Stage ${EVOLUTIONS[newStage].stage}!`,
          xp: 60,
          dewdrops: 30
        });
      } else {
        triggerCelebration({
          kind: 'mini',
          badge: '💡',
          title: 'Home System Working!',
          subtitle: s.title,
          xp: 60,
          dewdrops: 30
        });
      }
    }
  };

  const handleGenerateSystemIdea = async () => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    setGeneratingIdea(true);
    try {
      const idToken = await activeUser.getIdToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      };
      if (geminiKey) headers['X-Gemini-Key'] = geminiKey;

      const resp = await fetch('/api/analyze-trends', { method: 'POST', headers });
      if (!resp.ok) throw new Error('Could not generate a new system idea');
      const { idea } = await resp.json();

      await addDoc(collection(db, 'systems'), {
        ownerId: activeUser.uid,
        title: idea.title,
        zone: idea.zone,
        frequency: idea.frequency,
        pattern: idea.pattern,
        suggestion: idea.suggestion,
        status: 'new',
        createdAt: new Date().toISOString()
      });
      notify('Fresh System Idea Ready 💡', idea.title);
    } catch (err) {
      notify('Could not generate idea', err instanceof Error ? err.message : 'Please try again');
    } finally {
      setGeneratingIdea(false);
    }
  };

  const handleBuyOrToggleDecor = async (decorId: string) => {
    unlockCelebrationAudio();
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const item = DECOR_CATALOG.find((d) => d.id === decorId);
    if (!item) return;

    const owned = profile.ownedDecor.includes(decorId);
    const equipped = profile.equippedDecor.includes(decorId);
    const now = new Date().toISOString();

    if (!owned) {
      if (profile.dewdrops < item.cost) {
        notify('Need more Dewdrops 💧', `Earn ${item.cost - profile.dewdrops} more from a quick Blitz or quest!`);
        return;
      }
      try {
        await updateDoc(doc(db, 'profiles', activeUser.uid), {
          dewdrops: profile.dewdrops - item.cost,
          ownedDecor: [...profile.ownedDecor, decorId],
          equippedDecor: [...profile.equippedDecor, decorId],
          updatedAt: now
        });
        playSparkleChime(soundEnabled);
        notify(`Unlocked ${item.name}! ${item.icon}`, "Placed in Bean's cozy nook");
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
      }
    } else {
      const nextEquipped = equipped
        ? profile.equippedDecor.filter((id) => id !== decorId)
        : [...profile.equippedDecor, decorId];
      try {
        await updateDoc(doc(db, 'profiles', activeUser.uid), {
          equippedDecor: nextEquipped,
          updatedAt: now
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
      }
    }
  };

  const handleBuyOrSelectBackdrop = async (backdropId: string) => {
    unlockCelebrationAudio();
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const bg = ROOM_BACKDROPS.find((b) => b.id === backdropId);
    if (!bg) return;

    const alreadyOwned = bg.cost === 0 || profile.ownedDecor.includes(backdropId);
    if (!alreadyOwned && profile.dewdrops < bg.cost) {
      notify('Need more Dewdrops 💧', `Earn ${bg.cost - profile.dewdrops} more to unlock ${bg.name}!`);
      return;
    }

    const nextOwned = profile.ownedDecor.includes(backdropId)
      ? profile.ownedDecor
      : [...profile.ownedDecor, backdropId];
    const nextEquipped = [
      ...profile.equippedDecor.filter((id) => !id.startsWith('bg-')),
      backdropId
    ];
    const nextDrops = alreadyOwned ? profile.dewdrops : profile.dewdrops - bg.cost;
    const now = new Date().toISOString();

    try {
      await updateDoc(doc(db, 'profiles', activeUser.uid), {
        dewdrops: nextDrops,
        ownedDecor: nextOwned,
        equippedDecor: nextEquipped,
        updatedAt: now
      });
      if (!alreadyOwned) {
        playSparkleChime(soundEnabled);
      }
      notify(
        alreadyOwned ? `Room Backdrop: ${bg.name} ${bg.icon}` : `Unlocked ${bg.name}! ${bg.icon}`,
        bg.isDark ? "Bean's nook is cozy & dim — lights shine bright!" : "Bean's nook is bright & sunlit!"
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
    }
  };

  const handleDismissCheckin = (roomId: string) => {
    setDismissedCheckins((prev) => {
      const next = prev.includes(roomId) ? prev : [...prev, roomId];
      try {
        window.localStorage.setItem(`tidybean_checkin_dismissed_${todayDateKey}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleMaintainRoom = async (roomId: string) => {
    unlockCelebrationAudio();
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const room = getRoomById(roomId);
    const now = new Date().toISOString();
    const prevStage = getCurrentStageIndex(profile.xp);
    const xpGain = 20;
    const dropGain = 10;
    const nextXp = profile.xp + xpGain;
    const updatedRooms = { ...profile.roomLastCleaned, [room.id]: now };

    try {
      await updateDoc(doc(db, 'profiles', activeUser.uid), {
        xp: nextXp,
        dewdrops: profile.dewdrops + dropGain,
        roomLastCleaned: updatedRooms,
        updatedAt: now
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${activeUser.uid}`);
    }

    const newStage = getCurrentStageIndex(nextXp);
    setBeanSpeech(`Love that! Keeping the ${room.short} spotless from yesterday is a huge win!`);
    if (newStage > prevStage) {
      triggerCelebration({
        kind: 'evolution',
        badge: '🌟',
        title: `Bean Evolved into ${EVOLUTIONS[newStage].name}!`,
        subtitle: `Maintaining ${room.short} unlocked Stage ${EVOLUTIONS[newStage].stage}!`,
        xp: xpGain,
        dewdrops: dropGain
      });
    } else {
      triggerCelebration({
        kind: 'mini',
        badge: '✨',
        title: `${room.short} Maintained!`,
        subtitle: 'Still sparkling from yesterday — marked Fresh today!',
        xp: xpGain,
        dewdrops: dropGain
      });
    }
  };

  // Derived metrics
  const horseshoeRooms = useMemo(() => ROOMS.filter((r) => r.group === 'horseshoe'), []);
  const sideRooms = useMemo(() => ROOMS.filter((r) => r.group === 'side'), []);
  const freshHsCount = horseshoeRooms.filter(
    (r) => getRoomStatus(r, profile.roomLastCleaned[r.id]) === 'fresh'
  ).length;
  const freshSideCount = sideRooms.filter(
    (r) => getRoomStatus(r, profile.roomLastCleaned[r.id]) === 'fresh'
  ).length;
  const yesterdayCheckinRooms = horseshoeRooms.filter(
    (r) => getDaysSince(profile.roomLastCleaned[r.id]) === 1 && !dismissedCheckins.includes(r.id)
  );

  // Shuffleable Secret Side Mission deck (user's pinned hidden spots + curated cozy prompts)
  const activePinnedSpots = useMemo(
    () => hiddenSpots.filter((s) => s.status === 'pinned'),
    [hiddenSpots]
  );

  const missionDeck = useMemo(() => {
    const pinnedCards = activePinnedSpots.map((s) => ({
      id: `pin-${s.id}`,
      spotId: s.id,
      isPinned: true,
      roomId: s.roomId,
      title: s.title,
      hint: s.note || 'You pinned this hidden corner earlier — ready whenever you are!',
      photoImage: s.photoImage,
      xp: 65,
      dewdrops: 50
    }));
    const curatedCards = HIDDEN_MISSION_PROMPTS.map((p) => ({
      id: p.id,
      spotId: undefined as string | undefined,
      isPinned: false,
      roomId: p.roomId,
      title: p.title,
      hint: p.hint,
      photoImage: '',
      xp: p.xp,
      dewdrops: p.dewdrops
    }));
    return [...pinnedCards, ...curatedCards];
  }, [activePinnedSpots]);

  const activeMission = missionDeck.length
    ? missionDeck[missionSeed % missionDeck.length]
    : null;

  const actualStageIdx = getCurrentStageIndex(profile.xp);
  const currentEvo = EVOLUTIONS[actualStageIdx];
  const nextEvo = EVOLUTIONS[actualStageIdx + 1] || null;
  const evoPct = nextEvo
    ? Math.min(100, Math.round(((profile.xp - currentEvo.minXp) / (nextEvo.minXp - currentEvo.minXp)) * 100))
    : 100;

  const clutterFrequency = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const w of wins) {
      if (w.mode === 'project') continue;
      for (const tag of w.clutterTags || []) {
        counts[tag] = (counts[tag] || 0) + 1;
      }
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxCount = sorted[0]?.[1] || 1;
    return sorted.map(([label, count]) => ({
      label,
      count,
      pct: Math.max(18, Math.round((count / maxCount) * 100))
    }));
  }, [wins]);

  const filteredWins = useMemo(() => {
    if (galleryFilter === 'all') return wins;
    if (galleryFilter === 'project') return wins.filter((w) => w.mode === 'project');
    return wins.filter((w) => {
      if (w.mode === 'project' || w.roomId === 'general') return false;
      return getRoomById(w.roomId).group === galleryFilter;
    });
  }, [wins, galleryFilter]);

  const shownQuests = user
    ? quests
    : STARTER_QUESTS.map((q, idx) => ({
        id: `preview-${idx}`,
        ownerId: '',
        ...q,
        done: false,
        completedAt: '',
        createdAt: ''
      }));

  const shownSystems = user
    ? systems
    : STARTER_SYSTEMS.map((s, idx) => ({
        id: `preview-sys-${idx}`,
        ownerId: '',
        ...s,
        createdAt: ''
      }));

  const formatWinDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch {
      return 'Recently';
    }
  };

  return (
    <div className="max-w-[460px] mx-auto min-h-screen flex flex-col tb-bg sm:border-x tb-border relative">
      {/* Header */}
      <header className="sticky top-0 z-20 tb-bg/95 backdrop-blur border-b tb-border px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl tint-success border tb-border flex items-center justify-center shrink-0">
            <img src="/bean-icon.svg" alt="" className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold tracking-tight leading-tight truncate">TidyBean</h1>
            <p className="text-xs tb-muted leading-tight truncate">
              {user ? `Hi, ${user.displayName?.split(' ')[0] || 'Friend'}` : 'Your Horseshoe Home'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="px-2.5 py-1 rounded-full tb-card border tb-border flex items-center gap-1 text-xs font-medium">
            <span className="inline-block w-2 h-2 rounded-full bg-[var(--tb-success)]" />
            <span className="tabular-nums font-semibold">{profile.xp.toLocaleString()} XP</span>
          </div>
          <button
            onClick={() => setActiveTab('bean')}
            className="px-2.5 py-1 rounded-full tint-primary tb-primary-text text-xs font-semibold tabular-nums flex items-center gap-1"
            title="Spend Dewdrops on Bean's Nook"
          >
            <span>💧</span>
            <span>{profile.dewdrops}</span>
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="w-8 h-8 rounded-full tb-card border tb-border flex items-center justify-center tb-muted hover:tb-fg"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Sign-in Prompt / Popup Fallback Banner */}
      {authReady && !user && (
        <div className="mx-4 mt-3 p-3 rounded-2xl tb-card border tb-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold">Save your photos, Bean &amp; trends</p>
            <p className="text-xs tb-muted">Sign in with Google to keep your progress synced</p>
          </div>
          <button
            onClick={() => ensureSignedIn()}
            className="px-3 py-2 rounded-xl tb-primary-bg text-xs font-semibold shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {authBanner && (
        <div role="alert" className="mx-4 mt-3 p-3 rounded-2xl tint-warning border border-[var(--tb-warning)]/40 space-y-2">
          <p className="text-xs tb-fg">{authBanner.message}</p>
          {authBanner.needsExternalBrowser && (
            <a
              href={getStandaloneUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block px-3 py-1.5 rounded-lg tb-primary-bg text-xs font-semibold"
            >
              Open in Browser to Sign In
            </a>
          )}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-4 pt-4 pb-24 space-y-5">
        {/* ======================== TAB 1: HOME ======================== */}
        {activeTab === 'home' && (
          <div className="space-y-5 view-enter">
            {/* Bean Companion Card */}
            <section className="tb-card border tb-border rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tb-success-text">
                  Stage {currentEvo.stage} · {currentEvo.name}
                </span>
                <button
                  onClick={() => setActiveTab('bean')}
                  className="px-2.5 py-1 rounded-lg tint-primary tb-primary-text text-xs font-semibold"
                >
                  Decorate &amp; Evolve 🪴
                </button>
              </div>

              <BeanRoomSvg
                stageIdx={actualStageIdx}
                equippedDecor={profile.equippedDecor}
                onPat={() => setBeanSpeech(BEAN_CHEERS[Math.floor(Math.random() * BEAN_CHEERS.length)])}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="tb-muted">
                    {nextEvo ? (
                      <>
                        Next evolution: <strong className="tb-fg">{nextEvo.name}</strong>
                      </>
                    ) : (
                      'Max Evolution Reached!'
                    )}
                  </span>
                  <span className="tb-muted tabular-nums">
                    {nextEvo
                      ? `${profile.xp.toLocaleString()} / ${nextEvo.minXp.toLocaleString()} XP`
                      : `${profile.xp.toLocaleString()} XP`}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full tint-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--tb-success)] transition-all duration-500"
                    style={{ width: `${evoPct}%` }}
                  />
                </div>
                <p className="text-xs tb-fg leading-relaxed pt-0.5">{beanSpeech}</p>
              </div>

              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setLogModal({ open: true, mode: 'blitz', roomId: 'dining' })}
                    className="py-2.5 px-3 rounded-xl tb-primary-bg text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Start a Blitz</span>
                  </button>
                  <button
                    onClick={() => setLogModal({ open: true, mode: 'quick', roomId: 'general' })}
                    className="py-2.5 px-3 rounded-xl tb-bg border tb-border tb-fg text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-[var(--tb-primary)] active:scale-[0.98] transition-transform"
                  >
                    <Sparkles className="w-4 h-4 tb-primary-text" />
                    <span>Quick Brain-Dump</span>
                  </button>
                </div>
                <button
                  onClick={() => setLogModal({ open: true, mode: 'project', roomId: 'general' })}
                  className="w-full py-2.5 px-3 rounded-xl tint-primary border border-[var(--tb-primary)]/30 tb-primary-text text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all"
                >
                  <span>🎯</span>
                  <span>Tackle a Project</span>
                  <span className="text-[11px] font-medium opacity-80">· Cooking, crafts &amp; endeavors</span>
                </button>
              </div>
            </section>

            {/* Interactive Horseshoe / Full House Floor Plan */}
            <section className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">
                    {mapView === 'horseshoe' ? 'The Horseshoe' : 'Your Floor Plan'}
                  </h2>
                  <p className="text-xs tb-muted truncate">
                    {mapView === 'horseshoe'
                      ? 'Living Room ↺ Dining Corner → Kitchen'
                      : 'All 8 rooms in their real layout'}
                  </p>
                </div>

                <div className="flex items-center tb-bg border tb-border rounded-xl p-0.5 shrink-0">
                  <button
                    onClick={() => setMapView('horseshoe')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      mapView === 'horseshoe' ? 'tb-primary-bg' : 'tb-muted'
                    }`}
                  >
                    Horseshoe
                  </button>
                  <button
                    onClick={() => setMapView('full')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      mapView === 'full' ? 'tb-primary-bg' : 'tb-muted'
                    }`}
                  >
                    Full House
                  </button>
                </div>
              </div>

              <div className="rounded-xl tb-bg border tb-border p-2">
                <HomeFloorPlan
                  mapView={mapView}
                  roomLastCleaned={profile.roomLastCleaned}
                  onSelectRoom={(rId) => setLogModal({ open: true, mode: 'blitz', roomId: rId })}
                />
              </div>

              <div className="flex items-center justify-between text-xs tb-muted px-0.5">
                <span>
                  Horseshoe Calm: <strong className="tb-fg">{freshHsCount}/3 Fresh</strong>
                </span>
                <span>Resets daily at midnight</span>
              </div>

              {yesterdayCheckinRooms.length > 0 && (
                <div className="pt-2.5 border-t tb-border space-y-2">
                  <p className="text-xs font-semibold tb-primary-text">
                    ✨ Quick Check-In · Still clean from yesterday?
                  </p>
                  {yesterdayCheckinRooms.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl tb-bg border tb-border p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs tb-fg">
                          <span className="mr-1">{r.icon}</span>
                          <strong>{r.short}</strong> was cleaned yesterday — still sparkling today?
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDismissCheckin(r.id)}
                          className="text-xs tb-muted hover:tb-fg shrink-0 px-1"
                          aria-label={`Dismiss ${r.short} check-in for today`}
                          title="Skip for today"
                        >
                          Later
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleMaintainRoom(r.id)}
                          className="flex-1 py-2 px-3 rounded-xl tint-success tb-success-text text-xs font-semibold inline-flex items-center justify-center gap-1 hover:opacity-90"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Yes, Still Clean! (+20 XP · +10 💧)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLogModal({ open: true, mode: 'blitz', roomId: r.id })}
                          className="py-2 px-3 rounded-xl tb-card border tb-border tb-fg text-xs font-semibold hover:border-[var(--tb-primary)]"
                        >
                          Blitz
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Tucked-Away Side Rooms (Quiet Bonus — No Schedules!) */}
            <section className="space-y-2.5">
              <div>
                <h2 className="text-sm font-semibold">Tucked-Away Rooms</h2>
                <p className="text-xs tb-muted">
                  No schedule — the longer a room sits quiet, the bigger its bonus
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {sideRooms.map((r) => {
                  const lastIso = profile.roomLastCleaned[r.id];
                  const status = getRoomStatus(r, lastIso);
                  const bonus = getQuietBonus(r, lastIso);
                  return (
                    <button
                      key={r.id}
                      onClick={() => setLogModal({ open: true, mode: 'blitz', roomId: r.id })}
                      className="text-left tb-card border tb-border rounded-xl p-3 hover:border-[var(--tb-primary)] transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-base">{r.icon}</span>
                        {status === 'fresh' ? (
                          <span className="px-2 py-0.5 rounded-full tint-success tb-success-text text-xs font-medium">
                            Fresh
                          </span>
                        ) : bonus > 0 ? (
                          <span className="px-2 py-0.5 rounded-full tint-warning tb-warning-text text-xs font-semibold tabular-nums">
                            +{bonus} Bonus
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full tint-muted tb-muted text-xs font-medium">
                            Ready
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold tb-fg truncate">{r.short}</div>
                      <div className="text-xs tb-muted truncate">{formatQuietLabel(r, lastIso)}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* SECRET SIDE MISSION (One Cozy Hidden Space Opportunity at a Time!) */}
            {activeMission && (
              <section className="tb-card border tb-border rounded-2xl p-4 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold">🗝️ Secret Side Mission</h2>
                    <p className="text-xs tb-muted truncate">
                      One hidden space at a time · Extra 💧 for Bean&apos;s room
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => setMissionSeed((s) => s + 1)}
                      className="p-2 rounded-xl tb-bg border tb-border tb-fg hover:border-[var(--tb-primary)]"
                      title="Shuffle to another hidden spot"
                      aria-label="Shuffle mission"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPinModal({ open: true, roomId: 'kitchen' })}
                      className="px-2.5 py-1.5 rounded-xl tint-primary tb-primary-text text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Pin className="w-3.5 h-3.5" />
                      Pin Spot
                    </button>
                  </div>
                </div>

                {/* Active Single Opportunity Card */}
                <div className="rounded-xl tb-bg border tb-border p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            activeMission.isPinned
                              ? 'tint-warning tb-warning-text'
                              : 'tint-primary tb-primary-text'
                          }`}
                        >
                          {activeMission.isPinned ? '📌 Your Pinned Spot' : '🎲 Random Opportunity'}
                        </span>
                        <span className="text-xs tb-muted">
                          {getRoomById(activeMission.roomId).icon} {getRoomById(activeMission.roomId).short}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold tb-fg">{activeMission.title}</h3>
                      <p className="text-xs tb-muted leading-relaxed">{activeMission.hint}</p>
                    </div>
                  </div>

                  {activeMission.photoImage && (
                    <div className="rounded-xl overflow-hidden border tb-border aspect-[16/9] tb-card relative">
                      <img
                        src={activeMission.photoImage}
                        alt={activeMission.title}
                        className="w-full h-full object-cover block"
                      />
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-xs font-medium">
                        Before photo ready!
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold tb-success-text tabular-nums">
                      +{activeMission.xp} XP · +{activeMission.dewdrops} 💧
                    </span>
                    {activePinnedSpots.length > 0 && (
                      <button
                        onClick={() => setShowPinnedDrawer((v) => !v)}
                        className="tb-muted hover:tb-fg underline"
                      >
                        {showPinnedDrawer ? 'Hide' : `${activePinnedSpots.length} pinned`}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() =>
                        setLogModal({
                          open: true,
                          mode: 'blitz',
                          roomId: activeMission.roomId,
                          missionContext: {
                            spotId: activeMission.spotId,
                            title: activeMission.title,
                            preloadedBefore: activeMission.photoImage || undefined,
                            bonusXp: 35,
                            extraDewdrops: 30
                          }
                        })
                      }
                      className="py-2 px-3 rounded-xl tb-primary-bg text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Tackle Now
                    </button>
                    <button
                      onClick={() =>
                        handleQuickCompleteMission({
                          spotId: activeMission.spotId,
                          roomId: activeMission.roomId,
                          title: activeMission.title,
                          xp: activeMission.xp,
                          dewdrops: activeMission.dewdrops
                        })
                      }
                      className="py-2 px-3 rounded-xl tb-card border tb-border tb-fg text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-[var(--tb-success)]"
                    >
                      <Check className="w-3.5 h-3.5 tb-success-text" />
                      Quick Done
                    </button>
                  </div>
                </div>

                {/* Collapsible Pinned Spots Peek (hidden by default so zero task-list overwhelm!) */}
                {showPinnedDrawer && activePinnedSpots.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t tb-border">
                    <p className="text-xs font-semibold tb-muted">Pinned for future shuffles:</p>
                    {activePinnedSpots.map((spot) => (
                      <div
                        key={spot.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl tb-bg border tb-border text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span>{getRoomById(spot.roomId).icon}</span>
                          <span className="font-medium truncate">{spot.title}</span>
                          {spot.photoImage && <span className="tb-muted">📷</span>}
                        </div>
                        <button
                          onClick={() => handleDeleteHiddenPin(spot.id)}
                          className="p-1 tb-muted hover:text-red-500 shrink-0"
                          aria-label={`Remove ${spot.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Today's Bonus Quests */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Today&apos;s Bonus Quests</h2>
                  <p className="text-xs tb-muted">Auto-claimed when your photos match, or tap to log</p>
                </div>
                <button
                  onClick={() => setShowNewQuestForm((v) => !v)}
                  className="text-xs font-semibold tb-primary-text inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Custom
                </button>
              </div>

              {showNewQuestForm && (
                <form onSubmit={handleCreateQuest} className="tb-card border tb-border rounded-xl p-3 flex gap-2">
                  <input
                    type="text"
                    value={newQuestTitle}
                    onChange={(e) => setNewQuestTitle(e.target.value)}
                    maxLength={120}
                    placeholder="e.g., 10-Min Office Desk Clear"
                    className="flex-1 tb-bg border tb-border rounded-lg px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
                  />
                  <button type="submit" className="px-3 py-2 rounded-lg tb-primary-bg text-xs font-semibold">
                    Add
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {shownQuests.map((q) => (
                  <div
                    key={q.id}
                    className={`tb-card border tb-border rounded-xl p-3 flex items-center justify-between gap-2 ${
                      q.done ? 'opacity-65' : ''
                    }`}
                  >
                    <button
                      onClick={() => handleToggleQuest(q)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 text-xs font-bold ${
                          q.done
                            ? 'bg-[var(--tb-success)] border-[var(--tb-success)] text-white'
                            : 'tb-border'
                        }`}
                      >
                        {q.done ? '✓' : ''}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold ${q.done ? 'line-through tb-muted' : 'tb-fg'}`}>
                          {q.title}
                        </p>
                        <p className="text-xs tb-muted">{q.tag}</p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-1 rounded-lg tint-primary tb-primary-text text-xs font-semibold tabular-nums">
                        +{q.xp}
                      </span>
                      {!q.done && q.roomId && (
                        <button
                          onClick={() => setLogModal({ open: true, mode: 'blitz', roomId: q.roomId })}
                          className="p-1.5 rounded-lg tb-bg border tb-border tb-fg hover:border-[var(--tb-primary)]"
                          title="Blitz this room"
                        >
                          <Camera className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {user && (
                        <button
                          onClick={() => handleDeleteQuest(q.id)}
                          className="p-1.5 rounded-lg tb-muted hover:text-red-500"
                          title="Remove quest"
                          aria-label="Remove quest"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ======================== TAB 2: WINS GALLERY ======================== */}
        {activeTab === 'gallery' && (
          <div className="space-y-4 view-enter">
            <div>
              <h2 className="text-base font-semibold">Before &amp; After Wins</h2>
              <p className="text-xs tb-muted">Drag the slider left and right to admire your transformations</p>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {([
                { id: 'all', label: `All Wins (${wins.length})` },
                { id: 'project', label: `🎯 Projects (${wins.filter((w) => w.mode === 'project').length})` },
                { id: 'horseshoe', label: 'The Horseshoe' },
                { id: 'side', label: 'Tucked-Away' }
              ] as const).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setGalleryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                    galleryFilter === f.id ? 'tb-primary-bg border-transparent' : 'tb-card tb-fg tb-border'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredWins.length === 0 ? (
              <div className="tb-card border tb-border rounded-2xl p-6 text-center space-y-2.5">
                <p className="text-sm font-semibold">
                  {galleryFilter === 'project' ? 'No projects logged yet!' : 'Your Wins Gallery is ready!'}
                </p>
                <p className="text-xs tb-muted leading-relaxed">
                  {galleryFilter === 'project'
                    ? 'Snap your ingredients or supplies before you start, then show off the finished creation with the swipe slider!'
                    : 'Snap a Before & After photo (or drop a quick brain-dump) to save your first transformation here.'}
                </p>
                <button
                  onClick={() =>
                    setLogModal({
                      open: true,
                      mode: galleryFilter === 'project' ? 'project' : 'blitz',
                      roomId: galleryFilter === 'project' ? 'general' : 'dining'
                    })
                  }
                  className="mt-1 px-4 py-2.5 rounded-xl tb-primary-bg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  {galleryFilter === 'project' ? 'Tackle Your First Project' : 'Log Your First Blitz'}
                </button>
              </div>
            ) : (
              filteredWins.map((w) => {
                const isProject = w.mode === 'project';
                const room = w.roomId === 'general' ? null : getRoomById(w.roomId);
                const projectHeading = isProject
                  ? w.bonusLabel.replace(/^Project:\s*/i, '').split(' · ')[0] || 'Personal Project'
                  : '';
                return (
                  <article key={w.id} className="tb-card border tb-border rounded-2xl overflow-hidden shadow-sm">
                    <div className="px-4 py-3 flex items-center justify-between gap-2 border-b tb-border">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base">{isProject ? '🎯' : room ? room.icon : '✨'}</span>
                        <div className="min-w-0">
                          <h3 className="text-xs font-semibold truncate">
                            {isProject ? projectHeading : room ? room.name : 'Quick Brain-Dump'}
                          </h3>
                          <p className="text-xs tb-muted">
                            {formatWinDate(w.createdAt)} · {w.durationMin}m
                            {isProject && room ? ` · ${room.short}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2.5 py-1 rounded-full tint-success tb-success-text text-xs font-semibold tabular-nums">
                          +{w.xpEarned} XP
                        </span>
                        <button
                          onClick={() => handleDeleteWin(w.id)}
                          className="p-1.5 rounded-lg tb-muted hover:text-red-500"
                          aria-label="Delete win"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {w.beforeImage && w.afterImage ? (
                      <BeforeAfterSlider
                        beforeSrc={w.beforeImage}
                        afterSrc={w.afterImage}
                        altLabel={isProject ? projectHeading : room ? room.name : 'Home win'}
                      />
                    ) : w.afterImage ? (
                      <div className="aspect-[16/10] w-full tb-bg relative">
                        <img
                          src={w.afterImage}
                          alt={isProject ? projectHeading : 'Cleaned space'}
                          className="w-full h-full object-cover block"
                        />
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/60 text-white text-xs font-semibold">
                          {isProject ? 'Project Finish 🎯' : 'After-Only Win'}
                        </span>
                      </div>
                    ) : null}

                    <div className="p-4 space-y-2.5">
                      {w.bonusLabel && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg tint-primary tb-primary-text text-xs font-semibold">
                          <span>★</span>
                          <span>{w.bonusLabel}</span>
                        </div>
                      )}

                      {w.summaryNote && <p className="text-xs tb-muted">{w.summaryNote}</p>}

                      <ul className="space-y-1">
                        {w.detectedTasks.map((task, idx) => (
                          <li key={idx} className="text-xs tb-fg flex items-start gap-2">
                            <span className="tb-success-text font-bold">✓</span>
                            <span>{task}</span>
                          </li>
                        ))}
                      </ul>

                      {w.clutterTags.length > 0 && (
                        <div className="pt-2 border-t tb-border flex flex-wrap items-center gap-1.5">
                          <span className="text-xs tb-muted">Trends logged:</span>
                          {w.clutterTags.map((tag) => (
                            <span key={tag} className="px-2 py-0.5 rounded-md tint-muted text-xs tb-muted">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* ======================== TAB 3: SYSTEMS COACH ======================== */}
        {activeTab === 'systems' && (
          <div className="space-y-5 view-enter">
            <div>
              <h2 className="text-base font-semibold">Clutter Trends &amp; Systems Coach</h2>
              <p className="text-xs tb-muted">
                Spot recurring clutter patterns so you can build calmer home systems — not just re-clean
              </p>
            </div>

            <section className="grid grid-cols-2 gap-2.5">
              <div className="tb-card border tb-border rounded-2xl p-3.5 space-y-1">
                <p className="text-xs tb-muted">The Horseshoe</p>
                <p className="text-xl font-bold tabular-nums tb-success-text">
                  {Math.round((freshHsCount / 3) * 100)}%
                </p>
                <p className="text-xs tb-muted">{freshHsCount} of 3 core zones fresh</p>
              </div>
              <div className="tb-card border tb-border rounded-2xl p-3.5 space-y-1">
                <p className="text-xs tb-muted">Tucked-Away Rooms</p>
                <p className="text-xl font-bold tabular-nums tb-warning-text">
                  {Math.round((freshSideCount / 5) * 100)}%
                </p>
                <p className="text-xs tb-muted">{5 - freshSideCount} carrying Quiet Bonuses</p>
              </div>
            </section>

            {/* Real Logged Clutter Hotspots */}
            <section className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Repeat Clutter Hotspots</h3>
                <span className="text-xs tb-muted">{wins.length} wins analyzed</span>
              </div>
              {clutterFrequency.length === 0 ? (
                <p className="text-xs tb-muted">
                  As you log Before &amp; After wins, your most frequent clutter types will automatically appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {clutterFrequency.map((c) => (
                    <div key={c.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium tb-fg">{c.label}</span>
                        <span className="tb-muted tabular-nums">{c.count}×</span>
                      </div>
                      <div className="w-full h-2 rounded-full tint-muted overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--tb-primary)]" style={{ width: `${c.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Suggested Home Systems */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Home System Ideas</h3>
                <button
                  onClick={handleGenerateSystemIdea}
                  disabled={generatingIdea}
                  className="px-3 py-1.5 rounded-xl tb-primary-bg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {generatingIdea ? 'Analyzing...' : 'New Idea'}
                </button>
              </div>

              {shownSystems.map((s) => (
                <div key={s.id} className="tb-card border tb-border rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold tb-fg">{s.title}</h4>
                      <p className="text-xs tb-muted">
                        {s.zone} · {s.frequency}
                      </p>
                    </div>
                    {s.status === 'solved' ? (
                      <span className="px-2 py-0.5 rounded-full tint-success tb-success-text text-xs font-semibold shrink-0">
                        ✓ Working
                      </span>
                    ) : s.status === 'trying' ? (
                      <span className="px-2 py-0.5 rounded-full tint-primary tb-primary-text text-xs font-semibold shrink-0">
                        Trying Now
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full tint-warning tb-warning-text text-xs font-semibold shrink-0">
                        New Idea
                      </span>
                    )}
                  </div>

                  <p className="text-xs tb-muted leading-relaxed">
                    <strong className="tb-fg">Pattern:</strong> {s.pattern}
                  </p>
                  <div className="p-3 rounded-xl tb-bg border tb-border text-xs leading-relaxed">
                    <strong className="tb-primary-text">System tweak:</strong> {s.suggestion}
                  </div>

                  <div className="flex gap-2 pt-1">
                    {s.status === 'new' && (
                      <button
                        onClick={() => handleUpdateSystemStatus(s, 'trying')}
                        className="flex-1 py-2 px-3 rounded-xl tb-primary-bg text-xs font-semibold"
                      >
                        Try This System
                      </button>
                    )}
                    {s.status === 'trying' && (
                      <>
                        <button
                          onClick={() => handleUpdateSystemStatus(s, 'solved')}
                          className="flex-1 py-2 px-3 rounded-xl bg-[var(--tb-success)] text-white text-xs font-semibold"
                        >
                          Mark Working (+60 XP)
                        </button>
                        <button
                          onClick={() => handleUpdateSystemStatus(s, 'new')}
                          className="py-2 px-3 rounded-xl tb-bg border tb-border text-xs font-medium"
                        >
                          Reset
                        </button>
                      </>
                    )}
                    {s.status === 'solved' && (
                      <button
                        onClick={() => handleUpdateSystemStatus(s, 'trying')}
                        className="py-2 px-3 rounded-xl tb-bg border tb-border text-xs font-medium"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* ======================== TAB 4: BEAN'S NOOK & EVOLUTIONS ======================== */}
        {activeTab === 'bean' && (
          <div className="space-y-4 view-enter">
            <div>
              <h2 className="text-base font-semibold">Bean&apos;s Nook &amp; Evolutions</h2>
              <p className="text-xs tb-muted">Decorate for quick dopamine · Evolve for major milestones</p>
            </div>

            <section className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2.5 py-0.5 rounded-full tint-success tb-success-text text-xs font-semibold">
                    Stage {EVOLUTIONS[previewStageIdx ?? actualStageIdx].stage} ·{' '}
                    {EVOLUTIONS[previewStageIdx ?? actualStageIdx].name}
                  </span>
                  {previewStageIdx !== null && previewStageIdx !== actualStageIdx && (
                    <button
                      onClick={() => setPreviewStageIdx(null)}
                      className="text-xs tb-primary-text font-semibold underline"
                    >
                      Exit preview
                    </button>
                  )}
                </div>
                <span className="text-xs font-semibold tb-primary-text tabular-nums">
                  💧 {profile.dewdrops} Dewdrops
                </span>
              </div>

              <BeanRoomSvg
                stageIdx={previewStageIdx ?? actualStageIdx}
                equippedDecor={profile.equippedDecor}
                onPat={() => setBeanSpeech(BEAN_CHEERS[Math.floor(Math.random() * BEAN_CHEERS.length)])}
              />

              <div className="grid grid-cols-2 gap-1.5 tb-bg border tb-border rounded-xl p-1">
                <button
                  onClick={() => {
                    setBeanSubTab('decor');
                    setPreviewStageIdx(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    beanSubTab === 'decor' ? 'tb-primary-bg' : 'tb-muted'
                  }`}
                >
                  🪴 Decorate Room
                </button>
                <button
                  onClick={() => setBeanSubTab('evolve')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    beanSubTab === 'evolve' ? 'tb-primary-bg' : 'tb-muted'
                  }`}
                >
                  ✨ Evolution Path
                </button>
              </div>
            </section>

            {beanSubTab === 'decor' ? (
              <div className="space-y-5">
                {/* Room Backdrops */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Room Backdrops</h3>
                    <span className="text-xs tb-muted">
                      {ROOM_BACKDROPS.filter((b) => b.cost === 0 || profile.ownedDecor.includes(b.id)).length}/
                      {ROOM_BACKDROPS.length} unlocked
                    </span>
                  </div>

                  {(() => {
                    const activeBgId =
                      profile.equippedDecor.find((id) => id.startsWith('bg-')) ||
                      (profile.equippedDecor.includes('lights') || profile.equippedDecor.includes('lamp')
                        ? 'bg-dusk'
                        : 'bg-cream');

                    return (
                      <div className="grid grid-cols-2 gap-2.5">
                        {ROOM_BACKDROPS.map((bg) => {
                          const owned = bg.cost === 0 || profile.ownedDecor.includes(bg.id);
                          const isActive = activeBgId === bg.id;
                          const canAfford = profile.dewdrops >= bg.cost;

                          return (
                            <button
                              key={bg.id}
                              onClick={() => handleBuyOrSelectBackdrop(bg.id)}
                              className={`text-left tb-card border ${
                                isActive ? 'border-[var(--tb-success)]' : 'tb-border'
                              } rounded-xl p-3 space-y-2 hover:border-[var(--tb-primary)] transition-colors`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="w-6 h-6 rounded-lg border tb-border overflow-hidden flex flex-col shrink-0"
                                    aria-hidden="true"
                                  >
                                    <span className="flex-[2] w-full" style={{ backgroundColor: bg.wallColor }} />
                                    <span className="flex-1 w-full" style={{ backgroundColor: bg.floorColor }} />
                                  </span>
                                  <span className="text-base leading-none">{bg.icon}</span>
                                </div>

                                {isActive ? (
                                  <span className="px-2 py-0.5 rounded-full tint-success tb-success-text text-xs font-semibold">
                                    Active
                                  </span>
                                ) : owned ? (
                                  <span className="px-2 py-0.5 rounded-full tint-muted tb-muted text-xs font-medium">
                                    {bg.cost === 0 ? 'Free' : 'Owned'}
                                  </span>
                                ) : (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                                      canAfford ? 'tint-primary tb-primary-text' : 'tint-muted tb-muted'
                                    }`}
                                  >
                                    💧 {bg.cost}
                                  </span>
                                )}
                              </div>
                              <div>
                                <p className="text-xs font-semibold tb-fg truncate">{bg.name}</p>
                                <p className="text-xs tb-muted leading-snug mt-0.5">{bg.desc}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </section>

                {/* Cozy Room Items */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Cozy Room Items</h3>
                    <span className="text-xs tb-muted">
                      {DECOR_CATALOG.filter((d) => profile.ownedDecor.includes(d.id)).length}/{DECOR_CATALOG.length}{' '}
                      unlocked
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {DECOR_CATALOG.map((item) => {
                      const owned = profile.ownedDecor.includes(item.id);
                      const equipped = profile.equippedDecor.includes(item.id);
                      const canAfford = profile.dewdrops >= item.cost;

                      return (
                        <button
                          key={item.id}
                          onClick={() => handleBuyOrToggleDecor(item.id)}
                          className={`text-left tb-card border ${
                            equipped ? 'border-[var(--tb-success)]' : 'tb-border'
                          } rounded-xl p-3 space-y-2 hover:border-[var(--tb-primary)] transition-colors`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-lg">{item.icon}</span>
                            {owned ? (
                              equipped ? (
                                <span className="px-2 py-0.5 rounded-full tint-success tb-success-text text-xs font-semibold">
                                  In Room
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full tint-muted tb-muted text-xs font-medium">
                                  Stored
                                </span>
                              )
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                                  canAfford ? 'tint-primary tb-primary-text' : 'tint-muted tb-muted'
                                }`}
                              >
                                💧 {item.cost}
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-semibold tb-fg truncate">{item.name}</p>
                            <p className="text-xs tb-muted leading-snug mt-0.5">{item.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            ) : (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Bean&apos;s Evolution Line</h3>
                  <span className="text-xs tb-muted tabular-nums">{profile.xp.toLocaleString()} XP total</span>
                </div>
                <p className="text-xs tb-muted">
                  Permanent XP never resets — tap <strong>Preview</strong> on any stage to peek at future forms!
                </p>

                <div className="space-y-2.5">
                  {EVOLUTIONS.map((evo, idx) => {
                    const unlocked = profile.xp >= evo.minXp;
                    const isCurrent = idx === actualStageIdx;
                    const isPreviewing = previewStageIdx === idx;
                    const xpNeeded = Math.max(0, evo.minXp - profile.xp);

                    return (
                      <div
                        key={evo.stage}
                        className={`tb-card border ${
                          isCurrent ? 'border-[var(--tb-success)]' : 'tb-border'
                        } rounded-2xl p-3.5 space-y-2`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold tb-fg">
                                Stage {evo.stage} · {evo.name}
                              </span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded-full tint-success tb-success-text text-xs font-semibold">
                                  Current
                                </span>
                              )}
                            </div>
                            <p className="text-xs tb-muted">{evo.subtitle}</p>
                          </div>

                          <button
                            onClick={() => setPreviewStageIdx(isPreviewing ? null : idx)}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-semibold shrink-0 transition-colors ${
                              isPreviewing
                                ? 'tb-primary-bg border-transparent'
                                : 'tb-bg tb-fg tb-border hover:border-[var(--tb-primary)]'
                            }`}
                          >
                            {isPreviewing ? 'Viewing' : 'Preview'}
                          </button>
                        </div>

                        <p className="text-xs tb-muted leading-relaxed">{evo.note}</p>

                        <div className="flex items-center justify-between text-xs pt-1 border-t tb-border">
                          <span className={`font-semibold tabular-nums ${unlocked ? 'tb-success-text' : 'tb-muted'}`}>
                            {evo.minXp === 0 ? 'Starter Form' : `${evo.minXp.toLocaleString()} XP milestone`}
                          </span>
                          <span className="tb-muted tabular-nums">
                            {unlocked ? '✓ Unlocked' : `${xpNeeded.toLocaleString()} XP to go`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[420px] w-[calc(100%-2rem)] view-enter pointer-events-none">
          <div className="tb-card border tb-border shadow-lg rounded-2xl px-4 py-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full tint-success tb-success-text flex items-center justify-center shrink-0 font-bold text-sm">
              ✓
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tb-fg">{toast.title}</p>
              <p className="text-xs tb-muted truncate">{toast.sub}</p>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[460px] z-30 tb-card/95 backdrop-blur border-t tb-border px-2 py-1.5 flex items-center justify-around">
        <button
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl min-w-[64px] text-xs font-medium transition-colors ${
            activeTab === 'home' ? 'tb-primary-text tint-primary' : 'tb-muted'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          onClick={() => setActiveTab('gallery')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl min-w-[64px] text-xs font-medium transition-colors ${
            activeTab === 'gallery' ? 'tb-primary-text tint-primary' : 'tb-muted'
          }`}
        >
          <Images className="w-5 h-5" />
          <span>Wins</span>
        </button>

        <button
          onClick={() => setLogModal({ open: true, mode: 'blitz', roomId: 'dining' })}
          className="flex flex-col items-center justify-center -mt-5"
        >
          <span className="w-[52px] h-[52px] rounded-2xl tb-primary-bg shadow-md flex items-center justify-center active:scale-95 transition-transform">
            <Camera className="w-6 h-6" />
          </span>
          <span className="text-xs font-semibold tb-primary-text mt-1">Blitz</span>
        </button>

        <button
          onClick={() => setActiveTab('systems')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl min-w-[64px] text-xs font-medium transition-colors ${
            activeTab === 'systems' ? 'tb-primary-text tint-primary' : 'tb-muted'
          }`}
        >
          <Lightbulb className="w-5 h-5" />
          <span>Systems</span>
        </button>

        <button
          onClick={() => setActiveTab('bean')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl min-w-[64px] text-xs font-medium transition-colors ${
            activeTab === 'bean' ? 'tb-primary-text tint-primary' : 'tb-muted'
          }`}
        >
          <Sprout className="w-5 h-5" />
          <span>Bean</span>
        </button>
      </nav>

      {/* Modals */}
      <BlitzModal
        isOpen={logModal.open}
        initialMode={logModal.mode}
        initialRoomId={logModal.roomId}
        missionContext={logModal.missionContext}
        roomLastCleaned={profile.roomLastCleaned}
        openQuests={quests}
        pinnedSpots={hiddenSpots}
        hasGeminiKey={Boolean(geminiKey)}
        soundEnabled={soundEnabled}
        onClose={() => setLogModal((prev) => ({ ...prev, open: false, missionContext: null }))}
        onRequestPinSpot={(rId) => setPinModal({ open: true, roomId: rId })}
        onAnalyze={handleAnalyzeBlitz}
        onSaveWin={handleSaveWin}
      />

      <PinHiddenSpotModal
        isOpen={pinModal.open}
        defaultRoomId={pinModal.roomId}
        onClose={() => setPinModal((prev) => ({ ...prev, open: false }))}
        onSavePin={handleSaveHiddenPin}
      />

      <SettingsModal
        isOpen={settingsOpen}
        themeId={profile.themeId}
        userEmail={user?.email || null}
        geminiKey={geminiKey}
        soundEnabled={soundEnabled}
        onClose={() => setSettingsOpen(false)}
        onSelectTheme={handleSelectTheme}
        onToggleSound={handleToggleSound}
        onTestCelebration={() => {
          unlockCelebrationAudio();
          triggerCelebration({
            kind: 'win',
            badge: '🎆',
            title: 'TidyBean Level-Up!',
            subtitle: 'Fireworks & fanfare are ready for your next cleaning win!',
            xp: 120,
            dewdrops: 60
          });
        }}
        onSaveGeminiKey={handleSaveGeminiKey}
        onResetRooms={handleResetRooms}
        onSignOut={async () => {
          await signOutUser();
          setSettingsOpen(false);
          notify('Signed out', 'Come back anytime!');
        }}
        onSignIn={async () => {
          setSettingsOpen(false);
          await ensureSignedIn();
        }}
      />

      {/* Full-Screen Fireworks, Confetti & Achievement Overlay */}
      <CelebrationOverlay celebration={celebration} onDone={() => setCelebration(null)} />
    </div>
  );
}
