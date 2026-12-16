import React, { useEffect, useRef } from 'react';
import type { SlideBackgroundEffect } from '../../shared/types';

interface SlideBackgroundEffectLayerProps {
  effect?: SlideBackgroundEffect | null;
  paused?: boolean;
}

interface Snowflake {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  radius: number; // px at 1080p height
  speed: number; // normalized height per second
  swayAmp: number; // normalized width
  swayFreq: number; // rad/s
  phase: number;
  wind: number; // normalized width per second
  alpha: number;
  blur: boolean;
}

function createSnowflakes(count: number): Snowflake[] {
  const flakes: Snowflake[] = [];
  for (let i = 0; i < count; i++) {
    const depth = Math.random(); // 0 = far, 1 = close
    const isForeground = depth > 0.84;
    flakes.push({
      x: Math.random(),
      y: Math.random(),
      radius: isForeground ? 4.2 + Math.random() * 3.8 : 1.1 + depth * 2.8,
      speed: 0.045 + depth * 0.11,
      swayAmp: 0.006 + depth * 0.014,
      swayFreq: 0.6 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      wind: 0.004 + depth * 0.012,
      alpha: isForeground ? 0.55 + Math.random() * 0.3 : 0.35 + depth * 0.55,
      blur: isForeground
    });
  }
  return flakes;
}

/**
 * Renders animated slide background effects (Snowfall, Snow Piles, and Drifting Fog)
 * edge-to-edge behind slide elements.
 */
export const SlideBackgroundEffectLayer: React.FC<SlideBackgroundEffectLayerProps> = ({
  effect,
  paused = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intensity = Math.max(0.4, Math.min(1.8, effect?.intensity ?? 1));
  const showFog = effect?.fog !== false;
  const showPiles = effect?.snowPiles !== false;
  const pileOnElements = effect?.pileOnElements !== false;
  const active = effect?.type === 'snowfall';

  useEffect(() => {
    if (!active || pileOnElements) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const count = Math.round(115 * intensity);
    const flakes = createSnowflakes(count);
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const syncSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const h = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    syncSize();
    const observer =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(syncSize)
        : null;
    if (observer && canvas.parentElement) {
      observer.observe(canvas.parentElement);
    }

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (!paused) {
        elapsed += dt * (0.75 + intensity * 0.35);
      }

      const w = canvas.width;
      const h = canvas.height;
      const scale = h / 1080;
      ctx.clearRect(0, 0, w, h);

      for (const f of flakes) {
        if (!paused) {
          f.y += f.speed * dt * (0.7 + intensity * 0.35);
          f.x += f.wind * dt;
          if (f.y > 1.04) {
            f.y = -0.04;
            f.x = Math.random();
          }
          if (f.x > 1.04) f.x -= 1.08;
          if (f.x < -0.04) f.x += 1.08;
        }

        const px = (f.x + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp) * w;
        const py = f.y * h;
        const r = Math.max(0.8, f.radius * scale);

        if (f.blur && r > 2.2) {
          const grad = ctx.createRadialGradient(px, py, 0, px, py, r * 1.6);
          grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha})`);
          grad.addColorStop(0.55, `rgba(226, 232, 240, ${f.alpha * 0.55})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, r * 1.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!paused) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    if (paused) {
      drawFrame(performance.now());
    } else {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [active, intensity, paused, pileOnElements]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 0
      }}
    >
      {/* Drifting winter fog layers */}
      {showFog && (
        <>
          <div
            style={{
              position: 'absolute',
              left: '-25%',
              right: '-25%',
              bottom: '-8%',
              height: '46%',
              background:
                'radial-gradient(ellipse 65% 75% at 30% 78%, rgba(226, 232, 240, 0.34), transparent 72%), radial-gradient(ellipse 55% 65% at 75% 72%, rgba(203, 213, 225, 0.28), transparent 70%)',
              filter: 'blur(26px)',
              animation: paused ? undefined : 'uecfiSnowFogA 18s ease-in-out infinite'
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '-25%',
              right: '-25%',
              bottom: '-12%',
              height: '42%',
              background:
                'radial-gradient(ellipse 70% 80% at 60% 82%, rgba(241, 245, 249, 0.36), transparent 72%), radial-gradient(ellipse 50% 60% at 18% 76%, rgba(191, 219, 254, 0.24), transparent 68%)',
              filter: 'blur(22px)',
              animation: paused ? undefined : 'uecfiSnowFogB 24s ease-in-out infinite'
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '-20%',
              right: '-20%',
              top: '18%',
              height: '45%',
              background:
                'radial-gradient(ellipse 60% 50% at 45% 50%, rgba(226, 232, 240, 0.14), transparent 70%)',
              filter: 'blur(32px)',
              animation: paused ? undefined : 'uecfiSnowFogC 28s ease-in-out infinite'
            }}
          />
        </>
      )}

      {/* Snowfall canvas (only used when ElementSnowOverlay is off) */}
      {!pileOnElements && (
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            display: 'block'
          }}
        />
      )}

      {/* Layered snow piles along the bottom */}
      {showPiles && (
        <svg
          viewBox="0 0 1920 300"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            height: '20%',
            display: 'block'
          }}
        >
          <defs>
            <linearGradient id="uecfi-snowpile-back" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(219, 234, 254, 0.56)" />
              <stop offset="100%" stopColor="rgba(148, 163, 184, 0.44)" />
            </linearGradient>
            <linearGradient id="uecfi-snowpile-mid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(241, 245, 249, 0.85)" />
              <stop offset="100%" stopColor="rgba(203, 213, 225, 0.78)" />
            </linearGradient>
            <linearGradient id="uecfi-snowpile-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>

          {/* Back drift */}
          <path
            d="M0,155 C260,88 510,122 760,152 C1040,185 1310,95 1610,118 C1740,128 1840,145 1920,136 L1920,300 L0,300 Z"
            fill="url(#uecfi-snowpile-back)"
          />
          {/* Mid drift */}
          <path
            d="M0,192 C230,148 440,210 730,174 C1010,140 1240,212 1520,168 C1700,140 1830,165 1920,180 L1920,300 L0,300 Z"
            fill="url(#uecfi-snowpile-mid)"
          />
          {/* Front drift */}
          <path
            d="M0,218 C310,185 590,248 940,212 C1250,180 1560,242 1920,198 L1920,300 L0,300 Z"
            fill="url(#uecfi-snowpile-front)"
          />
        </svg>
      )}
    </div>
  );
};
