import React, { useEffect, useState } from 'react';
import { Camera, Pause, Play, Sparkles, X } from 'lucide-react';
import { getQuietBonus, getRoomById, ROOMS } from '../data/homeConfig';
import { compressImageFile } from '../utils/imageCompress';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import type { AiBlitzAnalysis, QuestRecord } from '../types';

export type LogMode = 'blitz' | 'after' | 'quick';

interface BlitzModalProps {
  isOpen: boolean;
  initialMode: LogMode;
  initialRoomId: string;
  roomLastCleaned: Record<string, string>;
  openQuests: QuestRecord[];
  hasGeminiKey: boolean;
  onClose: () => void;
  onAnalyze: (payload: {
    mode: LogMode;
    roomId: string;
    durationMin: number;
    beforeImage: string;
    afterImage: string;
    userNote: string;
  }) => Promise<AiBlitzAnalysis | null>;
  onSaveWin: (data: {
    mode: LogMode;
    roomId: string;
    durationMin: number;
    xpEarned: number;
    dewdropsEarned: number;
    bonusLabel: string;
    matchedQuestId: string | null;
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
  roomLastCleaned,
  openQuests,
  hasGeminiKey,
  onClose,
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
  const [afterEffort, setAfterEffort] = useState<'quick' | 'solid' | 'deep'>('solid');
  const [userNote, setUserNote] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [analysis, setAnalysis] = useState<AiBlitzAnalysis | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setRoomId(initialRoomId || 'dining');
      setStep(1);
      setBeforeImg('');
      setAfterImg('');
      setTimerSec(0);
      setTimerRunning(false);
      setAfterEffort('solid');
      setUserNote('');
      setAnalyzing(false);
      setSaving(false);
      setErrorMsg('');
      setAnalysis(null);
    }
  }, [isOpen, initialMode, initialRoomId]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  if (!isOpen) return null;

