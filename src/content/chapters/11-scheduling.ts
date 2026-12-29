import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection, labSection } from '../dsl';

const schedulingChapter: Chapter = {
  id: 'k8s-11-scheduling',
  order: 11,
  level: 'operator',
  concept: 'Scheduling',
  title: 'Resources and scheduling',
  subtitle: 'Requests, limits, QoS, affinity, and taints decide where Pods land.',
  commands: [
    { label: 'Pod resource usage', command: 'kubectl top pods' },
    { label: 'Node usage', command: 'kubectl top nodes' },
    { label: 'Node details', command: 'kubectl describe node node-1' },
    { label: 'Cordon node', command: 'kubectl cordon node-1' },
    {
      label: 'Pod QoS class',
      command: "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.qosClass}'",
    },
    { label: 'Taint node', command: 'kubectl taint nodes node-1 dedicated=gpu:NoSchedule' },
  ],
  checkpoint: {
    question:
      'A node has 4 GiB allocatable memory. Pod A requests 3 GiB but uses 2 GiB. Pod B requests 2 GiB. Does Pod B fit?',
    options: [
      'Yes, because Pod A only uses 2 GiB, leaving 2 GiB free.',
      'No, because scheduling uses requests, so only about 1 GiB is allocatable.',
      'Yes, because BestEffort Pods always fit.',
      'No, because limits are summed and Pod A blocks all memory.',
    ],
    answer: 1,
    explanation:
      'Scheduling compares requests, not live usage. Pod A has reserved 3 GiB of the node’s 4 GiB, which leaves no room for Pod B’s 2 GiB request.',
  },
  sections: [
    codeSection(
      'requests-vs-limits',
      'Requests vs limits',
      'Requests are what the scheduler reserves. Limits are the ceiling the runtime enforces. CPU over its limit is throttled; memory over its limit kills the container.',
      code(
        'yaml',
        'resources',
        `
resources:
  requests:
    cpu: 250m
    memory: 256Mi
  limits:
    cpu: "1"
    memory: 512Mi
`,
        [
          {
            at: 'requests',
            focus: ['requests:', 'cpu: 250m', 'memory: 256Mi'],
            cursor: 'requests:',
            annotation: 'Reserved on a node at scheduling time.',
          },
          {
            at: 'limits',
            focus: ['limits:', 'cpu: "1"', 'memory: 512Mi'],
            cursor: 'limits:',
            annotation: 'Enforced while the container runs.',
          },
          {
            at: 'memory',
            focus: ['memory: 512Mi'],
            annotation: 'Over the memory limit means OOMKilled.',
          },
        ],
      ),
    ),
    diagramSection(
      'qos-classes',
      'QoS classes',
      'Requests and limits sort Pods into three classes: **Guaranteed**, **Burstable**, and **BestEffort**. Under pressure, BestEffort is evicted first.',
      1,
    ),
    diagramSection(
      'filter-score-bind',
      'Filter, score, bind',
      'The scheduler filters nodes that do not fit, scores the rest, and binds one. No fit means `Pending` and a `FailedScheduling` event.',
      2,
    ),
    diagramSection(
      'requests-drive-placement',
      'Requests drive placement',
      'Only requests matter when choosing a node. A Pod with a high limit but a low request can land on a small node and then get throttled.',
      0,
    ),
    codeSection(
      'affinity-and-spread',
      'Affinity and spread',
      'Node affinity matches node labels. Pod anti-affinity keeps replicas apart, and topology spread balances them across zones.',
      code(
        'yaml',
        'node affinity',
        `
affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
        - matchExpressions:
            - key: topology.kubernetes.io/zone
              operator: In
              values: [zone-a, zone-b]
`,
        [
          {
            at: 'Node affinity',
            focus: ['nodeAffinity:', 'requiredDuringScheduling'],
            cursor: 'nodeAffinity',
            annotation: 'Required rules filter; preferred rules only score.',
          },
          {
            at: 'zones',
            focus: ['topology.kubernetes.io/zone', 'values: [zone-a, zone-b]'],
            annotation: 'Keep replicas across failure domains.',
          },
        ],
      ),
    ),
    diagramSection(
      'taints-and-tolerations',
      'Taints and tolerations',
      'Taints keep Pods off a node. A Pod only lands there if it tolerates the taint. `cordon` adds a taint; `drain` evicts Pods first.',
      4,
    ),
    codeSection(
      'tolerating-a-taint',
      'Tolerating a taint',
      'Here is the matching toleration, plus a `nodeSelector` for the GPU pool.',
      code(
        'yaml',
        'toleration and selector',
        `
spec:
  nodeSelector:
    pool: gpu
  tolerations:
    - key: dedicated
      operator: Equal
      value: gpu
      effect: NoSchedule
`,
        [
          {
            at: 'toleration',
            focus: ['tolerations:', 'key: dedicated', 'value: gpu', 'effect: NoSchedule'],
            cursor: 'tolerations:',
            annotation: 'A toleration allows the taint; it does not attract the Pod.',
          },
          {
            at: 'nodeSelector',
            focus: ['nodeSelector:', 'pool: gpu'],
            cursor: 'pool: gpu',
            annotation: 'Attraction comes from the selector.',
          },
        ],
      ),
    ),
    diagramSection(
      'priority-and-preemption',
      'Priority and preemption',
      'Higher-priority Pods get scheduled first and can evict lower-priority ones to make room. Lower-priority Pods wait.',
      5,
    ),
    codeSection(
      'qos-in-practice',
      'Check the QoS class',
      'Check a Pod’s QoS class after it lands. It is derived, not set by hand.',
      code(
        'bash',
        'qos and allocation',
        `
kubectl get pod web -o jsonpath='{.status.qosClass}'
# Burstable

kubectl describe node worker-1 | grep -A6 "Allocated resources"
`,
        [
          {
            at: 'QoS',
            focus: ['qosClass'],
            cursor: 'qosClass',
            annotation: 'Guaranteed, Burstable, or BestEffort.',
          },
          {
            at: 'derived',
            focus: ['Allocated resources'],
            annotation: 'The scheduler compares requests with node allocatable.',
          },
        ],
      ),
    ),
    labSection(
      'lab',
      'Scheduler lab',
      'Your turn. Place Pods on a three-node cluster and watch filtering, scoring, taints, and capacity decide where each one lands.',
      'scheduler',
    ),
    labSection(
      'lab-resources',
      'Resources & QoS lab',
      'Your turn. Push requests, limits, and load until CPU throttles, memory gets OOMKilled, or the scheduler says no.',
      'resources',
    ),
    checkpointSection(),
  ],
};

export default schedulingChapter;
