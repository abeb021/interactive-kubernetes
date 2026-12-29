import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { Section } from '../content/types';
import type { ParsedTranscript, SectionTimeline, WordToken } from '../guide/transcript';
import { buildTimeline } from '../guide/transcript';

const pad2 = (n: number) => String(n).padStart(2, '0');

type WordState = 'past' | 'active' | 'upcoming';

function activeWordIndexAt(parsed: ParsedTranscript, timeMs: number): number {
  let index = -1;
  for (let i = 0; i < parsed.words.length; i += 1) {
    if (parsed.words[i].start <= timeMs) index = i;
    else break;
  }
  return index;
}

const SPRING_ACTIVE = { type: 'spring' as const, visualDuration: 0.28, bounce: 0 };
const SPRING_PAST = { type: 'spring' as const, visualDuration: 1.3, bounce: 0 };

function wordOpacity(state: WordState, playing: boolean): number {
  if (state === 'active') return 1;
  if (playing) return state === 'past' ? 0.55 : 0.3;
  return state === 'past' ? 0.68 : 0.42;
}

function AnimatedWord({
  word,
  state,
  playing,
  reducedMotion,
  onSeek,
}: {
  word: WordToken;
  state: WordState;
  playing: boolean;
  reducedMotion: boolean;
  onSeek: ((timeMs: number) => void) | null;
}) {
  const glow = state === 'active' && playing && !reducedMotion;
  return (
    <motion.span
      className={`tx-word is-${state}`}
      data-word-index={word.index}
      data-word-state={state}
      data-active-word={state === 'active' ? 'true' : undefined}
      initial={false}
      animate={{
        opacity: wordOpacity(state, playing),
        textShadow: glow ? '0 0 14px rgba(122,162,255,0.6)' : '0 0 0px rgba(122,162,255,0)',
      }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              opacity: state === 'past' ? SPRING_PAST : SPRING_ACTIVE,
              textShadow: { duration: 0.2 },
            }
      }
      style={{ willChange: 'opacity' }}
      onClick={
        onSeek
          ? (event) => {
              event.stopPropagation();
              onSeek(word.start);
            }
          : undefined
      }
    >
      {word.text}
    </motion.span>
  );
}

const Word = memo(AnimatedWord);

function renderTokens(
  parsed: ParsedTranscript,
  isActive: boolean,
  activeWordIndex: number,
  playing: boolean,
  reducedMotion: boolean,
  onSeek: ((timeMs: number) => void) | null,
): ReactNode {
  return parsed.paragraphs.map((paragraph) => (
    <p className="tx-p" key={paragraph.index}>
      {paragraph.tokens.map((token, tokenIndex) => {
        const stateFor = (word: WordToken): WordState => {
          if (activeWordIndex < 0) return 'upcoming';
          if (word.index < activeWordIndex) return 'past';
          if (word.index === activeWordIndex) return 'active';
          return 'upcoming';
        };
        const content = token.words.map((word, wordIndex) => (
          <span key={word.index}>
            {wordIndex > 0 ? ' ' : ''}
            {isActive ? (
              <Word
                word={word}
                state={stateFor(word)}
                playing={playing}
                reducedMotion={reducedMotion}
                onSeek={onSeek}
              />
            ) : (
              <span className="tx-word is-inactive" data-word-index={word.index}>
                {word.text}
              </span>
            )}
          </span>
        ));
        let wrapped: ReactNode = content;
        if (token.style === 'code') wrapped = <code className="tx-code">{content}</code>;
        else if (token.style === 'bold') wrapped = <strong>{content}</strong>;
        else if (token.style === 'italic') wrapped = <em>{content}</em>;
        return (
          <span key={tokenIndex}>
            {tokenIndex > 0 ? ' ' : ''}
            {wrapped}
          </span>
        );
      })}
    </p>
  ));
}

