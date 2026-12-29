import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { CodeScene } from '../content/types';
import { tokenizeLine } from '../guide/highlight';
import { CheckIcon, CopyIcon } from './Icons';

interface Frame {
  source: string;
  lines: string[];
  reveal: number;
  focus: string[];
  annotation?: string;
  cursor?: string;
}

function buildFrames(scene: CodeScene): Frame[] {
  const baseLines = scene.source.replace(/\s+$/, '').split('\n');
  const source = baseLines.join('\n');
  const baseReveal = Math.min(baseLines.length, scene.baseReveal ?? baseLines.length);
  const frames: Frame[] = [
    { source, lines: baseLines, reveal: baseReveal, focus: [] },
  ];

  let lines = baseLines;
  let reveal = baseReveal;
  let currentSource = source;
  for (const step of scene.steps) {
    if (step.source !== undefined) {
      currentSource = step.source.replace(/\s+$/, '');
      lines = currentSource.split('\n');
      reveal = step.reveal !== undefined ? step.reveal : lines.length;
    } else if (step.reveal !== undefined) {
      reveal = step.reveal;
    }
    reveal = Math.max(0, Math.min(lines.length, reveal));
    frames.push({
      source: currentSource,
      lines,
      reveal,
      focus: step.focus ?? [],
      annotation: step.annotation,
      cursor: step.cursor,
    });
  }
  return frames;
}

let measureContext: CanvasRenderingContext2D | null = null;
function measureCharWidth(font: string): number {
  if (!measureContext) measureContext = document.createElement('canvas').getContext('2d');
  if (!measureContext) return 8;
  measureContext.font = font;
  return measureContext.measureText('0000000000').width / 10;
}

