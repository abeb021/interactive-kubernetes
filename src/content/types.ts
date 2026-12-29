export type LevelId = 'foundations' | 'operator' | 'architect';

export interface Level {
  id: LevelId;
  order: number;
  code: string;
  name: string;
  tagline: string;
  description: string;
}

export interface CommandHint {
  label: string;
  command: string;
}

export interface Checkpoint {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface CodeStep {
  /** A phrase from the section transcript that triggers this step. */
  at: string;
  /** Which occurrence of the phrase to use (1-based, defaults to 1). */
  occurrence?: number;
  /** Optional replacement snapshot for the code panel (morphs to a new version). */
  source?: string;
  /** Number of lines visible from the top (progressive reveal). */
  reveal?: number;
  /** Line substrings to focus; unrelated lines dim while focused. */
  focus?: string[];
  /** Short annotation shown under the code header for this step. */
  annotation?: string;
}

export interface CodeScene {
  lang: string;
  label?: string;
  source: string;
  /** Lines visible before the first step fires. Defaults to every line. */
  baseReveal?: number;
  steps?: CodeStep[];
}

export type DemoKind = 'selector' | 'lab';

export interface Section {
  id: string;
  title: string;
  kicker?: string;
  /** Markdown-ish transcript: **bold**, *italic*, `code`, paragraphs. */
  transcript: string;
  code?: CodeScene;
  demo?: DemoKind;
  labId?: string;
  checkpoint?: boolean;
}

export interface Chapter {
  id: string;
  order: number;
  level: LevelId;
  concept: string;
  title: string;
  subtitle: string;
  minutes: number;
  objectives: string[];
  labId?: string;
  commands: CommandHint[];
  checkpoint: Checkpoint;
  sections: Section[];
}

export type NodeKind =
  | 'control'
  | 'node'
  | 'pod'
  | 'service'
  | 'data'
  | 'config'
  | 'user'
  | 'edge';

export interface DiagramNode {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  kind: NodeKind;
  detail: string;
}

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface DiagramStep {
  active: string[];
  edges: string[];
  caption: string;
}

export interface DiagramSpec {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  steps: DiagramStep[];
}
