import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const clusterChapter: Chapter = {
  "id": "k8s-01-cluster",
  "order": 1,
  "level": "foundations",
  "concept": "Architecture",
  "title": "Inside a Kubernetes cluster",
  "subtitle": "Trace a single `kubectl apply` from your terminal through the API server, etcd, controllers, scheduler and kubelet to a running container.",
  "minutes": 12,
  "objectives": [
    "Identify the control-plane and node components and what each one is responsible for.",
    "Follow a request through authentication, authorization, admission, persistence and scheduling.",
    "Explain how kubelet, CRI and CNI turn a bound pod into running containers and status."
  ],
  "commands": [
    {
      "label": "Cluster endpoint",
      "command": "kubectl cluster-info"
    },
    {
      "label": "Nodes and versions",
      "command": "kubectl get nodes -o wide"
    },
    {
      "label": "All pods",
      "command": "kubectl get pods -A -o wide"
    },
    {
      "label": "API health",
      "command": "kubectl get --raw='/readyz?verbose'"
    },
    {
      "label": "Resource types",
      "command": "kubectl api-resources"
    },
    {
      "label": "Field docs",
      "command": "kubectl explain deployment.spec"
    }
  ],
  "checkpoint": {
    "question": "A Deployment is created and a pod appears, but it remains `Pending` with a `FailedScheduling` event. Which component last acted on the pod, and what does that tell you?",
    "options": [
      "The kubelet refused to start it because the image is missing from the runtime.",
      "The scheduler evaluated every node, found none that satisfied the pod’s constraints, and left it unbound.",
      "etcd rejected the pod because the Deployment revision was stale.",
      "The API server failed authentication for the Deployment controller."
    ],
    "answer": 1,
    "explanation": "The scheduler is responsible for writing `spec.nodeName`. When no node passes filtering, the pod keeps an empty node name and stays `Pending`, while the scheduler records a `FailedScheduling` event that names the blocking constraint."
  },
  "sections": [
    {
      "id": "control-plane-and-worker-nodes",
      "kicker": "STEP 01 · ANATOMY",
      "title": "Control plane and worker nodes",
      "transcript": "A cluster is a set of machines split into a **control plane** and **worker nodes**. The control plane runs the API server, etcd, the scheduler and the controller manager; worker nodes run the kubelet, a container runtime and usually kube-proxy or an eBPF dataplane. Managed services operate the control plane for you, but the API contract and node components stay the same.\n\nThe control plane is the brain and the source of truth; nodes are the muscle. Nothing in the control plane reaches into a node to start a container. Every component watches the API server and reacts to state changes it observes there, which keeps the system loosely coupled and resilient.\n\n**Key points.** `kube-apiserver` is the single front door for reads and writes. `etcd` stores all cluster state; only the API server talks to it directly. Nodes report upward; the control plane schedules downward.\n\n**Under the hood.** kube-proxy is not required on every cluster. eBPF-based CNIs such as Cilium can replace its dataplane, and some distributions omit it entirely."
    },
    {
      "id": "kubectl-apply-hits-the-api-server",
      "kicker": "STEP 02 · REQUEST",
      "title": "kubectl apply hits the API server",
      "transcript": "`kubectl` reads your manifest, discovers the resource mapping from the API server, and sends an HTTP request over TLS to a resource endpoint such as `/apis/apps/v1/namespaces/default/deployments`. The API server then runs a fixed pipeline: **authentication** establishes who you are, **authorization** checks whether you may perform the verb, and **admission** mutates and validates the object.\n\nMutation runs before validation, so defaulting and sidecar injection can fill in fields before policies inspect them. If every stage passes, the API server validates the schema against the OpenAPI definition, applies defaults, and is ready to persist the object.\n\n**Key points.** Authentication answers who; authorization answers what they may do. Mutating admission runs first, then validating admission. Requests without valid credentials or permissions fail before storage.\n\n**Under the hood.** Aggregated API servers and many operators plug into the same pipeline, which is why kubectl and GitOps controllers are governed by identical RBAC rules.",
      "code": {
        "lang": "bash",
        "label": "Watch the request pipeline",
        "source": "kubectl apply -f deployment.yaml --v=6\n# I1221 ... round_trippers.go: ... \"POST\" \"https://.../apis/apps/v1/namespaces/default/deployments?fieldManager=kubectl-client-side-apply\"\n# I1221 ... request.go: ... Response Status: 201 Created",
        "steps": [
          {
            "at": "tls to a",
            "occurrence": 1,
            "annotation": "Authentication answers who; authorization answers what they may do.",
            "focus": [
              "kubectl apply -f deployment.yaml --v=6"
            ]
          },
          {
            "at": "mutation runs before",
            "occurrence": 1,
            "annotation": "Mutating admission runs first, then validating admission.",
            "focus": [
              "# I1221 ... round_trippers.go: ... \"POST\" \"https://.../apis/apps/v1/namespaces/default/deployments?fieldManager=kubectl-client-side-apply\""
            ]
          },
          {
            "at": "persist the object",
            "occurrence": 1,
            "annotation": "Requests without valid credentials or permissions fail before storage.",
            "focus": [
              "# I1221 ... request.go: ... Response Status: 201 Created"
            ]
          },
          {
            "at": "operators plug into",
            "occurrence": 1,
            "annotation": "Aggregated API servers and many operators plug into the same pipeline, which is why kubectl and GitOps controllers are governed by identical RBAC rules.",
            "focus": [
              "kubectl apply -f deployment.yaml --v=6"
            ]
          }
        ]
      }
    },
    {
      "id": "etcd-persists-the-desired-state",
      "kicker": "STEP 03 · STORAGE",
      "title": "etcd persists the desired state",
      "transcript": "Once the request passes admission and schema validation, the API server writes the object to **etcd**, the distributed key-value store that holds every resource, keyed under paths such as `/registry/deployments/default/web`. The write commits only when a Raft quorum of etcd members accepts it, so a healthy etcd is a prerequisite for every change.\n\nEvery object carries a `metadata.resourceVersion` that changes on each write. Updates use optimistic concurrency: if you read an object and submit a change with a stale resourceVersion, the API server rejects the write with a conflict instead of silently overwriting another writer.\n\n**Key points.** etcd is the only persistent state; rebuilding a cluster means recovering etcd. `resourceVersion` powers optimistic concurrency and reliable watches. The API server caches reads but never skips etcd for committed writes."
    },
    {
      "id": "controllers-reconcile-in-the-background",
      "kicker": "STEP 04 · CONTROL LOOPS",
      "title": "Controllers reconcile in the background",
      "transcript": "The Deployment controller is watching the API server, not your terminal. It sees the new Deployment object, creates a ReplicaSet matching the pod template, and the ReplicaSet controller then creates the required Pod objects. Each controller runs a loop that compares desired state with observed state and takes the next action toward convergence.\n\nControllers use watch streams plus work queues, so they react quickly without polling every second. They are **level-triggered**: they read the current state and act on it, which makes them resilient to missed events, restarts and duplicate notifications.\n\n**Key points.** Each controller owns a small slice of reconciliation. New pods are created with an empty `spec.nodeName`, marking them unscheduled. Controller restarts are safe because loops re-read state from the API server."
    },
    {
      "id": "the-scheduler-binds-pods-to-nodes",
      "kicker": "STEP 05 · PLACEMENT",
      "title": "The scheduler binds pods to nodes",
      "transcript": "The **kube-scheduler** watches for pods with no `spec.nodeName`. For each one it runs a two-phase decision. Filtering removes nodes that cannot satisfy the pod: insufficient CPU or memory, taints the pod does not tolerate, required affinity, or unbound volumes. Scoring then ranks the remaining nodes for fit and spread.\n\nThe scheduler writes the chosen node name into the pod spec. It does not start anything itself; its only output is a binding decision stored in the API server. A pod that no node can satisfy stays `Pending` with a `FailedScheduling` event explaining which constraint rejected every node.\n\n**Key points.** Scheduling is a pure decision written back to the API server. Resource requests, not limits, drive scheduling. `FailedScheduling` events name the constraint that blocked placement.\n\n**Under the hood.** Priority and preemption run at the end of scheduling: a higher-priority pending pod can evict lower-priority pods on a node if that makes room for it.",
      "code": {
        "lang": "bash",
        "label": "Why a pod stays Pending",
        "source": "kubectl get events --field-selector involvedObject.name=web-5f8c9d7b6-2xk4p\n# Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient cpu.",
        "steps": [
          {
            "at": "nodes that cannot",
            "occurrence": 1,
            "annotation": "Scheduling is a pure decision written back to the API server.",
            "focus": [
              "kubectl get events --field-selector involvedObject.name=web-5f8c9d7b6-2xk4p"
            ]
          },
          {
            "at": "name into the",
            "occurrence": 1,
            "annotation": "Resource requests, not limits, drive scheduling.",
            "focus": [
              "# Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient cpu."
            ]
          },
          {
            "at": "rejected every node",
            "occurrence": 1,
            "annotation": "FailedScheduling events name the constraint that blocked placement.",
            "focus": [
              "kubectl get events --field-selector involvedObject.name=web-5f8c9d7b6-2xk4p",
              "# Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient cpu."
            ]
          },
          {
            "at": "end of scheduling",
            "occurrence": 1,
            "annotation": "Priority and preemption run at the end of scheduling: a higher-priority pending pod can evict lower-priority pods on a node if that makes room for it.",
            "focus": [
              "# Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient cpu."
            ]
          }
        ]
      }
    },
    {
      "id": "kubelet-cri-and-cni-start-the-pod",
      "kicker": "STEP 06 · EXECUTION",
      "title": "Kubelet, CRI and CNI start the pod",
      "transcript": "The kubelet on the chosen node watches for pods bound to its node. It mounts volumes, creates the pod sandbox through the **CNI** plugin to allocate the pod IP and network namespace, pulls images through the **CRI** runtime, and starts containers in the required order. It then runs probes and reports status back to the API server.\n\nThose status updates close the loop. The ReplicaSet controller sees pod readiness, the scheduler accounts for the node’s new resource usage, and any controller watching the object can take its next step. When a container exits or a probe fails, kubelet reacts locally and writes a new status for everyone else to observe.\n\n**Key points.** The kubelet is the node-level agent; CRI runs containers and CNI wires networking. Pod status, conditions and container states flow back through the API server. The full path is asynchronous and reconciles continuously rather than running as one transaction."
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
