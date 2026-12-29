import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const clusterChapter: Chapter = {
  id: 'k8s-01-cluster',
  order: 1,
  level: 'foundations',
  concept: 'Architecture',
  title: 'Inside a cluster',
  subtitle: 'Follow one request from kubectl to a running container.',
  commands: [
    { label: 'Cluster endpoint', command: 'kubectl cluster-info' },
    { label: 'Nodes and versions', command: 'kubectl get nodes -o wide' },
    { label: 'All pods', command: 'kubectl get pods -A -o wide' },
    { label: 'API health', command: "kubectl get --raw='/readyz?verbose'" },
    { label: 'Resource types', command: 'kubectl api-resources' },
    { label: 'Field docs', command: 'kubectl explain deployment.spec' },
  ],
  checkpoint: {
    question:
      'A pod stays `Pending` with a `FailedScheduling` event. Which component last acted on it?',
    options: [
      'The kubelet could not pull the container image.',
      'The scheduler found no node that fit and left the pod unbound.',
      'etcd rejected the pod because its revision was stale.',
      'The API server failed to authenticate the Deployment controller.',
    ],
    answer: 1,
    explanation:
      'The scheduler writes `spec.nodeName`. When no node passes filtering, the pod keeps an empty node name and stays `Pending`, while `FailedScheduling` records why.',
  },
  sections: [
    diagramSection(
      'two-halves',
      'Two halves',
      'A cluster has a **control plane** and **worker nodes**. The control plane makes decisions; workers run containers. Nothing in the control plane reaches into a node to start a Pod.',
      0,
    ),
    codeSection(
      'kubectl-asks',
      'kubectl just asks',
      'You run `kubectl apply`. It sends your YAML to the API server over HTTPS. The API server answers three questions: who are you, may you do this, and is the object valid?',
      code(
        'bash',
        'request pipeline',
        `
kubectl apply -f web.yaml
# → authenticate: who are you?
# → authorize: may you create deployments?
# → admit: defaults, policy, validation
# → persist to etcd
`,
        [
          { at: 'API server', focus: ['kubectl apply'], annotation: 'One HTTPS request to the API server.' },
          {
            at: 'who are you',
            focus: ['authenticate'],
            cursor: 'authenticate',
            annotation: 'Who are you?',
          },
          {
            at: 'valid',
            focus: ['admit', 'persist'],
            annotation: 'Admission can change or reject the object.',
          },
        ],
      ),
    ),
    diagramSection(
      'etcd-is-the-memory',
      'etcd is the memory',
      'Once the request passes, the API server writes it to **etcd**. A write waits for a majority of etcd members, so if etcd is unhealthy, nothing changes.',
      2,
    ),
    diagramSection(
      'controllers-watch',
      'Controllers watch and fix',
      'The Deployment controller notices your object and creates a ReplicaSet. The ReplicaSet controller creates Pods. Each controller only nudges its small piece toward the spec.',
      3,
    ),
    codeSection(
      'binding-a-pod',
      'Binding a pod',
      'A new Pod has no node yet. The scheduler filters out nodes that cannot fit it, scores the rest, and writes one name into `spec.nodeName`.',
      code(
        'yaml',
        'pod-scheduling.yaml',
        `
# a new Pod has no node yet
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  containers:
    - name: web
      image: nginx:1.27
`,
        [
          {
            at: 'scheduler',
            focus: ['kind: Pod', 'metadata:'],
            annotation: 'A Pod waiting for a node.',
          },
          {
            at: 'spec.nodeName',
            source: `
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  nodeName: worker-2
  containers:
    - name: web
      image: nginx:1.27
`,
            focus: ['nodeName: worker-2'],
            cursor: 'worker-2',
            annotation: 'The binding is just one field.',
          },
        ],
      ),
    ),
    codeSection(
      'pending-pod',
      'Why is it Pending?',
      'No node fit? The Pod stays `Pending`. The scheduler records a `FailedScheduling` event naming the reason, like insufficient CPU.',
      code(
        'bash',
        'pending pod',
        `
kubectl get pod web-7c9 -o wide
# NAME      READY   STATUS    AGE   NODE
# web-7c9   0/1     Pending   8s    <none>

kubectl describe pod web-7c9 | tail -4
# Events:
#   Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient cpu.
`,
        [
          {
            at: 'Pending',
            focus: ['Pending'],
            annotation: 'Unscheduled, not broken.',
          },
          {
            at: 'FailedScheduling',
            focus: ['FailedScheduling'],
            cursor: 'FailedScheduling',
            annotation: 'The event names the blocker.',
          },
        ],
      ),
    ),
    diagramSection(
      'kubelet-starts',
      'Kubelet starts the pod',
      'The kubelet on the chosen node sees itself named. It sets up networking with CNI, starts containers with CRI, and reports status back.',
      5,
    ),
    codeSection(
      'asynchronous-by-design',
      'Asynchronous by design',
      '`kubectl apply` returns before the Pod is running. You asked for a state; controllers and nodes keep working until what exists matches what you asked for.',
      code(
        'bash',
        'wait for convergence',
        `
kubectl apply -f web.yaml
# deployment.apps/web created

kubectl rollout status deployment/web
# deployment "web" successfully rolled out
`,
        [
          {
            at: 'Apply',
            focus: ['kubectl apply'],
            annotation: 'The request returns immediately.',
          },
          {
            at: 'controllers',
            focus: ['rollout status'],
            cursor: 'status',
            annotation: 'Wait for observed state to catch up.',
          },
        ],
      ),
    ),
    checkpointSection(),
  ],
};

export default clusterChapter;
