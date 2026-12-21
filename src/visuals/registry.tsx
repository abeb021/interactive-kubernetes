import type { ComponentType } from 'react';
import './visuals.css';
import {
  GitopsVisual,
  ObservabilityVisual,
  ReconcileVisual,
  RequestFlowVisual,
  WorkflowVisual,
} from './scenes/architecture';
import {
  ConfigVisual,
  LabelsVisual,
  PodAnatomyVisual,
  ProbesVisual,
  ResourcesVisual,
  RolloutVisual,
  StatefulVisual,
} from './scenes/workloads';
import {
  HaVisual,
  IngressVisual,
  NetworkVisual,
  RbacVisual,
  ServiceVisual,
} from './scenes/network';

export interface VisualProps {
  step: number;
  total: number;
  accent: string;
}

export const VISUALS: Record<string, ComponentType<VisualProps>> = {
  'request-flow': RequestFlowVisual,
  reconcile: ReconcileVisual,
  'pod-anatomy': PodAnatomyVisual,
  labels: LabelsVisual,
  workflow: WorkflowVisual,
  rollout: RolloutVisual,
  service: ServiceVisual,
  ingress: IngressVisual,
  config: ConfigVisual,
  probes: ProbesVisual,
  resources: ResourcesVisual,
  stateful: StatefulVisual,
  network: NetworkVisual,
  rbac: RbacVisual,
  observability: ObservabilityVisual,
  ha: HaVisual,
  gitops: GitopsVisual,
};
