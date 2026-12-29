import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const objectsChapter: Chapter = {
  id: 'k8s-02-objects',
  order: 2,
  level: 'foundations',
  concept: 'API objects',
  title: 'Objects and reconciliation',
  subtitle: 'Every object is a desired state; every controller closes the gap.',
  commands: [
    { label: 'Apply a manifest', command: 'kubectl apply -f deployment.yaml' },
    { label: 'Server dry run', command: 'kubectl apply --dry-run=server -f deployment.yaml' },
    { label: 'Show diff', command: 'kubectl diff -f deployment.yaml' },
    { label: 'Inspect live object', command: 'kubectl get deployment web -o yaml' },
    { label: 'Explain fields', command: 'kubectl explain deployment.status' },
  ],
  checkpoint: {
    question: 'A Deployment reports `metadata.generation: 4` while `status.observedGeneration: 3`. What does that mean?',
    options: [
      'The controller has not processed the latest spec change yet.',
      'The Deployment has four replicas but only three are ready.',
      'The API server failed to save the fourth revision.',
      'The ReplicaSet controller deleted the third revision.',
    ],
    answer: 0,
    explanation:
      '`generation` increments whenever the spec changes. `status.observedGeneration` records the newest generation the controller has seen, so 3 means it is one change behind.',
  },
  sections: [
    codeSection(
      'the-same-envelope',
      'The same envelope',
      'Every Kubernetes object has the same shape. `apiVersion` and `kind` say what it is, `metadata` names it, `spec` is what you want, and `status` is what the cluster reports.',
      code(
        'yaml',
        'deployment.yaml',
        `
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: default
spec:
  replicas: 2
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
# status is written by controllers, not by you
`,
        [
          {
            at: 'kind',
            focus: ['apiVersion:', 'kind:'],
            annotation: 'Type and version.',
          },
          {
            at: 'spec',
            focus: ['spec:', '  replicas:', '  selector:', '    matchLabels:'],
            cursor: 'replicas',
            annotation: 'You write spec; controllers write status.',
          },
        ],
      ),
    ),
    diagramSection(
      'discovery-and-schema',
      'Discovery and schema',
      'The API server publishes every type and its OpenAPI schema. That is how kubectl knows the endpoint, the fields, and the defaults.',
      1,
    ),
    codeSection(
      'controller-loop',
      'A controller is a loop',
      'A controller does one thing forever: read desired state, read observed state, take a step. Missed events do not matter because it re-reads the world each time.',
      code(
        'go',
        'reconcile.go',
        `
for {
  desired := getDeployment("web")
  pods := listPods("app=web")
  if len(pods) < desired.Replicas {
    createPod(desired)
  }
  waitForNextEvent()
}
`,
        [
          {
            at: 'desired state',
            focus: ['desired :=', 'pods :='],
            annotation: 'Look at what is, and what should be.',
          },
          {
            at: 'take a step',
            focus: ['if len(pods)', 'createPod(desired)'],
            cursor: 'createPod',
            annotation: 'Take one step toward the spec.',
          },
          {
            at: 're-reads',
            focus: ['waitForNextEvent'],
            annotation: 'Then wait and loop again.',
          },
        ],
      ),
    ),
    diagramSection(
      'level-triggered',
      'Level-triggered',
      'This is level-triggered, not edge-triggered. A controller looks at where things are right now, not at every message it might have missed.',
      2,
    ),
    codeSection(
      'generation-and-status',
      'Generation and status',
      'Change the spec and `metadata.generation` ticks up. When `status.observedGeneration` catches up, the controller has seen your change. Conditions then summarize health.',
      code(
        'bash',
        'has the controller caught up?',
        `
kubectl get deployment web \\
  -o jsonpath='{.metadata.generation} {.status.observedGeneration}'
# 4 3

kubectl get deployment web -o jsonpath='{range .status.conditions[*]}{.type}={.status}{"\\n"}{end}'
# Available=True
# Progressing=True
`,
        [
          {
            at: 'Change',
            focus: ['{.metadata.generation}', '# 4 3'],
            annotation: '4 means you changed the spec four times.',
          },
          {
            at: 'catches',
            focus: ['{.metadata.generation}', '# 4 3'],
            cursor: 'observedGeneration',
            annotation: 'Still 3, so the controller is catching up.',
          },
          {
            at: 'conditions',
            focus: ['conditions', 'Available=True', 'Progressing=True'],
            annotation: 'Conditions summarize the current state.',
          },
        ],
      ),
    ),
    diagramSection(
      'immutable-fields',
      'Immutable fields',
      'Some fields cannot change after creation, like a Deployment’s selector. Identity and ownership depend on them, so replace the object instead.',
      4,
    ),
    codeSection(
      'owner-references',
      'Apply again and again',
      '`kubectl apply` is idempotent: the same manifest gives the same result. Controllers stamp `ownerReferences` on children, so deleting a Deployment cleans up its ReplicaSets and Pods.',
      code(
        'yaml',
        'ownerReferences on a ReplicaSet',
        `
metadata:
  name: web-5f8c9d7b6
  ownerReferences:
    - apiVersion: apps/v1
      kind: Deployment
      name: web
      controller: true
`,
        [
          {
            at: 'Controllers',
            focus: ['ownerReferences:'],
            cursor: 'ownerReferences',
            annotation: 'The link from child to parent.',
          },
          {
            at: 'cleans up',
            focus: ['kind: Deployment', 'name: web'],
            annotation: 'Delete the parent and garbage collection follows.',
          },
        ],
      ),
    ),
    checkpointSection(),
  ],
};

export default objectsChapter;
