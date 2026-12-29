import type { Level } from './types';

export const LEVELS: Level[] = [
  {
    id: 'foundations',
    order: 1,
    code: 'L1',
    name: 'Foundations',
    tagline: 'cluster anatomy & core objects',
    description:
      'Start at the control plane: what runs where, how the API server and controllers turn declarations into running containers, and how pods, labels and the kubectl workflow fit together.',
  },
  {
    id: 'operator',
    order: 2,
    code: 'L2',
    name: 'Operator',
    tagline: 'workloads, networking & day-2 operations',
    description:
      'Run real workloads: roll out Deployments safely, expose them through Services and Ingress, manage configuration and storage, tune health checks and scheduling, and keep stateful applications healthy.',
  },
  {
    id: 'architect',
    order: 3,
    code: 'L3',
    name: 'Architect',
    tagline: 'production networking, security & reliability',
    description:
      'Design for production: pod networking and policy, least-privilege access and admission, observability, highly available control planes and upgrades, and GitOps-driven delivery.',
  },
];

export const LEVELS_BY_ID: Record<string, Level> = Object.fromEntries(
  LEVELS.map((level) => [level.id, level]),
);
