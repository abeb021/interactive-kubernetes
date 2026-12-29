import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const haChapter: Chapter = {
  id: 'k8s-16-ha',
  order: 16,
  level: 'architect',
  concept: 'Reliability',
  title: 'High availability and upgrades',
  subtitle: 'Quorum, replicas, drains, backups, and drills.',
  commands: [
    { label: 'Control-plane pods', command: 'kubectl get pods -n kube-system' },
    { label: 'Leader leases', command: 'kubectl get leases -n kube-system' },
    { label: 'Node versions', command: 'kubectl get nodes -o wide' },
    { label: 'Cordon node', command: 'kubectl cordon node-2' },
    { label: 'Drain node', command: 'kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data' },
    { label: 'Uncordon node', command: 'kubectl uncordon node-2' },
  ],
  checkpoint: {
    question: 'A three-member etcd cluster loses one member permanently. What is the state?',
    options: [
      'Writes stop, because etcd needs all three members.',
      'Quorum survives with two of three, but one more failure breaks writes and the member should be replaced.',
      'The API server recreates the failed member automatically.',
      'The cluster becomes read-only until all three are healthy.',
    ],
    answer: 1,
    explanation:
      'Raft needs a majority: two of three. Writes continue, but fault tolerance is gone until the failed member is replaced.',
  },
  sections: [
    diagramSection(
      'etcd-quorum',
      'etcd is the quorum',
      'etcd commits a write when a majority of members agree. Three members tolerate one failure; five tolerate two. Even numbers add cost, not safety.',
      0,
    ),
    codeSection(
      'etcd-health',
      'Check etcd health',
      'Watch member health, leader changes, and disk latency. Slow etcd makes the whole API server slow.',
      code(
        'bash',
        'etcd health',
        `
etcdctl member list -w table
etcdctl endpoint health --cluster
etcdctl endpoint status --cluster -w table
`,
        [
          {
            at: 'health',
            focus: ['endpoint health'],
            cursor: 'health',
            annotation: 'All members should be healthy.',
          },
          {
            at: 'disk',
            focus: ['endpoint status'],
            annotation: 'Check leader, raft index, and DB size.',
          },
        ],
      ),
    ),
    diagramSection(
      'replicated-api',
      'Replicate the API',
      'Run at least three API servers behind one load balancer. The scheduler and controller-manager elect one leader each via Lease objects.',
      1,
    ),
    diagramSection(
      'upgrade-order',
      'Upgrade in order',
      'Upgrade etcd, then the API servers, then controllers and kubelets. Stay within Kubernetes’ supported version skew.',
      2,
    ),
    codeSection(
      'drain-node',
      'Drain a node',
      '**Cordon** marks a node unschedulable; **drain** evicts its Pods while respecting PodDisruptionBudgets. When the node is back, uncordon it.',
      code(
        'bash',
        'drain and return',
        `
kubectl cordon worker-2
kubectl drain worker-2 --ignore-daemonsets --delete-emptydir-data
kubectl uncordon worker-2
`,
        [
          {
            at: 'Cordon',
            focus: ['kubectl cordon'],
            cursor: 'cordon',
            annotation: 'No new Pods land here.',
          },
          {
            at: 'drain',
            focus: ['kubectl drain'],
            cursor: '--delete-emptydir-data',
            annotation: 'Evicts Pods that can move.',
          },
          {
            at: 'uncordon',
            focus: ['kubectl uncordon'],
            annotation: 'Scheduling resumes.',
          },
        ],
      ),
    ),
    diagramSection(
      'budgets-and-zones',
      'Budgets and zones',
      'A PodDisruptionBudget keeps enough replicas serving during voluntary drains. Spread nodes across zones so one failure is not all of them.',
      3,
    ),
    codeSection(
      'snapshot-etcd',
      'Snapshot etcd',
      'Snapshot etcd on a schedule and store the file outside the cluster. Test the restore path before you need it.',
      code(
        'bash',
        'etcd snapshot',
        `
etcdctl snapshot save backup.db
etcdctl snapshot status backup.db -w table
`,
        [
          {
            at: 'Snapshot',
            focus: ['snapshot save'],
            cursor: 'backup.db',
            annotation: 'A point-in-time copy.',
          },
          {
            at: 'restore',
            focus: ['snapshot status'],
            annotation: 'Verify the snapshot opens.',
          },
        ],
      ),
    ),
    diagramSection(
      'restore-drills',
      'Restore drills',
      'A backup you have never restored is only a hope. Rehearse etcd recovery and zone loss while it is still cheap.',
      4,
    ),
    checkpointSection(),
  ],
};

export default haChapter;
