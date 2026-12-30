import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Chapter } from '../content/types';
import { buildTimeline, codeFrameAt, stepIndexAt } from '../guide/transcript';

export interface ChapterPlayerOptions {
  chapter: Chapter;
  initialSectionId?: string;
  reducedMotion: boolean;
  completedSections?: Record<string, true>;
  onSectionComplete: (chapterId: string, sectionId: string) => void;
  onLast: (chapterId: string, sectionId: string) => void;
}

export function useChapterPlayer({
  chapter,
  initialSectionId,
  reducedMotion,
  completedSections,
  onSectionComplete,
  onLast,
}: ChapterPlayerOptions) {
  const sections = chapter.sections;
  const initialIndex = useMemo(() => {
    if (initialSectionId) {
      const idx = sections.findIndex((s) => s.id === initialSectionId);
      if (idx >= 0) return idx;
    }
    return 0;
    // Only used for first mount of a chapter player.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [sectionIndex, setSectionIndex] = useState(initialIndex);
  const [timeMs, setTimeMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [doneSections, setDoneSections] = useState<Record<string, true>>(
    () => ({ ...(completedSections ?? {}) }),
  );

  const section = sections[Math.min(sectionIndex, sections.length - 1)];
  const timeline = useMemo(() => buildTimeline(section), [section]);

  const timeRef = useRef(0);
  const sectionIndexRef = useRef(sectionIndex);
  const playingRef = useRef(playing);
  const timelineRef = useRef(timeline);
  const sectionRef = useRef(section);
  const doneRef = useRef(doneSections);
  const reportedRef = useRef<Set<string>>(new Set(Object.keys(completedSections ?? {})));
  const onSectionCompleteRef = useRef(onSectionComplete);
  const onLastRef = useRef(onLast);
  timelineRef.current = timeline;
  sectionRef.current = section;
  doneRef.current = doneSections;
  onSectionCompleteRef.current = onSectionComplete;
  onLastRef.current = onLast;

  const syncTime = useCallback((ms: number) => {
    timeRef.current = ms;
    setTimeMs(ms);
  }, []);

  const markDone = useCallback((sectionId: string) => {
    if (reportedRef.current.has(sectionId)) return;
    reportedRef.current.add(sectionId);
    setDoneSections((prev) => (prev[sectionId] ? prev : { ...prev, [sectionId]: true }));
    onSectionCompleteRef.current(chapter.id, sectionId);
  }, [chapter.id]);

  const goToSection = useCallback(
    (index: number, opts?: { keepPlaying?: boolean }) => {
      const clamped = Math.max(0, Math.min(sections.length - 1, index));
      const current = sectionRef.current;
      const currentIdx = sectionIndexRef.current;
      if (clamped === currentIdx) return;
      // Leaving a section that was already at its end keeps it complete if it was.
      if (timeRef.current >= timelineRef.current.duration - 60) {
        markDone(current.id);
      }
      const next = sections[clamped];
      sectionIndexRef.current = clamped;
      setSectionIndex(clamped);
      syncTime(0);
      setPlaying(Boolean(opts?.keepPlaying) && !reducedMotion);
      onLastRef.current(chapter.id, next.id);
    },
    [chapter.id, markDone, reducedMotion, sections, syncTime],
  );

  const playingRefSync = (value: boolean) => {
    playingRef.current = value;
    setPlaying(value);
  };

  const finishSection = useCallback(() => {
    const current = sectionRef.current;
    const idx = sectionIndexRef.current;
    markDone(current.id);
    if (idx < sections.length - 1) {
      const next = sections[idx + 1];
      sectionIndexRef.current = idx + 1;
      setSectionIndex(idx + 1);
      syncTime(0);
      playingRef.current = true;
      setPlaying(true);
      onLastRef.current(chapter.id, next.id);
    } else {
      syncTime(timelineRef.current.duration);
      playingRef.current = false;
      setPlaying(false);
    }
  }, [chapter.id, markDone, sections, syncTime]);

  // Report the opening section as "last visited" once.
  useEffect(() => {
    onLastRef.current(chapter.id, sectionRef.current.id);
  }, [chapter.id]);

  // Own the playback clock.
  useEffect(() => {
    if (!playing || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = Math.min(now - last, 200);
      last = now;
      const next = timeRef.current + delta;
      if (next >= timelineRef.current.duration) {
        finishSection();
        return;
      }
      syncTime(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reducedMotion, sectionIndex, finishSection, syncTime]);

  // Escalate to the next section while playing if section changed externally (e.g. navigation).
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  const togglePlay = useCallback(() => {
    if (reducedMotion) {
      // Reduced motion: no timers, Space advances one beat at a time.
      const times = timelineRef.current.stepTimes;
      const current = timeRef.current;
      const next = times.find((t) => t > current + 80);
      if (next != null) syncTime(next);
      else if (sectionIndexRef.current < sections.length - 1) {
        goToSection(sectionIndexRef.current + 1, { keepPlaying: false });
      } else {
        markDone(sectionRef.current.id);
      }
      return;
    }
    if (playingRef.current) {
      playingRefSync(false);
      return;
    }
    if (timeRef.current >= timelineRef.current.duration - 60) syncTime(0);
    playingRefSync(true);
  }, [goToSection, markDone, reducedMotion, sections.length, syncTime]);

  const pause = useCallback(() => playingRefSync(false), []);

  const prevSection = useCallback(() => {
    goToSection(sectionIndexRef.current - 1, { keepPlaying: playingRef.current });
  }, [goToSection]);

  const nextSection = useCallback(() => {
    goToSection(sectionIndexRef.current + 1, { keepPlaying: playingRef.current });
  }, [goToSection]);

  const firstSection = useCallback(() => {
    goToSection(0, { keepPlaying: playingRef.current });
  }, [goToSection]);

  const lastSection = useCallback(() => {
    goToSection(sections.length - 1, { keepPlaying: playingRef.current });
  }, [goToSection, sections.length]);

  const restart = useCallback(() => {
    syncTime(0);
    if (!reducedMotion) {
      playingRefSync(true);
    }
  }, [reducedMotion, syncTime]);

  const seek = useCallback(
    (ms: number, opts?: { keepPlaying?: boolean }) => {
      const duration = timelineRef.current.duration;
      const clamped = Math.max(0, Math.min(duration, ms));
      syncTime(clamped);
      if (clamped >= duration - 30) {
        markDone(sectionRef.current.id);
        if (!opts?.keepPlaying) playingRefSync(false);
      } else if (!opts?.keepPlaying && playingRef.current) {
        playingRefSync(false);
      }
    },
    [markDone, syncTime],
  );

  const stepForward = useCallback(() => {
    playingRefSync(false);
    const times = timelineRef.current.stepTimes;
    const current = timeRef.current;
    const next = times.find((t) => t > current + 80);
    if (next != null) {
      syncTime(next);
      return;
    }
    if (sectionIndexRef.current < sections.length - 1) {
      // Move to the next section at its beginning, still paused.
      goToSection(sectionIndexRef.current + 1, { keepPlaying: false });
      return;
    }
    markDone(sectionRef.current.id);
  }, [goToSection, markDone, sections, syncTime]);

  const stepBack = useCallback(() => {
    playingRefSync(false);
    const times = timelineRef.current.stepTimes;
    const current = timeRef.current;
    for (let i = times.length - 1; i >= 0; i -= 1) {
      if (times[i] < current - 120) {
        syncTime(times[i]);
        return;
      }
    }
    if (sectionIndexRef.current > 0 && current < 150) {
      goToSection(sectionIndexRef.current - 1, { keepPlaying: false });
      return;
    }
    syncTime(0);
  }, [goToSection, syncTime]);

  const wordSeek = useCallback(
    (time: number) => {
      seek(time, { keepPlaying: playingRef.current });
    },
    [seek],
  );

  const scrollDrive = useCallback(
    (index: number, ms: number) => {
      playingRefSync(false);
      const clampedIndex = Math.max(0, Math.min(sections.length - 1, index));
      if (clampedIndex !== sectionIndexRef.current) {
        if (timeRef.current >= timelineRef.current.duration - 60) {
          markDone(sectionRef.current.id);
        }
        const next = sections[clampedIndex];
        sectionIndexRef.current = clampedIndex;
        setSectionIndex(clampedIndex);
        onLastRef.current(chapter.id, next.id);
      }
      syncTime(Math.max(0, ms));
    },
    [chapter.id, markDone, sections, syncTime],
  );

  const beatIndex = stepIndexAt(timeline.stepTimes, timeMs);
  const frameIndex = codeFrameAt(timeline.codeStepTimes, timeMs);
  const sectionComplete = Boolean(doneSections[section.id]);
  const atEnd = timeMs >= timeline.duration - 30;

  return {
    chapter,
    section,
    sectionIndex,
    sectionCount: sections.length,
    timeline,
    timeMs,
    playing,
    reducedMotion,
    beatIndex,
    beatCount: timeline.stepTimes.length,
    frameIndex,
    sectionComplete,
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
  };
}

export type ChapterPlayerController = ReturnType<typeof useChapterPlayer>;
