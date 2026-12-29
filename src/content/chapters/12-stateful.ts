import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const statefulChapter: Chapter = {
  id: 'k8s-12-stateful',
  order: 12,
  level: 'operator',
  concept: 'Storage',
  title: 'StatefulSets and storage',
  subtitle: 'Stable names, stable DNS, and a disk for every replica.',
  commands: [
    { label: 'List storage', command: 'kubectl get storageclass,pvc,pv' },
    { label: 'Describe claim', command: 'kubectl describe pvc data-web-0' },
    { label: 'StatefulSet pods', command: 'kubectl get pods -l app=web -o wide' },
    { label: 'Rollout status', command: 'kubectl rollout status statefulset/web' },
    { label: 'Scale StatefulSet', command: 'kubectl scale statefulset/web --replicas=4' },
  ],
  checkpoint: {
    question: 'Which workload gives each replica a stable ordinal name, stable DNS, and its own PVC?',
    options: [
      'A Deployment with a shared PVC.',
      'A DaemonSet with a hostPath volume.',
      'A StatefulSet with `volumeClaimTemplates` and a headless Service.',
      'A ReplicaSet with an `emptyDir` volume.',
    ],
    answer: 2,
    explanation:
      'StatefulSets combine ordinal Pod names (`db-0`, `db-1`), a headless Service for stable DNS, and one PersistentVolumeClaim per replica.',
  },
  sections: [
    diagramSection(
      'stable-identity',
      'Stable identity',
      'A Deployment treats Pods as interchangeable. A database needs each Pod to keep its name, its DNS record, and its disk. A **StatefulSet** gives it all three.',
      0,
    ),
    diagramSection(
      'ordered-by-default',
      'Ordered by default',
      'Pods are created in order and deleted in reverse. A rolling update replaces one replica at a time; `partition` stages a canary.',
      1,
    ),
    codeSection(
      'statefulset-yaml',
      'StatefulSet YAML',
      'The StatefulSet references a headless Service and a volume claim template. Each replica gets a claim named after it, like `data-db-0`.',
      code(
        'yaml',
        'statefulset.yaml',
        `
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: db
spec:
  serviceName: db
  replicas: 3
  selector:
    matchLabels:
      app: db
  template:
    metadata:
      labels:
        app: db
    spec:
      containers:
        - name: postgres
          image: postgres:16
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 10Gi
`,
        [
          {
            at: 'headless Service',
            focus: ['serviceName: db'],
            cursor: 'serviceName',
            annotation: 'Pairs with a headless Service for stable DNS.',
          },
          {
            at: 'volume claim template',
            reveal: 28,
            focus: ['volumeClaimTemplates:', 'name: data', 'storage: 10Gi'],
            cursor: 'volumeClaimTemplates',
            annotation: 'One PVC per replica.',
          },
          {
            at: 'data-db-0',
            focus: ['replicas: 3', 'volumeClaimTemplates:'],
            annotation: 'Claims are named data-db-0, data-db-1, data-db-2.',
          },
        ],
        11,
      ),
    ),
    diagramSection(
      'pvc-pv-storageclass',
      'PVC, PV, StorageClass',
      'A **PVC** is a request. A **PV** is the actual volume. A **StorageClass** provisions PVs dynamically and decides the reclaim policy.',
      2,
    ),
    codeSection(
      'binding-and-modes',
      'Binding and modes',
      'A PVC may stay Pending until a Pod uses it when the StorageClass uses `WaitForFirstConsumer`. Access modes say who can mount it.',
      code(
        'yaml',
        'pvc and storageclass',
        `
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-db-0
spec:
  storageClassName: fast-ssd
  accessModes: ["ReadWriteOnce"]
  resources:
    requests:
      storage: 10Gi
---
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
provisioner: ebs.csi.aws.com
volumeBindingMode: WaitForFirstConsumer
`,
        [
          {
            at: 'WaitForFirstConsumer',
            focus: ['storageClassName: fast-ssd', 'volumeBindingMode: WaitForFirstConsumer'],
            cursor: 'WaitForFirstConsumer',
            annotation: 'Bind only when a Pod is scheduled.',
          },
          {
            at: 'Access modes',
            focus: ['accessModes: ["ReadWriteOnce"]', 'storage: 10Gi'],
            annotation: 'ReadWriteOnce mounts on one node at a time.',
          },
        ],
      ),
    ),
    diagramSection(
      'right-controller',
      'Pick the right controller',
      'StatefulSet for identity, Deployment for interchangeable replicas, DaemonSet for one Pod per node, Job and CronJob for work that finishes.',
      3,
    ),
    codeSection(
      'storage-stuck',
      'When storage is stuck',
      'When storage is stuck, read the PVC events. Pending usually means no matching PV, a missing StorageClass, or a volume waiting for its first consumer.',
      code(
        'bash',
        'storage debugging',
        `
kubectl get pvc
kubectl describe pvc data-db-0
kubectl get storageclass
`,
        [
          {
            at: 'PVC events',
            focus: ['describe pvc'],
            cursor: 'describe',
            annotation: 'Events name the missing piece.',
          },
          {
            at: 'StorageClass',
            focus: ['get storageclass'],
            annotation: 'Does the class exist and use the right provisioner?',
          },
        ],
      ),
    ),
    checkpointSection(),
  ],
};

export default statefulChapter;
