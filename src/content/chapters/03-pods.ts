import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const podsChapter: Chapter = {
  id: 'k8s-03-pods',
  order: 3,
  level: 'foundations',
  concept: 'Pods',
  title: 'Pods: the atomic unit',
  subtitle: 'One or more containers that share a node, a network, and a fate.',
  commands: [
    { label: 'Run an ad-hoc pod', command: 'kubectl run tmp --rm -it --image=busybox:1.36 -- sh' },
    { label: 'Pods with node and IP', command: 'kubectl get pods -o wide' },
    { label: 'Container logs', command: 'kubectl logs web-5f8c9d7b6-2xk4p -c nginx' },
    { label: 'Exec into pod', command: 'kubectl exec -it web-5f8c9d7b6-2xk4p -- sh' },
    { label: 'Pod details', command: 'kubectl describe pod web-5f8c9d7b6-2xk4p' },
  ],
  checkpoint: {
    question: 'Two containers run in the same Pod. What do they share?',
    options: [
      'A root filesystem and process tree by default.',
      'The network namespace and IP, but separate filesystems unless a volume is mounted.',
      'Scheduling across different nodes as long as they share labels.',
      'One IP per container, so they must use different ports.',
    ],
    answer: 1,
    explanation:
      'Containers in a Pod share the network namespace, so they talk over `localhost`. Filesystems stay separate unless they mount a shared volume.',
  },
  sections: [
    diagramSection(
      'smallest-unit',
      'The smallest unit',
      'A **Pod** is the smallest thing Kubernetes schedules. It holds one or more containers that always land on the same node.',
      0,
    ),
    diagramSection(
      'shared-localhost',
      'One IP, shared localhost',
      'Containers in a Pod share a network namespace and `localhost`. A tiny **pause** container owns that namespace, so the Pod IP survives app container restarts.',
      1,
    ),
    codeSection(
      'one-yaml-one-pod',
      'One YAML, one Pod',
      'Here is a Pod with one container. `labels` identify it, `image` is what runs, and `containerPort` documents the port.',
      code(
        'yaml',
        'pod.yaml',
        `
apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  containers:
    - name: nginx
      image: nginx:1.27
      ports:
        - containerPort: 80
`,
        [
          {
            at: 'labels',
            focus: ['labels:', 'app: web'],
            cursor: 'app: web',
            annotation: 'Labels are how selectors find this Pod.',
          },
          {
            at: 'image',
            focus: ['image: nginx:1.27'],
            annotation: 'The image this container runs.',
          },
          {
            at: 'containerPort',
            focus: ['ports:', 'containerPort: 80'],
            annotation: 'Documentation for readers and tools.',
          },
        ],
      ),
    ),
    diagramSection(
      'pod-phases',
      'Pods have phases',
      'A Pod moves through **Pending**, **Running**, **Succeeded**, **Failed**, or **Unknown**. `kubectl get pods` shows the phase and container readiness.',
      2,
    ),
    codeSection(
      'restart-policy',
      'Restart policy',
      '`restartPolicy` decides what happens when a container exits. It defaults to `Always`; Jobs usually use `OnFailure` or `Never`.',
      code(
        'yaml',
        'restartPolicy',
        `
spec:
  restartPolicy: Always     # Deployments and long-running Pods

---
spec:
  restartPolicy: OnFailure  # Jobs
`,
        [
          {
            at: 'Always',
            focus: ['restartPolicy: Always'],
            cursor: 'Always',
            annotation: 'Restart on every exit.',
          },
          {
            at: 'Jobs',
            focus: ['restartPolicy: OnFailure'],
            annotation: 'Restart only when the process fails.',
          },
        ],
      ),
    ),
    diagramSection(
      'init-containers',
      'Init containers',
      '**Init containers** run one at a time, before the app starts. Use them for setup like migrations or waiting for a dependency to answer.',
      3,
    ),
    diagramSection(
      'sidecars',
      'Sidecars',
      'A sidecar is a helper container next to your app, like a log shipper or proxy. It shares the Pod’s network, volumes, and lifetime.',
      4,
    ),
    codeSection(
      'inspect-a-pod',
      'Inspect a Pod',
      'When something is off: read the object, check events, then read logs. If the container restarted, ask for the previous run.',
      code(
        'bash',
        'pod debugging',
        `
kubectl get pod web -o yaml
kubectl describe pod web
kubectl logs web -c app
kubectl logs web -c app --previous
`,
        [
          {
            at: 'object',
            focus: ['get pod web -o yaml'],
            annotation: 'The desired and observed object.',
          },
          {
            at: 'events',
            focus: ['describe pod web'],
            cursor: 'describe',
            annotation: 'Events explain scheduling and crashes.',
          },
          {
            at: 'logs',
            focus: ['logs web'],
            cursor: '--previous',
            annotation: 'Read the run that died.',
          },
        ],
      ),
    ),
    checkpointSection(),
  ],
};

export default podsChapter;
