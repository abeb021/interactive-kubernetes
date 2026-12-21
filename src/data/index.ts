import type { Lesson, Level } from './types';
import { FOUNDATIONS_LESSONS } from './lessons-foundations';
import { OPERATOR_LESSONS } from './lessons-operator';
import { ARCHITECT_LESSONS } from './lessons-architect';

export type { Lesson, Level } from './types';
export { LEVELS } from './levels';

export const LESSONS: Lesson[] = [
  ...FOUNDATIONS_LESSONS,
  ...OPERATOR_LESSONS,
  ...ARCHITECT_LESSONS,
].sort((a, b) => a.order - b.order);
