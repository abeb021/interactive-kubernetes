import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, demoSection, diagramSection } from '../dsl';

const labelsChapter: Chapter = {
  id: 'k8s-04-labels',
  order: 4,
  level: 'foundations',
  concept: 'Selectors',
  title: 'Labels and namespaces',
  subtitle: 'Loose wiring: how selectors find Pods and namespaces draw borders.',
  commands: [
    { label: 'Show labels', command: 'kubectl get pods --show-labels' },
    { label: 'Filter by selector', command: "kubectl get pods -l 'app=web,env=prod'" },
    { label: 'Add a label', command: 'kubectl label pod web-5f8c9d7b6-2xk4p tier=frontend' },
    { label: 'List namespaces', command: 'kubectl get namespaces' },
    { label: 'Pods in namespace', command: 'kubectl get pods -n checkout -o wide' },
  ],
  checkpoint: {
    question:
      'A Service `web` in `default` selects `app=web`, but its EndpointSlice is empty while `app=web` Pods run in `staging`. Why?',
    options: [
      'A NetworkPolicy in `staging` is blocking the traffic.',
      'Services only select Pods in their own namespace.',
      'EndpointSlices require Pod names to share the Service name.',
      'The staging Pods need a `kubernetes.io/service-name` label.',
    ],
    answer: 1,
    explanation:
      'Selectors are namespace-scoped for namespaced resources. A Service in `default` can only find Pods in `default`.',
  },
  sections: [
    codeSection(
      'labels-for-finding',
      'Labels are for finding things',
      'Labels are small key/value tags. You put them on objects so selectors can find them later.',
      code(
        'yaml',
        'labels on a Pod',
        `
metadata:
  name: web-1
  labels:
    app: web
    tier: frontend
    env: prod
`,
        [
          {
            at: 'key/value',
            focus: ['app: web', 'tier: frontend'],
            annotation: 'Small, stable tags.',
          },
          {
            at: 'selectors',
            focus: ['labels:'],
            cursor: 'labels:',
            annotation: 'Selectors match on these.',
          },
        ],
      ),
    ),
    codeSection(
      'annotations-are-notes',
      'Annotations are notes',
      'Annotations hold notes for tools and people: build IDs, owners, config. You cannot select by them.',
      code(
        'yaml',
        'annotations on a Pod',
        `
metadata:
  name: web-1
  annotations:
    example.com/build: "build-4821"
    example.com/owner: "checkout-team"
`,
        [
          {
            at: 'tools',
            focus: ['annotations:'],
            cursor: 'annotations:',
            annotation: 'Metadata for tools, not for matching.',
          },
          {
            at: 'select',
            focus: ['example.com/build', 'example.com/owner'],
            annotation: 'Long values are fine here.',
          },
        ],
      ),
    ),
    codeSection(
      'equality-selectors',
      'Equality selectors',
      'A selector is a filter over labels. `app=web` matches one value; `env!=prod` excludes one.',
      code(
        'bash',
        'equality selectors',
        `
kubectl get pods --show-labels
kubectl get pods -l 'app=web,env=prod'
kubectl get pods -l 'env!=prod'
`,
        [
          {
            at: 'app=web',
            focus: ['app=web,env=prod'],
            cursor: 'app=web',
            annotation: 'Both conditions must match.',
          },
          {
            at: 'env!=prod',
            focus: ['env!=prod'],
            cursor: 'env!=prod',
            annotation: 'Not equal to prod.',
          },
        ],
      ),
    ),
    codeSection(
      'set-based-selectors',
      'Set-based selectors',
      'Set-based selectors test membership. `environment in (prod, staging)` matches either value; `tier` alone just checks that the key exists.',
      code(
        'bash',
        'set-based selectors',
        `
kubectl get pods -l 'environment in (prod,staging)'
kubectl get pods -l 'tier notin (cache)'
kubectl get pods -l 'tier'      # the key exists
kubectl get pods -l '!canary'   # the key is absent
`,
        [
          {
            at: 'membership',
            focus: ['environment in (prod,staging)'],
            cursor: 'in (prod,staging)',
            annotation: 'Value is one of a set.',
          },
          {
            at: 'exists',
            focus: ["-l 'tier'", "-l '!canary'"],
            annotation: 'Checks for a key, with or without a value.',
          },
        ],
      ),
    ),
    diagramSection(
      'selectors-wire-things',
      'Selectors wire things together',
      'Services, ReplicaSets, and NetworkPolicies select Pods by label. Loose labels are loose wiring: one typo and the connection breaks.',
      2,
    ),
    demoSection(
      'selector-playground',
      'Try it: selector playground',
      'Pick a selector, then edit a Pod’s labels. Matched Pods are the ones a Service or controller would keep.',
      'selector',
    ),
    diagramSection(
      'namespaces-scope-names',
      'Namespaces scope names',
      'A namespace is a named folder inside the cluster. Names, RBAC, quotas, and default limits stop at its edge.',
      3,
    ),
    diagramSection(
      'not-the-network',
      'But not the network',
      'Namespaces do not isolate traffic. Pods in different namespaces can talk unless a NetworkPolicy says no.',
      4,
    ),
    codeSection(
      'different-folders',
      'Same name, different folder',
      'Most resources live in a namespace; some, like Nodes and ClusterRoles, are cluster-wide. `-n` picks the folder.',
      code(
        'bash',
        'namespaces',
        `
kubectl get pods -n shop
kubectl get pods -A
kubectl get nodes   # cluster-wide, no namespace
`,
        [
          {
            at: '-n',
            focus: ['get pods -n shop'],
            cursor: 'shop',
            annotation: 'Look inside one namespace.',
          },
          {
            at: 'cluster-wide',
            focus: ['get nodes'],
            annotation: 'No namespace column for these.',
          },
        ],
      ),
    ),
    checkpointSection(),
  ],
};

export default labelsChapter;
