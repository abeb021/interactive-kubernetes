import { Fragment, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Section } from '../content/types';
import type { ParsedTranscript, TranscriptParagraph, WordToken } from '../guide/transcript';
import { buildTimeline } from '../guide/transcript';

const pad2 = (n: number) => String(n).padStart(2, '0');

type WordState = 'past' | 'active' | 'upcoming' | 'inactive';

function activeWordIndexAt(parsed: ParsedTranscript, timeMs: number): number {
  let idx = -1;
  for (let i = 0; i < parsed.words.length; i += 1) {
    if (parsed.words[i].start <= timeMs) idx = i;
    else break;
  }
  return idx;
}

function renderWords(
  words: WordToken[],
  activeIndex: number,
  inActiveSection: boolean,
  onSeek: ((timeMs: number) => void) | null,
) {
  return words.map((word, i) => {
    let state: WordState = 'inactive';
    if (inActiveSection) {
      if (word.index === activeIndex) state = 'active';
      else if (word.index < activeIndex) state = 'past';
      else state = 'upcoming';
    }
    return (
      <Fragment key={word.index}>
        {i > 0 ? ' ' : ''}
        <span
          className={`tx-word is-${state}`}
          data-word-index={word.index}
          data-active-word={state === 'active' ? 'true' : undefined}
          data-word-state={state}
          onClick={onSeek ? () => onSeek(word.start) : undefined}
          title={onSeek ? 'Jump to this word' : undefined}
        >
          {word.text}
        </span>
      </Fragment>
    );
  });
}

function Paragraph({
  paragraph,
  activeIndex,
  inActiveSection,
  onSeek,
}: {
  paragraph: TranscriptParagraph;
  activeIndex: number;
  inActiveSection: boolean;
  onSeek: ((timeMs: number) => void) | null;
}) {
  return (
    <p className="tx-p">
      {paragraph.tokens.map((token, ti) => {
        const inner = renderWords(token.words, activeIndex, inActiveSection, onSeek);
        let wrapped: ReactNode = inner;
        if (token.style === 'code') wrapped = <code className="tx-code">{inner}</code>;
        else if (token.style === 'bold') wrapped = <strong>{inner}</strong>;
        else if (token.style === 'italic') wrapped = <em>{inner}</em>;
        return (
          <Fragment key={ti}>
            {ti > 0 ? ' ' : ''}
            {wrapped}
          </Fragment>
        );
      })}
    </p>
  );
}

export function Transcript({
  sections,
  sectionIndex,
  timeMs,
  doneSections,
  onSelectSection,
  onWordSeek,
}: {
  sections: Section[];
  sectionIndex: number;
  timeMs: number;
  doneSections: Record<string, true>;
  onSelectSection: (index: number) => void;
  onWordSeek: (timeMs: number) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const timelines = useMemo(() => sections.map((section) => buildTimeline(section)), [sections]);
  const active = timelines[Math.min(sectionIndex, timelines.length - 1)];
  const activeWordIndex = active ? activeWordIndexAt(active.parsed, timeMs) : -1;

  // Auto-scroll the active word into view only when the prose pane itself scrolls (desktop).
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    if (container.scrollHeight <= container.clientHeight + 24) return;
    const el = container.querySelector<HTMLElement>('[data-active-word="true"]');
    if (!el) return;
    const cRect = container.getBoundingClientRect();
    const wRect = el.getBoundingClientRect();
    const topGuard = cRect.top + 96;
    const bottomGuard = cRect.bottom - 48;
    if (wRect.top < topGuard) {
      container.scrollTop -= topGuard - wRect.top + 24;
    } else if (wRect.bottom > bottomGuard) {
      container.scrollTop += wRect.bottom - bottomGuard + 24;
    }
  }, [activeWordIndex, sectionIndex]);

  // Bring a newly selected section into view when the pane scrolls.
  const previousSectionRef = useRef(sectionIndex);
  useEffect(() => {
    if (previousSectionRef.current === sectionIndex) return;
    previousSectionRef.current = sectionIndex;
    const container = scrollRef.current;
    if (!container) return;
    if (container.scrollHeight <= container.clientHeight + 24) return;
    const target = container.querySelector<HTMLElement>(`[data-section-index="${sectionIndex}"]`);
    if (!target) return;
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    container.scrollTop += tRect.top - cRect.top - 12;
  }, [sectionIndex]);

  return (
    <div className="transcript" ref={scrollRef}>
      {sections.map((section, si) => {
        const parsed = timelines[si].parsed;
        const isActive = si === sectionIndex;
        const isDone = Boolean(doneSections[section.id]);
        return (
          <section
            key={section.id}
            id={`section-${section.id}`}
            data-section-index={si}
            data-section-id={section.id}
            data-active={isActive ? 'true' : undefined}
            className={`tx-section${isActive ? ' is-active' : ''}${isDone ? ' is-done' : ''}`}
            aria-current={isActive ? 'step' : undefined}
          >
            <button
              type="button"
              className="tx-section-head"
              onClick={() => onSelectSection(si)}
              aria-label={`Section ${si + 1}: ${section.title}${isDone ? ' (completed)' : ''}`}
              data-testid={`section-head-${section.id}`}
            >
              <span className="tx-section-num">{pad2(si + 1)}</span>
              <span className="tx-section-label">
                <span className="tx-kicker">
                  {section.kicker ?? `Section ${si + 1}`}
                  {isDone ? ' · done ✓' : ''}
                </span>
                <span className="tx-title">{section.title}</span>
              </span>
              <span className="tx-section-mark" aria-hidden="true">
                {isDone ? '✓' : isActive ? '●' : '○'}
              </span>
            </button>
            <div className="tx-body">
              {parsed.paragraphs.map((paragraph) => (
                <Paragraph
                  key={paragraph.index}
                  paragraph={paragraph}
                  activeIndex={activeWordIndex}
                  inActiveSection={isActive}
                  onSeek={isActive ? onWordSeek : null}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
