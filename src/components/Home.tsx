import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BOOK } from '../book';
import { LEVELS } from '../content/levels';
import type { Chapter } from '../content/types';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import type { ProgressState } from '../hooks/useProgress';
import { DotGrid } from './DotGrid';
import { ProgressRing } from './ProgressRing';
import { RingBadge } from './RingBadge';
import { Topbar } from './Topbar';

const ADJECTIVES = ['Short', 'Guided', 'Hands-on', 'Quiet', 'Practical'];

function RotatingIntro() {
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setIndex((value) => (value + 1) % ADJECTIVES.length), 2600);
    return () => window.clearInterval(id);
  }, [reduced]);

  return (
    <span className="rotating-intro">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={ADJECTIVES[index]}
          className="rotating-intro-word"
          initial={reduced ? false : { opacity: 0, y: 5, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={reduced ? undefined : { opacity: 0, y: -5, filter: 'blur(4px)' }}
          transition={{ duration: reduced ? 0 : 0.28, ease: 'easeOut' }}
        >
          {ADJECTIVES[index]}
        </motion.span>
      </AnimatePresence>{' '}
      Kubernetes lessons
    </span>
  );
}

function chapterStats(chapter: Chapter, progress: ProgressState) {
  const marks = progress.sections[chapter.id] ?? {};
  const rawDone = chapter.sections.filter((section) => marks[section.id]).length;
  const total = chapter.sections.length;
  const complete = Boolean(progress.completed[chapter.id]);
  return { done: complete ? total : rawDone, total, complete };
}

function findContinueTarget(chapters: Chapter[], progress: ProgressState) {
  for (const chapter of chapters) {
    if (progress.completed[chapter.id]) continue;
    const marks = progress.sections[chapter.id] ?? {};
    const next = chapter.sections.find((section) => !marks[section.id]);
    if (next) return { chapter, section: next };
    const checkpoint = chapter.sections.find((section) => section.checkpoint) ?? chapter.sections[chapter.sections.length - 1];
    return { chapter, section: checkpoint };
  }
  return null;
}

export function Home({
  chapters,
  progress,
  onReset,
}: {
  chapters: Chapter[];
  progress: ProgressState;
  onReset: () => void;
}) {
  const ordered = useMemo(() => [...chapters].sort((a, b) => a.order - b.order), [chapters]);
  const stats = useMemo(() => {
    const map = new Map<string, ReturnType<typeof chapterStats>>();
    for (const chapter of ordered) map.set(chapter.id, chapterStats(chapter, progress));
    return map;
  }, [ordered, progress]);

  const target = findContinueTarget(ordered, progress);
  const hasAnyDone = Array.from(stats.values()).some((stat) => stat.done > 0 || stat.complete);
  const continueLabel = target ? (hasAnyDone ? 'Continue' : 'Get Started') : 'All caught up';
  const continueHref = target
    ? `#/lesson/${target.chapter.id}/${target.section.id}`
    : undefined;
  const targetHref = (chapter: Chapter) =>
    target && target.chapter.id === chapter.id && continueHref
      ? continueHref
      : `#/lesson/${chapter.id}`;

  const [confirmReset, setConfirmReset] = useState(false);
  const resetTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    },
    [],
  );

  return (
    <div className="site-column-wrap">
      <div className="site-column" data-testid="home">
        <Topbar active="home" />

        <section className="home-hero" aria-label="Kubernetes study book">
          <DotGrid baseOpacity={0.12} interactive ambient />
          <RingBadge />
        </section>

        <div className="home-strip">
          <p className="home-strip-main">
            <RotatingIntro />
          </p>
          <p className="home-strip-sub">Free, open source, and saved locally in your browser.</p>
        </div>

        <div className="list-head">
          <h1 className="list-head-label">Chapters</h1>
          {continueHref ? (
            <a className="continue-btn" href={continueHref} data-testid="hero-continue">
              <span>{continueLabel}</span>
              <span aria-hidden="true">→</span>
            </a>
          ) : (
            <button type="button" className="continue-btn" disabled data-testid="hero-continue">
              <span>{continueLabel}</span>
              <span aria-hidden="true">✓</span>
            </button>
          )}
        </div>

        <div className="chapter-list">
          {LEVELS.map((level) => {
            const items = ordered.filter((chapter) => chapter.level === level.id);
            if (!items.length) return null;
            return (
              <div className="level-group" key={level.id}>
                <div className="level-row">
                  <span>{level.name}</span>
                  <span className="level-count">{items.length} chapters</span>
                </div>
                {items.map((chapter) => {
                  const stat = stats.get(chapter.id)!;
                  const isTarget = target?.chapter.id === chapter.id;
                  return (
                    <a
                      key={chapter.id}
                      href={targetHref(chapter)}
                      className={`chapter-row${isTarget ? ' is-target' : ''}${stat.complete ? ' is-complete' : ''}`}
                      data-testid={`chapter-row-${chapter.id}`}
                      data-complete={stat.complete ? 'true' : 'false'}
                    >
                      <span className="chapter-row-copy">
                        <span className="chapter-row-title">{chapter.title}</span>
                        <span className="chapter-row-sub">{chapter.subtitle}</span>
                      </span>
                      <span className="chapter-row-progress" aria-label={`${stat.done} of ${stat.total} sections complete`}>
                        <span className="chapter-row-count">
                          {stat.done}/{stat.total}
                        </span>
                        <ProgressRing completed={stat.done} total={stat.total} />
                      </span>
                    </a>
                  );
                })}
              </div>
            );
          })}
        </div>

        <footer className="site-footer">
          <span className="footer-note">© {new Date().getFullYear()} {BOOK.author}</span>
          <span className="footer-links">
            <button
              type="button"
              className="footer-link"
              data-testid="reset-progress"
              onClick={() => {
                if (confirmReset) {
                  onReset();
                  setConfirmReset(false);
                  if (resetTimer.current) window.clearTimeout(resetTimer.current);
                } else {
                  setConfirmReset(true);
                  if (resetTimer.current) window.clearTimeout(resetTimer.current);
                  resetTimer.current = window.setTimeout(() => setConfirmReset(false), 4000);
                }
              }}
            >
              {confirmReset ? 'Click again to reset' : 'Reset progress'}
            </button>
            <a className="footer-link" href="#/labs">
              Labs
            </a>
            <a className="footer-link" href={BOOK.portfolioUrl} target="_blank" rel="noopener noreferrer">
              abeb.tech ↗
            </a>
          </span>
        </footer>
      </div>
    </div>
  );
}
