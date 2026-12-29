import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const haChapter: Chapter = {
  "id": "k8s-16-ha",
  "order": 16,
  "level": "architect",
  "concept": "Reliability",
  "title": "High availability, etcd and upgrades",
  "subtitle": "High availability comes from quorum-based etcd, redundant control planes, safe drains and disciplined upgrades.",
  "minutes": 12,
  "objectives": [
    "Explain etcd quorum requirements and plan backups.",
    "Describe control-plane replication, leader election and version skew.",
    "Upgrade a cluster safely using cordon, drain and PodDisruptionBudgets."
  ],
  "commands": [
    {
      "label": "Control-plane pods",
      "command": "kubectl get pods -n kube-system"
    },
    {
      "label": "Leader leases",
      "command": "kubectl get leases -n kube-system"
    },
    {
      "label": "Node versions",
      "command": "kubectl get nodes -o wide"
    },
    {
      "label": "Cordon node",
      "command": "kubectl cordon node-2"
    },
    {
      "label": "Drain node",
      "command": "kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data"
    },
    {
      "label": "Uncordon node",
      "command": "kubectl uncordon node-2"
    }
  ],
  "checkpoint": {
    "question": "A cluster runs a three-member etcd cluster. One member’s disk fails permanently. What is the cluster’s state?",
    "options": [
      "Writes stop immediately because etcd requires all three members.",
      "Quorum remains with two of three members, so writes continue, but losing one more member would break quorum and the failed member should be replaced promptly.",
      "The API server recreates the failed etcd member automatically on another node.",
      "The cluster becomes read-only until all three members are healthy."
    ],
    "answer": 1,
    "explanation": "Raft quorum for three members is two. With one member down, the remaining two still form a majority and writes continue, but there is no further fault tolerance. Add or replace the failed member carefully so quorum is preserved during membership changes."
  },
  "sections": [
    {
      "id": "etcd-quorum-and-topology",
      "kicker": "STEP 01 · QUORUM",
      "title": "etcd quorum and topology",
      "transcript": "**etcd** uses the Raft consensus protocol, so a write needs a majority of members to agree. A three-member cluster tolerates one failure; a five-member cluster tolerates two; even numbers add cost without adding failure tolerance beyond the next lower odd count. Losing quorum makes the API read-only or unavailable for writes.\n\nRun etcd on low-latency SSD or NVMe storage with dedicated IOPS: fsync latency directly affects API latency and elections. Choose between **stacked etcd** (etcd on the same control-plane nodes as the API server) and **external etcd** (a separate cluster) based on failure-domain and operational preferences. Take regular snapshots and test restores.\n\n**Key points.** Quorum is a majority; three members tolerate one failure. Use odd member counts and low-latency, fsync-fast storage. Snapshot etcd regularly and verify restores.\n\n**Under the hood.** Most managed Kubernetes services run etcd for you across availability zones and hide member management, but the quorum rule still governs how many zones can fail before the control plane becomes unavailable.",
      "code": {
        "lang": "bash",
        "label": "Back up etcd and inspect members",
        "source": "ETCDCTL_API=3 etcdctl member list --write-out=table\nETCDCTL_API=3 etcdctl snapshot save /var/backups/etcd-$(date +%Y%m%d).db\nETCDCTL_API=3 etcdctl snapshot status /var/backups/etcd-$(date +%Y%m%d).db --write-out=table",
        "steps": [
          {
            "at": "tolerates one failure",
            "occurrence": 1,
            "annotation": "Quorum is a majority; three members tolerate one failure.",
            "focus": [
              "ETCDCTL_API=3 etcdctl member list --write-out=table"
            ]
          },
          {
            "at": "dedicated iops fsync",
            "occurrence": 1,
            "annotation": "Use odd member counts and low-latency, fsync-fast storage.",
            "focus": [
              "ETCDCTL_API=3 etcdctl member list --write-out=table"
            ]
          },
          {
            "at": "test restores key",
            "occurrence": 1,
            "annotation": "Snapshot etcd regularly and verify restores.",
            "focus": [
              "ETCDCTL_API=3 etcdctl snapshot save /var/backups/etcd-$(date +%Y%m%d).db",
              "ETCDCTL_API=3 etcdctl snapshot status /var/backups/etcd-$(date +%Y%m%d).db --write-out=table"
            ]
          },
          {
            "at": "zones and hide",
            "occurrence": 1,
            "annotation": "Most managed Kubernetes services run etcd for you across availability zones and hide member management, but the quorum rule still governs how many zones can fail before the control plane becomes unavailable.",
            "focus": [
              "ETCDCTL_API=3 etcdctl member list --write-out=table"
            ]
          }
        ]
      }
    },
    {
      "id": "replicated-control-plane",
      "kicker": "STEP 02 · CONTROL PLANE",
      "title": "Replicated control plane",
      "transcript": "For high availability, run three or more API servers behind a load balancer and point kubelets, controllers and kubectl at that endpoint. Stateless API servers can serve reads concurrently, while etcd provides the shared consistent store beneath them. Health-check the `/readyz` endpoint so the load balancer stops sending traffic to an unhealthy instance.\n\nThe controller manager and scheduler each run on every control-plane node but elect a single active leader using Lease objects in `kube-system`. Standbys are warm and take over within seconds if the leader stops renewing. Spread control-plane nodes and etcd members across racks or availability zones where possible.\n\n**Key points.** API servers sit behind a load balancer at one stable endpoint. Only one controller manager and scheduler reconcile at a time via leader election. Lease renewal defines failover time, not the number of API servers.\n\n**Under the hood.** Leader election uses a Lease with a duration and renew deadline. If a leader stalls past the deadline, a standby acquires the lease and resumes reconciliation; during a network partition two leaders can briefly act, so controllers must remain idempotent.",
      "code": {
        "lang": "bash",
        "label": "Read leader election leases",
        "source": "kubectl get leases -n kube-system\nkubectl get lease -n kube-system kube-scheduler -o yaml\nkubectl get nodes -l node-role.kubernetes.io/control-plane",
        "steps": [
          {
            "at": "endpoint stateless api",
            "occurrence": 1,
            "annotation": "API servers sit behind a load balancer at one stable endpoint.",
            "focus": [
              "kubectl get leases -n kube-system"
            ]
          },
          {
            "at": "single active leader",
            "occurrence": 1,
            "annotation": "Only one controller manager and scheduler reconcile at a time via leader election.",
            "focus": [
              "kubectl get lease -n kube-system kube-scheduler -o yaml"
            ]
          },
          {
            "at": "stable endpoint only",
            "occurrence": 1,
            "annotation": "Lease renewal defines failover time, not the number of API servers.",
            "focus": [
              "kubectl get lease -n kube-system kube-scheduler -o yaml"
            ]
          },
          {
            "at": "deadline a standby",
            "occurrence": 1,
            "annotation": "Leader election uses a Lease with a duration and renew deadline. If a leader stalls past the deadline, a standby acquires the lease and resumes reconciliation; during a network partition two leaders can briefly act, so controllers must remain idempotent.",
            "focus": [
              "kubectl get lease -n kube-system kube-scheduler -o yaml"
            ]
          }
        ]
      }
    },
    {
      "id": "upgrade-order-and-version-skew",
      "kicker": "STEP 03 · UPGRADES",
      "title": "Upgrade order and version skew",
      "transcript": "Kubernetes upgrades move **one minor version at a time**: upgrade the control plane and etcd first, then kubelets and kube-proxy node by node, staying within the documented version skew policy. The API server must never be older than kubelet; kubelets may lag behind the API server by up to a few minor versions, so check the current skew table before skipping versions.\n\nBack up etcd before starting, review deprecated API removals for the target release, and upgrade add-ons such as CoreDNS, CNI plugins, ingress controllers and metrics-server after the control plane. Managed control planes usually handle the first step for you and may restrict how far node pools can lag behind.\n\n**Key points.** Upgrade one minor version at a time, control plane before nodes. Respect the published version skew between API server and kubelet. Back up etcd and check deprecated API removals before upgrading.",
      "code": {
        "lang": "bash",
        "label": "Check component versions",
        "source": "kubectl version\nkubectl get nodes -o custom-columns=NAME:.metadata.name,VERSION:.status.nodeInfo.kubeletVersion\nkubectl api-resources --api-group=policy",
        "steps": [
          {
            "at": "kubelets and kube-proxy",
            "occurrence": 1,
            "annotation": "Upgrade one minor version at a time, control plane before nodes.",
            "focus": [
              "kubectl version",
              "kubectl get nodes -o custom-columns=NAME:.metadata.name,VERSION:.status.nodeInfo.kubeletVersion"
            ]
          },
          {
            "at": "removals for the",
            "occurrence": 1,
            "annotation": "Respect the published version skew between API server and kubelet.",
            "focus": [
              "kubectl version"
            ]
          },
          {
            "at": "respect the published",
            "occurrence": 1,
            "annotation": "Back up etcd and check deprecated API removals before upgrading.",
            "focus": [
              "kubectl api-resources --api-group=policy"
            ]
          }
        ]
      }
    },
    {
      "id": "draining-nodes-without-disrupting-users",
      "kicker": "STEP 04 · DRAIN",
      "title": "Draining nodes without disrupting users",
      "transcript": "`kubectl cordon` marks a node unschedulable, and `kubectl drain` evicts its pods through the Eviction API. PodDisruptionBudgets constrain how many pods of a workload can be disrupted at once, so drains and autoscaler scale-downs protect availability. DaemonSet pods are ignored by drain unless `--ignore-daemonsets` is passed, and pods with local or `emptyDir` data need explicit confirmation.\n\nPlan maintenance around replication: a StatefulSet with one replica will be down during drain no matter what PDBs say, and a PDB with `minAvailable` equal to replicas blocks voluntary evictions by design. Check PDBs and pod distribution before draining, then uncordon the node after it is healthy again.\n\n**Key points.** Cordon stops new pods; drain evicts existing ones through the Eviction API. PDBs cap voluntary disruptions but cannot fix a single-replica workload. `--ignore-daemonsets` and `--delete-emptydir-data` acknowledge data loss.",
      "code": {
        "lang": "bash",
        "label": "Safely drain a node",
        "source": "kubectl get pdb -A\nkubectl cordon node-2\nkubectl drain node-2 --ignore-daemonsets --delete-emptydir-data\nkubectl uncordon node-2",
        "steps": [
          {
            "at": "api poddisruptionbudgets constrain",
            "occurrence": 1,
            "annotation": "Cordon stops new pods; drain evicts existing ones through the Eviction API.",
            "focus": [
              "kubectl cordon node-2",
              "kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data"
            ]
          },
          {
            "at": "replica will be",
            "occurrence": 1,
            "annotation": "PDBs cap voluntary disruptions but cannot fix a single-replica workload.",
            "focus": [
              "kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data",
              "kubectl uncordon node-2"
            ]
          },
          {
            "at": "eviction api pdbs",
            "occurrence": 1,
            "annotation": "--ignore-daemonsets and --delete-emptydir-data acknowledge data loss.",
            "focus": [
              "kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data"
            ]
          }
        ]
      }
    },
    {
      "id": "resilience-beyond-the-control-plane",
      "kicker": "STEP 05 · PRACTICE",
      "title": "Resilience beyond the control plane",
      "transcript": "High availability is not only control-plane redundancy. Replicas must be spread across nodes and zones with anti-affinity or topology spread constraints, readiness probes must remove unhealthy pods, and PDBs must permit rollout and maintenance. Back up persistent data and cluster state with tools such as Velero, and rehearse restores.\n\nGame days and chaos experiments expose assumptions: killing a control-plane node, draining a zone or injecting latency into etcd. Keep manifests in GitOps so rebuilding a cluster is routine, and document an upgrade runbook covering pre-checks, etcd snapshots, control-plane upgrade, node pools, add-ons and post-upgrade validation.\n\n**Key points.** Spread replicas across failure domains and keep PDBs consistent with capacity. Back up workloads and cluster resources, not only etcd. Rehearse failure and restore scenarios before you need them."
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
