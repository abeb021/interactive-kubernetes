import { useCallback, useEffect, useState } from 'react';
import { BOOK } from '../book';

export interface LastPosition {
  chapterId: string;
  sectionId: string;
}

export interface ProgressState {
  /** Chapters whose checkpoint has been passed. */
  completed: Record<string, true>;
  /** Per chapter, sections whose transcript has been played to the end. */
  sections: Record<string, Record<string, true>>;
  /** Last checkpoint choice per chapter. */
  quiz: Record<string, number>;
  /** Last visited chapter + section, used by Continue. */
  last?: LastPosition;
}

const EMPTY: ProgressState = { completed: {}, sections: {}, quiz: {} };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(BOOK.progressKey);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return EMPTY;

    const completed: Record<string, true> = {};
    if (isRecord(parsed.completed)) {
      for (const [key, value] of Object.entries(parsed.completed)) {
        if (value === true) completed[key] = true;
      }
    }

    const sections: Record<string, Record<string, true>> = {};
    if (isRecord(parsed.sections)) {
      for (const [chapterId, value] of Object.entries(parsed.sections)) {
        if (!isRecord(value)) continue;
        const marks: Record<string, true> = {};
        for (const [sectionId, marked] of Object.entries(value)) {
          if (marked === true) marks[sectionId] = true;
        }
        sections[chapterId] = marks;
      }
    }

    const quiz: Record<string, number> = {};
    if (isRecord(parsed.quiz)) {
      for (const [key, value] of Object.entries(parsed.quiz)) {
        if (typeof value === 'number') quiz[key] = value;
      }
    }

    let last: LastPosition | undefined;
    if (isRecord(parsed.last) && typeof parsed.last.chapterId === 'string') {
      last = {
        chapterId: parsed.last.chapterId,
        sectionId: typeof parsed.last.sectionId === 'string' ? parsed.last.sectionId : '',
      };
    } else if (typeof parsed.last === 'string' && parsed.last) {
      // Migrate the old lesson-only "last" field.
      last = { chapterId: parsed.last, sectionId: '' };
    }

    return { completed, sections, quiz, last };
  } catch {
    return EMPTY;
  }
}

export function useProgress() {
  const [state, setState] = useState<ProgressState>(() => load());

  useEffect(() => {
    try {
      localStorage.setItem(BOOK.progressKey, JSON.stringify(state));
    } catch {
      // storage unavailable — progress remains in memory for this session
    }
  }, [state]);

  const markComplete = useCallback((chapterId: string) => {
    setState((prev) =>
      prev.completed[chapterId]
        ? prev
        : { ...prev, completed: { ...prev.completed, [chapterId]: true } },
    );
  }, []);

  const markSection = useCallback((chapterId: string, sectionId: string) => {
    setState((prev) => {
      const current = prev.sections[chapterId] ?? {};
      if (current[sectionId]) return prev;
      return {
        ...prev,
        sections: { ...prev.sections, [chapterId]: { ...current, [sectionId]: true } },
      };
    });
  }, []);

  const recordQuiz = useCallback((chapterId: string, choice: number) => {
    setState((prev) => ({ ...prev, quiz: { ...prev.quiz, [chapterId]: choice } }));
  }, []);

  const setLast = useCallback((chapterId: string, sectionId: string) => {
    setState((prev) =>
      prev.last?.chapterId === chapterId && prev.last?.sectionId === sectionId
        ? prev
        : { ...prev, last: { chapterId, sectionId } },
    );
  }, []);

  const reset = useCallback(() => setState(EMPTY), []);

  return { state, markComplete, markSection, recordQuiz, setLast, reset };
}
