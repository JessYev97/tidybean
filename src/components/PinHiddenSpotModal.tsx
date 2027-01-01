import React, { useEffect, useState } from 'react';
import { Camera, ImagePlus, Pin, X } from 'lucide-react';
import { ROOMS } from '../data/homeConfig';
import { compressImageFile } from '../utils/imageCompress';

interface PinHiddenSpotModalProps {
  isOpen: boolean;
  defaultRoomId?: string;
  onClose: () => void;
  onSavePin: (data: {
    roomId: string;
    title: string;
    note: string;
    photoImage: string;
  }) => Promise<void>;
}

const QUICK_SUGGESTIONS: Record<string, string[]> = {
  kitchen: ['Tupperware cabinet', 'Under the sink', 'Junk drawer', 'Spice shelf', 'Fridge door'],
  living: ['TV console drawer', 'Under couch cushions', 'Entryway basket'],
  dining: ['Mail & paper corner', 'Sideboard drawer'],
  office: ['Top desk drawer', 'Cable tangle', 'Paperwork bin'],
  bedroom: ['Nightstand drawer', 'Closet shelf', 'Under the bed'],
  spare: ['Closet corner', 'One storage bin'],
  bathroom: ['Under-sink cabinet', 'Medicine cabinet', 'Linen shelf'],
  laundry: ['Detergent shelf', 'Lonely sock bin']
};

export const PinHiddenSpotModal: React.FC<PinHiddenSpotModalProps> = ({
  isOpen,
  defaultRoomId = 'kitchen',
  onClose,
  onSavePin
}) => {
  const [roomId, setRoomId] = useState(defaultRoomId);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [photoImage, setPhotoImage] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRoomId(defaultRoomId && defaultRoomId !== 'general' ? defaultRoomId : 'kitchen');
      setTitle('');
      setNote('');
      setPhotoImage('');
      setSaving(false);
      setErrorMsg('');
    }
  }, [isOpen, defaultRoomId]);

  if (!isOpen) return null;

  const suggestions = QUICK_SUGGESTIONS[roomId] || QUICK_SUGGESTIONS.kitchen;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageFile(file, 640, 0.68);
      setPhotoImage(compressed);
    } catch {
      setErrorMsg('Could not read that photo. Please try another.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Give this hidden spot a quick name (e.g., "Tupperware cabinet").');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await onSavePin({
        roomId,
        title: cleanTitle.slice(0, 120),
        note: note.trim().slice(0, 300),
        photoImage
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save pin.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[460px] max-h-[90vh] tb-bg sm:rounded-3xl rounded-t-3xl border tb-border shadow-2xl overflow-hidden view-enter flex flex-col">
        <div className="px-4 py-3.5 border-b tb-border flex items-center justify-between tb-card">
          <div className="flex items-center gap-2">
            <Pin className="w-4 h-4 tb-primary-text" />
            <div>
              <h2 className="text-sm font-semibold">Pin a Hidden Spot for Later</h2>
              <p className="text-xs tb-muted">Get it out of your head — Bean will shuffle it in later!</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full tint-muted flex items-center justify-center tb-fg"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 space-y-4">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Room Picker */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tb-muted">Which room is it hiding in?</p>
            <div className="flex flex-wrap gap-1.5">
              {ROOMS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRoomId(r.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    roomId === r.id ? 'tb-primary-bg border-transparent' : 'tb-card tb-fg tb-border'
                  }`}
                >
                  {r.icon} {r.short}
                </button>
              ))}
            </div>
          </div>

          {/* Spot Name */}
          <div className="space-y-2">
            <label htmlFor="pin-spot-title" className="text-xs font-semibold block">
              What&apos;s the hidden spot?
            </label>
            <input
              id="pin-spot-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Tupperware cabinet, under sink, junk drawer..."
              className="w-full rounded-xl tb-card border tb-border px-3 py-2.5 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTitle(s)}
                  className="px-2.5 py-1 rounded-lg tint-muted text-xs tb-fg hover:opacity-80"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Quick Snapshot (pre-loads Before photo later!) */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold">Quick peek photo (optional)</p>
            <p className="text-xs tb-muted">
              Snap or upload one now so Bean reminds you visually — and pre-loads it as your Before photo later!
            </p>
            {photoImage ? (
              <div className="space-y-2">
                <div className="rounded-xl overflow-hidden border tb-border aspect-[16/10] tb-bg">
                  <img src={photoImage} alt="Pinned hidden spot" className="w-full h-full object-cover" />
                </div>
                <button
                  type="button"
                  onClick={() => setPhotoImage('')}
                  className="text-xs font-medium tb-muted hover:tb-fg underline"
                >
                  Change photo
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <label className="cursor-pointer py-3.5 px-3 rounded-xl tb-card border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                  <Camera className="w-5 h-5 tb-primary-text" />
                  <span className="text-xs font-semibold">Take Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={handlePhoto}
                  />
                </label>
                <label className="cursor-pointer py-3.5 px-3 rounded-xl tb-card border border-dashed tb-border hover:border-[var(--tb-primary)] flex flex-col items-center justify-center gap-1.5 text-center">
                  <ImagePlus className="w-5 h-5 tb-primary-text" />
                  <span className="text-xs font-semibold">Camera Roll</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhoto}
                  />
                </label>
              </div>
            )}
          </div>

          {/* Optional Note */}
          <input
            type="text"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional tiny reminder (e.g., toss cracked lids)..."
            className="w-full rounded-xl tb-card border tb-border px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
          />

          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="w-full py-3 px-4 rounded-xl tb-primary-bg text-xs font-semibold disabled:opacity-50"
          >
            {saving ? 'Pinning...' : 'Pin for a Future Side Mission 📌'}
          </button>
        </form>
      </div>
    </div>
  );
};
