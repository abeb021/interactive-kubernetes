export type LevelId = 'foundations' | 'operator' | 'architect';

export interface Level {
  id: LevelId;
  order: number;
  code: string;
  name: string;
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
  /** Short annotation shown under the code for this step. */
  annotation?: string;
  /** Text within a line where the blinking cursor should sit. */
  cursor?: string;
}

export interface CodeScene {
  lang: string;
  label?: string;
  source: string;
  /** Lines visible before the first step fires. Defaults to every line. */
  baseReveal?: number;
  steps: CodeStep[];
}

export type DemoKind = 'selector';

export interface Section {
  id: string;
  title: string;
  /** Short, conversational prose: usually 15-50 words. */
  transcript: string;
  code?: CodeScene;
  /** Diagram step to show for a diagram-only section. */
  diagramStep?: number;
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
