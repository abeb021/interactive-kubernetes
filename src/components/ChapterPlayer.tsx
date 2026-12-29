import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { CHAPTERS } from '../content/chapters';
import { DIAGRAMS } from '../content/diagrams';
import { LEVELS_BY_ID } from '../content/levels';
import type { Chapter } from '../content/types';
import { useChapterPlayer } from '../hooks/useChapterPlayer';
import { navigate } from '../hooks/useHashRoute';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import type { ProgressState } from '../hooks/useProgress';
import { LABS } from '../labs/registry';
import { ChapterDiagram } from './ChapterDiagram';
import { CheckpointQuiz } from './CheckpointQuiz';
import { CodePanel } from './CodePanel';
import { LabEmbed } from './Labs';
import { RichText } from './RichText';
import { SelectorDemo } from './SelectorDemo';
import { Transcript } from './Transcript';

const pad2 = (n: number) => String(n).padStart(2, '0');

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ChapterPlayer({
  chapter,
  initialSectionId,
  progress,
  onSectionComplete,
  onComplete,
  onQuiz,
  onLast,
}: {
  chapter: Chapter;
  initialSectionId?: string;
  progress: ProgressState;
  onSectionComplete: (chapterId: string, sectionId: string) => void;
  onComplete: (chapterId: string) => void;
  onQuiz: (chapterId: string, choice: number) => void;
  onLast: (chapterId: string, sectionId: string) => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const completedSections = progress.sections[chapter.id];
  const initial =
    initialSectionId ??
    (progress.last?.chapterId === chapter.id ? progress.last.sectionId : undefined);

  const controller = useChapterPlayer({
    chapter,
    initialSectionId: initial,
    reducedMotion,
    completedSections,
    onSectionComplete,
    onLast,
  });
  const {
    section,
    sectionIndex,
    sectionCount,
    timeline,
    timeMs,
    playing,
    beatIndex,
    beatCount,
    frameIndex,
    atEnd,
    doneSections,
    togglePlay,
    pause,
    prevSection,
    nextSection,
    goToSection,
    firstSection,
    lastSection,
    restart,
    seek,
    stepForward,
    stepBack,
    wordSeek,
  } = controller;

  const [outlineOpen, setOutlineOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const rightRef = useRef<HTMLDivElement>(null);
  const previousSectionRef = useRef(sectionIndex);
  const gRef = useRef({ pending: false, at: 0 });

  const level = LEVELS_BY_ID[chapter.level];
  const diagram = DIAGRAMS[chapter.id];
  const isQuiz = Boolean(section.checkpoint);
  const isLab = Boolean(section.labId);
  const chapterComplete = Boolean(progress.completed[chapter.id]);
  const chapterIndex = CHAPTERS.findIndex((item) => item.id === chapter.id);
  const nextChapter = chapterIndex >= 0 ? CHAPTERS[chapterIndex + 1] : undefined;
  const doneCount = chapter.sections.filter((s) => doneSections[s.id]).length;

  // Keep the hash deep-link in sync without adding history entries.
  useEffect(() => {
    const hash = `#/lesson/${chapter.id}/${section.id}`;
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }, [chapter.id, section.id]);

  // Scroll the right pane to the top on section change; on narrow screens bring the workspace into view.
  useEffect(() => {
    rightRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    const changed = previousSectionRef.current !== sectionIndex;
    previousSectionRef.current = sectionIndex;
    if (changed && typeof window !== 'undefined' && window.matchMedia('(max-width: 960px)').matches) {
      document.getElementById('chapter-workspace')?.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }, [sectionIndex]);

  // Keyboard-first navigation.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      if (event.metaKey || event.ctrlKey) return;

      if (event.altKey) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          stepForward();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          stepBack();
        }
        return;
      }

      const interactive = Boolean(target?.closest?.('button, a, [role="button"], summary, label'));
      const interactiveControl = Boolean(target?.closest?.('button, [role="button"], summary'));

      if (event.key === ' ' || event.code === 'Space') {
        if (interactiveControl) return;
        event.preventDefault();
        togglePlay();
        return;
      }

      const now = Date.now();
      const g = gRef.current;
      if (event.key === 'g' && !event.shiftKey) {
        if (g.pending && now - g.at < 900) {
          g.pending = false;
          firstSection();
        } else {
          g.pending = true;
          g.at = now;
        }
        return;
      }
      if (event.key === 'h' && g.pending && now - g.at < 900) {
        g.pending = false;
        event.preventDefault();
        pause();
        navigate('#/');
        return;
      }
      g.pending = false;

      if (event.key === 'G' || event.key === 'End') {
        event.preventDefault();
        lastSection();
        return;
      }
      if (event.key === 'Home') {
        event.preventDefault();
        firstSection();
        return;
      }
      if (event.key === 'j' || event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        if (interactive && event.key === 'ArrowRight') return;
        event.preventDefault();
        nextSection();
        return;
      }
      if (event.key === 'k' || event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        if (interactive && event.key === 'ArrowLeft') return;
        event.preventDefault();
        prevSection();
        return;
      }
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        restart();
        return;
      }
      if (event.key === '?') {
        event.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }
      if (event.key === 'Escape') {
        setOutlineOpen(false);
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [firstSection, lastSection, nextSection, pause, prevSection, restart, stepBack, stepForward, togglePlay]);

  const progressPct = timeline.duration > 0 ? Math.min(100, (timeMs / timeline.duration) * 100) : 0;
  const playLabel = reducedMotion ? 'Step ▶' : playing ? 'Pause' : atEnd ? 'Replay' : 'Play';
  const playTitle = reducedMotion
    ? 'Reduced motion: step through one beat at a time (Space)'
    : playing
      ? 'Pause (Space)'
      : atEnd
        ? 'Replay section (Space)'
        : 'Play (Space)';

  return (
    <div
      className="chapter-page"
      data-testid="chapter-page"
      data-chapter-id={chapter.id}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      <div className="sr-only" aria-live="polite" data-testid="section-announcer">
        {`Section ${sectionIndex + 1} of ${sectionCount}: ${section.title}`}
      </div>
      <header className="chapter-topbar">
        <div className="chapter-topbar-row">
          <div className="chapter-id">
            <a className="chapter-crumb" href="#/">
              ← Chapters
            </a>
            <span className="anno anno-weak">
              {level?.code ?? chapter.level} · {level?.name ?? chapter.level} · chapter {pad2(chapter.order)}/
              {pad2(CHAPTERS.length)}
            </span>
          </div>
          <div className="chapter-topbar-actions">
            <span className="chapter-progress" aria-label={`${doneCount} of ${sectionCount} sections complete`}>
              <span className="anno anno-weak">
                {doneCount}/{sectionCount} sections
              </span>
              <span className="meter" aria-hidden="true">
                <i style={{ width: `${sectionCount ? (doneCount / sectionCount) * 100 : 0}%` }} />
              </span>
            </span>
            {chapterComplete && <span className="chip chip-done">completed ✓</span>}
            <button
              type="button"
              className={`outline-toggle${outlineOpen ? ' is-open' : ''}`}
              aria-expanded={outlineOpen}
              aria-controls="chapter-outline"
              onClick={() => setOutlineOpen((v) => !v)}
              data-testid="outline-toggle"
            >
              Outline
            </button>
          </div>
        </div>
        <div className="chapter-title-row">
          <h1>{chapter.title}</h1>
          <span className="anno anno-weak chapter-concept">
            {chapter.concept} · {chapter.minutes} min
          </span>
        </div>
        <p className="chapter-sub">
          <RichText text={chapter.subtitle} />
        </p>

        {outlineOpen && (
          <>
            <button
              type="button"
              className="outline-backdrop"
              aria-label="Close outline"
              tabIndex={-1}
              onClick={() => setOutlineOpen(false)}
            />
            <div className="outline-panel" id="chapter-outline" role="dialog" aria-label="Chapter outline" data-testid="outline-panel">
              <div className="outline-head">
                <span className="anno">Outline · {chapter.title}</span>
                <button type="button" className="mini-btn" onClick={() => setOutlineOpen(false)} aria-label="Close outline">
                  ×
                </button>
              </div>
              <div className="outline-brief">
                <p>{chapter.subtitle}</p>
                {chapter.objectives.length > 0 && (
                  <ul>
                    {chapter.objectives.map((objective, i) => (
                      <li key={i}>
                        <span className="outline-obj-n">{pad2(i + 1)}</span>
                        <span>
                          <RichText text={objective} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <ol className="outline-list">
                {chapter.sections.map((item, i) => {
                  const done = Boolean(doneSections[item.id]);
                  const current = i === sectionIndex;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`outline-item${current ? ' is-current' : ''}${done ? ' is-done' : ''}`}
                        onClick={() => {
                          goToSection(i);
                          setOutlineOpen(false);
                        }}
                        aria-current={current ? 'step' : undefined}
                        data-testid={`outline-item-${item.id}`}
                      >
                        <span className="outline-num">{pad2(i + 1)}</span>
                        <span className="outline-item-main">
                          <span className="outline-kicker">{item.kicker}</span>
                          <span className="outline-item-title">{item.title}</span>
                        </span>
                        <span className="outline-state" aria-hidden="true">
                          {done ? '✓' : current ? '●' : ''}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {chapter.commands.length > 0 && (
                <div className="outline-commands">
                  <span className="anno anno-weak">commands from this chapter</span>
                  <ul>
                    {chapter.commands.map((item) => (
                      <li key={item.command}>
                        <span>{item.label}</span>
                        <code>{item.command}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>
        )}
      </header>

      <div
        className={`chapter-split${isLab ? ' is-lab' : ''}${isQuiz ? ' is-quiz' : ''}`}
        id="chapter-workspace"
      >
        <aside className="chapter-left" aria-label="Chapter transcript">
          <Transcript
            sections={chapter.sections}
            sectionIndex={sectionIndex}
            timeMs={timeMs}
            doneSections={doneSections}
            onSelectSection={(index) => goToSection(index)}
            onWordSeek={wordSeek}
          />
        </aside>

        <section className="chapter-right" aria-label="Synchronized code and interactive demo">
          <div className="chapter-right-scroll" ref={rightRef}>
            <div className="right-head">
              <div className="right-head-main">
                <span className="anno anno-weak">
                  {pad2(sectionIndex + 1)} / {pad2(sectionCount)} · {section.kicker ?? 'Section'}
                </span>
                <h2>{section.title}</h2>
              </div>
              <div className="right-head-meta anno anno-weak">
                {section.code && (
                  <span>
                    code step {Math.min(frameIndex, section.code.steps?.length ?? 0)}/{section.code.steps?.length ?? 0}
                  </span>
                )}
                {!section.code && !isLab && !isQuiz && <span>step diagram</span>}
                {isLab && <span>live simulator</span>}
                {isQuiz && <span>checkpoint</span>}
              </div>
            </div>

            {isLab && section.labId ? (
              <LabEmbed labId={section.labId} labs={LABS} />
            ) : isQuiz ? (
              <>
                <CheckpointQuiz
                  chapter={chapter}
                  completed={chapterComplete}
                  savedChoice={progress.quiz[chapter.id]}
                  onQuiz={onQuiz}
                  onPass={onComplete}
                />
                {chapterComplete && (
                  <div className="chapter-done-card" data-testid="chapter-complete-card">
                    <div>
                      <span className="anno">Chapter complete</span>
                      <p>Nice. The mental model is checked off — keep the momentum going.</p>
                    </div>
                    {nextChapter ? (
                      <a className="btn btn-ink" href={`#/lesson/${nextChapter.id}`}>
                        Next: {nextChapter.title} →
                      </a>
                    ) : (
                      <a className="btn btn-ink" href="#/">
                        Back to chapters →
                      </a>
                    )}
                  </div>
                )}
                {!chapterComplete && nextChapter && (
                  <div className="chapter-next-hint">
                    <span className="anno anno-weak">next chapter</span>
                    <a href={`#/lesson/${nextChapter.id}`}>{nextChapter.title} →</a>
                  </div>
                )}
              </>
            ) : (
              <>
                {section.code && (
                  <CodePanel
                    key={`${section.id}-code`}
                    scene={section.code}
                    frameIndex={frameIndex}
                    onStepBack={stepBack}
                    onStepForward={stepForward}
                  />
                )}
                {section.demo === 'selector' && <SelectorDemo />}
                {diagram && (
                  <ChapterDiagram spec={diagram} stepIndex={sectionIndex} overview={false} />
                )}
                {chapter.commands.length > 0 && (
                  <details className="commands-card">
                    <summary>
                      <span className="anno">kubectl reference</span>
                      <span className="anno anno-weak">{chapter.commands.length} commands</span>
                    </summary>
                    <ul>
                      {chapter.commands.map((item) => (
                        <li key={item.command}>
                          <span className="anno anno-weak">{item.label}</span>
                          <code>{item.command}</code>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      <footer className="player-controls" data-testid="player-controls">
        <div className="controls-timeline">
          <div className="scrub-wrap">
            <input
              type="range"
              className="scrubber"
              min={0}
              max={Math.max(1, Math.round(timeline.duration))}
              step={20}
              value={Math.min(Math.round(timeMs), Math.round(timeline.duration))}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label="Section timeline"
              data-testid="scrubber"
              style={{ '--progress': `${progressPct}%` } as CSSProperties}
            />
            <div className="scrub-marks" aria-hidden="true">
              {timeline.stepTimes.map((t, i) => (
                <span
                  key={i}
                  className={`scrub-mark${t <= timeMs + 30 ? ' is-past' : ''}`}
                  style={{ left: `${timeline.duration > 0 ? Math.min(100, (t / timeline.duration) * 100) : 0}%` }}
                />
              ))}
            </div>
          </div>
          <div className="controls-meta">
            <span className="controls-pos">
              {pad2(sectionIndex + 1)}/{pad2(sectionCount)} · {section.title}
            </span>
            <span className="controls-beat anno anno-weak" data-testid="beat-readout">
              {reducedMotion ? 'reduced motion · step mode' : `beat ${Math.max(0, beatIndex + 1)}/${beatCount}`} ·{' '}
              {formatTime(timeMs)} / {formatTime(timeline.duration)}
            </span>
          </div>
        </div>
        <div className="controls-buttons" role="group" aria-label="Playback controls">
          <button
            type="button"
            className="ctrl-btn"
            data-testid="home"
            title="Go home (g h)"
            aria-label="Go to chapters home"
            onClick={() => {
              pause();
              navigate('#/');
            }}
          >
            Home
          </button>
          <button
            type="button"
            className="ctrl-btn"
            data-testid="first-section"
            title="First section (g g / Home)"
            aria-label="First section"
            onClick={firstSection}
          >
            «
          </button>
          <button
            type="button"
            className="ctrl-btn"
            data-testid="prev-section"
            title="Previous section (k / ↑)"
            aria-label="Previous section"
            onClick={prevSection}
          >
            ‹
          </button>
          <button
            type="button"
            className="ctrl-btn ctrl-play"
            data-testid="play-toggle"
            title={playTitle}
            aria-label={reducedMotion ? 'Advance one beat (reduced motion)' : playing ? 'Pause' : atEnd ? 'Replay section' : 'Play section'}
            aria-pressed={playing}
            onClick={togglePlay}
          >
            {playLabel}
          </button>
          <button
            type="button"
            className="ctrl-btn"
            data-testid="next-section"
            title="Next section (j / ↓)"
            aria-label="Next section"
            onClick={nextSection}
          >
            ›
          </button>
          <button
            type="button"
            className="ctrl-btn"
            data-testid="last-section"
            title="Last section (G / End)"
            aria-label="Last section"
            onClick={lastSection}
          >
            »
          </button>
          <button
            type="button"
            className="ctrl-btn"
            data-testid="restart"
            title="Restart section (r)"
            aria-label="Restart section"
            onClick={restart}
          >
            ↺
          </button>
          <button
            type="button"
            className="ctrl-btn"
            data-testid="step-back"
            title="Previous animation step (Alt + ←)"
            aria-label="Previous animation step"
            onClick={stepBack}
          >
            −1
          </button>
          <button
            type="button"
            className="ctrl-btn"
            data-testid="step-forward"
            title="Next animation step (Alt + →)"
            aria-label="Next animation step"
            onClick={stepForward}
          >
            +1
          </button>
          <button
            type="button"
            className="ctrl-btn ctrl-keys"
            data-testid="keys-toggle"
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            aria-expanded={helpOpen}
            onClick={() => setHelpOpen((v) => !v)}
          >
            ?
          </button>
        </div>
        {helpOpen && (
          <div className="keys-pop" role="dialog" aria-label="Keyboard shortcuts" data-testid="keys-pop">
            <div className="keys-pop-head">
              <span className="anno">Keyboard shortcuts</span>
              <button type="button" className="mini-btn" onClick={() => setHelpOpen(false)} aria-label="Close shortcuts">
                ×
              </button>
            </div>
            <dl>
              <div><dt><kbd>Space</kbd></dt><dd>play / pause (or step in reduced-motion mode)</dd></div>
              <div><dt><kbd>j</kbd> / <kbd>↓</kbd></dt><dd>next section</dd></div>
              <div><dt><kbd>k</kbd> / <kbd>↑</kbd></dt><dd>previous section</dd></div>
              <div><dt><kbd>Alt</kbd> + <kbd>←</kbd> / <kbd>→</kbd></dt><dd>previous / next animation step</dd></div>
              <div><dt><kbd>r</kbd></dt><dd>restart section</dd></div>
              <div><dt><kbd>g</kbd> <kbd>g</kbd> / <kbd>G</kbd></dt><dd>first / last section (Home / End)</dd></div>
              <div><dt><kbd>g</kbd> <kbd>h</kbd></dt><dd>go to chapters home</dd></div>
              <div><dt><kbd>?</kbd></dt><dd>toggle this panel</dd></div>
            </dl>
          </div>
        )}
      </footer>
    </div>
  );
}
