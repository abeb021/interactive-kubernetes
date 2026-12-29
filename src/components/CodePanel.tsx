import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { CodeScene } from '../content/types';
import type { Token } from '../guide/highlight';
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

function tokensWithCursor(tokens: Token[], cursorOffset: number): (Token | { type: 'cursor'; text: '' })[] {
  const result: (Token | { type: 'cursor'; text: '' })[] = [];
  let pos = 0;
  let inserted = false;
  for (const token of tokens) {
    if (!inserted && cursorOffset >= pos && cursorOffset <= pos + token.text.length) {
      const local = cursorOffset - pos;
      if (local > 0) result.push({ type: token.type, text: token.text.slice(0, local) });
      result.push({ type: 'cursor', text: '' });
      if (local < token.text.length) result.push({ type: token.type, text: token.text.slice(local) });
      inserted = true;
    } else {
      result.push(token);
    }
    pos += token.text.length;
  }
  if (!inserted) result.push({ type: 'cursor', text: '' });
  return result;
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
  const visible = frame.lines.slice(0, frame.reveal);
  const cursorLineIndex = frame.cursor ? visible.findIndex((line) => line.includes(frame.cursor!)) : -1;

  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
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
        <code>
          {visible.map((line, lineIndex) => {
            const cursorHere = lineIndex === cursorLineIndex && frame.cursor;
            const cursorOffset = cursorHere ? line.indexOf(frame.cursor!) + frame.cursor!.length : -1;
            const tokens = tokenizeLine(line, scene.lang);
            const rendered =
              cursorOffset >= 0
                ? tokensWithCursor(tokens, cursorOffset).map((token, i) =>
                    token.type === 'cursor' ? (
                      <motion.span
                        key={`cursor-${i}`}
                        className="code-cursor"
                        aria-hidden="true"
                        initial={reducedMotion ? false : { opacity: 0, scaleY: 0.5 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        transition={reducedMotion ? { duration: 0 } : { duration: 0.16 }}
                      />
                    ) : (
                      <span key={i} className={`tok tok-${token.type}`}>
                        {token.text}
                      </span>
                    ),
                  )
                : tokens.map((token, i) => (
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