  const room = getRoomById(roomId);
  const quietBonus = getQuietBonus(room, roomLastCleaned[room.id]);
  const hsRooms = ROOMS.filter((r) => r.group === 'horseshoe');
  const sideRooms = ROOMS.filter((r) => r.group === 'side');

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, which: 'before' | 'after') => {
    const file = e.target.files?.[0];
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
    const targetRoom = getRoomById(targetRoomId);
    const matchingQuest = openQuests.find((q) => !q.done && q.roomId === targetRoomId);
    const qb = getQuietBonus(targetRoom, roomLastCleaned[targetRoomId]);
    if (matchingQuest) {
      return {
        bonusXp: matchingQuest.xp,
        bonusLabel: `${matchingQuest.title} (+${matchingQuest.xp})`,
        matchedQuestId: matchingQuest.id
      };
    }
    if (qb > 0) {
      return {
        bonusXp: qb,
        bonusLabel: `Quiet Bonus (+${qb})`,
        matchedQuestId: null
      };
    }
    return { bonusXp: 0, bonusLabel: '', matchedQuestId: null };
  };

  const runAnalysis = async () => {
    setErrorMsg('');
    setTimerRunning(false);
    setAnalyzing(true);
    try {
      const durationMin =
        mode === 'after'
          ? afterEffort === 'quick'
            ? 5
            : afterEffort === 'deep'
            ? 30
            : 15
          : Math.max(5, Math.round(timerSec / 60) || 15);

      const res = await onAnalyze({
        mode,
        roomId: mode === 'quick' ? 'general' : roomId,
        durationMin,
        beforeImage: mode === 'blitz' ? beforeImg : '',
        afterImage: mode !== 'quick' ? afterImg : '',
        userNote
      });
      if (!res) {
        setAnalyzing(false);
        return;
      }
      setAnalysis(res);
      setStep(3);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong analyzing this session.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async () => {
    if (!analysis) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const effectiveRoomId =
        mode === 'quick'
          ? analysis.touchedRooms[0] || 'general'
          : roomId;

      const { bonusXp, bonusLabel, matchedQuestId } =
        effectiveRoomId !== 'general'
          ? computeBonus(effectiveRoomId)
          : { bonusXp: 0, bonusLabel: '', matchedQuestId: null };

      const durationMin =
        mode === 'after'
          ? afterEffort === 'quick'
            ? 5
            : afterEffort === 'deep'
            ? 30
            : 15
          : mode === 'quick'
          ? 10
          : Math.max(5, Math.round(timerSec / 60) || 15);

      const totalXp = Math.min(500, analysis.baseXp + bonusXp);
      const dewdropsEarned = Math.max(10, Math.round(totalXp * 0.5));

      await onSaveWin({
        mode,
        roomId: effectiveRoomId,
        durationMin,
        xpEarned: totalXp,
        dewdropsEarned,
        bonusLabel,
        matchedQuestId,
        beforeImage: mode === 'blitz' ? beforeImg : '',
        afterImage: mode !== 'quick' ? afterImg : '',
        detectedTasks: analysis.detectedTasks,
        clutterTags: analysis.clutterTags,
        touchedRooms:
          analysis.touchedRooms.length > 0
            ? analysis.touchedRooms
            : effectiveRoomId !== 'general'
            ? [effectiveRoomId]
            : [],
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
    : { bonusXp: 0, bonusLabel: '', matchedQuestId: null };

  const previewTotalXp = analysis ? Math.min(500, analysis.baseXp + previewBonus.bonusXp) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[460px] max-h-[92vh] tb-bg sm:rounded-3xl rounded-t-3xl border tb-border shadow-2xl flex flex-col overflow-hidden view-enter">
        {/* Header */}
        <div className="px-4 py-3.5 border-b tb-border flex items-center justify-between gap-2 tb-card">
          <div>
            <h2 className="text-sm font-semibold tb-fg">
              {mode === 'blitz'
                ? 'Before → After Blitz'
                : mode === 'after'
                ? 'Forgot the Before? Still Counts!'
                : 'Quick Brain-Dump'}
            </h2>
            <p className="text-xs tb-muted">
              {hasGeminiKey
                ? 'Live Gemini Vision photo credit enabled'
                : 'No checkboxes — show or tell Bean what you did'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full tint-muted flex items-center justify-center tb-fg hover:opacity-80"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-4 pt-3 pb-2 flex gap-1.5">
          {([
            { id: 'blitz', label: 'Before → After' },
            { id: 'after', label: 'After-Only' },
            { id: 'quick', label: 'Brain Dump' }
          ] as const).map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setMode(m.id);
                setStep(1);
                setAnalysis(null);
                setTimerRunning(false);
                setErrorMsg('');
              }}
              className={`flex-1 py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                mode === m.id
                  ? 'tb-primary-bg border-transparent'
                  : 'tb-card tb-fg tb-border'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2 space-y-4">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Room Selector (for Blitz & After-Only before Step 3) */}
          {mode !== 'quick' && step !== 3 && (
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

          {/* BLITZ STEP 1: Before Photo */}
          {mode === 'blitz' && step === 1 && (
            <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Step 1 of 2 · Snap &ldquo;Before&rdquo; Photo</span>
                {quietBonus > 0 && (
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
                        setTimerRunning(true);
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl tb-primary-bg text-xs font-semibold"
                    >
                      Start Cleaning Timer →
                    </button>
                    <button
                      onClick={() => setBeforeImg('')}
                      className="py-2.5 px-3 rounded-xl tb-bg border tb-border text-xs font-medium"
                    >
                      Retake
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5">
                  <label className="cursor-pointer py-6 px-4 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                    <Camera className="w-6 h-6 tb-primary-text" />
                    <span className="text-xs font-semibold">Take or Choose Before Photo</span>
                    <span className="text-xs tb-muted">Compressed privately for your Wins Gallery</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, 'before')}
                    />
                  </label>
                  <button
                    onClick={() => {
                      setStep(2);
                      setTimerRunning(true);
                    }}
                    className="w-full py-2 text-xs font-medium tb-muted hover:tb-fg"
                  >
                    Skip before photo &amp; start timer →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BLITZ STEP 2: Timer + After Photo */}
          {mode === 'blitz' && step === 2 && (
            <div className="space-y-3.5">
              <div className="tb-card border tb-border rounded-2xl p-4 space-y-2.5 text-center">
                <p className="text-xs font-semibold tb-muted">
                  Blitzing: {room.icon} {room.name}
                </p>
                <div className="text-3xl font-bold tabular-nums tracking-tight">{formatTimer(timerSec)}</div>
                <p className="text-xs tb-muted">Clean however feels best — counts up with zero stress.</p>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    onClick={() => setTimerRunning((r) => !r)}
                    className="px-4 py-2 rounded-xl tb-bg border tb-border text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {timerRunning ? 'Pause' : 'Resume'}
                  </button>
                </div>
              </div>

              <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
                <span className="text-xs font-semibold block">Step 2 of 2 · Ready for the &ldquo;After&rdquo; Reveal?</span>

                {afterImg ? (
                  <div className="rounded-xl overflow-hidden border tb-border aspect-[16/10] tb-bg">
                    <img src={afterImg} alt="After preview" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <label className="cursor-pointer py-5 px-4 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                    <Camera className="w-6 h-6 tb-success-text" />
                    <span className="text-xs font-semibold">Take or Choose After Photo</span>
                    <span className="text-xs tb-muted">Unlocks the swipeable Before / After card</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, 'after')}
                    />
                  </label>
                )}

                <input
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  maxLength={220}
                  placeholder="Optional note (e.g., cleared mail, loaded dishwasher)..."
                  className="w-full rounded-xl tb-bg border tb-border px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
                />

                <button
                  onClick={runAnalysis}
                  disabled={analyzing || (!afterImg && !userNote.trim())}
                  className="w-full py-2.5 px-4 rounded-xl tb-primary-bg text-xs font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  {analyzing ? 'Bean is checking your win...' : 'Calculate My Credit'}
                </button>
              </div>
            </div>
          )}

          {/* AFTER-ONLY MODE */}
          {mode === 'after' && step !== 3 && (
            <div className="tb-card border tb-border rounded-2xl p-4 space-y-3">
              <p className="text-xs font-semibold">Show off the finished space (no Before photo needed!)</p>
              {afterImg ? (
                <div className="rounded-xl overflow-hidden border tb-border aspect-[16/10] tb-bg">
                  <img src={afterImg} alt="After preview" className="w-full h-full object-cover" />
                </div>
              ) : (
                <label className="cursor-pointer py-6 px-4 rounded-xl tb-bg border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center gap-1.5 text-center">
                  <Camera className="w-6 h-6 tb-success-text" />
                  <span className="text-xs font-semibold">Take or Upload After Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, 'after')}
                  />
                </label>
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

              <input
                type="text"
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                maxLength={220}
                placeholder="Optional note about what you tackled..."
                className="w-full rounded-xl tb-bg border tb-border px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
              />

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
              <label htmlFor="quick-dump" className="text-xs font-semibold block">
                Tell Bean what you just did (great for invisible habits!)
              </label>
              <textarea
                id="quick-dump"
                rows={4}
                maxLength={400}
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="e.g., Emptied dishwasher, cleared dining corner mail, folded towels, took vitamins..."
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
                    onClick={() => setUserNote(sample)}
                    className="px-2.5 py-1 rounded-lg tint-muted text-xs tb-fg hover:opacity-80 text-left"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              <button
                onClick={runAnalysis}
                disabled={analyzing || !userNote.trim()}
                className="w-full py-2.5 px-4 rounded-xl tb-primary-bg text-xs font-semibold disabled:opacity-50"
              >
                {analyzing ? 'Breaking down your wins...' : 'Calculate My Credit ✨'}
              </button>
            </div>
          )}

          {/* STEP 3: CREDIT REVIEW & SAVE */}
          {step === 3 && analysis && (
            <div className="space-y-3.5 view-enter">
              {mode === 'blitz' && beforeImg && afterImg && (
                <div className="rounded-2xl overflow-hidden border tb-border">
                  <BeforeAfterSlider beforeSrc={beforeImg} afterSrc={afterImg} altLabel={room.name} />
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
                    <span>Auto-claimed Bonus: {previewBonus.bonusLabel}</span>
                  </div>
                )}

                <div className="pt-2 border-t tb-border flex flex-wrap items-center gap-1.5 text-xs tb-muted">
                  <span>Trends logged:</span>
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
                  : `Claim +${previewTotalXp} XP & +${Math.max(10, Math.round(previewTotalXp * 0.5))} 💧`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
