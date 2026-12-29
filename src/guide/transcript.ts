import type { Section } from '../content/types';

export type WordStyle = 'plain' | 'bold' | 'italic' | 'code';

export interface WordToken {
  index: number;
  text: string;
  style: WordStyle;
  start: number;
  end: number;
  paragraph: number;
}

export interface InlineToken {
  style: WordStyle;
  text: string;
  words: WordToken[];
}

export interface TranscriptParagraph {
  index: number;
  tokens: InlineToken[];
  start: number;
  end: number;
}

export interface ParsedTranscript {
  paragraphs: TranscriptParagraph[];
  words: WordToken[];
  duration: number;
}

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

function tokenStyle(raw: string): { style: WordStyle; text: string } {
  if (raw.startsWith('**') && raw.endsWith('**')) return { style: 'bold', text: raw.slice(2, -2) };
  if (raw.startsWith('`') && raw.endsWith('`')) return { style: 'code', text: raw.slice(1, -1) };
  if (raw.startsWith('*') && raw.endsWith('*')) return { style: 'italic', text: raw.slice(1, -1) };
  return { style: 'plain', text: raw };
}

/** Deterministic pseudo-timing: words appear at a reading pace derived from length and punctuation. */
function wordDuration(text: string): number {
  const len = Math.min(text.length, 16);
  let ms = 128 + 23 * len;
  if (/[,;:]$/.test(text)) ms += 110;
  if (/[.!?]["')\]]?$/.test(text)) ms += 240;
  if (/[—–-]$/.test(text)) ms += 90;
  return Math.max(170, Math.min(ms, 900));
}

export function parseTranscript(source: string): ParsedTranscript {
  const rawParagraphs = source
    .trim()
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);

  const words: WordToken[] = [];
  const paragraphs: TranscriptParagraph[] = [];
  let cursor = 360;

  rawParagraphs.forEach((raw, pIndex) => {
    const tokens: InlineToken[] = [];
    let last = 0;
    let match: RegExpExecArray | null;
    let paragraphStart = cursor;
    let paragraphEnd = cursor;
    const pushText = (text: string, style: WordStyle) => {
      if (!text) return;
      const { style: s, text: content } = { style, text };
      const parts = content.split(/(\s+)/);
      const tokenWords: WordToken[] = [];
      for (const part of parts) {
        if (!part || /^\s+$/.test(part)) continue;
        const start = cursor;
        const end = start + wordDuration(part);
        const word: WordToken = {
          index: words.length,
          text: part,
          style: s,
          start,
          end,
          paragraph: pIndex,
        };
        words.push(word);
        tokenWords.push(word);
        cursor = end + 16;
        paragraphEnd = cursor;
      }
      if (tokenWords.length) tokens.push({ style: s, text: content, words: tokenWords });
    };

    INLINE.lastIndex = 0;
    while ((match = INLINE.exec(raw)) !== null) {
      if (match.index > last) pushText(raw.slice(last, match.index), 'plain');
      const { style, text } = tokenStyle(match[0]);
      pushText(text, style);
      last = match.index + match[0].length;
    }
    if (last < raw.length) pushText(raw.slice(last), 'plain');

    // Paragraph breathing room.
    cursor += 300;
    paragraphs.push({ index: pIndex, tokens, start: paragraphStart, end: paragraphEnd });
    paragraphStart = cursor;
  });

  return {
    paragraphs,
    words,
    duration: Math.max(4280, cursor + 420),
  };
}

export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9-]/g, '');
}

/** Locate the Nth occurrence (1-based) of a phrase in the transcript words. */
export function findPhrase(
  parsed: ParsedTranscript,
  phrase: string,
  occurrence = 1,
): { wordIndex: number; time: number } | null {
  const target = phrase
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean);
  if (!target.length) return null;
  const norm = parsed.words.map((w) => normalizeWord(w.text));
  let seen = 0;
  for (let i = 0; i + target.length <= norm.length; i += 1) {
    let ok = true;
    for (let j = 0; j < target.length; j += 1) {
      if (norm[i + j] !== target[j]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    seen += 1;
    if (seen === occurrence) {
      return { wordIndex: i, time: parsed.words[i].start };
    }
  }
  return null;
}

export interface SectionTimeline {
  parsed: ParsedTranscript;
  duration: number;
  /** Trigger times for animation steps, sorted ascending (ms). */
  stepTimes: number[];
  /** Trigger times for code frames, parallel to stepTimes when code exists. */
  codeStepTimes: number[];
}

const timelineCache = new WeakMap<Section, SectionTimeline>();

export function buildTimeline(section: Section): SectionTimeline {
  const cached = timelineCache.get(section);
  if (cached) return cached;
  const parsed = parseTranscript(section.transcript);
  const codeStepTimes: number[] = [];
  const steps = section.code?.steps ?? [];
  let lastTime = 0;
  for (const step of steps) {
    const found = findPhrase(parsed, step.at, step.occurrence ?? 1);
    let time = found?.time ?? parsed.words[Math.min(parsed.words.length - 1, Math.floor((parsed.words.length - 1) * 0.5))]?.start ?? 0;
    if (time <= lastTime) time = Math.min(parsed.duration - 500, lastTime + 650);
    lastTime = time;
    codeStepTimes.push(time);
  }

  let stepTimes: number[];
  if (codeStepTimes.length) {
    stepTimes = [...codeStepTimes];
  } else {
    // Fall back to paragraph starts so manual step navigation still works.
    stepTimes = parsed.paragraphs.map((p) => p.start).filter((t) => t > 0);
    if (!stepTimes.length) stepTimes = [Math.round(parsed.duration * 0.5)];
  }
  stepTimes = [...new Set(stepTimes)].sort((a, b) => a - b);

  const timeline: SectionTimeline = { parsed, duration: parsed.duration, stepTimes, codeStepTimes };
  timelineCache.set(section, timeline);
  return timeline;
}

/** Index into the section's animation beat list for the current time. */
export function stepIndexAt(stepTimes: number[], timeMs: number): number {
  let idx = -1;
  for (let i = 0; i < stepTimes.length; i += 1) {
    if (timeMs + 30 >= stepTimes[i]) idx = i;
    else break;
  }
  return idx;
}

/** Number of code steps that have fired (0 = base frame, N = all steps fired). */
export function codeFrameAt(codeStepTimes: number[], timeMs: number): number {
  let count = 0;
  for (const t of codeStepTimes) {
    if (timeMs + 30 >= t) count += 1;
    else break;
  }
  return count;
}
