import { motion, useReducedMotion } from 'motion/react';

export function ProgressRing({
  completed,
  total,
  size = 16,
}: {
  completed: number;
  total: number;
  size?: number;
}) {
  const reduced = useReducedMotion();
  const percent = total > 0 ? Math.min(100, (completed / total) * 100) : 0;
  const isComplete = total > 0 && completed >= total;
  const strokeWidth = 1.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (circumference * percent) / 100;
  const color = isComplete ? '#34d399' : '#2a8f6b';

  return (
    <span className="progress-ring" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(241,239,232,0.18)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 110, damping: 20 }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
    </span>
  );
}
