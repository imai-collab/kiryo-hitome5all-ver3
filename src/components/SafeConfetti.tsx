import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';

interface SafeConfettiProps {
  burstId: number;
  onComplete?: () => void;
}

interface Particle {
  id: number;
  midX: number;
  endX: number;
  peakY: number;
  endY: number;
  midRotate: number;
  endRotate: number;
  delay: number;
  duration: number;
  colorClass: string;
  sizeClass: string;
  shapeClass: string;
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

const SIZES = ['w-2 h-2', 'w-2.5 h-1.5', 'w-3 h-1.5', 'w-2 h-2.5'];

/**
 * Lightweight DOM/transform confetti burst.
 * Avoids canvas-confetti's default OffscreenCanvas + Web Worker pipeline,
 * which can crash the GPU compositor and turn the screen white on some
 * Android devices (e.g., AQUOS sense9).
 */
export const SafeConfetti: React.FC<SafeConfettiProps> = ({ burstId, onComplete }) => {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  const particles = useMemo<Particle[]>(() => {
    if (typeof window === 'undefined') return [];

    const isMobile = window.innerWidth <= 640;
    const count = isMobile ? 36 : 56;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const spreadWidth = Math.min(vw * 0.92, 460);
    const maxRise = Math.min(vh * 0.42, 300);
    const minRise = Math.min(vh * 0.16, 120);
    const fallDistance = Math.min(vh * 0.48, 360);

    return Array.from({ length: count }, (_, idx) => {
      const normalizedAngle = (Math.random() - 0.5) * 2; // -1 to 1
      const horizontalReach = normalizedAngle * (spreadWidth * 0.55) * (0.45 + Math.random() * 0.55);
      const peakY = -(minRise + Math.random() * (maxRise - minRise));
      const endY = Math.min(fallDistance * (0.65 + Math.random() * 0.55), vh * 0.55);
      const midX = horizontalReach * 0.62;
      const endX = horizontalReach + (Math.random() - 0.5) * 40;
      const direction = normalizedAngle >= 0 ? 1 : -1;
      const midRotate = direction * (140 + Math.random() * 180);
      const endRotate = midRotate + direction * (180 + Math.random() * 240);
      const isCircle = idx % 3 === 0;

      return {
        id: idx,
        midX,
        endX,
        peakY,
        endY,
        midRotate,
        endRotate,
        delay: Math.random() * 0.08,
        duration: 1.15 + Math.random() * 0.45,
        colorClass: COLORS[idx % COLORS.length],
        sizeClass: isCircle ? 'w-2 h-2' : SIZES[idx % SIZES.length],
        shapeClass: isCircle ? 'rounded-full' : 'rounded-[1px]',
      };
    });
  }, [burstId]);

  useEffect(() => {
    if (reducedMotion) {
      onComplete?.();
      return;
    }
    const timer = window.setTimeout(() => {
      onComplete?.();
    }, 1750);
    return () => window.clearTimeout(timer);
  }, [burstId, onComplete, reducedMotion]);

  if (reducedMotion || particles.length === 0) {
    return null;
  }

  return (
    <div
      key={burstId}
      aria-hidden="true"
      className="fixed inset-0 z-[100] pointer-events-none overflow-hidden"
    >
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ x: 0, y: 0, scale: 0.4, rotate: 0, opacity: 1 }}
          animate={{
            x: [0, p.midX, p.endX],
            y: [0, p.peakY, p.endY],
            scale: [0.4, 1, 0.85],
            rotate: [0, p.midRotate, p.endRotate],
            opacity: [1, 1, 0],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            times: [0, 0.38, 1],
            ease: ['easeOut', 'easeIn'],
          }}
          className={`absolute left-1/2 top-[60%] ${p.colorClass} ${p.sizeClass} ${p.shapeClass}`}
        />
      ))}
    </div>
  );
};
