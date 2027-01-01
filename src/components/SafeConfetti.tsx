import React, { useEffect, useRef, useState } from 'react';

interface SafeConfettiProps {
  burstId: number;
  onComplete?: () => void;
}

interface ParticleState {
  el: HTMLSpanElement | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  terminalVy: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  rotZ: number;
  rotX: number;
  rotY: number;
  vRotZ: number;
  vRotX: number;
  vRotY: number;
  delay: number;
  fadeStart: number;
  scaleEnd: number;
}

const COLORS = [
  'bg-[#26ccff]',
  'bg-[#a25afd]',
  'bg-[#ff5e7e]',
  'bg-[#88ff5a]',
  'bg-[#fcff42]',
  'bg-[#ffa62d]',
  'bg-[#ff36ff]',
];

const RECT_SIZES = ['w-2 h-2', 'w-2.5 h-1.5', 'w-3 h-1.5', 'w-2 h-2.5'];
const TOTAL_LIFETIME_SEC = 2.5;

/**
 * Lightweight, silky-smooth DOM physics confetti burst.
 * Uses a single requestAnimationFrame loop updating GPU-composited transform/opacity
 * directly (no React re-renders, no piecewise keyframe pauses, no OffscreenCanvas
 * or Web Worker pipeline that can crash Android GPUs such as AQUOS sense9).
 */
