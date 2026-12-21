import type { ReactNode } from 'react';

export interface VisualProps {
  step: number;
  total: number;
  accent: string;
}

/** Clamp the 0-based scene index into a visual's own stage range. */
export function stageIndex(step: number, total: number, count: number): number {
  const s = Number.isFinite(step) ? Math.floor(step) : 0;
  const t = Number.isFinite(total) && total > 0 ? Math.floor(total) : count;
  return Math.max(0, Math.min(count - 1, Math.min(Math.max(s, 0), t - 1)));
}

export function VizFrame({
  title,
  stage,
  index,
  count,
  accent,
  children,
}: {
  title: string;
  stage: string;
  index: number;
  count: number;
  accent: string;
  children: ReactNode;
}) {
  return (
    <figure className="viz kv">
      <div
        className="kv-canvas"
        role="img"
        aria-label={`${title}. Stage ${index + 1} of ${count}: ${stage}.`}
      >
        {children}
      </div>
      <figcaption className="viz-caption kv-caption">
        <span className="anno kv-stage-label">
          <span className="kv-stage-tag" style={{ color: accent }}>
            {String(index + 1).padStart(2, '0')}/{String(count).padStart(2, '0')}
          </span>
          <span className="kv-stage-text">{stage}</span>
        </span>
        <span className="kv-pips" aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <span
              key={i}
              className="kv-pip"
              style={
                i === index
                  ? { background: accent, borderColor: accent }
                  : i < index
                    ? { borderColor: accent, opacity: 0.65 }
                    : undefined
              }
            />
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

export function KvSvg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 640 400" className="kv-svg" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function Defs({ prefix, accent }: { prefix: string; accent: string }) {
  return (
    <defs>
      <marker
        id={`${prefix}-a`}
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="6.5"
        markerHeight="6.5"
        orient="auto-start-reverse"
      >
        <path d="M0 0.7 L7.6 4 L0 7.3 Z" fill={accent} />
      </marker>
      <marker
        id={`${prefix}-m`}
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0 0.7 L7.6 4 L0 7.3 Z" fill="var(--faint)" />
      </marker>
      <marker
        id={`${prefix}-i`}
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0 0.7 L7.6 4 L0 7.3 Z" fill="var(--ink)" />
      </marker>
    </defs>
  );
}

export function G({ dim = false, children }: { dim?: boolean; children: ReactNode }) {
  return (
    <g className="kv-g" style={{ opacity: dim ? 0.32 : 1 }}>
      {children}
    </g>
  );
}

export function Box({
  x,
  y,
  w,
  h,
  accent,
  on = false,
  dim = false,
  dashed = false,
  strong = false,
  bare = false,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  on?: boolean;
  dim?: boolean;
  dashed?: boolean;
  strong?: boolean;
  bare?: boolean;
  children?: ReactNode;
}) {
  return (
    <g className="kv-g" style={{ opacity: dim ? 0.34 : 1 }}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={0}
        className="kv-box"
        fill={
          bare
            ? 'none'
            : on
              ? `color-mix(in srgb, ${accent} 12%, transparent)`
              : 'var(--shade-soft)'
        }
        stroke={on ? accent : strong ? 'var(--hair-strong)' : 'var(--hair)'}
        strokeWidth={on ? 1.5 : 1}
        strokeDasharray={dashed ? '4 3' : undefined}
      />
      {children}
    </g>
  );
}

export type Tone = 'ink' | 'weak' | 'faint' | 'accent';

export function Txt({
  x,
  y,
  children,
  tone = 'weak',
  accent,
  size = 9.5,
  anchor = 'start',
  dim = false,
  opacity,
  bold = false,
}: {
  x: number;
  y: number;
  children: ReactNode;
  tone?: Tone;
  accent?: string;
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  dim?: boolean;
  opacity?: number;
  bold?: boolean;
}) {
  const fill =
    tone === 'accent'
      ? accent ?? 'var(--accent)'
      : tone === 'ink'
        ? 'var(--ink)'
        : tone === 'faint'
          ? 'var(--faint)'
          : 'var(--weak)';
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      className="kv-t"
      fill={fill}
      style={{
        fontSize: size,
        opacity: dim ? 0.32 : opacity,
        fontWeight: bold ? 700 : 400,
      }}
    >
      {children}
    </text>
  );
}

export function Wire({
  d,
  prefix,
  accent,
  on = false,
  dim = false,
  dashed = false,
  both = false,
  width,
  muted = false,
}: {
  d: string;
  prefix: string;
  accent: string;
  on?: boolean;
  dim?: boolean;
  dashed?: boolean;
  both?: boolean;
  width?: number;
  muted?: boolean;
}) {
  const m = on ? 'a' : muted ? 'i' : 'm';
  const stroke = on ? accent : muted ? 'var(--weak)' : 'var(--hair-strong)';
  return (
    <path
      d={d}
      className="kv-wire"
      fill="none"
      stroke={stroke}
      strokeWidth={width ?? (on ? 1.8 : 1)}
      strokeDasharray={dashed ? '3 4' : undefined}
      markerEnd={`url(#${prefix}-${m})`}
      markerStart={both ? `url(#${prefix}-${m})` : undefined}
      style={{ opacity: dim ? 0.25 : 1 }}
    />
  );
}

export function chipWidth(text: string, size = 8.5): number {
  return Math.max(26, Math.ceil(text.length * size * 0.62 + 10));
}

export function Chip({
  x,
  y,
  h = 16,
  text,
  accent,
  on = false,
  dim = false,
}: {
  x: number;
  y: number;
  h?: number;
  text: string;
  accent: string;
  on?: boolean;
  dim?: boolean;
}) {
  const w = chipWidth(text);
  return (
    <g style={{ opacity: dim ? 0.32 : 1 }}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={0}
        className="kv-box"
        fill={
          on ? `color-mix(in srgb, ${accent} 16%, transparent)` : 'transparent'
        }
        stroke={on ? accent : 'var(--hair-strong)'}
        strokeWidth={1}
      />
      <Txt
        x={x + w / 2}
        y={y + h / 2 + 3}
        anchor="middle"
        size={8.5}
        tone={on ? 'accent' : 'weak'}
        accent={accent}
      >
        {text}
      </Txt>
    </g>
  );
}

export function SectionLabel({
  x,
  y,
  children,
  tone = 'faint',
  accent,
}: {
  x: number;
  y: number;
  children: ReactNode;
  tone?: Tone;
  accent?: string;
}) {
  return (
    <Txt x={x} y={y} size={8.5} tone={tone} accent={accent} bold={tone === 'accent'}>
      {children}
    </Txt>
  );
}
