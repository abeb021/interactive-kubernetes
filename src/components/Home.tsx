import { useEffect, useMemo, useRef, useState } from 'react';
import { BOOK } from '../book';
import { LEVELS } from '../content/levels';
import type { Chapter } from '../content/types';
import type { ProgressState } from '../hooks/useProgress';
import type { LabEntry } from '../labs/types';
import { RichText } from './RichText';
import WaveField from './WaveField';

const pad2 = (n: number) => String(n).padStart(2, '0');

function useTypewriter(roles: readonly string[]) {
  const [text, setText] = useState(roles[0] ?? '');
  const rolesRef = useRef<readonly string[]>(roles);
  rolesRef.current = roles;
  useEffect(() => {
    const list = rolesRef.current;
    if (!list.length) {
      setText('');
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setText(list[0] ?? '');
      return;
    }
    let roleIndex = 0;
    let charIndex = 0;
    let mode: 'typing' | 'deleting' = 'typing';
    let timer = 0;
    const tick = () => {
      const current = list[roleIndex] ?? '';
      if (mode === 'typing') {
        charIndex += 1;
        setText(current.slice(0, charIndex));
        if (charIndex >= current.length) {
          timer = window.setTimeout(() => {
            mode = 'deleting';
            tick();
          }, 1600);
        } else {
          timer = window.setTimeout(tick, 66 + Math.random() * 34);
        }
        return;
      }
      charIndex -= 1;
      setText(current.slice(0, Math.max(0, charIndex)));
      if (charIndex <= 0) {
        timer = window.setTimeout(() => {
          roleIndex = (roleIndex + 1) % list.length;
          mode = 'typing';
          tick();
        }, 260);
      } else {
        timer = window.setTimeout(tick, 34);
      }
    };
    timer = window.setTimeout(tick, 450);
    return () => window.clearTimeout(timer);
  }, []);
  return text;
}

interface ChapterStats {
  total: number;
  done: number;
  complete: boolean;
  pct: number;
}

function statsOf(chapter: Chapter, progress: ProgressState): ChapterStats {
  const total = chapter.sections.length;
  const marks = progress.sections[chapter.id] ?? {};
  const done = chapter.sections.filter((section) => marks[section.id]).length;
  const complete = Boolean(progress.completed[chapter.id]);
  return {
    total,
    done,
    complete,
    pct: complete ? 100 : total ? Math.round((done / total) * 100) : 0,
  };
}

function continueTarget(chapters: Chapter[], progress: ProgressState) {
  const last = progress.last;
  if (last) {
    const chapter = chapters.find((item) => item.id === last.chapterId);
    if (chapter && !progress.completed[chapter.id]) {
      const marks = progress.sections[chapter.id] ?? {};
      const saved = chapter.sections.find((section) => section.id === last.sectionId);
      const nextOpen = chapter.sections.find((section) => !marks[section.id]);
      return { chapter, section: saved ?? nextOpen ?? chapter.sections[0] };
    }
  }
  const nextChapter = chapters.find((item) => !progress.completed[item.id]);
  if (!nextChapter) return null;
  const marks = progress.sections[nextChapter.id] ?? {};
  const nextSection = nextChapter.sections.find((section) => !marks[section.id]) ?? nextChapter.sections[0];
  return { chapter: nextChapter, section: nextSection };
}

