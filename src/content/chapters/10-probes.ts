import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection, labSection } from '../dsl';

const probesChapter: Chapter = {
  id: 'k8s-10-probes',
  order: 10,
  level: 'operator',
  concept: 'Health',
  title: 'Probes and lifecycle',
  subtitle: 'Restart a stuck container, gate traffic, and stop cleanly.',
  commands: [
    { label: 'Pod details and events', command: 'kubectl describe pod api-7d9c8b6f5-x2k9p' },
    { label: 'Previous logs', command: 'kubectl logs api-7d9c8b6f5-x2k9p --previous' },
    { label: 'Watch pod phase', command: 'kubectl get pod api-7d9c8b6f5-x2k9p -w' },
    { label: 'Delete gracefully', command: 'kubectl delete pod api-7d9c8b6f5-x2k9p --grace-period=30' },
  ],
  checkpoint: {
    question:
      'A readiness probe checks a downstream database. The database goes down briefly, then recovers. What happens to the Pod?',
    options: [
      'Kubelet restarts the container until the database recovers.',
      'It leaves Service endpoints while failing, then returns without a restart.',
      'The ReplicaSet deletes and recreates it with a new IP.',
      'It stays in the EndpointSlice and keeps receiving traffic.',
    ],
    answer: 1,
    explanation:
      'Readiness controls traffic, not restarts. A failing probe removes the Pod from endpoints; passing again adds it back.',
  },
  sections: [
    diagramSection(
      'three-probes',
      'Three probes, two jobs',
      '**Liveness** restarts a stuck container. **Readiness** takes a Pod out of traffic. **Startup** gives a slow app time to boot.',
      0,
    ),
    diagramSection(
      'readiness-gates-traffic',
      'Readiness gates traffic',
      'A failing readiness probe removes the Pod from Service endpoints. It does not restart anything. When it passes again, traffic returns.',
      3,
    ),
    diagramSection(
      'liveness-restarts',
      'Liveness restarts',
      'A failing liveness probe restarts the container after `failureThreshold` tries. Use it for deadlocks, not for slow startup.',
      2,
    ),
    diagramSection(
      'startup-protects-boot',
      'Startup protects boot',
      'While a startup probe runs, liveness and readiness pause. Once it succeeds, the other two take over.',
      1,
    ),
    codeSection(
      'adding-probes',
      'Adding probes',
      'Probes can use HTTP GET, TCP connect, or a command. Tune the delay, period, and thresholds to the app.',
      code(
        'yaml',
        'probes on a container',
        `
spec:
  containers:
    - name: api
      image: api:1.4
      readinessProbe:
        httpGet:
          path: /healthz
          port: 8080
      livenessProbe:
        httpGet:
          path: /healthz
          port: 8080
`,
        [
          {
            at: 'HTTP GET',
            focus: ['httpGet:', 'path: /healthz'],
            cursor: 'httpGet',
            annotation: 'HTTP, TCP, or a command in the container.',
          },
          {
            at: 'thresholds',
            focus: ['readinessProbe:', 'livenessProbe:'],
            cursor: 'livenessProbe:',
            annotation: 'Two probes, two different effects.',
          },
        ],
      ),
    ),
    codeSection(
      'tuning-timing',
      'Tuning timing',
      '`initialDelaySeconds` waits before the first check. `periodSeconds` sets how often it runs; `timeoutSeconds` limits each try.',
      code(
        'yaml',
        'readiness timing',
        `
readinessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 2
  periodSeconds: 5
  timeoutSeconds: 1
  failureThreshold: 3
`,
        [
          {
            at: 'initialDelaySeconds',
            focus: ['initialDelaySeconds: 2'],
            cursor: '2',
            annotation: 'Wait before the first check.',
          },
          {
            at: 'periodSeconds',
            focus: ['periodSeconds: 5'],
            cursor: '5',
            annotation: 'How often to check.',
          },
          {
            at: 'timeoutSeconds',
            focus: ['timeoutSeconds: 1', 'failureThreshold: 3'],
            cursor: 'timeoutSeconds',
            annotation: 'A slow answer counts as a failure.',
          },
        ],
      ),
    ),
    diagramSection(
      'graceful-shutdown',
      'Graceful shutdown',
      'On delete, the Pod leaves endpoints, kubelet runs `preStop`, sends SIGTERM, and waits out the grace period before SIGKILL.',
      4,
    ),
    codeSection(
      'inspect-restart-loops',
      'Inspect restart loops',
      'CrashLoopBackOff usually means the app exits. Read logs from the previous run and check exit codes and probe failures.',
      code(
        'bash',
        'restart loop',
        `
kubectl describe pod web | grep -A5 Events
kubectl logs web --previous
kubectl get pod web -o jsonpath='{.status.containerStatuses[*].restartCount}'
`,
        [
          {
            at: 'previous',
            focus: ['--previous'],
            cursor: '--previous',
            annotation: 'The run that crashed.',
          },
          {
            at: 'exit codes',
            focus: ['describe pod', 'restartCount'],
            annotation: 'Events and restart count tell the story.',
          },
        ],
      ),
    ),
    labSection(
      'lab',
      'Probe lab',
      'Your turn. Tune the probes, step time forward, and watch failures remove a Pod from traffic or restart it.',
      'probes',
    ),
    checkpointSection(),
  ],
};

export default probesChapter;
