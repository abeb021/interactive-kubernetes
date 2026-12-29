import type { CodeScene, CodeStep, Section } from './types';

export function code(
  lang: string,
  label: string,
  source: string,
  steps: CodeStep[],
  baseReveal?: number,
): CodeScene {
  return { lang, label, source: source.replace(/^\n/, '').replace(/\s+$/, ''), steps, baseReveal };
}

export function codeSection(
  id: string,
  title: string,
  transcript: string,
  scene: CodeScene,
): Section {
  return { id, title, transcript, code: scene };
}

export function diagramSection(id: string, title: string, transcript: string, step: number): Section {
  return { id, title, transcript, diagramStep: step };
}

export function demoSection(id: string, title: string, transcript: string, demo: 'selector'): Section {
  return { id, title, transcript, demo };
}

export function labSection(id: string, title: string, transcript: string, labId: string): Section {
  return { id, title, transcript, labId };
}

export function checkpointSection(): Section {
  return {
    id: 'checkpoint',
    title: 'Checkpoint',
    transcript:
      'One question to check the model. Pick the answer that fits; a correct one marks the chapter complete.',
    checkpoint: true,
  };
}
