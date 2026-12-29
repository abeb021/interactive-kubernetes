const RING_TEXT = 'KUBERNETES · INTERACTIVE STUDY BOOK · ';
const SIZE = 220;
const RADIUS = 88;

function heptagonPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
    return `${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r).toFixed(2)}`;
  }).join(' ');
}

function spokeLines(cx: number, cy: number, inner: number, outer: number): { x1: number; y1: number; x2: number; y2: number }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
    return {
      x1: cx + Math.cos(angle) * inner,
      y1: cy + Math.sin(angle) * inner,
      x2: cx + Math.cos(angle) * outer,
      y2: cy + Math.sin(angle) * outer,
    };
  });
}

/** Rotating circular wordmark used as the quiet cover hero. */
export function RingBadge() {
  const chars = Array.from(RING_TEXT.repeat(2));
  const spokes = spokeLines(48, 48, 15, 36);

  return (
    <div className="ring-badge" aria-hidden="true">
      <div className="ring-badge-fade" />
      <div className="ring-badge-ring">
        {chars.map((char, index) => {
          const angle = (index / chars.length) * 360;
          const delay = (index / chars.length - 1) * 9;
          return (
            <span
              key={index}
              className="ring-badge-char"
              style={{
                transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${RADIUS}px)`,
                animationDelay: `${delay}s`,
                opacity: char === ' ' ? 0 : undefined,
              }}
            >
              {char === ' ' ? '\u00a0' : char}
            </span>
          );
        })}
      </div>
      <svg className="ring-badge-mark" width="110" height="110" viewBox="0 0 96 96" fill="none">
        <polygon points={heptagonPoints(48, 48, 38)} stroke="currentColor" strokeWidth="1.4" />
        <circle cx="48" cy="48" r="14" stroke="currentColor" strokeWidth="1.4" />
        {spokes.map((line, i) => (
          <line key={i} {...line} stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
        ))}
        <circle cx="48" cy="48" r="4.5" fill="#7aa2ff" />
      </svg>
    </div>
  );
}

export { SIZE as RING_BADGE_SIZE };