export function CodePanel({
  scene,
  frameIndex,
  reducedMotion = false,
}: {
  scene: CodeScene;
  frameIndex: number;
  reducedMotion?: boolean;
}) {
  const frames = useMemo(() => buildFrames(scene), [scene]);
  const totalSteps = frames.length - 1;
  const frame = frames[Math.max(0, Math.min(frames.length - 1, frameIndex))];
  const currentStep = Math.max(0, Math.min(totalSteps, frameIndex));
  const hasFocus = frame.focus.length > 0;
  const visible = useMemo(() => frame.lines.slice(0, frame.reveal), [frame]);
  const cursorLineIndex = frame.cursor ? visible.findIndex((line) => line.includes(frame.cursor!)) : -1;

  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  const codeRef = useRef<HTMLElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const cursorPrev = useRef<{ x: number; y: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const container = codeRef.current;
    const cursorEl = cursorRef.current;
    if (!container || !cursorEl) return;
    if (visible.length === 0) {
      cursorEl.style.opacity = '0';
      return;
    }
    let lineIndex = -1;
    let column = 0;
    if (frame.cursor) {
      lineIndex = visible.findIndex((line) => line.includes(frame.cursor!));
      if (lineIndex >= 0) column = visible[lineIndex].indexOf(frame.cursor!) + frame.cursor!.length;
    }
    if (lineIndex < 0) {
      const previous = frames[Math.max(0, currentStep - 1)];
      const previousVisible = previous.lines.slice(0, previous.reveal);
      const changed = visible.findIndex((line, index) => line !== previousVisible[index]);
      if (changed >= 0) {
        lineIndex = changed;
        column = visible[changed].length;
      } else {
        const focused = frame.focus.length
          ? visible.findIndex((line) => frame.focus.some((needle) => needle && line.includes(needle)))
          : -1;
        lineIndex = focused >= 0 ? focused : 0;
        column = visible[lineIndex]?.length ?? 0;
      }
    }
    const lineEl = container.querySelector<HTMLElement>(`[data-line="${lineIndex + 1}"]`);
    const textEl = lineEl?.querySelector<HTMLElement>('.code-text');
    if (!lineEl || !textEl) {
      cursorEl.style.opacity = '0';
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const lineRect = lineEl.getBoundingClientRect();
    const textRect = textEl.getBoundingClientRect();
    const style = getComputedStyle(textEl);
    const ch = measureCharWidth(`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`);
    const x = textRect.left - containerRect.left + Math.max(0, column) * ch;
    const y = lineRect.top - containerRect.top + lineRect.height * 0.14;
    const h = lineRect.height * 0.72;
    const prev = cursorPrev.current;

    cursorEl.style.opacity = '1';
    cursorEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    cursorEl.style.height = `${h}px`;
    if (!reducedMotion) {
      if (prev && (Math.abs(prev.x - x) > 0.5 || Math.abs(prev.y - y) > 0.5)) {
        cursorEl.animate(
          [
            { transform: `translate3d(${prev.x}px, ${prev.y}px, 0)`, height: `${prev.h}px`, opacity: 0.6 },
            { transform: `translate3d(${x}px, ${y}px, 0)`, height: `${h}px`, opacity: 1 },
          ],
          { duration: 440, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      } else if (!prev) {
        cursorEl.animate(
          [
            { opacity: 0, transform: `translate3d(${x}px, ${y}px, 0) scaleY(0.4)` },
            { opacity: 1, transform: `translate3d(${x}px, ${y}px, 0) scaleY(1)` },
          ],
          { duration: 260, easing: 'cubic-bezier(0.34, 1.42, 0.64, 1)' },
        );
      }
    }
    cursorPrev.current = { x, y, h };
  }, [currentStep, frame, frames, reducedMotion, visible]);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(frame.source);
      } else {
        const area = document.createElement('textarea');
        area.value = frame.source;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure
      className="code-panel"
      data-testid="code-panel"
      data-lang={scene.lang}
      data-frame={currentStep}
      data-total-steps={totalSteps}
    >
      <figcaption className="code-meta">
        <span className="code-meta-label">
          <span className="code-label">{scene.label ?? scene.lang}</span>
          <span className="code-lang">{scene.lang}</span>
        </span>
        <span className="code-meta-right">
          {totalSteps > 0 && (
            <>
              <span className="code-step-count" data-testid="code-step-count">
                {currentStep}/{totalSteps}
              </span>
              <span className="step-dots" aria-hidden="true">
                {Array.from({ length: totalSteps }, (_, i) => (
                  <motion.span
                    key={i}
                    className={`step-dot${i < currentStep ? ' is-done' : ''}${i === currentStep - 1 ? ' is-current' : ''}`}
                    animate={{ scale: i === currentStep - 1 ? 1.25 : 1, opacity: i < currentStep ? 1 : 0.35 }}
                    transition={reducedMotion ? { duration: 0 } : { type: 'spring', visualDuration: 0.3, bounce: 0.25 }}
                  />
                ))}
              </span>
            </>
          )}
          <button
            type="button"
            className="icon-btn code-copy"
            aria-label={copied ? 'Copied' : 'Copy code'}
            title={copied ? 'Copied' : 'Copy code'}
            onClick={copy}
            data-testid="code-copy"
          >
            {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          </button>
        </span>
      </figcaption>

      <pre className="code-pre" tabIndex={0} aria-label={`${scene.label ?? scene.lang} code sample`}>
        <code ref={codeRef}>
          {visible.map((line, lineIndex) => {
            const cursorHere = lineIndex === cursorLineIndex && frame.cursor;
            const tokens = tokenizeLine(line, scene.lang);
            const rendered = tokens.map((token, i) => (
              <span key={i} className={`tok tok-${token.type}`}>
                {token.text}
              </span>
            ));

            const focused =
              !hasFocus || frame.focus.some((needle) => needle && line.includes(needle)) || Boolean(cursorHere);
            const dim = hasFocus && !focused;

            return (
              <motion.span
                key={`${lineIndex}-${line}`}
                layout={reducedMotion ? false : 'position'}
                className={`code-line${focused && hasFocus ? ' is-focused' : ''}${dim ? ' is-dim' : ''}`}
                data-line={lineIndex + 1}
                data-focused={focused && hasFocus ? 'true' : undefined}
                initial={reducedMotion ? false : { opacity: 0, y: 10, filter: 'blur(4px)' }}
                animate={{ opacity: dim ? 0.3 : 1, y: 0, filter: 'blur(0px)' }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : {
                        opacity: { duration: 0.24, ease: 'easeOut' },
                        y: { type: 'spring', visualDuration: 0.32, bounce: 0 },
                        filter: { duration: 0.22, ease: 'easeOut' },
                        layout: { type: 'spring', visualDuration: 0.34, bounce: 0 },
                      }
                }
              >
                <span className="code-text">{line.length === 0 ? '\u00a0' : rendered}</span>
              </motion.span>
            );
          })}
          <span ref={cursorRef} className="code-cursor" aria-hidden="true" />
        </code>
      </pre>

      <div className="code-annotation-wrap" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {frame.annotation ? (
            <motion.div
              key={frame.annotation}
              className="code-annotation"
              initial={reducedMotion ? false : { opacity: 0, y: 5, filter: 'blur(3px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -5, filter: 'blur(3px)' }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.22, ease: 'easeOut' }}
            >
              <span className="code-annotation-arrow" aria-hidden="true">
                →
              </span>
              <span>{frame.annotation}</span>
            </motion.div>
          ) : (
            <motion.div
              key="hint"
              className="code-annotation is-hint"
              initial={false}
              animate={{ opacity: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.16 }}
            >
              Space to play · ← → step · ↑ ↓ block
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </figure>
  );
}
