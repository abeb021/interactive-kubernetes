import { clusterChapter } from './01-cluster';
import { objectsChapter } from './02-objects';
import { podsChapter } from './03-pods';
import { labelsChapter } from './04-labels';
import { workflowChapter } from './05-workflow';
import { deploymentsChapter } from './06-deployments';
import { servicesChapter } from './07-services';
import { ingressChapter } from './08-ingress';
import { configChapter } from './09-config';
import { probesChapter } from './10-probes';
import { schedulingChapter } from './11-scheduling';
import { statefulChapter } from './12-stateful';
import { networkChapter } from './13-network';
import { rbacChapter } from './14-rbac';
import { observabilityChapter } from './15-observability';
import { haChapter } from './16-ha';
import { deliveryChapter } from './17-delivery';
import type { Chapter } from '../types';

export const CHAPTERS: Chapter[] = [
  clusterChapter,
  objectsChapter,
  podsChapter,
  labelsChapter,
  workflowChapter,
  deploymentsChapter,
  servicesChapter,
  ingressChapter,
  configChapter,
  probesChapter,
  schedulingChapter,
  statefulChapter,
  networkChapter,
  rbacChapter,
  observabilityChapter,
  haChapter,
  deliveryChapter,
].sort((a, b) => a.order - b.order);

export const CHAPTERS_BY_ID: Record<string, Chapter> = Object.fromEntries(
  CHAPTERS.map((chapter) => [chapter.id, chapter]),
);
