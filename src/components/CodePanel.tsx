import { useMemo, useRef, useState } from 'react';
import type { CodeScene } from '../content/types';
import { tokenizeLine } from '../guide/highlight';

interface Frame {
  source: string;
  lines: string[];
  reveal: number;
  focus?: string[];
  annotation?: string;
}

function buildFrames(scene: CodeScene): Frame[] {
  const baseLines = scene.source.replace(/\s+$/, '').split('\n');
  let source = baseLines.join('\n');
  let lines = baseLines;
  let reveal = Math.min(baseLines.length, scene.baseReveal ?? baseLines.length);
  const frames: Frame[] = [{ source, lines, reveal }];

  for (const step of scene.steps ?? []) {
    let focus = step.focus;
    let annotation = step.annotation;
    if (step.source !== undefined) {
      source = step.source.replace(/\s+$/, '');
      lines = source.split('\n');
      reveal = step.reveal !== undefined ? step.reveal : lines.length;
    } else if (step.reveal !== undefined) {
      reveal = step.reveal;
    }
    reveal = Math.max(0, Math.min(lines.length, reveal));
    frames.push({ source, lines, reveal, focus, annotation });
  }
  return frames;
}

export function CodePanel({
  scene,
  frameIndex,
  onStepForward,
  onStepBack,
}: {
  scene: CodeScene;
  frameIndex: number;
  onStepForward?: () => void;
  onStepBack?: () => void;
}) {
  const frames = useMemo(() => buildFrames(scene), [scene]);
  const frame = frames[Math.max(0, Math.min(frames.length - 1, frameIndex))];
  const totalSteps = frames.length - 1;
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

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
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const focus = frame.focus?.filter(Boolean) ?? [];
  const hasFocus = focus.length > 0;
  const visible = frame.lines.slice(0, frame.reveal);

  return (
    <figure
      className="code-panel"
      data-testid="code-panel"
      data-lang={scene.lang}
      data-frame={frameIndex}
      data-total-steps={totalSteps}
    >
      <figcaption className="code-head">
        <div className="code-head-main">
          <span className="code-lang">{scene.lang}</span>
          <span className="code-label">{scene.label ?? 'code'}</span>
        </div>
        <div className="code-head-actions">
          {totalSteps > 0 && (
            <span className="code-step-count" data-testid="code-step-count">
              step {Math.min(frameIndex, totalSteps)}/{totalSteps}
            </span>
          )}
          <button type="button" className="code-copy" onClick={copy} aria-live="polite">
            {copied ? 'copied ✓' : 'copy'}
          </button>
        </div>
      </figcaption>

      <pre className="code-pre" tabIndex={0} aria-label={`${scene.label ?? scene.lang} code sample`}>
        <code>
          {visible.map((line, i) => {
            const focused = hasFocus && focus.some((f) => line.includes(f));
            const cls = ['code-line'];
            if (hasFocus) cls.push(focused ? 'is-focused' : 'is-dim');
            return (
              <span
                key={`${i}-${line}`}
                className={cls.join(' ')}
                data-line={i + 1}
                data-focused={focused ? 'true' : undefined}
              >
                <span className="code-ln" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="code-text">
                  {line.length === 0
                    ? '\u00a0'
                    : tokenizeLine(line, scene.lang).map((token, ti) => (
                        <span key={ti} className={`tok tok-${token.type}`}>
                          {token.text}
                        </span>
                      ))}
                </span>
              </span>
            );
          })}
        </code>
      </pre>

      <div className="code-foot">
        <div
          className={`code-annotation${frame.annotation ? ' has-text' : ''}`}
          key={frame.annotation ?? 'empty'}
          aria-live="polite"
        >
          {frame.annotation ? (
            <>
              <span className="code-annotation-mark" aria-hidden="true">
                ▸
              </span>
              <span>{frame.annotation}</span>
            </>
          ) : (
            <span className="code-annotation-hint">
              {totalSteps > 0 ? 'Press play, or step through code with Alt + →' : 'Reference snippet'}
            </span>
          )}
        </div>
        {totalSteps > 0 && (onStepBack || onStepForward) && (
          <div className="code-step-buttons">
            <button
              type="button"
              className="mini-btn"
              onClick={onStepBack}
              aria-label="Previous code step"
              title="Previous step (Alt + ←)"
            >
              −
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={onStepForward}
              aria-label="Next code step"
              title="Next step (Alt + →)"
            >
              +
            </button>
          </div>
        )}
      </div>
    </figure>
  );
}
