import type { ComponentType } from 'react';
import './visuals.css';
import { RequestFlowVisual } from './scenes/architecture';

export interface VisualProps {
  step: number;
  total: number;
  accent: string;
}

function PendingVisual({ accent, step, total }: VisualProps) {
  return (
    <div className="v3-fallback" style={{ border: '1px solid var(--hair-strong)' }}>
      <span className="anno">3D stage</span>
      <p>
        scene {step + 1}/{total}
      </p>
    </div>
  );
}

export const VISUALS: Record<string, ComponentType<VisualProps>> = {
  'request-flow': RequestFlowVisual,
  reconcile: PendingVisual,
  'pod-anatomy': PendingVisual,
  labels: PendingVisual,
  workflow: PendingVisual,
  rollout: PendingVisual,
  service: PendingVisual,
  ingress: PendingVisual,
  config: PendingVisual,
  probes: PendingVisual,
  resources: PendingVisual,
  stateful: PendingVisual,
  network: PendingVisual,
  rbac: PendingVisual,
  observability: PendingVisual,
  ha: PendingVisual,
  gitops: PendingVisual,
};
