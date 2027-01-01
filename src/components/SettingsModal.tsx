import React, { useState } from 'react';
import { KeyRound, LogOut, Palette, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { THEMES } from '../data/homeConfig';

interface SettingsModalProps {
  isOpen: boolean;
  themeId: string;
  userEmail: string | null;
  geminiKey: string;
  soundEnabled: boolean;
  onClose: () => void;
  onSelectTheme: (themeId: string) => void;
  onToggleSound: (enabled: boolean) => void;
  onTestCelebration: () => void;
  onSaveGeminiKey: (key: string) => void;
  onResetRooms: (mode: 'clear' | 'fresh-today') => Promise<void>;
  onSignOut: () => void;
  onSignIn: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  themeId,
  userEmail,
  geminiKey,
  soundEnabled,
  onClose,
  onSelectTheme,
  onToggleSound,
  onTestCelebration,
  onSaveGeminiKey,
  onResetRooms,
  onSignOut,
  onSignIn
}) => {
  const [keyInput, setKeyInput] = useState(geminiKey);
  const [savedFlag, setSavedFlag] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  if (!isOpen) return null;

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiKey(keyInput.trim());
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2200);
  };

  const handleReset = async (mode: 'clear' | 'fresh-today') => {
    setResetBusy(true);
    try {
      await onResetRooms(mode);
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[460px] max-h-[90vh] tb-bg sm:rounded-3xl rounded-t-3xl border tb-border shadow-2xl overflow-hidden view-enter flex flex-col">
        <div className="px-4 py-3.5 border-b tb-border flex items-center justify-between tb-card">
          <div>
            <h2 className="text-sm font-semibold">TidyBean Settings</h2>
            <p className="text-xs tb-muted">Themes, celebration sounds, baseline &amp; account</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full tint-muted flex items-center justify-center tb-fg"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-5">
          {/* Theme Picker */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Palette className="w-4 h-4 tb-primary-text" />
              <span>Color Palette</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onSelectTheme(t.id)}
                  className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                    themeId === t.id ? 'border-[var(--tb-primary)] tint-primary' : 'tb-card tb-border'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full border border-black/10 shrink-0"
                    style={{ background: `linear-gradient(135deg, ${t.bgPreview} 45%, ${t.swatch} 45%)` }}
                  />
                  <span className="text-xs font-semibold">{t.name}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Celebration Fanfare & Fireworks */}
          <section className="tb-card border tb-border rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 tb-primary-text" />
                ) : (
                  <VolumeX className="w-4 h-4 tb-muted" />
                )}
                <span>Celebration Fanfare &amp; Fireworks</span>
              </div>
              <button
                type="button"
                onClick={() => onToggleSound(!soundEnabled)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  soundEnabled ? 'tint-success tb-success-text' : 'tint-muted tb-muted'
                }`}
              >
                {soundEnabled ? 'Sound On' : 'Muted'}
              </button>
            </div>
            <p className="text-xs tb-muted leading-relaxed">
              Plays a cozy level-up chime with fireworks &amp; confetti whenever you claim a win or evolve Bean.
            </p>
            <button
              type="button"
              onClick={onTestCelebration}
              className="w-full py-2 px-3 rounded-xl tint-primary tb-primary-text text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Test Fireworks &amp; Fanfare 🎆</span>
            </button>
          </section>

          {/* Home Room Baseline */}
          <section className="tb-card border tb-border rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <RotateCcw className="w-4 h-4 tb-primary-text" />
              <span>Home Room Baseline</span>
            </div>
            <p className="text-xs tb-muted leading-relaxed">
              Reset your room counters anytime without losing XP, Dewdrops, Bean decor, or your Wins Gallery.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => handleReset('clear')}
                className="py-2 px-3 rounded-xl tb-bg border tb-border text-xs font-semibold hover:border-[var(--tb-primary)] disabled:opacity-50"
              >
                Start Fresh (Clear)
              </button>
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => handleReset('fresh-today')}
                className="py-2 px-3 rounded-xl tint-success tb-success-text text-xs font-semibold disabled:opacity-50"
              >
                Mark All Fresh Today
              </button>
            </div>
          </section>

          {/* Optional Gemini Vision Key */}
          <section className="tb-card border tb-border rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <KeyRound className="w-4 h-4 tb-primary-text" />
              <span>Live Gemini Photo Vision (Optional)</span>
            </div>
            <p className="text-xs tb-muted leading-relaxed">
              Add a free Gemini API key from{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="tb-primary-text underline font-medium"
              >
                Google AI Studio
              </a>{' '}
              to let Bean inspect every detail in your Before &amp; After photos. Saved only on this device.
            </p>
            <form onSubmit={handleSaveKey} className="space-y-2">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Paste AIza... key (or leave blank for built-in mode)"
                className="w-full rounded-xl tb-bg border tb-border px-3 py-2 text-xs tb-fg focus:outline-none focus:border-[var(--tb-primary)]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl tb-primary-bg text-xs font-semibold"
                >
                  {savedFlag ? 'Saved ✓' : 'Save Key'}
                </button>
                {geminiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setKeyInput('');
                      onSaveGeminiKey('');
                    }}
                    className="px-3 py-2 rounded-xl tb-bg border tb-border text-xs font-medium tb-muted"
                  >
                    Clear
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* Account */}
          <section className="tb-card border tb-border rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold">Account Sync</p>
              <p className="text-xs tb-muted truncate">
                {userEmail ? `Signed in as ${userEmail}` : 'Sign in with Google to save your Wins & Bean'}
              </p>
            </div>
            {userEmail ? (
              <button
                onClick={onSignOut}
                className="px-3 py-2 rounded-xl tb-bg border tb-border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            ) : (
              <button
                onClick={onSignIn}
                className="px-3 py-2 rounded-xl tb-primary-bg text-xs font-semibold shrink-0"
              >
                Sign in with Google
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