const SectionRow = memo(function SectionRow({
  section,
  timeline,
  index,
  isActive,
  activeWordIndex,
  isPlaying,
  isDone,
  reducedMotion,
  onSelectSection,
  onWordSeek,
}: {
  section: Section;
  timeline: SectionTimeline;
  index: number;
  isActive: boolean;
  activeWordIndex: number;
  isPlaying: boolean;
  isDone: boolean;
  reducedMotion: boolean;
  onSelectSection: (index: number) => void;
  onWordSeek: (timeMs: number) => void;
}) {
  const handleClick = useCallback(() => {
    onSelectSection(index);
  }, [index, onSelectSection]);

  return (
    <div
      className={`tx-row${isActive ? ' is-active' : ''}`}
      data-section-index={index}
      data-section-id={section.id}
      data-active={isActive ? 'true' : undefined}
      data-testid={`section-${section.id}`}
      aria-current={isActive ? 'step' : undefined}
      onClick={handleClick}
    >
      <div className="tx-meta">
        <span className="tx-index">{pad2(index + 1)}</span>
        <span className="tx-title">{section.title}</span>
        {isDone && (
          <span className="tx-done" aria-label="Section complete">
            ✓
          </span>
        )}
      </div>
      <div className="tx-body">
        {renderTokens(timeline.parsed, isActive, activeWordIndex, isPlaying, reducedMotion, isActive ? onWordSeek : null)}
      </div>
    </div>
  );
});

export function Transcript({
  sections,
  sectionIndex,
  timeMs,
  doneSections,
  isPlaying,
  reducedMotion,
  onSelectSection,
  onTogglePlay,
  onWordSeek,
}: {
  sections: Section[];
  sectionIndex: number;
  timeMs: number;
  doneSections: Record<string, true>;
  isPlaying: boolean;
  reducedMotion: boolean;
  onSelectSection: (index: number) => void;
  onTogglePlay: () => void;
  onWordSeek: (timeMs: number) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstScroll = useRef(true);
  const timelines = useMemo(() => sections.map((section) => buildTimeline(section)), [sections]);
  const activeTimeline = timelines[Math.min(sectionIndex, timelines.length - 1)];
  const activeWordIndex = activeTimeline ? activeWordIndexAt(activeTimeline.parsed, timeMs) : -1;

  const handleSelect = useCallback(
    (index: number) => {
      if (index === sectionIndex) {
        onTogglePlay();
        return;
      }
      onSelectSection(index);
    },
    [onSelectSection, onTogglePlay, sectionIndex],
  );

  // Keep the active section in view inside the prose pane.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const isScrollable = container.scrollHeight > container.clientHeight + 24;
    if (!isScrollable) {
      firstScroll.current = false;
      return;
    }
    const target = container.querySelector<HTMLElement>(`[data-section-index="${sectionIndex}"]`);
    if (!target) return;
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const desired = container.scrollTop + (tRect.top - cRect.top) - 16;
    const immediate = firstScroll.current || reducedMotion;
    firstScroll.current = false;
    container.scrollTo({ top: Math.max(0, desired), behavior: immediate ? 'auto' : 'smooth' });
  }, [sectionIndex, reducedMotion]);

  // Follow the spoken word smoothly without jumping on every frame.
  useEffect(() => {
    if (activeWordIndex < 0) return;
    const container = scrollRef.current;
    if (!container) return;
    if (container.scrollHeight <= container.clientHeight + 24) return;
    const el = container.querySelector<HTMLElement>('[data-active-word="true"]');
    if (!el) return;
    const cRect = container.getBoundingClientRect();
    const wRect = el.getBoundingClientRect();
    const topGuard = cRect.top + 84;
    const bottomGuard = cRect.bottom - 76;
    let delta = 0;
    if (wRect.top < topGuard) delta = wRect.top - topGuard - 30;
    else if (wRect.bottom > bottomGuard) delta = wRect.bottom - bottomGuard + 30;
    if (delta !== 0) {
      container.scrollTo({
        top: Math.max(0, container.scrollTop + delta),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [activeWordIndex, sectionIndex, reducedMotion]);

  return (
    <div className="tx-scroll" ref={scrollRef}>
      <div className="tx-list">
        {sections.map((section, index) => {
          const isActive = index === sectionIndex;
          return (
            <SectionRow
              key={section.id}
              section={section}
              timeline={timelines[index]}
              index={index}
              isActive={isActive}
              activeWordIndex={isActive ? activeWordIndex : -1}
              isPlaying={isActive ? isPlaying : false}
              isDone={Boolean(doneSections[section.id])}
              reducedMotion={reducedMotion}
              onSelectSection={handleSelect}
              onWordSeek={onWordSeek}
            />
          );
        })}
      </div>
    </div>
  );
}
