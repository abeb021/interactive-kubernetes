import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const statefulChapter: Chapter = {
  "id": "k8s-12-stateful",
  "order": 12,
  "level": "operator",
  "concept": "Storage",
  "title": "StatefulSets and persistent storage",
  "subtitle": "StatefulSets give pods stable identities and storage, while PVs, PVCs and StorageClasses manage the volumes.",
  "minutes": 11,
  "objectives": [
    "Explain StatefulSet identity, ordering and per-pod PVCs.",
    "Describe how PVCs bind to PVs and how StorageClasses provision volumes.",
    "Choose between StatefulSets, Deployments and DaemonSets for a workload."
  ],
  "commands": [
    {
      "label": "List storage",
      "command": "kubectl get storageclass,pvc,pv"
    },
    {
      "label": "Describe claim",
      "command": "kubectl describe pvc data-web-0"
    },
    {
      "label": "StatefulSet pods",
      "command": "kubectl get pods -l app=web -o wide"
    },
    {
      "label": "Rollout status",
      "command": "kubectl rollout status statefulset/web"
    },
    {
      "label": "Scale StatefulSet",
      "command": "kubectl scale statefulset/web --replicas=4"
    }
  ],
  "checkpoint": {
    "question": "Which workload kind gives each replica a stable ordinal name, stable DNS and its own PersistentVolumeClaim?",
    "options": [
      "A Deployment with a shared PersistentVolumeClaim.",
      "A DaemonSet with a hostPath volume.",
      "A StatefulSet with `volumeClaimTemplates` and a headless Service.",
      "A ReplicaSet with an `emptyDir` volume."
    ],
    "answer": 2,
    "explanation": "StatefulSets assign stable ordinal pod names, keep stable identity across restarts, and create a dedicated PVC per replica from `volumeClaimTemplates`. Pairing them with a headless Service gives each pod a stable DNS record."
  },
  "sections": [
    {
      "id": "stable-identity-for-stateful-workloads",
      "kicker": "STEP 01 · IDENTITY",
      "title": "Stable identity for stateful workloads",
      "transcript": "A **StatefulSet** gives each replica a stable ordinal name such as `web-0`, `web-1` and `web-2`, a stable DNS name when paired with a headless Service, and a stable PersistentVolumeClaim. When a pod is rescheduled, it keeps the same name, claim and role in the cluster, which lets databases and quorum systems bootstrap peers reliably.\n\nDeployment pods are interchangeable and get random suffixes; StatefulSet pods are not. That identity is why StatefulSets suit databases, message brokers and consensus systems, and why most stateless services should stay on Deployments.\n\n**Key points.** Ordinal pod names and identities survive rescheduling. Each replica gets its own PVC from the volume claim template. Stateless interchangeable replicas belong on a Deployment."
    },
    {
      "id": "ordering-dns-and-updates",
      "kicker": "STEP 02 · LIFECYCLE",
      "title": "Ordering, DNS and updates",
      "transcript": "By default `podManagementPolicy: OrderedReady` starts pods sequentially and waits for each to be ready before starting the next, and deletes them in reverse order on scale-down. `Parallel` relaxes startup ordering when the application handles peer discovery itself. A headless Service named in `serviceName` gives pods DNS entries like `web-0.web.default.svc.cluster.local`.\n\nRolling updates replace pods from the highest ordinal down, guided by `updateStrategy.rollingUpdate.partition`, which keeps ordinals below the partition on the old revision. Partitions are useful for staged rollouts or canary testing the last ordinals first.\n\n**Key points.** OrderedReady starts and stops pods in ordinal order. A headless Service provides stable per-pod DNS names. `partition` enables staged rolling updates by ordinal.\n\n**Under the hood.** Deleting a StatefulSet does not automatically delete its PVCs unless you configure persistent volume claim retention. Data safety is intentional here, but it means cleanup must be deliberate.",
      "code": {
        "lang": "yaml",
        "label": "StatefulSet with a claim template",
        "source": "apiVersion: apps/v1\nkind: StatefulSet\nmetadata:\n  name: web\nspec:\n  serviceName: web\n  replicas: 3\n  podManagementPolicy: OrderedReady\n  updateStrategy:\n    type: RollingUpdate\n    rollingUpdate:\n      partition: 0\n  selector:\n    matchLabels:\n      app: web\n  template:\n    metadata:\n      labels:\n        app: web\n    spec:\n      containers:\n        - name: web\n          image: registry.example.com/web:1.4.2\n          volumeMounts:\n            - name: data\n              mountPath: /var/lib/web\n  volumeClaimTemplates:\n    - metadata:\n        name: data\n      spec:\n        accessModes: [\"ReadWriteOnce\"]\n        storageClassName: fast-ssd\n        resources:\n          requests:\n            storage: 20Gi",
        "baseReveal": 5,
        "steps": [
          {
            "at": "next and deletes",
            "occurrence": 1,
            "annotation": "OrderedReady starts and stops pods in ordinal order.",
            "reveal": 9,
            "focus": [
              "apiVersion: apps/v1",
              "kind: StatefulSet",
              "metadata:",
              "name: web",
              "spec:",
              "serviceName: web",
              "replicas: 3",
              "podManagementPolicy: OrderedReady",
              "updateStrategy:"
            ]
          },
          {
            "at": "replace pods from",
            "occurrence": 1,
            "annotation": "A headless Service provides stable per-pod DNS names.",
            "reveal": 18,
            "focus": [
              "type: RollingUpdate",
              "rollingUpdate:",
              "partition: 0",
              "selector:",
              "matchLabels:",
              "app: web",
              "template:",
              "metadata:",
              "labels:"
            ]
          },
          {
            "at": "orderedready starts and",
            "occurrence": 1,
            "annotation": "partition enables staged rolling updates by ordinal.",
            "reveal": 27,
            "focus": [
              "app: web",
              "spec:",
              "containers:",
              "- name: web",
              "image: registry.example.com/web:1.4.2",
              "volumeMounts:",
              "- name: data",
              "mountPath: /var/lib/web",
              "volumeClaimTemplates:"
            ]
          },
          {
            "at": "unless you configure",
            "occurrence": 1,
            "annotation": "Deleting a StatefulSet does not automatically delete its PVCs unless you configure persistent volume claim retention. Data safety is intentional here, but it means cleanup must be deliberate.",
            "reveal": 35,
            "focus": [
              "- metadata:",
              "name: data",
              "spec:",
              "accessModes: [\"ReadWriteOnce\"]",
              "storageClassName: fast-ssd",
              "resources:",
              "requests:",
              "storage: 20Gi"
            ]
          }
        ]
      }
    },
    {
      "id": "pvs-pvcs-and-storageclasses",
      "kicker": "STEP 03 · STORAGE",
      "title": "PVs, PVCs and StorageClasses",
      "transcript": "A **PersistentVolume** is a cluster-scoped piece of storage. A **PersistentVolumeClaim** is a namespaced request for storage by size, access mode and optionally a StorageClass. The binding controller pairs a claim with a volume, and pods mount the claim as a volume. A **StorageClass** with a provisioner enables dynamic provisioning by a CSI driver.\n\nAccess modes include `ReadWriteOnce`, `ReadOnlyMany`, `ReadWriteMany` and `ReadWriteOncePod`, though the underlying driver must support them. The reclaim policy controls what happens after a claim is deleted: `Delete` removes the backend volume, while `Retain` keeps it for manual recovery. `WaitForFirstConsumer` delays provisioning until a pod schedules, preserving topology affinity.\n\n**Key points.** PVCs request storage; PVs supply it; StorageClasses provision it dynamically. The CSI driver must actually support the requested access mode. `WaitForFirstConsumer` keeps volumes in the pod’s zone or node topology.\n\n**Under the hood.** A PVC binds to a pre-existing PV or is provisioned dynamically by its StorageClass. Once bound, the claim’s `volumeName` points at the PV, and the claim does not rebind to another volume while it exists."
    },
    {
      "id": "choosing-the-right-workload-controller",
      "kicker": "STEP 04 · CHOICE",
      "title": "Choosing the right workload controller",
      "transcript": "Use a **Deployment** for stateless services and workers where any replica can serve any request. Use a **StatefulSet** when replicas need stable identity, ordered startup or dedicated storage. Use a **DaemonSet** for one pod per node such as CNI agents, log collectors and node exporters, and a **Job** or **CronJob** for run-to-completion work.\n\nStatefulSets do not make an application highly available by themselves. Quorum configuration, backups, upgrade logic and failover usually belong in an operator that understands the database, while the StatefulSet supplies the stable building blocks.\n\n**Key points.** Deployments for stateless, StatefulSets for identity, DaemonSets for per-node agents. Jobs and CronJobs run to completion instead of staying running. Operators encode application-specific backup, failover and upgrade logic."
    },
    {
      "id": "debugging-persistent-storage",
      "kicker": "STEP 05 · TROUBLESHOOT",
      "title": "Debugging persistent storage",
      "transcript": "A PVC stuck in `Pending` usually has no matching PV, an unschedulable `WaitForFirstConsumer` pod, a missing StorageClass or a provisioner error; `kubectl describe pvc` shows the event. A pod stuck in `ContainerCreating` may be waiting for a volume to attach or mount, especially after rescheduling on a new node.\n\n`ReadWriteOnce` volumes attach to one node at a time, so two pods on different nodes cannot share them. `kubectl get pv,pvc` and the `VolumeAttachment` objects reveal attach conflicts. Data in a `Retain` volume survives claim deletion but must be cleaned up manually to avoid orphaned storage bills.\n\n**Key points.** PVC events explain provisioning and scheduling stalls. `ReadWriteOnce` permits one node attachment at a time. `Retain` volumes need manual cleanup after claims are deleted.",
      "code": {
        "lang": "bash",
        "label": "Trace a storage problem",
        "source": "kubectl get pvc,pv\nkubectl describe pvc data-web-0\nkubectl describe pod web-0 | grep -A10 Volumes\nkubectl get storageclass\nkubectl get volumeattachment",
        "steps": [
          {
            "at": "missing storageclass or",
            "occurrence": 1,
            "annotation": "PVC events explain provisioning and scheduling stalls.",
            "focus": [
              "kubectl describe pvc data-web-0"
            ]
          },
          {
            "at": "pods on different",
            "occurrence": 1,
            "annotation": "ReadWriteOnce permits one node attachment at a time.",
            "focus": [
              "kubectl describe pod web-0 | grep -A10 Volumes",
              "kubectl get storageclass"
            ]
          },
          {
            "at": "readwriteonce permits one",
            "occurrence": 1,
            "annotation": "Retain volumes need manual cleanup after claims are deleted.",
            "focus": [
              "kubectl describe pod web-0 | grep -A10 Volumes"
            ]
          }
        ]
      }
    },
    {
      "id": "checkpoint",
      "kicker": "Checkpoint",
      "title": "Check your mental model",
      "transcript": "Time to check the mental model. Read the question on the right and pick the option that fits best.\n\nA correct answer marks this chapter complete and reveals why the other options miss the mechanism. You can retry as many times as you need.",
      "checkpoint": true
    }
  ]
};
