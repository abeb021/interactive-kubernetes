import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const deliveryChapter: Chapter = {
  id: 'k8s-17-delivery',
  order: 17,
  level: 'architect',
  concept: 'Delivery',
  title: 'GitOps and progressive delivery',
  subtitle: 'Git as the source of truth, with rollouts that can stop themselves.',
  commands: [
    { label: 'Argo CD applications', command: 'kubectl get applications -n argocd' },
    { label: 'Flux kustomizations', command: 'kubectl get kustomizations -n flux-system' },
    { label: 'Rollout status', command: 'kubectl argo rollouts get rollout web' },
    { label: 'Promote rollout', command: 'kubectl argo rollouts promote web' },
    { label: 'Abort rollout', command: 'kubectl argo rollouts abort web' },
  ],
  checkpoint: {
    question:
      'A GitOps controller has automated sync and self-healing. Someone runs `kubectl scale deployment/web --replicas=10`, but Git says 3. What happens?',
    options: [
      'The change persists because kubectl writes to the API server directly.',
      'The controller detects drift and scales the Deployment back to 3.',
      'The Deployment is deleted and recreated from Git.',
      'Self-healing pauses until the next commit.',
    ],
    answer: 1,
    explanation:
      'With self-healing on, the controller keeps reconciling live state toward Git. The manual scale is drift and gets reverted to 3 replicas.',
  },
  sections: [
    diagramSection(
      'git-source-of-truth',
      'Git is the source of truth',
      'Desired state lives in reviewed commits. Nobody needs production credentials to propose a change; merging a pull request is the change.',
      0,
    ),
    diagramSection(
      'reconcilers-in-cluster',
      'Reconcilers in the cluster',
      'Argo CD or Flux runs inside the cluster and watches Git. When the commit moves, it applies the difference to the API server.',
      1,
    ),
    codeSection(
      'argocd-application',
      'An Argo CD Application',
      'An Argo CD Application points at a repo path and a destination cluster. SyncPolicy can prune removed objects and self-heal drift.',
      code(
        'yaml',
        'application.yaml',
        `
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/acme/gitops
    path: apps/web
    targetRevision: main
  destination:
    server: https://kubernetes.default.svc
    namespace: shop
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
`,
        [
          {
            at: 'Application',
            focus: ['kind: Application', 'source:', 'path: apps/web', 'targetRevision: main'],
            cursor: 'path: apps/web',
            annotation: 'Where the desired state lives.',
          },
          {
            at: 'destination',
            focus: ['destination:', 'namespace: shop'],
            cursor: 'namespace: shop',
            annotation: 'Where it lands.',
          },
          {
            at: 'self-heal',
            focus: ['syncPolicy:', 'prune: true', 'selfHeal: true'],
            cursor: 'selfHeal: true',
            annotation: 'Apply the diff and revert drift.',
          },
        ],
      ),
    ),
    diagramSection(
      'drift-reverted',
      'Drift gets reverted',
      'Manual kubectl edits create drift. On the next reconcile, the controller either reports OutOfSync or quietly puts the object back.',
      2,
    ),
    diagramSection(
      'canary-and-friends',
      'Canary, blue-green, shadow',
      'A canary sends a small slice of traffic to the new version, then widens it. Blue-green switches between two full environments; shadow traffic mirrors requests without answering from the copy.',
      3,
    ),
    codeSection(
      'rollout-yaml',
      'A Rollout resource',
      'Argo Rollouts replaces a Deployment with a Rollout resource. Steps decide how traffic shifts and when to pause.',
      code(
        'yaml',
        'rollout.yaml',
        `
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: web
spec:
  replicas: 4
  strategy:
    canary:
      steps:
        - setWeight: 10
        - pause: { duration: 1m }
        - setWeight: 50
        - pause: { duration: 5m }
`,
        [
          {
            at: 'Steps',
            focus: ['steps:', 'setWeight: 10', 'setWeight: 50'],
            cursor: 'setWeight: 10',
            annotation: 'Shift traffic in controlled steps.',
          },
          {
            at: 'pause',
            focus: ['pause: { duration: 1m }', 'pause: { duration: 5m }'],
            cursor: 'pause',
            annotation: 'Hold for analysis or a human.',
          },
        ],
      ),
    ),
    diagramSection(
      'automated-analysis',
      'Automated analysis',
      'At each step, analysis queries metrics like error rate and latency. If they regress, the rollout aborts and traffic returns to the stable version.',
      4,
    ),
    checkpointSection(),
  ],
};

export default deliveryChapter;
