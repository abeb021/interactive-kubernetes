import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

interface Pulse {
  x: number;
  y: number;
  start: number;
}

const SPACING = 20;
const DOT = 1.5;
const PULSE_MS = 1500;
const MAX_RADIUS = 230;

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Quiet ambient dot grid. Dots are mostly still; a slow ripple travels
 * through them on its own and on a click in the empty background.
 */
export function DotGrid({
  className = '',
  baseOpacity = 0.1,
  ambient = true,
  interactive = false,
}: {
  className?: string;
  baseOpacity?: number;
  ambient?: boolean;
  interactive?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let raf = 0;
    let pulseTimer = 0;
    let seed = 0x2f6e2b1;
    let pulses: Pulse[] = [];
    let running = false;

    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running) draw(performance.now());
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      pulses = pulses.filter((pulse) => now - pulse.start < PULSE_MS);
      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;

      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const x = col * SPACING;
          const y = row * SPACING;
          let influence = 0;
          for (const pulse of pulses) {
            const progress = (now - pulse.start) / PULSE_MS;
            if (progress < 0 || progress >= 1) continue;
            const dx = x - pulse.x;
            const dy = y - pulse.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const radius = easeOutExpo(progress) * MAX_RADIUS;
            const sigma = 26 * (0.4 + progress * 0.6);
            const wave = Math.exp(-((dist - radius) ** 2) / (2 * sigma * sigma));
            influence = Math.max(influence, wave * Math.exp(-2.6 * progress));
          }

          ctx.fillStyle = `rgba(241, 239, 232, ${baseOpacity + influence * 0.18})`;
          ctx.fillRect(x - DOT / 2, y - DOT / 2, DOT, DOT);
          if (influence > 0.04) {
            ctx.fillStyle = `rgba(122, 162, 255, ${Math.min(0.6, influence * 0.55)})`;
            ctx.fillRect(x - DOT / 2, y - DOT / 2, DOT, DOT);
          }
        }
      }

      if (pulses.length > 0) {
        raf = requestAnimationFrame(draw);
      } else {
        running = false;
      }
    };

    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(draw);
    };

    const spawn = (x: number, y: number) => {
      pulses.push({ x, y, start: performance.now() });
      start();
    };

    const spawnAmbient = () => {
      if (document.hidden) return;
      spawn(width * (0.18 + random() * 0.64), height * (0.18 + random() * 0.64));
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.target !== wrap) return;
      const rect = wrap.getBoundingClientRect();
      spawn(event.clientX - rect.left, event.clientY - rect.top);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    if (!reducedMotion) {
      if (interactive) wrap.addEventListener('pointerdown', onPointerDown);
      spawn(width * 0.5, height * 0.48);
      if (ambient) {
        pulseTimer = window.setInterval(spawnAmbient, 1700);
      }
      if (pulses.length) start();
    } else {
      draw(performance.now());
    }

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(pulseTimer);
      observer.disconnect();
      if (interactive) wrap.removeEventListener('pointerdown', onPointerDown);
    };
  }, [ambient, baseOpacity, interactive, reducedMotion]);

  return (
    <div
      ref={wrapRef}
      className={`dot-grid ${interactive ? 'is-interactive' : ''} ${className}`.trim()}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} />
    </div>
  );
}
