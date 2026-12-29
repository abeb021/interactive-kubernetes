import type { Level } from './types';

export const LEVELS: Level[] = [
  { id: 'foundations', order: 1, code: 'L1', name: 'Foundations' },
  { id: 'operator', order: 2, code: 'L2', name: 'Operator' },
  { id: 'architect', order: 3, code: 'L3', name: 'Architect' },
];

export const LEVELS_BY_ID: Record<string, Level> = Object.fromEntries(
  LEVELS.map((level) => [level.id, level]),
);
