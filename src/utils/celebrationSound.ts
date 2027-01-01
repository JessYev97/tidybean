// Synthesized cozy RPG achievement fanfare & firework crackle sounds (Web Audio API)
// Zero external audio files needed — instant playback on mobile & desktop!

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay errors until user gesture
    });
  }
  return sharedAudioCtx;
}

/** Call synchronously inside click handlers so mobile browsers unlock AudioContext before async calls */
export function unlockCelebrationAudio(): void {
  getAudioContext();
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
  addBellHarmonic = true
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.65, now + duration * 0.55);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);

  if (addBellHarmonic) {
    const shimmer = ctx.createOscillator();
    const sGain = ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 2, now);
    sGain.gain.setValueAtTime(0.0001, now);
    sGain.gain.exponentialRampToValueAtTime(gainPeak * 0.28, now + 0.015);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.85);
    shimmer.connect(sGain);
    sGain.connect(ctx.destination);
    shimmer.start(now);
    shimmer.stop(now + duration + 0.02);
  }
}

function playFireworkPop(ctx: AudioContext, startOffset: number, intensity = 1) {
  const now = ctx.currentTime + startOffset;
  // Soft celebratory burst (bandpass-filtered noise + crisp high sparkle ping)
  const bufferSize = Math.floor(ctx.sampleRate * 0.14);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    const env = Math.pow(1 - i / bufferSize, 2.4);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, now);
  filter.frequency.exponentialRampToValueAtTime(3200, now + 0.12);
  filter.Q.setValueAtTime(1.6, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.09 * intensity, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.15);

  // Tiny high sparkle twinkle accompanying the firework burst
  playTone(ctx, 2093 + Math.random() * 520, startOffset + 0.02, 0.18, 0.045 * intensity, 'sine', false);
}

/** Triumphant RuneScape-inspired level-up / task complete fanfare + firework pops */
export function playWinFanfare(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Classic upbeat RPG fanfare: G4 -> C5 -> E5 -> G5 -> E5 -> C6!
  playTone(ctx, 392.0, 0.0, 0.11, 0.14, 'triangle');
  playTone(ctx, 523.25, 0.09, 0.11, 0.15, 'triangle');
  playTone(ctx, 659.25, 0.18, 0.11, 0.16, 'triangle');
  playTone(ctx, 783.99, 0.27, 0.16, 0.18, 'triangle');
  playTone(ctx, 659.25, 0.41, 0.11, 0.14, 'triangle');

  // Grand sparkling resolution chord (C5 + E5 + G5 + C6)
  playTone(ctx, 523.25, 0.51, 0.78, 0.11, 'triangle', false);
  playTone(ctx, 659.25, 0.51, 0.78, 0.11, 'triangle', false);
  playTone(ctx, 783.99, 0.51, 0.82, 0.12, 'triangle', false);
  playTone(ctx, 1046.5, 0.51, 0.92, 0.18, 'triangle', true);

  // Playful firework pops & twinkles
  playFireworkPop(ctx, 0.34, 0.85);
  playFireworkPop(ctx, 0.58, 1.0);
  playFireworkPop(ctx, 0.82, 0.75);
}

/** Grand multi-bar RPG evolution fanfare for major Bean milestones */
export function playEvolutionFanfare(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [
    { f: 523.25, t: 0.0, d: 0.12 },
    { f: 587.33, t: 0.1, d: 0.12 },
    { f: 659.25, t: 0.2, d: 0.12 },
    { f: 783.99, t: 0.3, d: 0.18 },
    { f: 880.0, t: 0.46, d: 0.15 },
    { f: 783.99, t: 0.6, d: 0.14 },
    { f: 1046.5, t: 0.74, d: 1.15 }
  ];
  for (const n of notes) {
    playTone(ctx, n.f, n.t, n.d, 0.17, 'triangle', true);
  }

  // Lush major-9th celebration chord
  playTone(ctx, 523.25, 0.74, 1.1, 0.12, 'triangle', false);
  playTone(ctx, 659.25, 0.74, 1.1, 0.12, 'triangle', false);
  playTone(ctx, 783.99, 0.74, 1.15, 0.13, 'triangle', false);
  playTone(ctx, 1174.66, 0.84, 0.95, 0.11, 'sine', false);

  playFireworkPop(ctx, 0.38, 0.9);
  playFireworkPop(ctx, 0.76, 1.1);
  playFireworkPop(ctx, 1.05, 0.95);
  playFireworkPop(ctx, 1.32, 0.85);
}

/** Crisp bright sparkle chime for credit reveals, quests, & room unlocks */
export function playSparkleChime(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, 659.25, 0.0, 0.16, 0.12, 'triangle', true);
  playTone(ctx, 880.0, 0.08, 0.18, 0.13, 'triangle', true);
  playTone(ctx, 1318.5, 0.17, 0.38, 0.14, 'sine', true);
}
