import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CHAPTERS } from '../content/chapters';
import { DIAGRAMS } from '../content/diagrams';
import type { Chapter } from '../content/types';
import { useChapterPlayer } from '../hooks/useChapterPlayer';
import { navigate } from '../hooks/useHashRoute';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import type { ProgressState } from '../hooks/useProgress';
import { LABS } from '../labs/registry';
import { BOOK } from '../book';
import { sound } from '../lib/sound';
import { Celebration } from './Celebration';
import { ChapterDiagram } from './ChapterDiagram';
import { CheckpointQuiz } from './CheckpointQuiz';
import { CodePanel } from './CodePanel';
import { DotGrid } from './DotGrid';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CloseIcon,
  HomeIcon,
  KeyboardIcon,
  PauseIcon,
  PlayIcon,
  RestartIcon,
} from './Icons';
import { LabEmbed } from './Labs';
import { SelectorDemo } from './SelectorDemo';
import { SoundToggle } from './SoundToggle';
import { Transcript } from './Transcript';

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
    scrollDrive,
  } = controller;

  const [outlineOpen, setOutlineOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [burst, setBurst] = useState<{ key: number; kind: 'section' | 'chapter' } | null>(null);
  const burstKey = useRef(0);
  const rightScrollRef = useRef<HTMLDivElement>(null);
  const previousSectionRef = useRef(sectionIndex);
  const gRef = useRef({ pending: false, at: 0 });
  const restartSpinRef = useRef(0);
  const [restartCount, setRestartCount] = useState(0);

  const levelId = chapter.level;
  const diagram = DIAGRAMS[chapter.id];
  const isQuiz = Boolean(section.checkpoint);
  const isLab = Boolean(section.labId);
  const isDemo = section.demo === 'selector';
  const hasCode = Boolean(section.code);
  const chapterComplete = Boolean(progress.completed[chapter.id]);
  const chapterIndex = CHAPTERS.findIndex((item) => item.id === chapter.id);
  const nextChapter = chapterIndex >= 0 ? CHAPTERS[chapterIndex + 1] : undefined;
  const doneCount = chapter.sections.filter((s) => doneSections[s.id]).length;
  const panelClass = isLab ? 'is-lab' : isQuiz ? 'is-quiz' : isDemo ? 'is-demo' : hasCode ? 'is-code' : 'is-diagram';

  // Hash deep link, without adding history entries.
  useEffect(() => {
    const hash = `#/lesson/${chapter.id}/${section.id}`;
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }, [chapter.id, section.id]);

  // Reset right pane scroll; on narrow screens bring the new panel into view.
  useEffect(() => {
    rightScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    const changed = previousSectionRef.current !== sectionIndex;
    previousSectionRef.current = sectionIndex;
    if (changed && window.matchMedia('(max-width: 900px)').matches) {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [sectionIndex, reducedMotion]);

  // Effect-style synth cues: navigation tick on block change, pentatonic note on beat change.
  const soundSectionRef = useRef(sectionIndex);
  const soundBeatRef = useRef(beatIndex);
  useEffect(() => {
    if (soundSectionRef.current !== sectionIndex) {
      soundSectionRef.current = sectionIndex;
      soundBeatRef.current = beatIndex;
      sound.play('nav');
      return;
    }
    if (soundBeatRef.current !== beatIndex) {
      soundBeatRef.current = beatIndex;
      sound.play('step');
    }
  }, [beatIndex, sectionIndex]);

  // Completion celebration when a section finishes or the chapter is passed.
  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 1900);
    return () => window.clearTimeout(timer);
  }, [burst]);

  const doneCountRef = useRef(doneCount);
  useEffect(() => {
    if (doneCount > doneCountRef.current) {
      sound.play('complete');
      if (!reducedMotion) {
        burstKey.current += 1;
        setBurst({ key: burstKey.current, kind: 'section' });
      }
    }
    doneCountRef.current = doneCount;
  }, [doneCount, reducedMotion]);

  const chapterCompleteRef = useRef(chapterComplete);
  useEffect(() => {
    if (chapterComplete && !chapterCompleteRef.current) {
      sound.play('success');
      if (!reducedMotion) {
        burstKey.current += 1;
        setBurst({ key: burstKey.current, kind: 'chapter' });
      }
    }
    chapterCompleteRef.current = chapterComplete;
  }, [chapterComplete, reducedMotion]);

  // Keyboard-first navigation. Arrows step animations; up/down move blocks.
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
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepForward();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepBack();
        return;
      }
      if (event.key === 'j' || event.key === 'ArrowDown') {
        event.preventDefault();
        nextSection();
        return;
      }
      if (event.key === 'k' || event.key === 'ArrowUp') {
        event.preventDefault();
        prevSection();
        return;
      }
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        restartSpinRef.current += 1;
        setRestartCount(restartSpinRef.current);
        restart();
        return;
      }
      if (event.key === '?') {
        event.preventDefault();
        setKeysOpen((value) => !value);
        setOutlineOpen(false);
        return;
      }
      if (event.key === 'Escape') {
        setOutlineOpen(false);
        setKeysOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [firstSection, lastSection, nextSection, pause, prevSection, restart, stepBack, stepForward, togglePlay]);

  const handleRestart = useCallback(() => {
    restartSpinRef.current += 1;
    setRestartCount(restartSpinRef.current);
    restart();
  }, [restart]);

  const progressPct = timeline.duration > 0 ? Math.min(100, (timeMs / timeline.duration) * 100) : 0;
  const playPressed = playing;
  const playAria = reducedMotion
    ? 'Advance one beat (reduced motion)'
    : playing
      ? 'Pause'
      : atEnd
        ? 'Replay section'
        : 'Play section';

  return (
    <div
      className={`chapter-page${isLab ? ' is-lab' : ''}`}
      data-testid="chapter-page"
      data-chapter-id={chapter.id}
      data-level={levelId}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      <div className="sr-only" aria-live="polite" data-testid="section-announcer">
        {`Section ${sectionIndex + 1} of ${sectionCount}: ${section.title}`}
      </div>

      <div className="chapter-frame">
        <header className="chapter-topbar">
          <div className="topbar-left">
            <a className="topbar-icon-btn" href="#/" aria-label="Back to chapters">
              <HomeIcon size={15} />
            </a>
            <button
              type="button"
              className="chapter-title-btn"
              onClick={() => {
                setOutlineOpen((value) => !value);
                setKeysOpen(false);
              }}
              aria-expanded={outlineOpen}
              aria-controls="chapter-outline"
              data-testid="outline-toggle"
            >
              {chapter.title}
            </button>
          </div>
          <div className="topbar-right">
            <span
              className={`topbar-progress${chapterComplete ? ' is-complete' : ''}`}
              aria-label={`${doneCount} of ${sectionCount} sections complete`}
            >
              {chapterComplete ? '✓' : `${doneCount}/${sectionCount}`}
            </span>
            <button
              type="button"
              className={`topbar-icon-btn${keysOpen ? ' is-active' : ''}`}
              aria-label="Keyboard shortcuts"
              aria-expanded={keysOpen}
              aria-controls="chapter-keys"
              onClick={() => {
                setKeysOpen((value) => !value);
                setOutlineOpen(false);
              }}
              data-testid="keys-toggle"
            >
              <KeyboardIcon size={16} />
            </button>
            <SoundToggle className="topbar-icon-btn" />
            <a
              className="topbar-link"
              href={BOOK.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub ↗
            </a>
          </div>

          {(outlineOpen || keysOpen) && (
            <button
              type="button"
              className="overlay-backdrop"
              aria-label="Close overlay"
              tabIndex={-1}
              onClick={() => {
                setOutlineOpen(false);
                setKeysOpen(false);
              }}
            />
          )}

          {outlineOpen && (
            <div className="overlay-panel outline-panel" id="chapter-outline" data-testid="outline-panel">
              <div className="overlay-head">
                <span>Outline</span>
                <button type="button" className="topbar-icon-btn" onClick={() => setOutlineOpen(false)} aria-label="Close outline">
                  <CloseIcon size={14} />
                </button>
              </div>
              <ol className="outline-list">
                {chapter.sections.map((item, index) => {
                  const done = Boolean(doneSections[item.id]);
                  const current = index === sectionIndex;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`outline-item${current ? ' is-current' : ''}${done ? ' is-done' : ''}`}
                        onClick={() => {
                          goToSection(index);
                          setOutlineOpen(false);
                        }}
                        aria-current={current ? 'step' : undefined}
                        data-testid={`outline-item-${item.id}`}
                      >
                        <span className="outline-item-title">{item.title}</span>
                        <span className="outline-item-state" aria-hidden="true">
                          {done ? '✓' : current ? '●' : ''}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {chapter.commands.length > 0 && (
                <details className="outline-commands">
                  <summary>
                    <span>kubectl commands</span>
                    <span className="outline-count">{chapter.commands.length}</span>
                  </summary>
                  <ul>
                    {chapter.commands.map((item) => (
                      <li key={item.command}>
                        <span className="command-label">{item.label}</span>
                        <code>{item.command}</code>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}

          {keysOpen && (
            <div className="overlay-panel keys-panel" id="chapter-keys" data-testid="keys-pop">
              <div className="overlay-head">
                <span>Keyboard</span>
                <button type="button" className="topbar-icon-btn" onClick={() => setKeysOpen(false)} aria-label="Close shortcuts">
                  <CloseIcon size={14} />
                </button>
              </div>
              <dl className="keys-list">
                <div><dt><kbd>Space</kbd></dt><dd>play / pause (step in reduced motion)</dd></div>
                <div><dt><kbd>↑</kbd> <kbd>↓</kbd> or <kbd>k</kbd> <kbd>j</kbd></dt><dd>previous / next block</dd></div>
                <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>previous / next animation step</dd></div>
                <div><dt><kbd>r</kbd></dt><dd>restart block</dd></div>
                <div><dt><kbd>g</kbd> <kbd>g</kbd> / <kbd>G</kbd></dt><dd>first / last block (Home / End)</dd></div>
                <div><dt><kbd>g</kbd> <kbd>h</kbd></dt><dd>go home</dd></div>
                <div><dt><kbd>?</kbd></dt><dd>toggle this panel</dd></div>
              </dl>
            </div>
          )}
        </header>

        <div className={`chapter-split${isLab ? ' is-lab' : ''}`} id="chapter-workspace">
          <section className="chapter-left" aria-label="Chapter transcript">
            <DotGrid className="chapter-dots" baseOpacity={0.045} ambient={false} interactive={false} />
            <Transcript
              sections={chapter.sections}
              sectionIndex={sectionIndex}
              timeMs={timeMs}
              doneSections={doneSections}
              isPlaying={playing}
              reducedMotion={reducedMotion}
              onSelectSection={goToSection}
              onTogglePlay={togglePlay}
              onPause={pause}
              onWordSeek={wordSeek}
              onScrollDrive={scrollDrive}
            />

            <footer className="chapter-transport" data-testid="player-controls">
              <button type="button" className="transport-btn" onClick={handleRestart} aria-label="Restart section" title="Restart (r)" data-testid="restart">
                <motion.span
                  key={restartCount}
                  animate={{ rotate: reducedMotion ? 0 : -360 }}
                  transition={reducedMotion ? { duration: 0 } : { type: 'spring', visualDuration: 0.5, bounce: 0.35 }}
                  style={{ display: 'inline-flex' }}
                >
                  <RestartIcon size={15} />
                </motion.span>
              </button>
              <button
                type="button"
                className="transport-btn transport-play"
                onClick={togglePlay}
                aria-label={playAria}
                aria-pressed={playPressed}
                title={reducedMotion ? 'Step (reduced motion)' : 'Play / pause (Space)'}
                data-testid="play-toggle"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={reducedMotion ? 'step' : playing ? 'pause' : 'play'}
                    initial={reducedMotion ? false : { scale: 0.5, opacity: 0, filter: 'blur(3px)' }}
                    animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                    exit={reducedMotion ? undefined : { scale: 0.5, opacity: 0, filter: 'blur(3px)' }}
                    transition={reducedMotion ? { duration: 0 } : { type: 'spring', visualDuration: 0.24, bounce: 0.2 }}
                    style={{ display: 'inline-flex' }}
                  >
                    {playing && !reducedMotion ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
                  </motion.span>
                </AnimatePresence>
              </button>

              <div className="transport-scrub">
                <input
                  type="range"
                  className="scrubber"
                  min={0}
                  max={Math.max(1, Math.round(timeline.duration))}
                  step={20}
                  value={Math.min(Math.round(timeMs), Math.round(timeline.duration))}
                  onChange={(event) => seek(Number(event.target.value))}
                  aria-label="Section progress"
                  data-testid="scrubber"
                  style={{ '--progress': `${progressPct}%` } as CSSProperties}
                />
                <div className="scrub-marks" aria-hidden="true">
                  {timeline.stepTimes.map((time, index) => (
                    <span
                      key={index}
                      className={`scrub-mark${time <= timeMs + 30 ? ' is-past' : ''}`}
                      style={{
                        left: `${timeline.duration > 0 ? Math.min(100, (time / timeline.duration) * 100) : 0}%`,
                      }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="transport-btn transport-step"
                onClick={stepBack}
                aria-label="Previous animation step"
                title="Previous step (←)"
                data-testid="step-back"
              >
                <ArrowLeftIcon size={14} />
              </button>
              <button
                type="button"
                className="transport-btn transport-step"
                onClick={stepForward}
                aria-label="Next animation step"
                title="Next step (→)"
                data-testid="step-forward"
              >
                <ArrowRightIcon size={14} />
              </button>

              <span className="transport-spacer" aria-hidden="true" />

              <button
                type="button"
                className="transport-btn"
                onClick={firstSection}
                aria-label="First section"
                title="First block (g g / Home)"
                data-testid="first-section"
              >
                «
              </button>
              <button
                type="button"
                className="transport-btn"
                onClick={prevSection}
                aria-label="Previous block"
                title="Previous block (↑ / k)"
                data-testid="prev-section"
              >
                <ArrowUpIcon size={15} />
              </button>
              <span className="transport-count" data-testid="section-count">
                {sectionIndex + 1}/{sectionCount}
              </span>
              <button
                type="button"
                className="transport-btn"
                onClick={nextSection}
                aria-label="Next block"
                title="Next block (↓ / j)"
                data-testid="next-section"
              >
                <ArrowDownIcon size={15} />
              </button>
              <button
                type="button"
                className="transport-btn"
                onClick={lastSection}
                aria-label="Last section"
                title="Last block (G / End)"
                data-testid="last-section"
              >
                »
              </button>
              <button
                type="button"
                className="transport-btn transport-home"
                onClick={() => {
                  pause();
                  navigate('#/');
                }}
                aria-label="Go to chapters home"
                title="Home (g h)"
                data-testid="home"
              >
                <HomeIcon size={14} />
              </button>
              <span className="sr-only" data-testid="beat-readout">
                {reducedMotion ? 'reduced motion · step mode · ' : ''}beat {Math.max(0, beatIndex + 1)}/{beatCount} ·{' '}
                {Math.round(timeMs / 100) / 10}s / {Math.round(timeline.duration / 100) / 10}s
              </span>
            </footer>
          </section>

          <section className="chapter-right" aria-label="Synchronized code and interactive demo">
            <div className="right-scroll" ref={rightScrollRef}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={section.id}
                  className={`right-panel ${panelClass}`}
                  data-section-id={section.id}
                  initial={reducedMotion ? false : { opacity: 0, filter: 'blur(4px)', y: 6 }}
                  animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, filter: 'blur(4px)', y: -4 }}
                  transition={reducedMotion ? { duration: 0 } : { duration: 0.24, ease: 'easeOut' }}
                >
                  <h2 className="sr-only" data-testid="section-heading">
                    {section.title}
                  </h2>

                  {isLab && section.labId ? (
                    <LabEmbed labId={section.labId} labs={LABS} />
                  ) : isQuiz ? (
                    <div className="quiz-panel">
                      <CheckpointQuiz
                        chapter={chapter}
                        completed={chapterComplete}
                        savedChoice={progress.quiz[chapter.id]}
                        onQuiz={onQuiz}
                        onPass={onComplete}
                      />
                      {chapterComplete && (
                        <div className="chapter-done" data-testid="chapter-complete-card">
                          <span className="chapter-done-text">Chapter complete.</span>
                          {nextChapter ? (
                            <a className="chapter-done-link" href={`#/lesson/${nextChapter.id}`}>
                              Next: {nextChapter.title} →
                            </a>
                          ) : (
                            <a className="chapter-done-link" href="#/">
                              Back to chapters →
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ) : hasCode && section.code ? (
                    <CodePanel
                      key={`${section.id}-code`}
                      scene={section.code}
                      frameIndex={frameIndex}
                      reducedMotion={reducedMotion}
                    />
                  ) : isDemo ? (
                    <SelectorDemo />
                  ) : diagram ? (
                    <ChapterDiagram spec={diagram} stepIndex={section.diagramStep ?? sectionIndex} />
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>
        </div>
      </div>

      {burst && (
        <Celebration key={burst.key} kind={burst.kind} reducedMotion={reducedMotion} />
      )}
    </div>
  );
}
