import type { ComponentType } from 'react';
import './visuals.css';
import type { VisualProps as KitVisualProps } from './kit';
import {
  GitOpsVisual,
  ObservabilityVisual,
  PodAnatomyVisual,
  ReconcileVisual,
  RequestFlowVisual,
  WorkflowVisual,
} from './ArchitectureVisuals';
import {
  ConfigVisual,
  LabelsVisual,
  ProbesVisual,
  ResourcesVisual,
  RolloutVisual,
  StatefulVisual,
} from './WorkloadVisuals';
import {
  HaVisual,
  IngressVisual,
  NetworkVisual,
  RbacVisual,
  ServiceVisual,
} from './NetworkSecurityVisuals';

export interface VisualProps extends KitVisualProps {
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
  gitops: GitOpsVisual,
};
