import type { Lesson } from './types';

export const FOUNDATIONS_LESSONS: Lesson[] = [
  {
    id: 'k8s-01-cluster',
    order: 1,
    level: 'foundations',
    concept: 'Architecture',
    title: 'Inside a Kubernetes cluster',
    subtitle:
      'Trace a single `kubectl apply` from your terminal through the API server, etcd, controllers, scheduler and kubelet to a running container.',
    minutes: 12,
    objectives: [
      'Identify the control-plane and node components and what each one is responsible for.',
      'Follow a request through authentication, authorization, admission, persistence and scheduling.',
      'Explain how kubelet, CRI and CNI turn a bound pod into running containers and status.',
    ],
    diagram: 'request-flow',
    scenes: [
      {
        title: 'Control plane and worker nodes',
        kicker: 'STEP 01 · ANATOMY',
        body: [
          'A cluster is a set of machines split into a **control plane** and **worker nodes**. The control plane runs the API server, etcd, the scheduler and the controller manager; worker nodes run the kubelet, a container runtime and usually kube-proxy or an eBPF dataplane. Managed services operate the control plane for you, but the API contract and node components stay the same.',
          'The control plane is the brain and the source of truth; nodes are the muscle. Nothing in the control plane reaches into a node to start a container. Every component watches the API server and reacts to state changes it observes there, which keeps the system loosely coupled and resilient.',
        ],
        keyPoints: [
          '`kube-apiserver` is the single front door for reads and writes.',
          '`etcd` stores all cluster state; only the API server talks to it directly.',
          'Nodes report upward; the control plane schedules downward.',
        ],
        note: 'kube-proxy is not required on every cluster. eBPF-based CNIs such as Cilium can replace its dataplane, and some distributions omit it entirely.',
      },
      {
        title: 'kubectl apply hits the API server',
        kicker: 'STEP 02 · REQUEST',
        body: [
          '`kubectl` reads your manifest, discovers the resource mapping from the API server, and sends an HTTP request over TLS to a resource endpoint such as `/apis/apps/v1/namespaces/default/deployments`. The API server then runs a fixed pipeline: **authentication** establishes who you are, **authorization** checks whether you may perform the verb, and **admission** mutates and validates the object.',
          'Mutation runs before validation, so defaulting and sidecar injection can fill in fields before policies inspect them. If every stage passes, the API server validates the schema against the OpenAPI definition, applies defaults, and is ready to persist the object.',
        ],
        code: {
          lang: 'bash',
          label: 'Watch the request pipeline',
          source: `kubectl apply -f deployment.yaml --v=6
# I1221 ... round_trippers.go: ... "POST" "https://.../apis/apps/v1/namespaces/default/deployments?fieldManager=kubectl-client-side-apply"
# I1221 ... request.go: ... Response Status: 201 Created`,
        },
        keyPoints: [
          'Authentication answers who; authorization answers what they may do.',
          'Mutating admission runs first, then validating admission.',
          'Requests without valid credentials or permissions fail before storage.',
        ],
        note: 'Aggregated API servers and many operators plug into the same pipeline, which is why kubectl and GitOps controllers are governed by identical RBAC rules.',
      },
      {
        title: 'etcd persists the desired state',
        kicker: 'STEP 03 · STORAGE',
        body: [
          'Once the request passes admission and schema validation, the API server writes the object to **etcd**, the distributed key-value store that holds every resource, keyed under paths such as `/registry/deployments/default/web`. The write commits only when a Raft quorum of etcd members accepts it, so a healthy etcd is a prerequisite for every change.',
          'Every object carries a `metadata.resourceVersion` that changes on each write. Updates use optimistic concurrency: if you read an object and submit a change with a stale resourceVersion, the API server rejects the write with a conflict instead of silently overwriting another writer.',
        ],
        keyPoints: [
          'etcd is the only persistent state; rebuilding a cluster means recovering etcd.',
          '`resourceVersion` powers optimistic concurrency and reliable watches.',
          'The API server caches reads but never skips etcd for committed writes.',
        ],
      },
      {
        title: 'Controllers reconcile in the background',
        kicker: 'STEP 04 · CONTROL LOOPS',
        body: [
          'The Deployment controller is watching the API server, not your terminal. It sees the new Deployment object, creates a ReplicaSet matching the pod template, and the ReplicaSet controller then creates the required Pod objects. Each controller runs a loop that compares desired state with observed state and takes the next action toward convergence.',
          'Controllers use watch streams plus work queues, so they react quickly without polling every second. They are **level-triggered**: they read the current state and act on it, which makes them resilient to missed events, restarts and duplicate notifications.',
        ],
        keyPoints: [
          'Each controller owns a small slice of reconciliation.',
          'New pods are created with an empty `spec.nodeName`, marking them unscheduled.',
          'Controller restarts are safe because loops re-read state from the API server.',
        ],
      },
      {
        title: 'The scheduler binds pods to nodes',
        kicker: 'STEP 05 · PLACEMENT',
        body: [
          'The **kube-scheduler** watches for pods with no `spec.nodeName`. For each one it runs a two-phase decision. Filtering removes nodes that cannot satisfy the pod: insufficient CPU or memory, taints the pod does not tolerate, required affinity, or unbound volumes. Scoring then ranks the remaining nodes for fit and spread.',
          'The scheduler writes the chosen node name into the pod spec. It does not start anything itself; its only output is a binding decision stored in the API server. A pod that no node can satisfy stays `Pending` with a `FailedScheduling` event explaining which constraint rejected every node.',
        ],
        code: {
          lang: 'bash',
          label: 'Why a pod stays Pending',
          source: `kubectl get events --field-selector involvedObject.name=web-5f8c9d7b6-2xk4p
# Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient cpu.`,
        },
        keyPoints: [
          'Scheduling is a pure decision written back to the API server.',
          'Resource requests, not limits, drive scheduling.',
          '`FailedScheduling` events name the constraint that blocked placement.',
        ],
        note: 'Priority and preemption run at the end of scheduling: a higher-priority pending pod can evict lower-priority pods on a node if that makes room for it.',
      },
      {
        title: 'Kubelet, CRI and CNI start the pod',
        kicker: 'STEP 06 · EXECUTION',
        body: [
          'The kubelet on the chosen node watches for pods bound to its node. It mounts volumes, creates the pod sandbox through the **CNI** plugin to allocate the pod IP and network namespace, pulls images through the **CRI** runtime, and starts containers in the required order. It then runs probes and reports status back to the API server.',
          'Those status updates close the loop. The ReplicaSet controller sees pod readiness, the scheduler accounts for the node\u2019s new resource usage, and any controller watching the object can take its next step. When a container exits or a probe fails, kubelet reacts locally and writes a new status for everyone else to observe.',
        ],
        keyPoints: [
          'The kubelet is the node-level agent; CRI runs containers and CNI wires networking.',
          'Pod status, conditions and container states flow back through the API server.',
          'The full path is asynchronous and reconciles continuously rather than running as one transaction.',
        ],
      },
    ],
    checkpoint: {
      question:
        'A Deployment is created and a pod appears, but it remains `Pending` with a `FailedScheduling` event. Which component last acted on the pod, and what does that tell you?',
      options: [
        'The kubelet refused to start it because the image is missing from the runtime.',
        'The scheduler evaluated every node, found none that satisfied the pod\u2019s constraints, and left it unbound.',
        'etcd rejected the pod because the Deployment revision was stale.',
        'The API server failed authentication for the Deployment controller.',
      ],
      answer: 1,
      explanation:
        'The scheduler is responsible for writing `spec.nodeName`. When no node passes filtering, the pod keeps an empty node name and stays `Pending`, while the scheduler records a `FailedScheduling` event that names the blocking constraint.',
    },
    commands: [
      { label: 'Cluster endpoint', command: 'kubectl cluster-info' },
      { label: 'Nodes and versions', command: 'kubectl get nodes -o wide' },
      { label: 'All pods', command: 'kubectl get pods -A -o wide' },
      { label: 'API health', command: "kubectl get --raw='/readyz?verbose'" },
      { label: 'Resource types', command: 'kubectl api-resources' },
      { label: 'Field docs', command: 'kubectl explain deployment.spec' },
    ],
  },
  {
    id: 'k8s-02-objects',
    order: 2,
    level: 'foundations',
    concept: 'API objects',
    title: 'Objects, manifests and reconciliation',
    subtitle:
      'Every Kubernetes object is a desired-state record, and every controller is a loop that drives observed status toward that spec.',
    minutes: 9,
    objectives: [
      'Read any manifest in terms of apiVersion, kind, metadata, spec and status.',
      'Explain how watches, work queues and reconciliation produce convergence.',
      'Use generation, observedGeneration and conditions to judge whether a controller has caught up.',
    ],
    diagram: 'reconcile',
    scenes: [
      {
        title: 'Anatomy of an API object',
        kicker: 'STEP 01 · SHAPE',
        body: [
          'Every Kubernetes object shares the same envelope: `apiVersion` and `kind` identify the type, `metadata` carries the name, namespace, labels and ownership, `spec` describes the state you want, and `status` records what the system observed. You write `spec`; controllers own `status`. A Deployment is no different from a Service or a custom resource in this respect.',
          'Only a few fields are mutable after creation. For example, a Deployment\u2019s `spec.selector` is immutable. Immutability protects the identity and ownership relationships controllers rely on, so changing an immutable field usually means replacing the object.',
        ],
        code: {
          lang: 'yaml',
          label: 'A small Deployment manifest',
          source: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: default
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: nginx:1.27
# status is written by the controller, not by you`,
        },
        keyPoints: [
          '`spec` is desired state; `status` is observed state.',
          '`metadata` identifies and organizes the object.',
          'Send only the fields you own; controllers fill in the rest.',
        ],
      },
      {
        title: 'Types, schemas and discovery',
        kicker: 'STEP 02 · API MACHINERY',
        body: [
          'The API is built from resources organized by group and version, such as `apps/v1` Deployments or `networking.k8s.io/v1` NetworkPolicies. Each has an OpenAPI schema, defaulting rules and validation, which is why `kubectl explain` and a server-side dry run catch typos before anything is stored.',
          '**CustomResourceDefinitions** add new kinds to the same machinery, and aggregated API servers can serve their own resource types. Because everything passes through one API surface with consistent semantics, tools such as GitOps controllers and client-go informers work against custom resources exactly as they do against built-ins.',
        ],
        code: {
          lang: 'bash',
          label: 'Inspect the schema',
          source: `kubectl explain deployment.spec.strategy.rollingUpdate --recursive
kubectl api-resources --namespaced=true --verbs=list`,
        },
        keyPoints: [
          'Group and version select the schema that validates an object.',
          'Defaults are applied by the API server before validation completes.',
          'Custom resources inherit the same watch, RBAC and apply behavior.',
        ],
        note: 'Custom resources gain the spec/status split when the CRD enables the status subresource. Without it, status writes go through the main resource endpoint and conflict more easily with spec updates.',
      },
      {
        title: 'The reconciliation loop',
        kicker: 'STEP 03 · CONVERGE',
        body: [
          'A controller watches objects through an informer, which keeps a local cache and pushes change notifications into a work queue. For each queued key, the controller reads the latest object from the cache, compares observed state with desired state, and issues whatever writes are needed. That process is called **reconciliation**.',
          'Because the queue is fed by current state rather than by individual transitions, duplicate or missed events do not corrupt the outcome. Re-running the loop produces the same convergence, which is what makes controllers safe to restart and safe to run concurrently under leader election.',
        ],
        code: {
          lang: 'go',
          label: 'Shape of a reconcile function',
          source: `func (c *Controller) reconcile(ctx context.Context, key string) error {
	deploy, err := c.getDeployment(ctx, key)
	if apierrors.IsNotFound(err) {
		return nil
	}
	if err != nil {
		return err
	}
	rs, err := c.ensureReplicaSet(ctx, deploy)
	if err != nil {
		return err
	}
	return c.updateStatus(ctx, deploy, rs)
}`,
        },
        keyPoints: [
          'Watch streams keep a cache fresh; work queues deduplicate and retry.',
          'Reconcile reads current state, then acts; it does not depend on event order.',
          'Errors are retried with backoff until the loop succeeds or the object changes.',
        ],
        note: 'Informer resync periods re-deliver every cached object at a low frequency, giving controllers a safety net against missed notifications or external drift.',
      },
      {
        title: 'Generation, conditions and observedGeneration',
        kicker: 'STEP 04 · PROGRESS',
        body: [
          'The API server increments `metadata.generation` whenever the `spec` of an object with a status subresource changes. Controllers copy the generation they have processed into `status.observedGeneration`. If `observedGeneration` lags behind `generation`, the controller has not yet reconciled your latest edit.',
          'Controllers also publish `status.conditions` with fields such as `type`, `status`, `reason`, `message` and `lastTransitionTime`. Waiting for `Available=True` or `Progressing=True` at the right generation is more reliable than watching replica counts alone.',
        ],
        code: {
          lang: 'bash',
          label: 'Check controller progress',
          source: `kubectl get deployment web -o jsonpath='{.metadata.generation} {.status.observedGeneration}'
kubectl wait --for=condition=Available deployment/web --timeout=120s`,
        },
        keyPoints: [
          'A spec change bumps `generation`; the controller reports the handled value.',
          'Conditions summarize health with stable reasons and messages.',
          '`kubectl wait` blocks on conditions instead of sleeping.',
        ],
      },
      {
        title: 'Idempotency and ownership',
        kicker: 'STEP 05 · OWNERSHIP',
        body: [
          'Reconciliation depends on **idempotency**: applying the same manifest twice should produce the same state. Server-side `apply` tracks field ownership per manager, so two tools editing the same object surface conflicts instead of silently overwriting each other\u2019s fields.',
          'Controllers link dependent objects with `ownerReferences`, and Kubernetes garbage collection deletes them when the owner disappears. Labels select and group objects; ownership records control their lifecycle. Finalizers pause deletion so a controller can clean up external resources before the object is removed.',
        ],
        code: {
          lang: 'yaml',
          label: 'Ownership link on a child object',
          source: `metadata:
  ownerReferences:
    - apiVersion: apps/v1
      kind: ReplicaSet
      name: web-5f8c9d7b6
      uid: 1f0c2b7e-9a4d-4c2f-8e11-6a2c9d3b7f04
      controller: true
      blockOwnerDeletion: true`,
        },
        keyPoints: [
          'Server-side apply records which manager owns each field.',
          '`ownerReferences` drive cascading deletion; labels do not.',
          'Finalizers hold an object in `Terminating` until cleanup completes.',
        ],
      },
    ],
    checkpoint: {
      question:
        'A Deployment reports `metadata.generation: 4` while `status.observedGeneration: 3`. What does that indicate?',
      options: [
        'The Deployment controller has not yet processed the latest spec change.',
        'The Deployment has four replicas but only three are ready.',
        'The API server failed to persist the fourth revision to etcd.',
        'The ReplicaSet controller deleted the third revision during a rollout.',
      ],
      answer: 0,
      explanation:
        '`generation` increments on each spec change, and controllers copy the generation they have reconciled into `status.observedGeneration`. A lag means the controller is still working from an older view of the spec, so its status may not yet reflect your latest edit.',
    },
    commands: [
      { label: 'Apply a manifest', command: 'kubectl apply -f deployment.yaml' },
      { label: 'Server dry run', command: 'kubectl apply --dry-run=server -f deployment.yaml' },
      { label: 'Show diff', command: 'kubectl diff -f deployment.yaml' },
      { label: 'Inspect live object', command: 'kubectl get deployment web -o yaml' },
      { label: 'Explain fields', command: 'kubectl explain deployment.status' },
    ],
  },
  {
    id: 'k8s-03-pods',
    order: 3,
    level: 'foundations',
    concept: 'Pods',
    title: 'Pods: the atomic unit',
    subtitle:
      'A pod is a co-scheduled group of containers sharing a network identity and volumes, and the smallest unit Kubernetes schedules.',
    minutes: 10,
    objectives: [
      'Explain what containers in a pod share and what stays isolated.',
      'Describe pod phases, restart policies and why pods are ephemeral.',
      'Name init-container and sidecar patterns and inspect a running pod.',
    ],
    diagram: 'pod-anatomy',
    scenes: [
      {
        title: 'The atomic scheduling unit',
        kicker: 'STEP 01 · UNIT',
        body: [
          'Kubernetes does not schedule containers directly; it schedules **pods**. A pod is one or more containers that always land on the same node, start together under one lifecycle, and share a network namespace and set of volumes. The grouping is deliberate: many applications need tightly coupled helpers such as log shippers, TLS proxies or config reloaders beside the main process.',
          'Because the pod is the unit of replication, scaling and placement, containers inside one pod cannot be spread across nodes. If parts of your system need independent scaling or failure isolation, they belong in separate pods that talk over the network.',
        ],
        keyPoints: [
          'Pods, not containers, are scheduled, scaled and replaced.',
          'All containers in a pod share one node and one lifecycle.',
          'Split components into separate pods when they need independent scaling.',
        ],
      },
      {
        title: 'The pause container and shared namespaces',
        kicker: 'STEP 02 · SANDBOX',
        body: [
          'When a pod starts, the runtime first creates a **pause** container whose only job is to hold the pod\u2019s network namespace and other shared namespaces open. The application containers then join those namespaces. That is why every container in a pod sees the same IP address and can reach its siblings on `localhost`.',
          'Containers in a pod share networking and explicitly mounted volumes, but not filesystems, process trees or environment variables by default. Process isolation, service account tokens and cgroup limits still apply per container, while pod-level fields such as the pod IP and restart policy apply to the group.',
        ],
        keyPoints: [
          'One pod IP and port space; containers talk over `localhost`.',
          'The pause container keeps the network namespace alive across container restarts.',
          'Share data through volumes, not by reaching into another container\u2019s filesystem.',
        ],
        note: 'Container runtime interfaces create the sandbox first through CNI, then attach each container through the runtime service. The pod IP is assigned to the sandbox, not to any individual application container.',
      },
      {
        title: 'Lifecycle phases and restart policy',
        kicker: 'STEP 03 · LIFECYCLE',
        body: [
          'A pod moves through `Pending`, `Running`, `Succeeded`, `Failed` and occasionally `Unknown`. `Pending` covers scheduling, image pulls and volume setup; `Running` means at least one container is active; `Succeeded` and `Failed` describe containers that exited and will not restart. Individual containers have their own states such as `Waiting`, `Running` and `Terminated` with reasons like `CrashLoopBackOff`.',
          'The pod\u2019s `restartPolicy` defaults to `Always`, which Deployments, StatefulSets and DaemonSets require. `OnFailure` and `Never` suit one-shot Jobs. A pod is ephemeral: it is not rescheduled or repaired in place, and a controller creates a replacement with a new name and IP when needed.',
        ],
        code: {
          lang: 'bash',
          label: 'Inspect pod state',
          source: `kubectl get pod web-5f8c9d7b6-2xk4p -o wide
kubectl describe pod web-5f8c9d7b6-2xk4p
kubectl get pod web-5f8c9d7b6-2xk4p -o jsonpath='{.status.phase} {.status.podIP}'`,
        },
        keyPoints: [
          'Pod phase is coarse; container state and reasons carry the detail.',
          'Restarting a container happens inside the same pod, keeping its IP.',
          'Replacing a pod gives it a new name, IP and UID.',
        ],
        note: 'Deletion sets `metadata.deletionTimestamp` and starts the grace period. The object stays visible as `Terminating` until containers stop and finalizers clear, so a stuck `Terminating` pod usually means the kubelet is unreachable or a finalizer is unfinished.',
      },
      {
        title: 'Init containers and multi-container patterns',
        kicker: 'STEP 04 · PATTERNS',
        body: [
          '**Init containers** run one at a time, in order, before the application containers start, and each must exit successfully. They are ideal for waiting on dependencies, rendering configuration from templates or preparing a volume. A native sidecar is an init container with `restartPolicy: Always`, which starts before the main containers and keeps running alongside them.',
          'Regular multi-container pods usually follow a **sidecar** pattern: a helper runs for the whole pod lifetime, such as a proxy, log forwarder or metrics exporter. Because it shares the pod network namespace, a sidecar can intercept or proxy traffic without changing the application\u2019s code or image.',
        ],
        keyPoints: [
          'Init containers run sequentially to completion before app containers start.',
          'Sidecars run alongside the main container for traffic or telemetry.',
          'All containers in a pod must be healthy for the pod to be ready.',
        ],
      },
      {
        title: 'Writing and inspecting a pod',
        kicker: 'STEP 05 · MANIFEST',
        body: [
          'A pod manifest lists containers, ports, volumes and resource requests. Ports are informational at the pod level: a container listens on whatever port it wants, and clients reach it at the pod IP. Labels on the pod are what Services and controllers use to find it, so a missing or mistyped label means traffic will not route.',
          'Use `kubectl logs` for a container, `-c` when a pod has several, and `kubectl exec -it` for a shell when the image includes one. `kubectl describe` shows events, mounted volumes, pod IP and container state, making it the fastest first look when a pod is not behaving.',
        ],
        code: {
          lang: 'yaml',
          label: 'Pod with an init container and shared volume',
          source: `apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  initContainers:
    - name: init-content
      image: busybox:1.36
      command: ["sh", "-c", "echo hello > /work/index.html"]
      volumeMounts:
        - name: work
          mountPath: /work
  containers:
    - name: nginx
      image: nginx:1.27
      ports:
        - containerPort: 80
      volumeMounts:
        - name: work
          mountPath: /usr/share/nginx/html
      resources:
        requests:
          cpu: 100m
          memory: 128Mi
  volumes:
    - name: work
      emptyDir: {}`,
        },
        keyPoints: [
          'Labels connect pods to Services and controllers.',
          '`kubectl logs -c` selects a container in a multi-container pod.',
          '`emptyDir` lives for the pod lifetime and is shared by its containers.',
        ],
      },
    ],
    checkpoint: {
      question:
        'Two containers run in the same pod. Which statement is true about what they share?',
      options: [
        'They share a root filesystem and process tree by default.',
        'They share the pod network namespace and IP, but have separate filesystems unless a volume is mounted.',
        'They can be scheduled on different nodes as long as they use the same labels.',
        'They must listen on different pod IPs to avoid port conflicts.',
      ],
      answer: 1,
      explanation:
        'Containers in a pod join the same sandbox network namespace, so they share one IP and port space and reach each other over localhost. Filesystems and process namespaces stay separate unless a volume is mounted and shared.',
    },
    commands: [
      { label: 'Run an ad-hoc pod', command: 'kubectl run tmp --rm -it --image=busybox:1.36 -- sh' },
      { label: 'Pods with node and IP', command: 'kubectl get pods -o wide' },
      { label: 'Container logs', command: 'kubectl logs web-5f8c9d7b6-2xk4p -c nginx' },
      { label: 'Exec into pod', command: 'kubectl exec -it web-5f8c9d7b6-2xk4p -- sh' },
      { label: 'Pod details', command: 'kubectl describe pod web-5f8c9d7b6-2xk4p' },
    ],
  },
  {
    id: 'k8s-04-labels',
    order: 4,
    level: 'foundations',
    concept: 'Selectors',
    title: 'Labels, selectors and namespaces',
    subtitle:
      'Labels and selectors connect objects loosely, while namespaces organize names, quotas and access.',
    minutes: 9,
    objectives: [
      'Write equality and set-based selectors and predict which objects they match.',
      'Explain how Services and workload controllers rely on label selectors.',
      'Describe what namespaces scope and what they do not isolate.',
    ],
    diagram: 'labels',
    scenes: [
      {
        title: 'Labels and annotations',
        kicker: 'STEP 01 · TAGS',
        body: [
          '**Labels** are key/value pairs attached to objects so they can be identified and selected. Keys have an optional DNS subdomain prefix and a name of up to 63 characters; values are also limited to 63 characters. Good labels describe stable identity such as `app.kubernetes.io/name: web`, `app.kubernetes.io/instance: checkout`, or `topology.kubernetes.io/zone`.',
          '**Annotations** store non-identifying metadata such as build URLs, checksums or controller configuration. They are not selectable and can hold larger, structured values. Use labels for anything you query or group by, and annotations for anything you only need to read.',
        ],
        code: {
          lang: 'yaml',
          label: 'Labels and annotations',
          source: `metadata:
  labels:
    app.kubernetes.io/name: web
    app.kubernetes.io/instance: checkout
    app.kubernetes.io/version: "1.4.2"
  annotations:
    checksum/config: 6f1c2a9e...
    example.com/owner: platform-team`,
        },
        keyPoints: [
          'Labels are small, selectable key/value pairs.',
          'Annotations carry non-selectable metadata and larger values.',
          'Use consistent well-known label keys across resources.',
        ],
      },
      {
        title: 'Selectors: equality and set-based',
        kicker: 'STEP 02 · FILTER',
        body: [
          'Equality-based selectors use `key=value`, `key==value` and `key!=value`. Set-based selectors use `key in (a,b)`, `key notin (a,b)` and `key` or `!key` for existence. Both forms can be combined; comma-separated terms are ANDed, and every term must match.',
          '`kubectl get pods -l` uses the same syntax, and YAML accepts both `matchLabels` (equality map) and `matchExpressions` (set-based list). An empty selector matches everything in scope, which is why an accidentally empty selector on a controller can adopt objects you did not intend.',
        ],
        code: {
          lang: 'bash',
          label: 'Ad-hoc label queries',
          source: `kubectl get pods -l 'app=web,env in (prod,staging)'
kubectl get pods -l 'tier!=cache,canary'
kubectl get pods -l '!debug'`,
        },
        keyPoints: [
          'Comma-separated selector terms are logical AND.',
          '`matchLabels` and `matchExpressions` can be combined in one selector.',
          'An empty selector matches all objects in its scope.',
        ],
        note: 'On the wire, `matchLabels` entries are normalized into equality-based `matchExpressions`. Both forms produce the same selector semantics, and either can be used in Deployments, NetworkPolicies and other selectors.',
      },
      {
        title: 'Selectors drive controllers and Services',
        kicker: 'STEP 03 · WIRING',
        body: [
          'A Deployment uses its selector to adopt ReplicaSets and the pods they create; a Service uses its selector to determine which pod IPs belong in its EndpointSlices. Neither relationship is hard-coded. It is recomputed as labels and readiness change, which is why consistent labels across templates are critical.',
          'Ownership is separate from selection. ReplicaSets and pods carry `ownerReferences`, which prevent two controllers from fighting over the same pod and drive garbage collection. A Service matching a pod does not own it, so deleting the Service leaves the pod untouched.',
        ],
        keyPoints: [
          'A Deployment selector must match its pod template and is immutable.',
          'Services route only to ready pods matching every selector term.',
          'Labels express selection; `ownerReferences` express lifecycle ownership.',
        ],
      },
      {
        title: 'Namespaces scope names, quotas and access',
        kicker: 'STEP 04 · SCOPE',
        body: [
          '**Namespaces** divide a cluster into virtual scopes. Names of namespaced resources must be unique within a namespace, not across the cluster. Built-in namespaces include `default` for unassigned objects, `kube-system` for cluster components, `kube-public` for public bootstrap data and `kube-node-lease` for node heartbeats.',
          'Namespaces are the unit for RBAC scoping, `ResourceQuota` caps and `LimitRange` defaults. A RoleBinding in one namespace grants access only there, and a quota on that namespace limits aggregate requests. Cluster-scoped resources such as Nodes and PersistentVolumes sit outside namespaces.',
        ],
        code: {
          lang: 'bash',
          label: 'Working with namespaces',
          source: `kubectl get namespaces
kubectl create namespace checkout
kubectl get pods -n checkout --show-labels
kubectl auth can-i list pods --namespace checkout`,
        },
        keyPoints: [
          'Namespaced names are unique within a namespace, not cluster-wide.',
          'RBAC roles, resource quotas and LimitRanges scope to a namespace.',
          'Nodes, PersistentVolumes and StorageClasses are cluster-scoped.',
        ],
      },
      {
        title: 'What namespaces do not isolate',
        kicker: 'STEP 05 · LIMITS',
        body: [
          'By default, pods in different namespaces can reach each other freely over the pod network, and some cluster-scoped resources remain visible cluster-wide. Namespaces are an organizational and policy boundary, not a hard security boundary. Isolation requires **NetworkPolicy**, RBAC and admission policies layered on top.',
          'DNS reflects the namespace layout: a Service is reachable at `web.default.svc.cluster.local`, or simply `web` from inside the same namespace. Services, ConfigMaps and Secrets are namespaced, and selectors on namespaced objects match only objects in that same namespace.',
        ],
        code: {
          lang: 'bash',
          label: 'Fully qualified service name',
          source: `kubectl exec -it web-5f8c9d7b6-2xk4p -- nslookup api.checkout.svc.cluster.local
# Server: 10.96.0.10
# Address: 10.96.0.10:53
# Name: api.checkout.svc.cluster.local
# Address: 10.96.12.44`,
        },
        keyPoints: [
          'Cross-namespace traffic is allowed until a NetworkPolicy isolates it.',
          'A Service selector only matches pods in the Service\u2019s own namespace.',
          'Use fully qualified DNS names when crossing namespaces.',
        ],
        note: 'Some cluster-scoped objects are still namespaced by convention through labels or admission, but those rules are policy, not a guarantee of the core API server.',
      },
    ],
    checkpoint: {
      question:
        'A Service `web` in namespace `default` selects `app=web`, but its EndpointSlice is empty while pods labeled `app=web` run in namespace `staging`. Why?',
      options: [
        'A NetworkPolicy in `staging` is blocking traffic between namespaces.',
        'Services select pods only within their own namespace, so the staging pods cannot match.',
        'EndpointSlices only include pods that share the Service\u2019s name prefix.',
        'The staging pods need a `kubernetes.io/service-name` label to be selected.',
      ],
      answer: 1,
      explanation:
        'Namespaced objects such as Services, Deployments and EndpointSlice selectors operate only within their own namespace. A Service in `default` cannot select pods in `staging`; move the Service or the pods so they share a namespace.',
    },
    commands: [
      { label: 'Show labels', command: 'kubectl get pods --show-labels' },
      { label: 'Filter by selector', command: "kubectl get pods -l 'app=web,env=prod'" },
      { label: 'Add a label', command: 'kubectl label pod web-5f8c9d7b6-2xk4p tier=frontend' },
      { label: 'List namespaces', command: 'kubectl get namespaces' },
      { label: 'Pods in namespace', command: 'kubectl get pods -n checkout -o wide' },
    ],
  },
  {
    id: 'k8s-05-workflow',
    order: 5,
    level: 'foundations',
    concept: 'Workflow',
    title: 'The declarative kubectl workflow',
    subtitle:
      'Move from one-off commands to versioned manifests, validated applies and watchful verification.',
    minutes: 9,
    objectives: [
      'Choose between imperative commands and declarative manifests.',
      'Validate changes with dry runs, diff and schema docs before applying.',
      'Use rollout status, events and version control to verify and recover.',
    ],
    diagram: 'workflow',
    scenes: [
      {
        title: 'Imperative vs declarative',
        kicker: 'STEP 01 · MODEL',
        body: [
          'Imperative commands such as `kubectl run` or `kubectl scale` change the cluster directly and are useful for exploration and debugging. Declarative workflows keep desired state in files, apply them with `kubectl apply` or a GitOps controller, and let controllers reconcile the difference. The manifest becomes reviewable, diffable and reproducible.',
          'A declarative file records intent, not just a mutation. When you scale a Deployment by editing `replicas` in the manifest and re-applying, the file stays the source of truth. When you run `kubectl scale` alone, the file drifts away from the cluster.',
        ],
        keyPoints: [
          'Imperative commands are for exploration; manifests are for durable state.',
          'Declarative apply converges repeated runs to the same result.',
          'Any manual change not reflected in files is drift waiting to be reverted.',
        ],
      },
      {
        title: 'Author and validate before you apply',
        kicker: 'STEP 02 · CHECK',
        body: [
          'Start from a known-good manifest or generate one with `--dry-run=client -o yaml`. Check field names and defaults with `kubectl explain`, then run a client-side dry run for syntax and a server-side dry run to exercise admission, validation and defaulting without persisting anything.',
          '`kubectl diff -f` shows the change the server would apply. Reading that diff before applying catches accidental deletions, unexpected defaulted fields and image tag changes. For environment-specific overlays, Kustomize builds the final manifest locally so the output can be reviewed and diffed.',
        ],
        code: {
          lang: 'bash',
          label: 'Validate, diff, then apply',
          source: `kubectl apply --dry-run=client -f deployment.yaml -o yaml > /dev/null
kubectl apply --dry-run=server -f deployment.yaml
kubectl diff -f deployment.yaml
kubectl explain deployment.spec.strategy`,
        },
        keyPoints: [
          'Client dry run checks syntax; server dry run also runs admission.',
          '`kubectl diff` previews the server-side change without saving it.',
          '`kubectl explain` documents fields from the cluster\u2019s own schemas.',
        ],
      },
      {
        title: 'Apply with ownership in mind',
        kicker: 'STEP 03 · APPLY',
        body: [
          '`kubectl apply` performs a patch against the live object. Client-side apply computes a three-way merge using the last-applied-configuration annotation, while **server-side apply** moves field ownership tracking to the API server, works without the annotation, and reports conflicts when another field manager owns a changed field.',
          'Pass `--server-side` with a meaningful `--field-manager` in automation. Conflicts are signals, not noise: decide which manager should own the field, then use `--force-conflicts` only when you intend to take ownership. `kubectl create` fails if the object exists; `kubectl replace` overwrites the full spec.',
        ],
        code: {
          lang: 'bash',
          label: 'Server-side apply with explicit ownership',
          source: `kubectl apply --server-side --field-manager=platform-ci -f deployment.yaml
# error: Apply failed with 1 conflict: conflict with "kubectl-client-side-apply" using apps/v1: .spec.replicas
kubectl apply --server-side --field-manager=platform-ci --force-conflicts -f deployment.yaml`,
        },
        keyPoints: [
          'Server-side apply tracks field ownership on the server.',
          'Use a stable field manager name per automation system.',
          'Fix apply conflicts by deciding ownership, not by blind force.',
        ],
        note: 'Client-side apply stores the previously applied manifest in an annotation, which can grow large and diverge from other writers. Server-side apply avoids that annotation and handles concurrent writers more predictably.',
      },
      {
        title: 'Watch the cluster converge',
        kicker: 'STEP 04 · VERIFY',
        body: [
          'An apply returns after the API server stores the object, not after the workload is healthy. Verify with `kubectl rollout status` for workloads, `kubectl get -w` or `kubectl wait` for conditions, and `kubectl describe` or `kubectl get events` for the events behind a stalled rollout.',
          'Readiness and progress conditions tell you whether controllers have acted on your change. A successful apply with a pod stuck in `Pending` or `CrashLoopBackOff` is a failed change, not a finished one.',
        ],
        code: {
          lang: 'bash',
          label: 'Verify the rollout',
          source: `kubectl rollout status deployment/web --timeout=120s
kubectl get pods -l app=web -w
kubectl get events --sort-by=.lastTimestamp | tail -20`,
        },
        keyPoints: [
          'Apply success only means the API server accepted the object.',
          '`rollout status` and `kubectl wait` verify convergence.',
          'Events explain why a controller or scheduler did not make progress.',
        ],
      },
      {
        title: 'Version, roll back and package',
        kicker: 'STEP 05 · RECOVER',
        body: [
          'Keep manifests in Git and review changes through pull requests so every cluster change has an audit trail. When a workload regresses, `kubectl rollout undo` returns to the previous ReplicaSet. With GitOps, reverting the commit lets the controller restore the previous state.',
          'Kustomize handles overlays through bases and patches without templating, while Helm packages parameterized manifests as versioned charts with release state. Both produce Kubernetes YAML. The important discipline is that the rendered output is deterministic and reviewed before it reaches the server.',
        ],
        keyPoints: [
          'Commit manifests and review changes like application code.',
          '`rollout undo` is fast incident recovery; revert Git for durable state.',
          'Kustomize and Helm generate manifests; the cluster still stores plain objects.',
        ],
        note: 'Helm stores release revisions as Secrets or ConfigMaps in the release namespace, which is why `helm rollback` works without Git history. GitOps pipelines often render charts during reconciliation instead of running `helm install` directly.',
      },
    ],
    checkpoint: {
      question:
        'You want to see exactly what fields applying a Deployment manifest will change before the change is persisted. Which command is designed for that?',
      options: [
        'kubectl apply --dry-run=client -f deployment.yaml',
        'kubectl diff -f deployment.yaml',
        'kubectl replace -f deployment.yaml',
        'kubectl explain deployment.spec',
      ],
      answer: 1,
      explanation:
        '`kubectl diff` sends a server-side dry-run request and prints the unified diff between the live object and the proposed change, while still running validation and admission. Client-side dry run only checks local syntax and does not compare with the live object.',
    },
    commands: [
      { label: 'Dry run server-side', command: 'kubectl apply --dry-run=server -f deployment.yaml' },
      { label: 'Preview changes', command: 'kubectl diff -f deployment.yaml' },
      { label: 'Apply server-side', command: 'kubectl apply --server-side --field-manager=manual -f deployment.yaml' },
      { label: 'Watch rollout', command: 'kubectl rollout status deployment/web' },
      { label: 'Recent events', command: 'kubectl get events --sort-by=.lastTimestamp | tail -20' },
      { label: 'Rollback', command: 'kubectl rollout undo deployment/web' },
    ],
  },
];