export function Home({
  chapters,
  labs,
  accent,
  progress,
  onReset,
}: {
  chapters: Chapter[];
  labs: Record<string, LabEntry>;
  accent: string;
  progress: ProgressState;
  onReset: () => void;
}) {
  const ordered = useMemo(() => [...chapters].sort((a, b) => a.order - b.order), [chapters]);
  const role = useTypewriter(BOOK.heroRoles);
  const labList = useMemo(() => Object.values(labs), [labs]);
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const resetRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (resetRef.current) window.clearTimeout(resetRef.current);
    },
    [],
  );

  const stats = useMemo(() => {
    const map = new Map<string, ChapterStats>();
    for (const chapter of ordered) map.set(chapter.id, statsOf(chapter, progress));
    return map;
  }, [ordered, progress]);

  const totalSections = ordered.reduce((sum, chapter) => sum + chapter.sections.length, 0);
  const doneSections = ordered.reduce((sum, chapter) => sum + (stats.get(chapter.id)?.done ?? 0), 0);
  const completedChapters = ordered.filter((chapter) => progress.completed[chapter.id]).length;
  const overallPct = totalSections ? Math.round((doneSections / totalSections) * 100) : 0;
  const target = continueTarget(ordered, progress);
  const hasProgress = doneSections > 0 || completedChapters > 0;
  const allComplete = completedChapters === ordered.length;

  const filtered = ordered.filter((chapter) => levelFilter === 'all' || chapter.level === levelFilter);

  const continueHref = target
    ? `#/lesson/${target.chapter.id}` + (target.section ? `/${target.section.id}` : '')
    : '#curriculum';

  return (
    <div className="home">
      <section className="hero-plate" data-testid="hero">
        <WaveField accent={accent} />
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-canvas">
          <div className="command-prompt" aria-hidden="true">
            <div>
              <span className="u">{BOOK.promptUser}</span> <span className="p">{BOOK.promptPath}</span>
            </div>
            <div>
              <span className="u">❯</span> <span className="c">{BOOK.command}</span>
            </div>
          </div>
          <h1 className="hero-title">{BOOK.title}</h1>
          <div className="hero-role-line" aria-label="Topics">
            <span>{role}</span>
            <span className="hero-caret" aria-hidden="true" />
          </div>
          <p className="hero-lede">{BOOK.heroLede}</p>
          <div className="hero-actions">
            <a className="btn btn-ink" href={continueHref} data-testid="hero-continue">
              {allComplete ? 'Review chapters' : hasProgress ? 'Continue' : 'Start learning'} →
            </a>
            <a className="btn btn-ghost" href="#curriculum">
              Browse chapters
            </a>
            <a className="btn btn-ghost" href="#/labs">
              Open labs
            </a>
          </div>
          {target && hasProgress && !allComplete && (
            <p className="hero-continue-note">
              <span className="anno anno-weak">continue</span>{' '}
              <a href={continueHref}>
                {pad2(target.chapter.order)} · {target.chapter.title}
                {target.section ? ` — ${target.section.title}` : ''}
              </a>
            </p>
          )}
        </div>
        <div className="hero-stats" aria-label="Book contents">
          <div className="hero-stat">
            <span className="hero-stat-num">{ordered.length}</span>
            <span className="anno anno-weak">chapters</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-num">{LEVELS.length}</span>
            <span className="anno anno-weak">levels</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-num">{totalSections}</span>
            <span className="anno anno-weak">guided sections</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-num">{labList.length}</span>
            <span className="anno anno-weak">live labs</span>
          </div>
        </div>
      </section>

      <section className="home-section" id="curriculum">
        <header className="section-head">
          <div>
            <span className="anno anno-weak">01 · curriculum</span>
            <h2 className="section-title">Chapters</h2>
          </div>
          <div className="section-head-meta">
            <span className="anno anno-weak">
              {completedChapters}/{ordered.length} chapters complete · {doneSections}/{totalSections} sections
            </span>
            <span className="meter meter-wide" aria-hidden="true">
              <i style={{ width: `${overallPct}%` }} />
            </span>
          </div>
        </header>

        <div className="filter-bar" role="group" aria-label="Filter chapters by level">
          <span className="anno anno-weak filter-label">level</span>
          <div className="chip-row">
            <button
              type="button"
              className={`chip${levelFilter === 'all' ? ' is-active' : ''}`}
              aria-pressed={levelFilter === 'all'}
              onClick={() => setLevelFilter('all')}
            >
              All
            </button>
            {LEVELS.map((level) => (
              <button
                key={level.id}
                type="button"
                className={`chip${levelFilter === level.id ? ' is-active' : ''}`}
                aria-pressed={levelFilter === level.id}
                onClick={() => setLevelFilter(level.id)}
              >
                {level.code} {level.name}
              </button>
            ))}
          </div>
        </div>

        <div className="level-list">
          {LEVELS.map((level) => {
            const allInLevel = ordered.filter((chapter) => chapter.level === level.id);
            const items = filtered.filter((chapter) => chapter.level === level.id);
            if (!items.length) return null;
            const levelSections = allInLevel.reduce((sum, chapter) => sum + (stats.get(chapter.id)?.total ?? 0), 0);
            const levelDone = allInLevel.reduce((sum, chapter) => sum + (stats.get(chapter.id)?.done ?? 0), 0);
            const levelComplete = allInLevel.filter((chapter) => progress.completed[chapter.id]).length;
            const levelPct = levelSections ? Math.round((levelDone / levelSections) * 100) : 0;
            return (
              <section className="level-block" key={level.id} aria-labelledby={`level-${level.id}`}>
                <header className="level-head">
                  <div className="level-head-main">
                    <span className="level-code">{level.code}</span>
                    <h3 id={`level-${level.id}`}>{level.name}</h3>
                    <span className="anno anno-weak">{level.tagline}</span>
                  </div>
                  <div className="level-head-meta">
                    <span className="anno anno-weak">
                      {levelComplete}/{allInLevel.length} chapters · {levelDone}/{levelSections} sections
                    </span>
                    <span className="meter" aria-hidden="true">
                      <i style={{ width: `${levelPct}%` }} />
                    </span>
                  </div>
                </header>
                <p className="level-desc">{level.description}</p>
                <div className="chapter-rows">
                  {items.map((chapter) => {
                    const st = stats.get(chapter.id)!;
                    const isComplete = st.complete;
                    const isTarget = target?.chapter.id === chapter.id;
                    const href = isTarget
                      ? `#/lesson/${chapter.id}` + (target?.section ? `/${target.section.id}` : '')
                      : `#/lesson/${chapter.id}`;
                    return (
                      <a
                        key={chapter.id}
                        href={href}
                        className={`chapter-row${isComplete ? ' is-done' : ''}${isTarget ? ' is-target' : ''}`}
                        data-testid={`chapter-row-${chapter.id}`}
                        data-complete={isComplete ? 'true' : 'false'}
                      >
                        <span className="chapter-row-num">{pad2(chapter.order)}</span>
                        <span className="chapter-row-main">
                          <span className="chapter-row-title">
                            {chapter.title}
                            {isTarget && !isComplete && <span className="row-continue">Continue</span>}
                            {isComplete && <span className="row-done">✓</span>}
                          </span>
                          <span className="chapter-row-sub">
                            <RichText text={chapter.subtitle} />
                          </span>
                          <span className="chapter-row-meta">
                            <span className="tag">{chapter.concept}</span>
                            <span className="anno anno-weak">{chapter.sections.length} sections</span>
                            <span className="anno anno-weak">{chapter.minutes} min</span>
                            <span className="chapter-row-meter" aria-hidden="true">
                              <i style={{ width: `${st.pct}%` }} />
                            </span>
                            <span className="anno anno-weak">
                              {st.done}/{st.total} done
                            </span>
                          </span>
                        </span>
                        <span className="chapter-row-state" aria-label={isComplete ? 'Completed' : 'Open chapter'}>
                          {isComplete ? '✓' : '→'}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      <section className="home-section home-section--alt" id="labs">
        <header className="section-head">
          <div>
            <span className="anno anno-weak">02 · practice</span>
            <h2 className="section-title">Interactive labs</h2>
          </div>
          <span className="anno anno-weak">{labList.length} simulators · embedded in chapters</span>
        </header>
        <p className="section-lede">
          Change the inputs and watch the system react. Labs are sandboxes for the mechanisms covered in the chapters —
          they run in this browser and cannot touch a real cluster.
        </p>
        <div className="lab-grid">
          {labList.map((lab, index) => {
            const level = LEVELS.find((item) => item.id === lab.level);
            return (
              <a className="lab-card" href={`#/labs/${lab.id}`} key={lab.id}>
                <div className="lab-card-top">
                  <span className="anno anno-weak">lab {pad2(index + 1)}</span>
                  <span className="anno anno-weak">
                    {level?.code ?? lab.level} · {lab.concept}
                  </span>
                </div>
                <h3>{lab.title}</h3>
                <p>{lab.blurb}</p>
                <span className="text-link">Open simulator →</span>
              </a>
            );
          })}
        </div>
      </section>

      <section className="home-section" id="progress">
        <header className="section-head">
          <div>
            <span className="anno anno-weak">03 · progress</span>
            <h2 className="section-title">Saved in this browser</h2>
          </div>
          <span className="anno anno-weak">localStorage · no account</span>
        </header>
        <div className="progress-panel">
          <div className="progress-ring" aria-hidden="true">
            <span className="progress-big">{overallPct}%</span>
            <span className="anno anno-weak">sections</span>
          </div>
          <div className="progress-copy">
            <p className="section-lede">
              {doneSections === 0
                ? 'Nothing started yet. Open the first chapter and press Space to start the guided narration — progress saves as you go.'
                : `${doneSections} of ${totalSections} sections completed and ${completedChapters} of ${ordered.length} checkpoints passed across ${LEVELS.length} levels.`}
            </p>
            <div className="progress-actions">
              {target && (
                <a className="btn btn-ink" href={continueHref}>
                  {hasProgress ? 'Continue' : 'Start learning'} →
                </a>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (confirmReset) {
                    onReset();
                    setConfirmReset(false);
                  } else {
                    setConfirmReset(true);
                    if (resetRef.current) window.clearTimeout(resetRef.current);
                    resetRef.current = window.setTimeout(() => setConfirmReset(false), 5000);
                  }
                }}
                data-testid="reset-progress"
              >
                {confirmReset ? 'Confirm reset progress' : 'Reset progress'}
              </button>
            </div>
          </div>
        </div>
        <div className="progress-levels">
          {LEVELS.map((level) => {
            const allInLevel = ordered.filter((chapter) => chapter.level === level.id);
            const levelSections = allInLevel.reduce((sum, chapter) => sum + (stats.get(chapter.id)?.total ?? 0), 0);
            const levelDone = allInLevel.reduce((sum, chapter) => sum + (stats.get(chapter.id)?.done ?? 0), 0);
            const pct = levelSections ? Math.round((levelDone / levelSections) * 100) : 0;
            return (
              <div className="progress-level" key={level.id}>
                <div className="progress-level-head">
                  <span className="anno">
                    {level.code} {level.name}
                  </span>
                  <span className="anno anno-weak">
                    {levelDone}/{levelSections} sections · {pct}%
                  </span>
                </div>
                <span className="meter meter-lg" aria-hidden="true">
                  <i style={{ width: `${pct}%` }} />
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="home-section home-section--alt" id="how">
        <header className="section-head">
          <div>
            <span className="anno anno-weak">04 · how it works</span>
            <h2 className="section-title">Read it. Step it. Operate it.</h2>
          </div>
        </header>
        <div className="how-grid">
          <div className="how-card">
            <span className="anno">01 · guided chapters</span>
            <p>
              Prose on the left, code and a step diagram on the right. Press Space and words highlight at reading pace
              while code lines focus, change and dim in sync.
            </p>
          </div>
          <div className="how-card">
            <span className="anno">02 · keyboard first</span>
            <p>
              Space play/pause, j/k next/previous section, Alt+arrows step the animation, r restarts, g g / G jump to
              ends, g h goes home. Reduced-motion mode replaces timers with manual steps.
            </p>
          </div>
          <div className="how-card">
            <span className="anno">03 · labs &amp; checkpoints</span>
            <p>
              Six interactive simulators are embedded where they belong, and every chapter ends with one checkpoint
              that explains the mechanism when you answer.
            </p>
          </div>
        </div>
        <div className="colophon-links">
          <a className="btn btn-ink" href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
            Source on GitHub ↗
          </a>
          <a className="text-link" href={BOOK.portfolioUrl} target="_blank" rel="noopener noreferrer">
            abeb.tech ↗
          </a>
        </div>
      </section>
    </div>
  );
}
