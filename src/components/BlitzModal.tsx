import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, KeyRound, Mic, Pause, Pin, Play, Sparkles, Square, X } from 'lucide-react';
import { getQuietBonus, getRoomById, ROOMS } from '../data/homeConfig';
import { compressImageFile } from '../utils/imageCompress';
import { playSparkleChime, unlockCelebrationAudio } from '../utils/celebrationSound';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import type { AiBlitzAnalysis, HiddenSpotRecord, QuestRecord } from '../types';

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export type LogMode = 'blitz' | 'after' | 'quick' | 'project';

export interface ActiveMissionContext {
  spotId?: string;
  title: string;
  preloadedBefore?: string;
  bonusXp?: number;
  extraDewdrops?: number;
}

const PROJECT_STARTERS = [
  '🍲 Making Ponche',
  '🥘 Cooking / Baking',
  '🎨 Art / Craft',
  '📦 Organizing Project',
  '🛠️ Home DIY',
  '💻 Life Admin'
];

interface BlitzModalProps {
  isOpen: boolean;
  initialMode: LogMode;
  initialRoomId: string;
  missionContext?: ActiveMissionContext | null;
  roomLastCleaned: Record<string, string>;
  openQuests: QuestRecord[];
  pinnedSpots: HiddenSpotRecord[];
  hasGeminiKey: boolean;
  soundEnabled?: boolean;
  onClose: () => void;
  onRequestPinSpot: (roomId: string) => void;
  onAnalyze: (payload: {
    mode: LogMode;
    roomId: string;
    durationMin: number;
    beforeImage: string;
    afterImage: string;
    userNote: string;
    projectTitle?: string;
    tidiedAsWent?: boolean;
  }) => Promise<AiBlitzAnalysis | null>;
  onSaveWin: (data: {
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
  }) => Promise<void>;
}