export const SafeConfetti: React.FC<SafeConfettiProps> = ({ burstId, onComplete }) => {
  const [reducedMotion, setReducedMotion] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  const particleMeta = useRef<{ count: number; items: { colorClass: string; sizeClass: string; shapeClass: string }[] } | null>(null);
  if (!particleMeta.current) {
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 640;
    const count = isMobile ? 48 : 70;
    particleMeta.current = {
      count,
      items: Array.from({ length: count }, (_, idx) => {
        const isCircle = idx % 4 === 0;
        return {
          colorClass: COLORS[idx % COLORS.length],
          sizeClass: isCircle ? 'w-2 h-2' : RECT_SIZES[idx % RECT_SIZES.length],
          shapeClass: isCircle ? 'rounded-full' : 'rounded-[1px]',
        };
      }),
    };
  }

  useEffect(() => {
    if (reducedMotion) {
      onCompleteRef.current?.();
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const spans = Array.from(container.querySelectorAll('span')) as HTMLSpanElement[];
    if (spans.length === 0) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxSpreadPx = Math.min(vw * 0.44, 460);

    // Initialize continuous physics state for each particle
    const particles: ParticleState[] = spans.map((el) => {
      // Natural upward cone spread (-1 to +1), center reaches highest
      const spread = (Math.random() - 0.5) * 2;
      const coneFactor = 1 - 0.16 * spread * spread;

      // Strong air drag gives a punchy high-speed launch followed by an airy float
      const drag = 2.85 + Math.random() * 0.55;
      const gravity = 470 + Math.random() * 110;

      // Target apex height: shoot vigorously into the upper / near-top zone of the screen
      const desiredRise = vh * (0.46 + Math.random() * 0.24) * coneFactor;

      // Solve exact initial upward speed for desired rise under exponential drag + gravity
      let vyMag = desiredRise * drag;
      for (let iter = 0; iter < 4; iter++) {
        vyMag = drag * (desiredRise + (gravity / (drag * drag)) * Math.log(1 + (drag * vyMag) / gravity));
      }

      const vx = (spread * maxSpreadPx + (Math.random() - 0.5) * 60) * drag;
      const vy = -vyMag;

      const dir = spread >= 0 ? 1 : -1;
      const swayDir = Math.random() < 0.5 ? 1 : -1;

      el.style.opacity = '0';
      el.style.transform = 'translate3d(0px, 0px, 0px) scale(0.5)';

      return {
        el,
        x: (Math.random() - 0.5) * 14,
        y: (Math.random() - 0.5) * 8,
        vx,
        vy,
        drag,
        gravity,
        terminalVy: 110 + Math.random() * 60,
        swayAmp: (26 + Math.random() * 36) * swayDir,
        swayFreq: 2.6 + Math.random() * 1.9,
        swayPhase: Math.random() * Math.PI * 2,
        rotZ: Math.random() * 360,
        rotX: Math.random() * 360,
        rotY: Math.random() * 360,
        vRotZ: dir * (150 + Math.random() * 210),
        vRotX: (Math.random() < 0.5 ? 1 : -1) * (180 + Math.random() * 260),
        vRotY: (Math.random() < 0.5 ? 1 : -1) * (170 + Math.random() * 240),
        delay: Math.random() * 0.05,
        fadeStart: 1.6 + Math.random() * 0.25,
        scaleEnd: 0.8 + Math.random() * 0.16,
      };
    });

    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;

    const tick = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const dt = Math.min((now - prevTime) / 1000, 0.05); // clamp dt for tab-switch safety
      prevTime = now;

      if (elapsed >= TOTAL_LIFETIME_SEC) {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (p.el) p.el.style.opacity = '0';
        }
        onCompleteRef.current?.();
        return;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const el = p.el;
        if (!el) continue;

        const t = elapsed - p.delay;
        if (t < 0) continue;

        // Smooth air drag decay (exact exponential integration, frame-rate independent)
        const dragFactor = Math.exp(-p.drag * dt);
        p.vx *= dragFactor;
        p.vy = p.vy * dragFactor + p.gravity * dt;

        // Smoothly cap downward speed toward gentle terminal flutter velocity
        if (p.vy > p.terminalVy) {
          p.vy += (p.terminalVy - p.vy) * Math.min(1, dt * 6);
        }

        // Gentle continuous sinusoidal lateral flutter kicks in smoothly as upward burst slows near apex
        const flutterBlend = Math.min(1, Math.max(0, (t - 0.42) / 0.52));
        const swayVx = Math.sin(t * p.swayFreq + p.swayPhase) * p.swayAmp * flutterBlend;

        p.x += (p.vx + swayVx) * dt;
        p.y += p.vy * dt;

        // Smooth continuous 3D paper tumble (slows subtly with air resistance)
        const spinDecay = 0.42 + 0.58 * Math.exp(-0.6 * t);
        p.rotZ += p.vRotZ * spinDecay * dt;
        p.rotX += p.vRotX * spinDecay * dt;
        p.rotY += p.vRotY * spinDecay * dt;

        // Crisp pop-in scale then gentle settle
        const scale = t < 0.08
          ? 0.5 + (t / 0.08) * 0.5
          : 1 - (1 - p.scaleEnd) * Math.min(1, (t - 0.08) / (TOTAL_LIFETIME_SEC - 0.08));

        // Smooth quadratic fade-out finishing cleanly at 2.5 seconds
        let opacity = 1;
        if (elapsed >= p.fadeStart) {
          const fadeProg = Math.min(1, (elapsed - p.fadeStart) / Math.max(0.15, TOTAL_LIFETIME_SEC - p.fadeStart));
          const inv = 1 - fadeProg;
          opacity = inv * inv;
        }

        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotateZ(${p.rotZ.toFixed(1)}deg) rotateX(${p.rotX.toFixed(1)}deg) rotateY(${p.rotY.toFixed(1)}deg) scale(${scale.toFixed(2)})`;
        el.style.opacity = opacity.toFixed(3);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [burstId, reducedMotion]);

  if (reducedMotion || !particleMeta.current) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      key={burstId}
      aria-hidden="true"
      className="fixed inset-0 z-[100] pointer-events-none overflow-hidden"
      style={{ perspective: '600px' }}
    >
      {particleMeta.current.items.map((item, idx) => (
        <span
          key={idx}
          className={`absolute left-1/2 top-[72%] ${item.colorClass} ${item.sizeClass} ${item.shapeClass}`}
          style={{ willChange: 'transform, opacity', opacity: 0 }}
        />
      ))}
    </div>
  );
};
