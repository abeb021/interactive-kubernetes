import type { ComponentType } from 'react';
import type { LevelId } from '../content/types';

export interface LabEntry {
  id: string;
  title: string;
  level: LevelId;
  concept: string;
  blurb: string;
  component: ComponentType;
}
