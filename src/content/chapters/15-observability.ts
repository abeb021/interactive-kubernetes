import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const observabilityChapter: Chapter = {
  id: 'k8s-15-observability',
  order: 15,
  level: 'architect',
  concept: 'Observability',
  title: 'Observability and debugging',
  subtitle: 'Events, logs, metrics, and traces: find the evidence first.',
  commands: [
    { label: 'Cluster events', command: 'kubectl get events -A --sort-by=.lastTimestamp' },
    { label: 'Pod events', command: 'kubectl describe pod api-7d9c8b6f5-x2k9p' },
    { label: 'Previous logs', command: 'kubectl logs api-7d9c8b6f5-x2k9p --previous' },
    { label: 'Follow logs', command: 'kubectl logs -f deployment/api' },
    {
      label: 'Ephemeral debug container',
      command: 'kubectl debug -it api-7d9c8b6f5-x2k9p --image=busybox:1.36 --target=api',
    },
    { label: 'Top pods', command: 'kubectl top pods' },
  ],
  checkpoint: {
    question:
      'A Pod shows `CrashLoopBackOff`, and logs from the current container are not useful. What next?',
    options: [
      'Delete the Pod and hope it lands on another node.',
      'Run `kubectl logs --previous` and `kubectl describe pod` to inspect the crashed run.',
      'Scale the Deployment to zero and back up.',
      'Check node capacity with `kubectl top nodes`.',
    ],
    answer: 1,
    explanation:
      'The current container has restarted, so its logs may be empty or new. `--previous` shows the crashed run, and `describe` shows exit reasons and events.',
  },
  sections: [
    diagramSection(
      'four-signals',
      'Four signals',
      'Metrics show trends, logs give detail, traces follow one request across services, and events explain what Kubernetes did.',
      0,
    ),
    diagramSection(
      'events-expire',
      'Events are short-lived',
      'Events expire after about an hour. They tell you why a Pod is Pending or why an image failed; read them before they vanish.',
      1,
    ),
    codeSection(
      'kubectl-first',
      'kubectl first',
      'Start with three commands: see where Pods landed, read the events, then read logs.',
      code(
        'bash',
        'first look',
        `
kubectl get pods -o wide
kubectl describe pod web-7c9d8f-abcde
kubectl logs web-7c9d8f-abcde --previous
`,
        [
          {
            at: 'landed',
            focus: ['get pods -o wide'],
            cursor: 'wide',
            annotation: 'Node, IP, restarts, phase.',
          },
          {
            at: 'events',
            focus: ['describe pod'],
            cursor: 'describe',
            annotation: 'Conditions and recent events.',
          },
          {
            at: 'logs',
            focus: ['logs web', '--previous'],
            annotation: 'The crashed run, not just the new one.',
          },
        ],
      ),
    ),
    diagramSection(
      'read-failure-states',
      'Read failure states',
      'Pending is scheduling or volumes. ImagePullBackOff is registry or auth. CrashLoopBackOff means the app exits. OOMKilled means memory over the limit.',
      2,
    ),
    diagramSection(
      'metrics-and-slos',
      'Metrics and SLOs',
      'Scrape cluster and app metrics into Prometheus-style storage. Alert on symptoms users feel: error rate and latency, not every cause.',
      3,
    ),
    codeSection(
      'promql-check',
      'Two useful alerts',
      'Useful alerts: containers restarting repeatedly, and p99 latency burning your SLO.',
      code(
        'bash',
        'PromQL',
        `
sum(increase(kube_pod_container_status_restarts_total[10m])) by (pod)

histogram_quantile(
  0.99,
  sum(rate(http_request_duration_seconds_bucket[5m])) by (le)
)
`,
        [
          {
            at: 'restarting',
            focus: ['restarts_total'],
            cursor: 'restarts_total',
            annotation: 'Restarts in the last 10 minutes.',
          },
          {
            at: 'latency',
            focus: ['histogram_quantile', '0.99', 'http_request_duration_seconds_bucket'],
            cursor: '0.99',
            annotation: 'The slow tail users feel.',
          },
        ],
      ),
    ),
    diagramSection(
      'logs-and-traces',
      'Logs and traces',
      'Logs are cheap to ship but expensive to search. Traces show the slow hop. Correlate both with a request ID.',
      4,
    ),
    checkpointSection(),
  ],
};

export default observabilityChapter;
