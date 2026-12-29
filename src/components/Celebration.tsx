import { motion } from 'motion/react';

const COLORS = ['#34d399', '#7aa2ff', '#f1efe8', '#34d399', '#7aa2ff'];

export function Celebration({
  kind = 'section',
  reducedMotion = false,
}: {
  kind?: 'section' | 'chapter';
  reducedMotion?: boolean;
}) {
  if (reducedMotion) return null;
  const chapter = kind === 'chapter';
  const count = chapter ? 22 : 7;
  const particles = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.22;
    const distance = (chapter ? 74 : 46) + ((i * 37) % (chapter ? 110 : 56));
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance - (chapter ? 20 : 8),
      color: COLORS[i % COLORS.length],
      size: chapter ? 4 + (i % 3) * 1.5 : 3 + (i % 2),
      delay: (i % 5) * 0.015,
      rotate: (i * 53) % 180,
    };
  });

  return (
    <div className="celebration" data-testid="celebration" aria-hidden="true">
      <div className="celebration-origin">
        <motion.span
          className="celebration-ring"
          initial={{ width: 8, height: 8, opacity: 0.85 }}
          animate={{ width: chapter ? 180 : 104, height: chapter ? 180 : 104, opacity: 0 }}
          transition={{ duration: chapter ? 1.25 : 0.9, ease: [0.2, 0.9, 0.3, 1] }}
        />
        {chapter && (
          <motion.span
            className="celebration-ring celebration-ring--late"
            initial={{ width: 8, height: 8, opacity: 0.6 }}
            animate={{ width: 260, height: 260, opacity: 0 }}
            transition={{ duration: 1.5, delay: 0.12, ease: [0.2, 0.9, 0.3, 1] }}
          />
        )}
        <motion.span
          className="celebration-flash"
          initial={{ opacity: 0.55, scale: 0.4 }}
          animate={{ opacity: 0, scale: 1.8 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
        {particles.map((particle, i) => (
          <motion.span
            key={i}
            className="celebration-particle"
            style={{
              width: particle.size,
              height: particle.size,
              borderRadius: i % 3 === 0 ? '50%' : '1px',
              background: particle.color,
            }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
            animate={{
              x: particle.x,
              y: particle.y,
              opacity: 0,
              scale: 0.4,
              rotate: particle.rotate,
            }}
            transition={{
              duration: chapter ? 1.15 : 0.8,
              delay: particle.delay,
              ease: [0.12, 0.7, 0.25, 1],
            }}
          />
        ))}
      </div>
    </div>
  );
}
