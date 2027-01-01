import React, { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';

export interface CelebrationPayload {
  id: number;
  kind: 'win' | 'evolution' | 'mini';
  title: string;
  subtitle: string;
  xp?: number;
  dewdrops?: number;
  badge?: string;
}

interface CelebrationOverlayProps {
  celebration: CelebrationPayload | null;
  onDone: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  rotation: number;
  vRot: number;
  shape: 'confetti' | 'spark' | 'star';
}

const PALETTE = [
  '#fbbf24', // golden spark
  '#34d399', // cozy emerald
  '#f472b6', // warm rose
  '#60a5fa', // sky blue
  '#c084fc', // dreamy lavender
  '#fb923c', // warm coral
  '#fef08a'  // starlight yellow
];

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const innerAngle = outerAngle + Math.PI / 5;
    if (i === 0) ctx.moveTo(Math.cos(outerAngle) * r, Math.sin(outerAngle) * r);
    else ctx.lineTo(Math.cos(outerAngle) * r, Math.sin(outerAngle) * r);
    ctx.lineTo(Math.cos(innerAngle) * (r * 0.45), Math.sin(innerAngle) * (r * 0.45));
  }
  ctx.closePath();
  ctx.fill();
}

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({ celebration, onDone }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!celebration) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = [];
    const w = () => window.innerWidth;
    const h = () => window.innerHeight;

    const spawnFireworkBurst = (cx: number, cy: number, count: number) => {
      const burstColors = [
        PALETTE[Math.floor(Math.random() * PALETTE.length)],
        '#fbbf24',
        '#fef08a',
        PALETTE[Math.floor(Math.random() * PALETTE.length)]
      ];
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.4 + Math.random() * 5.2;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          size: i % 4 === 0 ? 5.5 : 3.2 + Math.random() * 2.2,
          color: burstColors[i % burstColors.length],
          alpha: 1,
          decay: 0.013 + Math.random() * 0.012,
          gravity: 0.09,
          drag: 0.97,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.2,
          shape: i % 4 === 0 ? 'star' : 'spark'
        });
      }
    };

    const spawnConfettiCannon = (count: number) => {
      for (let i = 0; i < count; i += 1) {
        const fromLeft = i % 2 === 0;
        const startX = fromLeft ? w() * 0.12 : w() * 0.88;
        const startY = h() * 0.55;
        const spreadAngle = fromLeft
          ? -Math.PI * 0.36 + (Math.random() - 0.5) * 0.65
          : -Math.PI * 0.64 + (Math.random() - 0.5) * 0.65;
        const speed = 6.5 + Math.random() * 6.5;
        particles.push({
          x: startX,
          y: startY,
          vx: Math.cos(spreadAngle) * speed,
          vy: Math.sin(spreadAngle) * speed,
          size: 6 + Math.random() * 4.5,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          alpha: 1,
          decay: 0.0075 + Math.random() * 0.006,
          gravity: 0.16,
          drag: 0.985,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.28,
          shape: i % 5 === 0 ? 'star' : 'confetti'
        });
      }
    };

    // Choreographed firework + confetti waves!
    const timers: number[] = [];
    if (celebration.kind === 'evolution') {
      spawnConfettiCannon(85);
      spawnFireworkBurst(w() * 0.5, h() * 0.28, 38);
      timers.push(window.setTimeout(() => spawnFireworkBurst(w() * 0.26, h() * 0.24, 30), 260));
      timers.push(window.setTimeout(() => spawnFireworkBurst(w() * 0.74, h() * 0.26, 30), 480));
      timers.push(window.setTimeout(() => spawnFireworkBurst(w() * 0.5, h() * 0.19, 36), 820));
      timers.push(window.setTimeout(() => spawnConfettiCannon(50), 960));
    } else if (celebration.kind === 'win') {
      spawnConfettiCannon(65);
      spawnFireworkBurst(w() * 0.5, h() * 0.27, 32);
      timers.push(window.setTimeout(() => spawnFireworkBurst(w() * 0.28, h() * 0.23, 24), 240));
      timers.push(window.setTimeout(() => spawnFireworkBurst(w() * 0.72, h() * 0.24, 24), 450));
    } else {
      spawnConfettiCannon(36);
      spawnFireworkBurst(w() * 0.5, h() * 0.28, 22);
    }

    const durationMs =
      celebration.kind === 'evolution' ? 4100 : celebration.kind === 'win' ? 2900 : 2100;
    timers.push(window.setTimeout(() => onDoneRef.current(), durationMs));

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, w(), h());

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02 || p.y > h() + 40) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'confetti') {
          ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        } else if (p.shape === 'star') {
          drawStar(ctx, p.size);
        } else {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      for (const id of timers) window.clearTimeout(id);
    };
  }, [celebration]);

  if (!celebration) return null;

  const isEvo = celebration.kind === 'evolution';

  return (
    <div
      onClick={onDone}
      className="fixed inset-0 z-[80] flex items-start justify-center pt-16 px-4 cursor-pointer"
      role="status"
      aria-live="polite"
    >
      {/* Full-screen Fireworks & Confetti Canvas */}
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" />

      {/* Dramatic Floating Celebration Card */}
      <div
        className={`relative z-10 max-w-[340px] w-full rounded-3xl border-2 px-5 py-4 text-center shadow-2xl celebration-pop ${
          isEvo
            ? 'bg-gradient-to-b from-amber-50 to-white dark:from-amber-950/95 dark:to-stone-900 border-amber-400'
            : 'tb-card border-[var(--tb-primary)]'
        }`}
      >
        <div
          className={`mx-auto mb-2 w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-sm ${
            isEvo ? 'bg-amber-400/25' : 'tint-success'
          }`}
        >
          {celebration.badge || (isEvo ? '🌟' : '🎆')}
        </div>

        <p
          className={`text-[11px] font-bold uppercase tracking-widest ${
            isEvo ? 'text-amber-600 dark:text-amber-300' : 'tb-primary-text'
          }`}
        >
          {isEvo ? 'Milestone Evolution!' : 'Level-Up Moment!'}
        </p>

        <h3 className="text-base font-extrabold tb-fg mt-0.5 leading-snug">
          {celebration.title}
        </h3>

        {(celebration.xp || celebration.dewdrops) && (
          <div className="flex items-center justify-center gap-2 mt-2.5">
            {celebration.xp ? (
              <span className="px-3 py-1 rounded-full tint-success tb-success-text text-xs font-extrabold tabular-nums inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                +{celebration.xp} XP
              </span>
            ) : null}
            {celebration.dewdrops ? (
              <span className="px-3 py-1 rounded-full tint-primary tb-primary-text text-xs font-extrabold tabular-nums">
                +{celebration.dewdrops} 💧
              </span>
            ) : null}
          </div>
        )}

        {celebration.subtitle && (
          <p className="text-xs tb-muted mt-2 leading-snug">{celebration.subtitle}</p>
        )}

        <p className="text-[10px] tb-muted/75 mt-2">Tap anywhere to continue</p>
      </div>
    </div>
  );
};