export const BlitzModal: React.FC<BlitzModalProps> = ({
  isOpen,
  initialMode,
  initialRoomId,
  missionContext = null,
  roomLastCleaned,
  openQuests,
  pinnedSpots,
  hasGeminiKey,
  soundEnabled = true,
  onClose,
  onRequestPinSpot,
  onAnalyze,
  onSaveWin
}) => {
  const [mode, setMode] = useState<LogMode>(initialMode);
  const [roomId, setRoomId] = useState<string>(initialRoomId);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [beforeImg, setBeforeImg] = useState('');
  const [afterImg, setAfterImg] = useState('');
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [manualMinutes, setManualMinutes] = useState<number | null>(null);
  const [lockedDurationMin, setLockedDurationMin] = useState<number>(15);
  const [afterEffort, setAfterEffort] = useState<'quick' | 'solid' | 'deep'>('solid');
  const [userNote, setUserNote] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [tidiedAsWent, setTidiedAsWent] = useState(false);
  const [hiddenExtraOn, setHiddenExtraOn] = useState(false);
  const [hiddenExtraLabel, setHiddenExtraLabel] = useState('');
  const [hiddenExtraSpotId, setHiddenExtraSpotId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [analysis, setAnalysis] = useState<AiBlitzAnalysis | null>(null);

  // Voice-to-text dictation state (Web Speech API)
  const [voiceSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState<'note' | 'project'>('note');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseNoteRef = useRef<string>('');
  const latestSpokenRef = useRef<string>('');
  const voiceTargetRef = useRef<'note' | 'project'>('note');

  // Wall-clock refs so timer never freezes when phone screen locks or sleeps!
  const accumulatedMsRef = useRef<number>(0);
  const startedAtMsRef = useRef<number | null>(null);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      recognitionRef.current = null;
      try {
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // ignore
        }
      }
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const toggleListening = useCallback(
    (maxLen: number, target: 'note' | 'project' = 'note') => {
      setVoiceNotice('');
      if (isListening) {
        stopListening();
        return;
      }

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setVoiceNotice('Voice dictation is not supported in this browser — try your phone keyboard mic!');
        return;
      }

      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';

      voiceTargetRef.current = target;
      setListeningTarget(target);
      baseNoteRef.current = (target === 'project' ? projectTitle : userNote).trim();
      latestSpokenRef.current = '';

      const applySpoken = (val: string) => {
        if (voiceTargetRef.current === 'project') setProjectTitle(val);
        else setUserNote(val);
      };

      rec.onresult = (event) => {
        const finalParts: string[] = [];
        const interimParts: string[] = [];
        let lastFinal = '';

        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = (res?.[0]?.transcript || '').trim();
          if (!text) continue;
          if (res.isFinal) {
            if (text.toLowerCase() !== lastFinal.toLowerCase()) {
              finalParts.push(text);
              lastFinal = text;
            }
          } else {
            interimParts.push(text);
          }
        }

        const finalJoined = finalParts.join(' ').trim();
        const interimJoined = interimParts.join(' ').trim();
        const prefix = baseNoteRef.current;
        const joiner = prefix ? (voiceTargetRef.current === 'project' ? ' ' : /[,.!?]$/.test(prefix) ? ' ' : ', ') : '';

        if (finalJoined) {
          const combined = `${prefix}${joiner}${finalJoined}`.slice(0, maxLen);
          latestSpokenRef.current = combined;
          applySpoken(combined);
        } else if (interimJoined) {
          latestSpokenRef.current = `${prefix}${joiner}${interimJoined}`.slice(0, maxLen);
        }
        setInterimTranscript(interimJoined);
      };

      rec.onerror = (event) => {
        const code = event?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceNotice('Microphone access was blocked. Allow mic permission in browser settings, or use your keyboard mic!');
        } else if (code === 'no-speech') {
          setVoiceNotice('Didn’t catch any speech — tap the mic whenever you’re ready to talk.');
        } else if (code !== 'aborted') {
          setVoiceNotice('Voice dictation paused — tap the mic to keep speaking!');
        }
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');
      };

      rec.onend = () => {
        if (latestSpokenRef.current) {
          applySpoken(latestSpokenRef.current);
          latestSpokenRef.current = '';
        }
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        setIsListening(true);
      } catch {
        recognitionRef.current = null;
        setIsListening(false);
        setVoiceNotice('Could not start microphone — tap again or use your keyboard mic.');
      }
    },
    [isListening, projectTitle, stopListening, userNote]
  );

  const computeElapsedSeconds = useCallback(() => {
    const runningMs = startedAtMsRef.current !== null ? Date.now() - startedAtMsRef.current : 0;
    return Math.max(0, Math.floor((accumulatedMsRef.current + runningMs) / 1000));
  }, []);

  const startWallTimer = useCallback(() => {
    if (startedAtMsRef.current === null) {
      startedAtMsRef.current = Date.now();
    }
    setTimerRunning(true);
    setTimerSec(computeElapsedSeconds());
  }, [computeElapsedSeconds]);

  const pauseWallTimer = useCallback(() => {
    if (startedAtMsRef.current !== null) {
      accumulatedMsRef.current += Date.now() - startedAtMsRef.current;
      startedAtMsRef.current = null;
    }
    setTimerRunning(false);
    setTimerSec(Math.max(0, Math.floor(accumulatedMsRef.current / 1000)));
  }, []);

  const resetWallTimer = useCallback(() => {
    accumulatedMsRef.current = 0;
    startedAtMsRef.current = null;
    setTimerRunning(false);
    setTimerSec(0);
    setManualMinutes(null);
  }, []);

  useEffect(() => {
    if (isOpen) {
      stopListening();
      setVoiceNotice('');
      setMode(initialMode);
      setRoomId(initialMode === 'project' ? (initialRoomId || 'general') : (initialRoomId || 'dining'));
      setAfterImg('');
      resetWallTimer();
      setAfterEffort('solid');
      setProjectTitle('');
      setTidiedAsWent(false);
      setAnalyzing(false);
      setSaving(false);
      setErrorMsg('');
      setAnalysis(null);

      if (missionContext) {
        setUserNote(missionContext.title);
        setHiddenExtraOn(false);
        setHiddenExtraLabel('');
        setHiddenExtraSpotId(missionContext.spotId || null);
        if (missionContext.preloadedBefore) {
          setBeforeImg(missionContext.preloadedBefore);
          setStep(2);
          startWallTimer();
        } else {
          setBeforeImg('');
          setStep(1);
        }
      } else {
        setBeforeImg('');
        setUserNote('');
        setStep(1);
        setHiddenExtraOn(false);
        setHiddenExtraLabel('');
        setHiddenExtraSpotId(null);
      }
    } else {
      stopListening();
    }
  }, [isOpen, initialMode, initialRoomId, missionContext, resetWallTimer, startWallTimer, stopListening]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  useEffect(() => {
    if (!timerRunning) return;
    const sync = () => setTimerSec(computeElapsedSeconds());
    sync();
    const id = window.setInterval(sync, 1000);
    const onWake = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', sync);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', sync);
    };
  }, [timerRunning, computeElapsedSeconds]);

  if (!isOpen) return null;

  const room = getRoomById(roomId === 'general' ? 'kitchen' : roomId);
  const hasSelectedRoom = roomId !== 'general';
  const quietBonus = hasSelectedRoom ? getQuietBonus(room, roomLastCleaned[room.id]) : 0;
  const hsRooms = ROOMS.filter((r) => r.group === 'horseshoe');
  const sideRooms = ROOMS.filter((r) => r.group === 'side');
  const roomPinnedSpots = pinnedSpots.filter((s) => s.status === 'pinned' && s.roomId === roomId);

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const liveEffectiveMinutes =
    manualMinutes !== null ? manualMinutes : Math.max(1, Math.round(timerSec / 60));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, which: 'before' | 'after') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageFile(file, 640, 0.68);
      if (which === 'before') {
        setBeforeImg(compressed);
      } else {
        setAfterImg(compressed);
      }
    } catch {
      setErrorMsg('Could not read that photo. Please try another image.');
    }
  };

  const computeBonus = (targetRoomId: string) => {
    if (mode === 'project') {
      const cleanName = (projectTitle.trim() || 'Personal Project').slice(0, 90);
      if (tidiedAsWent) {
        return {
          bonusXp: 30,
          extraDewdrops: 25,
          bonusLabel: `Project: ${cleanName} · Tidied as I went! (+30 XP, +25 💧)`,
          matchedQuestId: null,
          completedSpotId: null
        };
      }
      return {
        bonusXp: 0,
        extraDewdrops: 0,
        bonusLabel: `Project: ${cleanName}`,
        matchedQuestId: null,
        completedSpotId: null
      };
    }

    if (missionContext) {
      const xpBonus = missionContext.bonusXp ?? 35;
      const extraDrops = missionContext.extraDewdrops ?? 30;
      return {
        bonusXp: xpBonus,
        extraDewdrops: extraDrops,
        bonusLabel: `Secret Side Mission: ${missionContext.title} (+${xpBonus} XP, +${extraDrops} 💧)`,
        matchedQuestId: null,
        completedSpotId: missionContext.spotId || null
      };
    }

    if (hiddenExtraOn) {
      const labelText = hiddenExtraLabel.trim() || 'Hidden Corner';
      return {
        bonusXp: 30,
        extraDewdrops: 25,
        bonusLabel: `Hidden Spot Bonus: ${labelText} (+30 XP, +25 💧)`,
        matchedQuestId: null,
        completedSpotId: hiddenExtraSpotId
      };
    }

    const targetRoom = getRoomById(targetRoomId);
    const matchingQuest = openQuests.find((q) => !q.done && q.roomId === targetRoomId);
    const qb = getQuietBonus(targetRoom, roomLastCleaned[targetRoomId]);
    if (matchingQuest) {
      return {
        bonusXp: matchingQuest.xp,
        extraDewdrops: 0,
        bonusLabel: `${matchingQuest.title} (+${matchingQuest.xp})`,
        matchedQuestId: matchingQuest.id,
        completedSpotId: null
      };
    }
    if (qb > 0) {
      return {
        bonusXp: qb,
        extraDewdrops: 0,
        bonusLabel: `Quiet Bonus (+${qb})`,
        matchedQuestId: null,
        completedSpotId: null
      };
    }
    return { bonusXp: 0, extraDewdrops: 0, bonusLabel: '', matchedQuestId: null, completedSpotId: null };
  };

  const runAnalysis = async () => {
    unlockCelebrationAudio();
    setErrorMsg('');
    const effectiveNote = (
      voiceTargetRef.current === 'note' && latestSpokenRef.current ? latestSpokenRef.current : userNote
    ).trim();
    const effectiveProjectTitle = (
      voiceTargetRef.current === 'project' && latestSpokenRef.current ? latestSpokenRef.current : projectTitle
    ).trim();
    if (latestSpokenRef.current) {
      if (voiceTargetRef.current === 'project') setProjectTitle(latestSpokenRef.current);
      else setUserNote(latestSpokenRef.current);
      latestSpokenRef.current = '';
    }
    stopListening();
    pauseWallTimer();
    const finalElapsedSec = computeElapsedSeconds();
    setAnalyzing(true);
    try {
      const durationMin =
        mode === 'after'
          ? afterEffort === 'quick'
            ? 5
            : afterEffort === 'deep'
            ? 45
            : 15
          : mode === 'quick'
          ? 10
          : manualMinutes !== null
          ? Math.max(1, Math.min(240, manualMinutes))
          : Math.max(1, Math.round(finalElapsedSec / 60));

      setLockedDurationMin(durationMin);

      const combinedNote = [
        effectiveNote,
        mode === 'blitz' && hiddenExtraOn
          ? `Also tackled hidden space: ${hiddenExtraLabel.trim() || 'inside cabinets/drawers'}`
          : '',
        mode === 'project' && tidiedAsWent ? 'Tidied up as I went for an aesthetic finish!' : ''
      ]
        .filter(Boolean)
        .join(' · ');

      const res = await onAnalyze({
        mode,
        roomId: mode === 'quick' ? 'general' : roomId,
        durationMin,
        beforeImage: mode === 'blitz' || mode === 'project' ? beforeImg : '',
        afterImage: mode !== 'quick' ? afterImg : '',
        userNote: combinedNote,
        projectTitle: mode === 'project' ? effectiveProjectTitle || 'Personal Project' : undefined,
        tidiedAsWent: mode === 'project' ? tidiedAsWent : undefined
      });
      if (!res) {
        setAnalyzing(false);
        return;
      }
      setAnalysis(res);
      setStep(3);
      playSparkleChime(soundEnabled);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong analyzing this session.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async () => {
    if (!analysis) return;
    unlockCelebrationAudio();
    setSaving(true);
    setErrorMsg('');
    try {
      const effectiveRoomId =
        mode === 'quick' ? analysis.touchedRooms[0] || 'general' : roomId;

      const bonus =
        mode === 'project' || effectiveRoomId !== 'general' || missionContext
          ? computeBonus(effectiveRoomId)
          : { bonusXp: 0, extraDewdrops: 0, bonusLabel: '', matchedQuestId: null, completedSpotId: null };

      const durationMin = lockedDurationMin;

      const totalXp = Math.min(500, analysis.baseXp + bonus.bonusXp);
      const dewdropsEarned = Math.min(300, Math.max(10, Math.round(totalXp * 0.5) + bonus.extraDewdrops));

      const projectTouchedRooms =
        mode === 'project'
          ? tidiedAsWent && effectiveRoomId !== 'general'
            ? [effectiveRoomId]
            : []
          : analysis.touchedRooms.length > 0
          ? analysis.touchedRooms
          : effectiveRoomId !== 'general'
          ? [effectiveRoomId]
          : [];

      await onSaveWin({
        mode,
        roomId: effectiveRoomId,
        durationMin,
        xpEarned: totalXp,
        dewdropsEarned,
        bonusLabel: bonus.bonusLabel.slice(0, 160),
        matchedQuestId: bonus.matchedQuestId,
        completedSpotId: bonus.completedSpotId,
        beforeImage: mode === 'blitz' || mode === 'project' ? beforeImg : '',
        afterImage: mode !== 'quick' ? afterImg : '',
        detectedTasks: analysis.detectedTasks,
        clutterTags: analysis.clutterTags,
        touchedRooms: projectTouchedRooms,
        summaryNote: analysis.summaryNote
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save win.');
    } finally {
      setSaving(false);
    }
  };

  const previewBonus = analysis
    ? computeBonus(mode === 'quick' ? analysis.touchedRooms[0] || 'general' : roomId)
    : { bonusXp: 0, extraDewdrops: 0, bonusLabel: '', matchedQuestId: null, completedSpotId: null };

  const previewTotalXp = analysis ? Math.min(500, analysis.baseXp + previewBonus.bonusXp) : 0;
  const previewTotalDrops = analysis
    ? Math.min(300, Math.max(10, Math.round(previewTotalXp * 0.5) + previewBonus.extraDewdrops))
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[460px] max-h-[92vh] tb-bg sm:rounded-3xl rounded-t-3xl border tb-border shadow-2xl flex flex-col overflow-hidden view-enter">
        {/* Header */}
        <div className="px-4 py-3.5 border-b tb-border flex items-center justify-between gap-2 tb-card">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tb-fg truncate">
              {missionContext
                ? `🗝️ ${missionContext.title}`
                : mode === 'project'
                ? '🎯 Tackle a Project'
                : mode === 'blitz'
                ? 'Before → After Blitz'
                : mode === 'after'
                ? 'Forgot the Before? Still Counts!'
                : 'Quick Brain-Dump'}
            </h2>
            <p className="text-xs tb-muted truncate">
              {missionContext
                ? 'Secret Side Mission · Extra Dewdrops for Bean!'
                : mode === 'project'
                ? 'Cooking, crafts, organizing & big endeavors — with Before → After!'
                : hasGeminiKey
                ? 'Live Gemini Vision photo credit enabled'
                : 'No checkboxes — show or tell Bean what you did'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full tint-muted flex items-center justify-center tb-fg hover:opacity-80 shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs (hidden if running a dedicated Secret Side Mission) */}
        {!missionContext && (
          <div className="px-4 pt-3 pb-2 grid grid-cols-4 gap-1.5">
            {([
              { id: 'blitz', label: 'Blitz' },
              { id: 'project', label: '🎯 Project' },
              { id: 'after', label: 'After-Only' },
              { id: 'quick', label: 'Brain Dump' }
            ] as const).map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  stopListening();
                  setVoiceNotice('');
                  setMode(m.id);
                  if (m.id === 'project') {
                    setRoomId('general');
                  } else if (m.id !== 'quick' && roomId === 'general') {
                    setRoomId('dining');
                  }
                  setStep(1);
                  setAnalysis(null);
                  resetWallTimer();
                  setErrorMsg('');
                }}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                  mode === m.id ? 'tb-primary-bg border-transparent' : 'tb-card tb-fg tb-border'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2 space-y-4">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Project Setup Card (Project Mode Step 1) */}
          {mode === 'project' && step === 1 && (
            <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="project-title" className="text-xs font-semibold block">
                  What project are you tackling?
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="project-title"
                    type="text"
                    maxLength={90}
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder="e.g., Making Ponche, baking, craft project..."
                    className="flex-1 rounded-xl tb-bg border tb-border px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
                  />
                  {voiceSupported && (
                    <button
                      type="button"
                      onClick={() => toggleListening(90, 'project')}
                      className={`p-2 rounded-xl border text-xs font-semibold shrink-0 transition-colors ${
                        isListening && listeningTarget === 'project'
                          ? 'bg-red-500 text-white border-red-500 animate-pulse'
                          : 'tb-bg tb-fg tb-border hover:border-[var(--tb-primary)]'
                      }`}
                      aria-label={isListening && listeningTarget === 'project' ? 'Stop voice dictation' : 'Speak project name'}
                      title="Speak project name"
                    >
                      {isListening && listeningTarget === 'project' ? (
                        <Square className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
                {isListening && listeningTarget === 'project' && interimTranscript && (
                  <p className="text-xs tb-muted italic">Listening: &ldquo;{interimTranscript}&rdquo;</p>
                )}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {PROJECT_STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => setProjectTitle(starter.replace(/^[^\w]+/, '').trim())}
                      className="px-2.5 py-1 rounded-lg tint-muted text-xs tb-fg hover:opacity-80"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t tb-border">
                <p className="text-xs font-semibold tb-muted">Room (optional — great if you tidy as you go!)</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRoomId('general')}
                    className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors ${
                      roomId === 'general' ? 'tb-primary-bg border-transparent' : 'tb-bg tb-fg tb-border'
                    }`}
                  >
                    ✨ Any Space
                  </button>
                  {ROOMS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRoomId(r.id)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors ${
                        roomId === r.id ? 'tb-primary-bg border-transparent' : 'tb-bg tb-fg tb-border'
                      }`}
                    >
                      {r.icon} {r.short}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Room Selector (for standard Blitz & After-Only before Step 3) */}
          {(mode === 'blitz' || mode === 'after') && !missionContext && step !== 3 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold tb-muted">Which space are you tackling?</p>
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  {hsRooms.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setRoomId(r.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        roomId === r.id ? 'tb-primary-bg border-transparent' : 'tb-card tb-fg tb-border'
                      }`}
                    >
                      {r.icon} {r.short}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sideRooms.map((r) => {
                    const qb = getQuietBonus(r, roomLastCleaned[r.id]);
                    return (
                      <button
                        key={r.id}
                        onClick={() => setRoomId(r.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                          roomId === r.id ? 'tb-primary-bg border-transparent' : 'tb-card tb-fg tb-border'
                        }`}
                      >
                        {r.icon} {r.short}
                        {qb > 0 ? ` · +${qb}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* BLITZ / PROJECT STEP 1: Before Photo */}
          {(mode === 'blitz' || mode === 'project') && step === 1 && (
            <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  Step 1 of 2 ·{' '}
                  {mode === 'project'
                    ? 'Starting Setup ("Before" Photo)'
                    : `Snap ${missionContext ? 'Close-Up Before' : '"Before"'} Photo`}
                </span>
                {mode === 'blitz' && quietBonus > 0 && !missionContext && (
                  <span className="text-xs font-semibold tb-warning-text">★ +{quietBonus} Quiet Bonus</span>
                )}
              </div>

              {beforeImg ? (
                <>
                  <div className="rounded-xl overflow-hidden border tb-border aspect-[16/10] tb-bg">
                    <img src={beforeImg} alt="Before preview" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setStep(2);
                        startWallTimer();
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl tb-primary-bg text-xs font-semibold"
                    >
                      {mode === 'project' ? 'Start Project Timer →' : 'Start Cleaning Timer →'}
                    </button>
                    <button
                      onClick={() => setBeforeImg('')}
                      className="py-2.5 px-3 rounded-xl tb-bg border tb-border text-xs font-medium"
                    >
                      Change
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="cursor-pointer py-5 px-3 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                      <Camera className="w-6 h-6 tb-primary-text" />
                      <span className="text-xs font-semibold">Take Photo</span>
                      <span className="text-[11px] tb-muted">Open camera</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => handleFileChange(e, 'before')}
                      />
                    </label>
                    <label className="cursor-pointer py-5 px-3 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                      <ImagePlus className="w-6 h-6 tb-primary-text" />
                      <span className="text-xs font-semibold">Camera Roll</span>
                      <span className="text-[11px] tb-muted">Pick existing</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFileChange(e, 'before')}
                      />
                    </label>
                  </div>
                  <p className="text-[11px] tb-muted text-center">
                    {mode === 'project'
                      ? 'Snap all your ingredients, supplies, or starting setup laid out!'
                      : missionContext
                      ? 'Open the cabinet or drawer for a quick close-up!'
                      : 'Compressed privately for your Wins Gallery'}
                  </p>
                  <button
                    onClick={() => {
                      setStep(2);
                      startWallTimer();
                    }}
                    className="w-full py-2 text-xs font-medium tb-muted hover:tb-fg"
                  >
                    Skip before photo &amp; start timer →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BLITZ / PROJECT STEP 2: Timer + After Photo + Bonus */}
          {(mode === 'blitz' || mode === 'project') && step === 2 && (
            <div className="space-y-3.5">
              <div className="tb-card border tb-border rounded-2xl p-4 space-y-2.5 text-center">
                <p className="text-xs font-semibold tb-muted">
                  {mode === 'project'
                    ? `🎯 Project: ${projectTitle.trim() || 'Big Endeavor'}${hasSelectedRoom ? ` (${room.short})` : ''}`
                    : missionContext
                    ? `🗝️ ${missionContext.title} (${room.short})`
                    : `Blitzing: ${room.icon} ${room.name}`}
                </p>
                <div className="text-3xl font-bold tabular-nums tracking-tight">
                  {manualMinutes !== null ? `${manualMinutes} min` : formatTimer(timerSec)}
                </div>
                <p className="text-xs tb-muted">
                  {manualMinutes !== null
                    ? 'Custom time set — Bean will credit this full duration!'
                    : 'Tracks real clock time even while your phone screen is locked.'}
                </p>
                <div className="flex justify-center items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setManualMinutes(null);
                      if (timerRunning) pauseWallTimer();
                      else startWallTimer();
                    }}
                    className="px-4 py-2 rounded-xl tb-bg border tb-border text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {timerRunning ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualMinutes(Math.max(5, liveEffectiveMinutes - 5))}
                    className="px-2.5 py-2 rounded-xl tb-bg border tb-border text-xs font-semibold"
                    title="Subtract 5 minutes"
                  >
                    −5m
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualMinutes(Math.min(240, liveEffectiveMinutes + 5))}
                    className="px-2.5 py-2 rounded-xl tb-bg border tb-border text-xs font-semibold"
                    title="Add 5 minutes"
                  >
                    +5m
                  </button>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {[15, 30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        pauseWallTimer();
                        setManualMinutes(m);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        manualMinutes === m ? 'tb-primary-bg border-transparent' : 'tb-bg tb-muted tb-border hover:tb-fg'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                  {manualMinutes !== null && (
                    <button
                      type="button"
                      onClick={() => setManualMinutes(null)}
                      className="px-2 py-1 rounded-lg text-xs tb-primary-text underline"
                    >
                      Use timer
                    </button>
                  )}
                </div>
              </div>

              {/* Pinned Before Photo Peek (when launched from a pinned photo!) */}
              {missionContext?.preloadedBefore && beforeImg && (
                <div className="tb-card border tb-border rounded-2xl p-3 flex items-center gap-3">
                  <img
                    src={beforeImg}
                    alt="Pinned before photo"
                    className="w-16 h-12 rounded-lg object-cover border tb-border shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tb-success-text">✓ Pinned Before photo loaded!</p>
                    <p className="text-xs tb-muted">Just snap your After photo when done for the swipe reveal.</p>
                  </div>
                </div>
              )}

              <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
                <span className="text-xs font-semibold block">
                  {mode === 'project'
                    ? 'Step 2 of 2 · Show Off Your Finished Project!'
                    : 'Step 2 of 2 · Ready for the “After” Reveal?'}
                </span>

                {afterImg ? (
                  <div className="space-y-1.5">
                    <div className="rounded-xl overflow-hidden border tb-border aspect-[16/10] tb-bg">
                      <img src={afterImg} alt="After preview" className="w-full h-full object-cover" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setAfterImg('')}
                      className="text-xs font-medium tb-muted hover:tb-fg underline"
                    >
                      Change photo
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="cursor-pointer py-4 px-3 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                        <Camera className="w-6 h-6 tb-success-text" />
                        <span className="text-xs font-semibold">Take Photo</span>
                        <span className="text-[11px] tb-muted">Open camera</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => handleFileChange(e, 'after')}
                        />
                      </label>
                      <label className="cursor-pointer py-4 px-3 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                        <ImagePlus className="w-6 h-6 tb-success-text" />
                        <span className="text-xs font-semibold">Camera Roll</span>
                        <span className="text-[11px] tb-muted">Pick existing</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileChange(e, 'after')}
                        />
                      </label>
                    </div>
                    <p className="text-[11px] tb-muted text-center">
                      {mode === 'project'
                        ? 'Unlocks the swipeable Before → After reveal of your creation!'
                        : 'Unlocks the swipeable Before / After card'}
                    </p>
                  </div>
                )}

                {/* Tidied As I Went Bonus (Project Mode!) */}
                {mode === 'project' && (
                  <div className="rounded-xl tb-bg border tb-border p-3 space-y-1">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 tb-success-text" />
                        Tidied as I went! (aesthetic finish)
                      </span>
                      <input
                        type="checkbox"
                        checked={tidiedAsWent}
                        onChange={(e) => setTidiedAsWent(e.target.checked)}
                        className="accent-[var(--tb-primary)] w-4 h-4"
                      />
                    </label>
                    <p className="text-xs tb-muted">
                      {tidiedAsWent ? (
                        <span className="tb-success-text font-medium">
                          +30 Bonus XP &amp; +25 💧 Extra Dewdrops!
                          {hasSelectedRoom ? ` Also refreshes ${room.short} today.` : ''}
                        </span>
                      ) : (
                        'Bonus +30 XP & +25 💧 for keeping your workspace tidy while you create!'
                      )}
                    </p>
                  </div>
                )}

                {/* Behind Closed Doors Bonus (for standard room blitzes) */}
                {mode === 'blitz' && !missionContext && (
                  <div className="rounded-xl tb-bg border tb-border p-3 space-y-2">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 tb-primary-text" />
                        Also tackled a hidden spot?
                      </span>
                      <input
                        type="checkbox"
                        checked={hiddenExtraOn}
                        onChange={(e) => setHiddenExtraOn(e.target.checked)}
                        className="accent-[var(--tb-primary)] w-4 h-4"
                      />
                    </label>
                    {hiddenExtraOn && (
                      <div className="space-y-2 pt-1">
                        <p className="text-xs tb-success-text font-medium">
                          +30 Bonus XP &amp; +25 💧 Extra Dewdrops (even if cabinet doors are closed!)
                        </p>
                        {roomPinnedSpots.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {roomPinnedSpots.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setHiddenExtraLabel(s.title);
                                  setHiddenExtraSpotId(s.id);
                                }}
                                className={`px-2 py-1 rounded-lg text-xs border ${
                                  hiddenExtraSpotId === s.id
                                    ? 'tb-primary-bg border-transparent'
                                    : 'tb-card tb-border tb-fg'
                                }`}
                              >
                                📌 {s.title}
                              </button>
                            ))}
                          </div>
                        )}
                        <input
                          type="text"
                          maxLength={80}
                          value={hiddenExtraLabel}
                          onChange={(e) => {
                            setHiddenExtraLabel(e.target.value);
                            setHiddenExtraSpotId(null);
                          }}
                          placeholder="e.g., Organized Tupperware cabinet, under sink..."
                          className="w-full rounded-lg tb-card border tb-border px-2.5 py-1.5 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={userNote}
                    onChange={(e) => setUserNote(e.target.value)}
                    maxLength={220}
                    placeholder={
                      mode === 'project'
                        ? 'Optional note (e.g., chopped fruit, simmered cinnamon & piloncillo)...'
                        : 'Optional note (or tap the mic to speak)...'
                    }
                    className="flex-1 rounded-xl tb-bg border tb-border px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
                  />
                  {voiceSupported && (
                    <button
                      type="button"
                      onClick={() => toggleListening(220, 'note')}
                      className={`p-2 rounded-xl border text-xs font-semibold shrink-0 transition-colors ${
                        isListening && listeningTarget === 'note'
                          ? 'bg-red-500 text-white border-red-500 animate-pulse'
                          : 'tb-bg tb-fg tb-border hover:border-[var(--tb-primary)]'
                      }`}
                      aria-label={isListening && listeningTarget === 'note' ? 'Stop voice dictation' : 'Speak note'}
                      title={isListening && listeningTarget === 'note' ? 'Stop listening' : 'Speak note'}
                    >
                      {isListening && listeningTarget === 'note' ? (
                        <Square className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                {isListening && listeningTarget === 'note' && interimTranscript && (
                  <p className="text-xs tb-muted italic">Listening: &ldquo;{interimTranscript}&rdquo;</p>
                )}

                <button
                  onClick={runAnalysis}
                  disabled={
                    analyzing ||
                    (mode === 'blitz' && !afterImg && !userNote.trim() && !interimTranscript.trim()) ||
                    (mode === 'project' && !afterImg && !userNote.trim() && !projectTitle.trim() && !interimTranscript.trim())
                  }
                  className="w-full py-2.5 px-4 rounded-xl tb-primary-bg text-xs font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  {analyzing ? 'Bean is checking your win...' : 'Calculate My Credit'}
                </button>
              </div>

              {/* Spot a messy cabinet mid-blitz? Drop a pin without losing your timer! */}
              {mode === 'blitz' && (
                <button
                  type="button"
                  onClick={() => onRequestPinSpot(roomId)}
                  className="w-full py-2.5 px-3 rounded-xl tb-card border border-dashed tb-border text-xs font-semibold tb-muted hover:tb-fg hover:border-[var(--tb-primary)] flex items-center justify-center gap-1.5"
                >
                  <Pin className="w-3.5 h-3.5 tb-primary-text" />
                  <span>Spotted a messy cabinet or drawer? Pin it for later</span>
                </button>
              )}
            </div>
          )}

          {/* AFTER-ONLY MODE */}
          {mode === 'after' && step !== 3 && (
            <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <p className="text-xs font-semibold">Show off the finished space (no Before photo needed!)</p>
              {afterImg ? (
                <div className="space-y-1.5">
                  <div className="rounded-xl overflow-hidden border tb-border aspect-[16/10] tb-bg">
                    <img src={afterImg} alt="After preview" className="w-full h-full object-cover" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAfterImg('')}
                    className="text-xs font-medium tb-muted hover:tb-fg underline"
                  >
                    Change photo
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <label className="cursor-pointer py-5 px-3 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center gap-1.5 text-center">
                    <Camera className="w-6 h-6 tb-success-text" />
                    <span className="text-xs font-semibold">Take Photo</span>
                    <span className="text-[11px] tb-muted">Open camera</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, 'after')}
                    />
                  </label>
                  <label className="cursor-pointer py-5 px-3 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center gap-1.5 text-center">
                    <ImagePlus className="w-6 h-6 tb-success-text" />
                    <span className="text-xs font-semibold">Camera Roll</span>
                    <span className="text-[11px] tb-muted">Pick existing</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, 'after')}
                    />
                  </label>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-xs font-semibold tb-muted">How hard did you work?</p>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'quick', label: 'Quick 5m' },
                    { id: 'solid', label: 'Solid 15m' },
                    { id: 'deep', label: 'Deep 30m+' }
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setAfterEffort(opt.id)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold ${
                        afterEffort === opt.id ? 'tb-primary-bg border-transparent' : 'tb-bg tb-fg tb-border'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  maxLength={220}
                  placeholder="Optional note (or tap the mic to speak)..."
                  className="flex-1 rounded-xl tb-bg border tb-border px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
                />
                {voiceSupported && (
                  <button
                    type="button"
                    onClick={() => toggleListening(220)}
                    className={`p-2 rounded-xl border text-xs font-semibold shrink-0 transition-colors ${
                      isListening
                        ? 'bg-red-500 text-white border-red-500 animate-pulse'
                        : 'tb-bg tb-fg tb-border hover:border-[var(--tb-primary)]'
                    }`}
                    aria-label={isListening ? 'Stop voice dictation' : 'Speak note'}
                    title={isListening ? 'Stop listening' : 'Speak note'}
                  >
                    {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {isListening && interimTranscript && (
                <p className="text-xs tb-muted italic">Listening: &ldquo;{interimTranscript}&rdquo;</p>
              )}

              <button
                onClick={runAnalysis}
                disabled={analyzing}
                className="w-full py-2.5 px-4 rounded-xl tb-primary-bg text-xs font-semibold disabled:opacity-50"
              >
                {analyzing ? 'Calculating credit...' : `Get Credit for ${room.short} ✨`}
              </button>
            </div>
          )}

          {/* QUICK BRAIN-DUMP MODE */}
          {mode === 'quick' && step !== 3 && (
            <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="quick-dump" className="text-xs font-semibold block">
                  Speak or type what you just did
                </label>
                {userNote && (
                  <button
                    type="button"
                    onClick={() => {
                      stopListening();
                      setUserNote('');
                      latestSpokenRef.current = '';
                    }}
                    className="text-xs tb-muted hover:tb-fg underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              {voiceSupported ? (
                <button
                  type="button"
                  onClick={() => toggleListening(1000)}
                  className={`w-full py-3 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    isListening
                      ? 'bg-red-500/15 border-red-500 text-red-600 dark:text-red-400'
                      : 'tb-bg tb-fg tb-border hover:border-[var(--tb-primary)]'
                  }`}
                >
                  {isListening ? (
                    <>
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Listening… Tap to Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 tb-primary-text" />
                      <span>{userNote.trim() ? 'Tap to Keep Speaking (Adds More)' : 'Tap to Speak Your Brain Dump'}</span>
                    </>
                  )}
                </button>
              ) : (
                <p className="text-xs tb-muted">
                  Tip: Tap the box below and use your phone keyboard&apos;s microphone to dictate!
                </p>
              )}

              {voiceNotice && (
                <p className="text-xs tb-warning-text px-2.5 py-1.5 rounded-lg tint-warning">
                  {voiceNotice}
                </p>
              )}

              {isListening && (
                <div className="px-3 py-2 rounded-xl tint-primary text-xs tb-primary-text">
                  {interimTranscript
                    ? `Hearing: "${interimTranscript}"`
                    : 'Speak naturally — e.g. "I wiped the counters, scrubbed the stove, and emptied the dishwasher..."'}
                </div>
              )}

              <textarea
                id="quick-dump"
                rows={4}
                maxLength={1000}
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="Just talk or type freely — e.g., Scrubbed the stove, emptied dishwasher, wiped all the counters, took out trash..."
                className="w-full rounded-xl tb-bg border tb-border p-3 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Cleared dining mail, ran dishwasher, took vitamins',
                  'Switched laundry, wiped bathroom mirror, cleared office desk'
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      stopListening();
                      setUserNote(sample);
                    }}
                    className="px-2.5 py-1 rounded-lg tint-muted text-xs tb-fg hover:opacity-80 text-left"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              <button
                onClick={runAnalysis}
                disabled={analyzing || (!userNote.trim() && !interimTranscript.trim())}
                className="w-full py-2.5 px-4 rounded-xl tb-primary-bg text-xs font-semibold disabled:opacity-50"
              >
                {analyzing ? 'Breaking down your wins...' : 'Calculate My Credit ✨'}
              </button>
            </div>
          )}

          {/* STEP 3: CREDIT REVIEW & SAVE */}
          {step === 3 && analysis && (
            <div className="space-y-3.5 view-enter">
              {(mode === 'blitz' || mode === 'project') && beforeImg && afterImg && (
                <div className="rounded-2xl overflow-hidden border tb-border">
                  <BeforeAfterSlider
                    beforeSrc={beforeImg}
                    afterSrc={afterImg}
                    altLabel={mode === 'project' ? projectTitle.trim() || 'Project' : room.name}
                  />
                </div>
              )}

              {analysis.aiWarning && (
                <div className="p-2.5 rounded-xl tint-warning tb-warning-text text-xs">
                  {analysis.aiWarning}
                </div>
              )}

              <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold tb-success-text">
                      {analysis.aiMode === 'gemini' ? '✨ Gemini Vision Credit Ready!' : '✨ Effort Credit Ready!'}
                    </p>
                    <p className="text-xs tb-muted">{analysis.summaryNote}</p>
                  </div>
                  <span className="px-3 py-1 rounded-full tint-success tb-success-text text-sm font-bold tabular-nums shrink-0">
                    +{previewTotalXp} XP
                  </span>
                </div>

                <ul className="space-y-1.5">
                  {analysis.detectedTasks.map((t, i) => (
                    <li key={i} className="text-xs flex items-start gap-2">
                      <span className="tb-success-text font-bold">✓</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>

                {previewBonus.bonusLabel && (
                  <div className="p-2.5 rounded-xl tint-primary tb-primary-text text-xs font-semibold flex items-center gap-2">
                    <span>★</span>
                    <span>
                      {mode === 'project' ? previewBonus.bonusLabel : `Auto-claimed Bonus: ${previewBonus.bonusLabel}`}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t tb-border flex flex-wrap items-center gap-1.5 text-xs tb-muted">
                  <span>{mode === 'project' ? 'Project tags:' : 'Trends logged:'}</span>
                  {analysis.clutterTags.map((tag) => (
                    <span key={tag} className="px-2 py-0.5 rounded-md tint-muted">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full py-3 px-4 rounded-xl tb-primary-bg text-xs font-semibold shadow-sm disabled:opacity-50"
              >
                {saving
                  ? 'Saving to your Wins Gallery...'
                  : `Claim +${previewTotalXp} XP & +${previewTotalDrops} 💧`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
