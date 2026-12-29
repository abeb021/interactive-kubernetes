import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection, labSection } from '../dsl';

const deploymentsChapter: Chapter = {
  id: 'k8s-06-deployments',
  order: 6,
  level: 'operator',
  concept: 'Deployments',
  title: 'Deployments and rollouts',
  subtitle: 'Replace Pods gradually without dropping traffic.',
  commands: [
    { label: 'Rollout status', command: 'kubectl rollout status deployment/web' },
    { label: 'Revision history', command: 'kubectl rollout history deployment/web' },
    { label: 'Trigger restart', command: 'kubectl rollout restart deployment/web' },
    { label: 'Pause rollout', command: 'kubectl rollout pause deployment/web' },
    { label: 'Undo rollout', command: 'kubectl rollout undo deployment/web' },
    { label: 'Scale deployment', command: 'kubectl scale deployment/web --replicas=4' },
  ],
  checkpoint: {
    question:
      'A RollingUpdate uses `maxUnavailable: 0` and `maxSurge: 1`. New Pods keep failing readiness. What happens?',
    options: [
      'Old Pods are scaled down immediately and the new ones keep retrying.',
      'Old Pods stay at full capacity and the rollout stalls until `progressDeadlineSeconds`.',
      'The controller reverts to the old ReplicaSet after one failed probe.',
      'Kubelet restarts the old Pods with the new image in place.',
    ],
    answer: 1,
    explanation:
      'Readiness gates the rollout. With no available new Pods, the controller cannot scale down the old ReplicaSet, so the rollout stops making progress.',
  },
  sections: [
    diagramSection(
      'deployment-manages-replicas',
      'Deployments manage replicas',
      'A **Deployment** says: I want this Pod template, this many times. It creates a ReplicaSet, and the ReplicaSet keeps the Pod count.',
      0,
    ),
    codeSection(
      'new-replicaset',
      'Every change is a new ReplicaSet',
      'Change the Pod template and the Deployment makes a new ReplicaSet. Pods get new names; old Pods are retired gradually.',
      code(
        'yaml',
        'deployment.yaml',
        `
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 4
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: nginx:1.27
`,
        [
          {
            at: 'Change',
            source: `
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 4
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: nginx:1.28
`,
            focus: ['image: nginx:1.28'],
            cursor: 'nginx:1.28',
            annotation: 'A new image means a new template hash.',
          },
          {
            at: 'new ReplicaSet',
            focus: ['kind: Deployment', 'selector:'],
            annotation: 'The Deployment now owns two ReplicaSets.',
          },
          {
            at: 'retired',
            focus: ['replicas: 4'],
            annotation: 'Desired count stays the same.',
          },
        ],
      ),
    ),
    codeSection(
      'rolling-update-knobs',
      'RollingUpdate knobs',
      'RollingUpdate trades speed for capacity. `maxSurge` allows extra Pods above the target; `maxUnavailable` allows fewer ready Pods.',
      code(
        'yaml',
        'strategy',
        `
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0
`,
        [
          {
            at: 'maxSurge',
            focus: ['maxSurge: 1'],
            cursor: 'maxSurge',
            annotation: 'One extra Pod may exist during the rollout.',
          },
          {
            at: 'maxUnavailable',
            focus: ['maxUnavailable: 0'],
            cursor: 'maxUnavailable',
            annotation: 'Never drop below the desired ready count.',
          },
        ],
      ),
    ),
    diagramSection(
      'readiness-gates',
      'The rollout pauses on readiness',
      'A new Pod only counts when its readiness probe passes. If it never becomes Ready, the rollout stops instead of replacing healthy Pods.',
      2,
    ),
    diagramSection(
      'recreate',
      'Recreate is the blunt option',
      '**Recreate** kills every old Pod before starting new ones. That is a short outage, but it avoids running two versions at once.',
      1,
    ),
    codeSection(
      'revisions',
      'Revisions and limits',
      'Every template change gets a revision. `revisionHistoryLimit` keeps a few old ReplicaSets so you can roll back.',
      code(
        'bash',
        'rollout history',
        `
kubectl rollout history deployment/web
# REVISION  CHANGE-CAUSE
# 1         <none>
# 5         kubectl set image ...

kubectl rollout undo deployment/web
# deployment.apps/web rolled back
`,
        [
          {
            at: 'revision',
            focus: ['rollout history'],
            annotation: 'Each template is a numbered revision.',
          },
          {
            at: 'roll back',
            focus: ['rollout undo', 'rolled back'],
            cursor: 'undo',
            annotation: 'Undo swaps the template back to an older ReplicaSet.',
          },
        ],
      ),
    ),
    diagramSection(
      'stuck-rollout',
      'A stuck rollout',
      'A rollout can stall on a bad image, a crashing app, failing readiness, or missing capacity. `kubectl rollout status` and Pod events tell you which.',
      4,
    ),
    codeSection(
      'debug-loop',
      'Debug loop',
      'Check the rollout, then the ReplicaSet, then the Pod. The first unhappy object is usually the culprit.',
      code(
        'bash',
        'debugging a rollout',
        `
kubectl rollout status deployment/web
kubectl describe deployment web | tail -20
kubectl describe pod web-7c9d8f-abcde
`,
        [
          {
            at: 'rollout',
            focus: ['rollout status'],
            cursor: 'status',
            annotation: 'Is it progressing or stuck?',
          },
          {
            at: 'ReplicaSet',
            focus: ['describe deployment'],
            annotation: 'Conditions explain why progress stopped.',
          },
          {
            at: 'Pod',
            focus: ['describe pod'],
            cursor: 'pod',
            annotation: 'Events show image, probe, or scheduling failures.',
          },
        ],
      ),
    ),
    labSection(
      'lab',
      'Rollout lab',
      'Your turn. Scale the rollout, step the controller, and watch old Pods retire only when new ones are Ready.',
      'rollout',
    ),
    checkpointSection(),
  ],
};

export default deploymentsChapter;
