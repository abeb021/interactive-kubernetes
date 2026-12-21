import type { LabEntry } from '../data/types';
import './labs.css';
import { SchedulerLab } from './SchedulerLab';
import { RolloutLab } from './RolloutLab';
import { ServiceLab } from './ServiceLab';
import { ProbesLab } from './ProbesLab';
import { ResourcesLab } from './ResourcesLab';
import { NetworkPolicyLab } from './NetworkPolicyLab';

export const LABS: Record<string, LabEntry> = {
  scheduler: {
    id: 'scheduler',
    title: 'Scheduler Lab',
    level: 'operator',
    concept: 'Scheduling',
    blurb:
      'Place queued pods onto a three-node cluster and watch filtering, scoring, taints, node selectors, and binding decide where each pod lands — or why it stays Pending.',
    component: SchedulerLab,
  },
  rollout: {
    id: 'rollout',
    title: 'Rollout Lab',
    level: 'operator',
    concept: 'Deployments',
    blurb:
      'Step through a Deployment rolling update and rollback with adjustable replicas, maxSurge, and maxUnavailable, watching ReplicaSets create and terminate pods tick by tick.',
    component: RolloutLab,
  },
  service: {
    id: 'service',
    title: 'Service & Ingress Lab',
    level: 'operator',
    concept: 'Services',
    blurb:
      'Toggle pods, readiness, Service selectors, and Ingress path rules, then send requests and trace how traffic is routed to a pod or fails with 404 or 503.',
    component: ServiceLab,
  },
  probes: {
    id: 'probes',
    title: 'Probe Lab',
    level: 'operator',
    concept: 'Health',
    blurb:
      'Configure liveness, readiness, and startup probes against a simulated app, step time forward, and see failed probes remove traffic or restart the container.',
    component: ProbesLab,
  },
  resources: {
    id: 'resources',
    title: 'Resources & QoS Lab',
    level: 'operator',
    concept: 'Resources',
    blurb:
      'Adjust requests, limits, and workload load on a shared node to trigger Pending scheduling, CPU throttling, and OOMKills while the QoS class updates live.',
    component: ResourcesLab,
  },
  'network-policy': {
    id: 'network-policy',
    title: 'NetworkPolicy Lab',
    level: 'architect',
    concept: 'Networking',
    blurb:
      'Edit additive ingress and egress allow rules between frontend, api, db, and an external endpoint, and test connections to see default-allow versus isolation in action.',
    component: NetworkPolicyLab,
  },
};
