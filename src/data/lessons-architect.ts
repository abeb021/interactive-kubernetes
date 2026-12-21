import type { Lesson } from './types';

export const ARCHITECT_LESSONS: Lesson[] = [
  {
    id: 'k8s-13-network',
    order: 13,
    level: 'architect',
    concept: 'Networking',
    title: 'Pod networking, DNS and NetworkPolicy',
    subtitle:
      'Every pod gets a routable IP, CoreDNS names Services, and NetworkPolicy controls which flows are allowed.',
    minutes: 13,
    objectives: [
      'Explain pod IP allocation and how packets move within and across nodes.',
      'Resolve Services with cluster DNS and understand its search domains.',
      'Write ingress and egress NetworkPolicies and recognize default-allow semantics.',
    ],
    diagram: 'network',
    labId: 'network-policy',
    scenes: [
      {
        title: 'The flat pod network model',
        kicker: 'STEP 01 · MODEL',
        body: [
          'Kubernetes requires a flat network where every pod gets its own IP address and any pod can reach any other pod IP without NAT, whether or not they share a node. Containers in a pod share that IP, so applications do not need to know about nodes, overlays or port maps. The **CNI** plugin implements this model.',
          'Common CNIs include Calico and Cilium for policy and routing, Flannel for simple overlays, and cloud-specific plugins that wire pods into VPC routing. Managed clusters often include a default CNI; installing a different one changes how routing and NetworkPolicy enforcement work.',
        ],
        keyPoints: [
          'Every pod has a unique IP reachable without NAT from other pods.',
          'Containers in a pod share the pod IP and port space.',
          'The CNI plugin implements pod networking and often policy enforcement.',
        ],
      },
      {
        title: 'Same-node and cross-node packet paths',
        kicker: 'STEP 02 · DATAPATH',
        body: [
          'On a node, each pod gets a veth pair: one end sits in the pod\u2019s network namespace, the other on the host. Traffic between two pods on the same node is switched locally through a bridge or routing table. Traffic leaving the node goes through the node\u2019s routing rules to the destination pod\u2019s node or gateway.',
          'Overlay CNIs such as VXLAN or IPIP encapsulate pod packets inside node-to-node packets so nodes only need IP reachability to each other. Native-routing CNIs use BGP or cloud routes to advertise pod CIDRs. Either way, pod CIDRs must not overlap with host or external networks.',
        ],
        keyPoints: [
          'veth pairs connect pod namespaces to the host network stack.',
          'Overlays tunnel pod traffic; native routing advertises pod CIDRs.',
          'Plan non-overlapping node, pod and service CIDRs up front.',
        ],
        note: 'Each node receives a pod CIDR slice from the cluster CIDR. CNI IPAM plugins allocate addresses from that slice, and the control plane configures node podCIDRs for plugins that expect them.',
      },
      {
        title: 'Service discovery with CoreDNS',
        kicker: 'STEP 03 · DNS',
        body: [
          '**CoreDNS** runs as a Deployment in `kube-system` and is exposed through the `kube-dns` Service. A Service named `api` in namespace `checkout` resolves as `api.checkout.svc.cluster.local`, with shorter forms like `api.checkout` and `api` working via the search domains in `/etc/resolv.conf`. ClusterIP Services resolve to the virtual IP; headless Services resolve to pod IPs.',
          'Pods also get individual DNS records such as `10-244-1-7.default.pod.cluster.local` when enabled. The default `ndots:5` causes repeated search-list lookups for names with fewer than five dots, which can add latency and is a common reason to use fully qualified names or tune DNS configuration for high-throughput clients.',
        ],
        code: {
          lang: 'bash',
          label: 'Resolve a Service name from a pod',
          source: `kubectl run dns-test --rm -it --image=busybox:1.36 -- nslookup web.default.svc.cluster.local
kubectl get svc -n kube-system kube-dns
kubectl get configmap -n kube-system coredns -o yaml`,
        },
        keyPoints: [
          'CoreDNS is the cluster DNS server behind the `kube-dns` Service.',
          'Service FQDNs follow `<service>.<namespace>.svc.cluster.local`.',
          'Headless Services resolve to pod IPs; ClusterIP Services to the virtual IP.',
        ],
      },
      {
        title: 'Services on the wire',
        kicker: 'STEP 04 · SERVICE PATH',
        body: [
          'When a pod connects to a ClusterIP, the packet is handled by node-level Service rules: kube-proxy in iptables, nftables or IPVS mode, or eBPF replacement logic built into the CNI. The destination is translated to a selected ready pod IP, with conntrack remembering the mapping for the life of the connection.',
          'Because traffic is translated per connection, clients cannot pin to a specific pod, and long-lived connections ignore endpoint changes until they close. Headless Services and client-side load balancing exist for systems that need per-pod addressing. Service routing happens below the application, so pods only need the DNS name and port.',
        ],
        keyPoints: [
          'ClusterIP traffic is DNATed to a ready backend per connection.',
          'Long-lived connections stick to their backend until closed.',
          'Headless Services give clients direct pod addressing.',
        ],
      },
      {
        title: 'NetworkPolicy: default allow becomes isolation',
        kicker: 'STEP 05 · POLICY',
        body: [
          'By default all pod-to-pod traffic is allowed. A **NetworkPolicy** selects pods with `podSelector` and, as soon as it selects them for a direction, denies all traffic in that direction except what its rules allow. Policies are additive: multiple policies never conflict, they only widen the allowed set for the pods they select.',
          'Ingress rules allow traffic from selected namespaces, pods or CIDR blocks to selected ports. Egress rules control outbound destinations. Both selectors can use `namespaceSelector`, `podSelector`, `ipBlock` and `ports`, and the policy is enforced by the CNI plugin on the node where traffic enters or leaves the pod.',
        ],
        code: {
          lang: 'yaml',
          label: 'Default-deny for api with explicit ingress and egress',
          source: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-ingress
  namespace: checkout
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes: ["Ingress", "Egress"]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web
      ports:
        - protocol: TCP
          port: 8080
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: db
      ports:
        - protocol: TCP
          port: 5432
    - ports:
        - protocol: UDP
          port: 53
        - protocol: TCP
          port: 53`,
        },
        keyPoints: [
          'Selecting a pod for a direction isolates it for that direction.',
          'Policies are additive allow lists; there are no deny rules.',
          'Enforcement depends on the CNI plugin supporting NetworkPolicy.',
        ],
        note: 'A policy with `policyTypes: ["Ingress"]` and no `ingress` rules denies all ingress to the selected pods. Adding an egress rule does not open ingress, and adding another policy can only add allowed sources.',
      },
      {
        title: 'Egress, DNS and cluster edges',
        kicker: 'STEP 06 · EGRESS',
        body: [
          'Once you apply an egress policy, remember DNS: pods normally query CoreDNS on port 53, so allow UDP and TCP 53 to the DNS pods or to `kube-system` if the application resolves names. Blocking DNS breaks Service names even when the destination traffic is allowed. Egress rules also apply to traffic leaving for the internet through a gateway or NAT.',
          'To control traffic exiting the cluster, route egress through an egress gateway or firewall and combine `ipBlock` rules with namespace selectors. Some CNIs enforce policy at layer 7 for HTTP or provide FQDN-based egress. Verify enforcement with real connection tests, because a CNI without policy support accepts NetworkPolicy objects without enforcing them.',
        ],
        code: {
          lang: 'bash',
          label: 'Verify policy behavior from inside the cluster',
          source: `kubectl get networkpolicy -A
kubectl describe networkpolicy -n checkout api-ingress
kubectl run netshoot --rm -it --image=nicolaka/netshoot -- bash
# inside the pod:
curl -sv http://api.checkout.svc.cluster.local:8080/health
nc -vz db.checkout.svc.cluster.local 5432`,
        },
        keyPoints: [
          'Allow DNS on port 53 whenever you enforce egress policy.',
          'Egress gateways centralize outbound inspection and NAT.',
          'Test policy enforcement from pods, not from the control plane.',
        ],
      },
    ],
    checkpoint: {
      question:
        'A pod is selected by a NetworkPolicy with `policyTypes: ["Ingress"]` and an empty `ingress: []` list. What traffic is allowed to it?',
      options: [
        'All ingress traffic, because the empty rule list matches everything.',
        'No ingress traffic, because selecting the pod for Ingress isolates it and no rules allow any source.',
        'Only traffic from the same namespace, which is the default fallback.',
        'Only traffic from the cluster DNS service on port 53.',
      ],
      answer: 1,
      explanation:
        'Once a pod is selected by a policy for a direction, that direction is isolated and only explicitly allowed traffic passes. With `policyTypes: [Ingress]` and no ingress rules, every inbound connection to the selected pods is denied.',
    },
    commands: [
      { label: 'List policies', command: 'kubectl get networkpolicy -A' },
      { label: 'Cluster DNS', command: 'kubectl get svc -n kube-system kube-dns' },
      { label: 'Pod network info', command: 'kubectl get pods -o wide' },
      { label: 'Run netshoot', command: 'kubectl run netshoot --rm -it --image=nicolaka/netshoot -- bash' },
      { label: 'Node routes', command: 'ip route' },
    ],
  },
  {
    id: 'k8s-14-rbac',
    order: 14,
    level: 'architect',
    concept: 'Security',
    title: 'RBAC, service accounts and admission',
    subtitle:
      'Authentication establishes identity, RBAC decides allowed verbs, and admission enforces policy before storage.',
    minutes: 11,
    objectives: [
      'Distinguish authentication, authorization and admission in the API request pipeline.',
      'Grant least-privilege access with Roles, ClusterRoles and bindings.',
      'Explain service account tokens and Pod Security Admission enforcement.',
    ],
    diagram: 'rbac',
    scenes: [
      {
        title: 'Authn, authz and admission',
        kicker: 'STEP 01 · PIPELINE',
        body: [
          'Every request to the API server passes three gates. **Authentication** maps credentials such as client certificates, bearer tokens, OIDC JWTs or service account tokens to a user and groups. **Authorization** checks whether that identity may perform the verb on the resource, usually through RBAC. **Admission** then inspects and possibly mutates the object before it is stored.',
          'Users and groups are not stored as API objects; they come from the authenticator. ServiceAccounts are API objects used by pods. Anonymous access and permissive authorization modes can weaken the pipeline, so production clusters should authenticate clients explicitly and avoid granting broad default permissions.',
        ],
        keyPoints: [
          'Authentication identifies; authorization permits; admission polices.',
          'Users and groups come from credentials, not from API objects.',
          'Admission runs only after authentication and authorization succeed.',
        ],
      },
      {
        title: 'Roles, ClusterRoles and bindings',
        kicker: 'STEP 02 · RBAC',
        body: [
          'An RBAC rule names `apiGroups`, `resources` and `verbs`, optionally narrowed with `resourceNames`. A **Role** and **RoleBinding** grant permissions inside one namespace. A **ClusterRole** is cluster-scoped and can be bound cluster-wide with a **ClusterRoleBinding**, or bound into specific namespaces with a RoleBinding, a pattern used for shared roles such as view or edit.',
          'Bindings attach a role to a subject: a user, group or ServiceAccount. Built-in ClusterRoles such as `view`, `edit` and `admin` cover common needs; `cluster-admin` grants everything and should be reserved for break-glass access. Aggregated ClusterRoles combine rules from labeled ClusterRoles, which is how controllers extend default roles.',
        ],
        code: {
          lang: 'yaml',
          label: 'A namespaced Role and RoleBinding',
          source: `apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: checkout
  name: pod-reader
rules:
  - apiGroups: [""]
    resources: ["pods", "pods/log"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  namespace: checkout
  name: read-pods
subjects:
  - kind: ServiceAccount
    name: web
    namespace: checkout
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: pod-reader`,
        },
        keyPoints: [
          'Roles are namespaced; ClusterRoles are not.',
          'A RoleBinding can bind a ClusterRole inside one namespace.',
          'Deny rules do not exist; permissions are additive allow lists.',
        ],
        note: 'RBAC is purely additive. If an identity has too much access, inspect every binding that includes it, including group memberships from OIDC or client certificates, with `kubectl auth can-i --list --as=...`.',
      },
      {
        title: 'ServiceAccounts and projected tokens',
        kicker: 'STEP 03 · WORKLOAD IDENTITY',
        body: [
          'Every pod runs as a **ServiceAccount**, `default` if none is specified. Modern clusters project a short-lived, audience-bound service account token into the pod via a projected volume; the kubelet requests it from the TokenRequest API and rotates it. Long-lived Secret-based tokens still exist for legacy use but are no longer created automatically.',
          'Disable token mounting with `automountServiceAccountToken: false` on pods or service accounts that do not call the API server. Pair workload identity with cloud provider integrations such as OIDC federation so pods receive scoped cloud credentials instead of static keys sitting in Secrets.',
        ],
        code: {
          lang: 'yaml',
          label: 'Disable API token mounting for a pod',
          source: `spec:
  automountServiceAccountToken: false
  serviceAccountName: web
  containers:
    - name: web
      image: registry.example.com/web:1.4.2`,
        },
        keyPoints: [
          'Projected service account tokens are time-bound and audience-bound.',
          'Disable automounting for pods that never call the API server.',
          'Workload identity federation avoids long-lived cloud keys.',
        ],
      },
      {
        title: 'Admission controllers and policy',
        kicker: 'STEP 04 · ADMISSION',
        body: [
          '**Mutating** admission controllers can alter objects, injecting sidecars, setting defaults or applying LimitRange values. **Validating** admission controllers only accept or reject them. Webhooks let operators add custom mutating and validating logic over HTTPS, and CEL-based ValidatingAdmissionPolicy and MutatingAdmissionPolicy offer in-process policy without a webhook server.',
          'Admission is the right place for guardrails that must hold regardless of who applies a manifest: requiring resource limits, forbidding latest tags, restricting hostPath or privileged containers, or enforcing naming and label standards. Webhook traffic should use a clear failure policy so a downed webhook does not block all cluster changes or silently fail open.',
        ],
        keyPoints: [
          'Mutating admission runs before validating admission.',
          'Webhooks and CEL admission policies enforce custom guardrails.',
          'ValidatingAdmissionPolicy offers in-process policy without a webhook.',
        ],
      },
      {
        title: 'Pod Security Admission and least privilege',
        kicker: 'STEP 05 · POD SECURITY',
        body: [
          '**Pod Security Admission** replaced PodSecurityPolicy (removed in Kubernetes 1.25) with three built-in Pod Security Standards: `privileged`, `baseline` and `restricted`. Namespaces opt in with labels such as `pod-security.kubernetes.io/enforce: restricted`, plus optional `audit` and `warn` modes for staged rollout.',
          '`restricted` requires non-root, no privilege escalation, dropped capabilities and seccomp profiles, among other controls. Combine it with RBAC least privilege, NetworkPolicy, read-only root filesystems and image provenance checks for defense in depth. Start with warn and audit labels to find violations before enforcing.',
        ],
        code: {
          lang: 'bash',
          label: 'Enforce and test pod security',
          source: `kubectl label namespace checkout pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/warn=restricted
kubectl auth can-i create deployments --as=system:serviceaccount:checkout:web -n checkout
kubectl get clusterrolebindings -o wide`,
        },
        keyPoints: [
          'PodSecurityPolicy is gone; Pod Security Admission uses namespace labels.',
          'Start with audit and warn before enforcing restricted.',
          'Use `kubectl auth can-i --as` to test effective permissions.',
        ],
        note: 'Pod Security Admission evaluates pods when they are admitted into a namespace, including updates and controllers that create pods. Existing pods are not evicted solely by adding an enforce label, so a stricter label can require workload updates.',
      },
    ],
    checkpoint: {
      question:
        'A pod runs as ServiceAccount `web` in namespace `checkout`. A RoleBinding in `checkout` grants `pod-reader` to that ServiceAccount. Can the pod list pods in namespace `staging`?',
      options: [
        'Yes, because ServiceAccounts are cluster-scoped identities.',
        'No, because the Role and RoleBinding only grant permissions within namespace `checkout`.',
        'Yes, if the pod mounts a projected service account token.',
        'No, because ServiceAccounts can never list pods without cluster-admin.',
      ],
      answer: 1,
      explanation:
        'A Role always applies within its namespace, and a RoleBinding grants that Role\u2019s permissions only in the binding\u2019s namespace. To allow cross-namespace access, you would need a matching RoleBinding in each namespace or a ClusterRoleBinding.',
    },
    commands: [
      { label: 'Check permission', command: 'kubectl auth can-i list pods -n checkout' },
      { label: 'Check as service account', command: 'kubectl auth can-i create pods --as=system:serviceaccount:checkout:web -n checkout' },
      { label: 'List roles', command: 'kubectl get roles,rolebindings -n checkout' },
      { label: 'List cluster roles', command: 'kubectl get clusterroles' },
      { label: 'Pod security labels', command: 'kubectl get namespace checkout --show-labels' },
    ],
  },
  {
    id: 'k8s-15-observability',
    order: 15,
    level: 'architect',
    concept: 'Observability',
    title: 'Observability and debugging',
    subtitle:
      'Events, logs, metrics and traces give you the evidence to debug pods and understand system behavior.',
    minutes: 10,
    objectives: [
      'Locate events, container logs and resource metrics during an incident.',
      'Diagnose common pod failure states using kubectl describe and logs.',
      'Explain how metrics, dashboards and traces complement logs and events.',
    ],
    diagram: 'observability',
    scenes: [
      {
        title: 'The four signals',
        kicker: 'STEP 01 · SIGNALS',
        body: [
          '**Events** are short-lived API objects emitted by controllers and kubelet: scheduling failures, image pulls, probe failures, restarts. **Logs** come from container stdout and stderr, collected by kubelet or a node agent. **Metrics** are numeric time series from cAdvisor, node exporters, kube-state-metrics and application instrumentation. **Traces** follow a request across services.',
          'Each answers a different question. Events explain what the control plane did to a pod; logs show what the process said; metrics reveal trends and saturation; traces show where latency accumulated across calls. A good debugging loop starts with describe and events, then reads logs, then checks metrics and traces.',
        ],
        keyPoints: [
          'Events explain control-plane actions and failures.',
          'Container logs come from stdout and stderr.',
          'Metrics show trends; traces show cross-service request paths.',
        ],
      },
      {
        title: 'Kubectl as a diagnostic tool',
        kicker: 'STEP 02 · KUBECTL',
        body: [
          '`kubectl get -o wide` shows nodes, IPs and restart counts at a glance; `kubectl describe` shows conditions, volumes and recent events for one object. `kubectl logs -f` follows a container, `-c` picks a container, and `--previous` reads logs from the container before the last restart, which is essential for crashes.',
          '`kubectl exec` runs commands in a container, and `kubectl debug` attaches an ephemeral container to a running pod without restarting it, or starts a copy with a debugging image for a distroless workload. `kubectl port-forward` exposes a pod or Service locally for direct testing, and `kubectl top` reads metrics-server data when installed.',
        ],
        code: {
          lang: 'bash',
          label: 'A practical debugging sequence',
          source: `kubectl describe pod api-7d9c8b6f5-x2k9p
kubectl logs api-7d9c8b6f5-x2k9p -c api --previous
kubectl debug -it api-7d9c8b6f5-x2k9p --image=nicolaka/netshoot --target=api
kubectl top pods
kubectl port-forward svc/web 8080:80`,
        },
        keyPoints: [
          '`describe` plus events is the fastest first triage step.',
          '`logs --previous` shows why the last container instance exited.',
          '`kubectl debug` adds an ephemeral container without restarting the pod.',
        ],
      },
      {
        title: 'Common pod failure states',
        kicker: 'STEP 03 · TRIAGE',
        body: [
          '`Pending` means the pod is not scheduled: check `FailedScheduling` events for resource shortfalls, taints, affinity or unbound PVCs. `ImagePullBackOff` and `ErrImagePull` mean the image tag is wrong, the registry is unreachable or an `imagePullSecret` is missing. `CreateContainerConfigError` usually points to a missing ConfigMap or Secret key.',
          '`CrashLoopBackOff` means a container keeps exiting: read `--previous` logs and the exit code. `OOMKilled` with exit code 137 means the memory limit was exceeded. A pod stuck in `Terminating` often has a finalizer or a node that is unreachable. `Completed` pods are normal for Jobs, while `Unknown` usually means the node stopped reporting.',
        ],
        code: {
          lang: 'bash',
          label: 'Triage common states',
          source: `kubectl get pods -A --field-selector=status.phase=Pending
kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A12 Events
kubectl logs api-7d9c8b6f5-x2k9p --previous
kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.containerStatuses[0].lastState}'`,
        },
        keyPoints: [
          'Read the event reason before guessing at an image or app bug.',
          'Exit code 137 usually signals an OOM kill or SIGKILL.',
          'A finalizer or unreachable node keeps pods Terminating.',
        ],
        note: 'Exit code 137 means the process received SIGKILL, most often from the OOM killer after exceeding a memory limit. Exit code 143 means SIGTERM, which usually indicates a graceful termination or a liveness restart.',
      },
      {
        title: 'Metrics, dashboards and alerts',
        kicker: 'STEP 04 · METRICS',
        body: [
          'metrics-server provides the CPU and memory numbers behind `kubectl top` and the HorizontalPodAutoscaler; it is not a long-term metrics store. Production observability usually runs Prometheus or a compatible system scraping kubelet and cAdvisor, node exporters, kube-state-metrics for object state, and application `/metrics` endpoints.',
          'Dashboards and alerts should reflect user-facing behavior and saturation: request rate, error rate, latency and resource utilization, often called RED and USE methods. Alert on symptoms such as high error budgets or failed rollouts rather than raw CPU spikes, and keep alert rules in version control alongside the workloads they monitor.',
        ],
        keyPoints: [
          'metrics-server powers `kubectl top` and HPA, not long-term history.',
          'kube-state-metrics exports Kubernetes object state as metrics.',
          'Alert on user-facing symptoms and keep rules in version control.',
        ],
      },
      {
        title: 'Logs, traces and correlation',
        kicker: 'STEP 05 · CORRELATION',
        body: [
          'Container logs should go to stdout and stderr as structured JSON with a timestamp, level, service and request or trace ID. A DaemonSet collector or a node-level agent ships them to a central store such as Loki or an Elasticsearch-based stack, where retention and access control live outside the cluster.',
          'Distributed tracing with OpenTelemetry propagates trace context across services, and an OpenTelemetry Collector batches and exports spans to a backend. Correlating a trace ID from an error log with the matching trace and service latency metric turns isolated symptoms into a clear request path. Sampling keeps trace volume manageable.',
        ],
        keyPoints: [
          'Structured logs with trace IDs make correlation possible.',
          'OpenTelemetry propagates context across services.',
          'Sampling controls tracing cost without losing error visibility.',
        ],
        note: 'Kubernetes events have a default one-hour TTL and are not durable history. Ship them to a log or event store if you need them for post-incident review or alerting.',
      },
    ],
    checkpoint: {
      question:
        'A pod shows `CrashLoopBackOff` and `kubectl logs` on the current container has little useful output. What is the best next step?',
      options: [
        'Delete the pod and hope it schedules on a different node.',
        'Use `kubectl logs --previous` and `kubectl describe pod` to inspect the crashed instance and exit reason.',
        'Scale the Deployment down to zero and back up.',
        'Run `kubectl top nodes` to check cluster capacity.',
      ],
      answer: 1,
      explanation:
        'After a container restarts, the current container may be too new to show the failure. `--previous` reads plus `describe` events, last state and exit code expose the crash cause, such as an OOM kill, application error or failed probe.',
    },
    commands: [
      { label: 'Cluster events', command: 'kubectl get events -A --sort-by=.lastTimestamp' },
      { label: 'Pod events', command: 'kubectl describe pod api-7d9c8b6f5-x2k9p' },
      { label: 'Previous logs', command: 'kubectl logs api-7d9c8b6f5-x2k9p --previous' },
      { label: 'Follow logs', command: 'kubectl logs -f deployment/api' },
      { label: 'Ephemeral debug container', command: 'kubectl debug -it api-7d9c8b6f5-x2k9p --image=busybox:1.36 --target=api' },
      { label: 'Top pods', command: 'kubectl top pods' },
    ],
  },
  {
    id: 'k8s-16-ha',
    order: 16,
    level: 'architect',
    concept: 'Reliability',
    title: 'High availability, etcd and upgrades',
    subtitle:
      'High availability comes from quorum-based etcd, redundant control planes, safe drains and disciplined upgrades.',
    minutes: 12,
    objectives: [
      'Explain etcd quorum requirements and plan backups.',
      'Describe control-plane replication, leader election and version skew.',
      'Upgrade a cluster safely using cordon, drain and PodDisruptionBudgets.',
    ],
    diagram: 'ha',
    scenes: [
      {
        title: 'etcd quorum and topology',
        kicker: 'STEP 01 · QUORUM',
        body: [
          '**etcd** uses the Raft consensus protocol, so a write needs a majority of members to agree. A three-member cluster tolerates one failure; a five-member cluster tolerates two; even numbers add cost without adding failure tolerance beyond the next lower odd count. Losing quorum makes the API read-only or unavailable for writes.',
          'Run etcd on low-latency SSD or NVMe storage with dedicated IOPS: fsync latency directly affects API latency and elections. Choose between **stacked etcd** (etcd on the same control-plane nodes as the API server) and **external etcd** (a separate cluster) based on failure-domain and operational preferences. Take regular snapshots and test restores.',
        ],
        code: {
          lang: 'bash',
          label: 'Back up etcd and inspect members',
          source: `ETCDCTL_API=3 etcdctl member list --write-out=table
ETCDCTL_API=3 etcdctl snapshot save /var/backups/etcd-$(date +%Y%m%d).db
ETCDCTL_API=3 etcdctl snapshot status /var/backups/etcd-$(date +%Y%m%d).db --write-out=table`,
        },
        keyPoints: [
          'Quorum is a majority; three members tolerate one failure.',
          'Use odd member counts and low-latency, fsync-fast storage.',
          'Snapshot etcd regularly and verify restores.',
        ],
        note: 'Most managed Kubernetes services run etcd for you across availability zones and hide member management, but the quorum rule still governs how many zones can fail before the control plane becomes unavailable.',
      },
      {
        title: 'Replicated control plane',
        kicker: 'STEP 02 · CONTROL PLANE',
        body: [
          'For high availability, run three or more API servers behind a load balancer and point kubelets, controllers and kubectl at that endpoint. Stateless API servers can serve reads concurrently, while etcd provides the shared consistent store beneath them. Health-check the `/readyz` endpoint so the load balancer stops sending traffic to an unhealthy instance.',
          'The controller manager and scheduler each run on every control-plane node but elect a single active leader using Lease objects in `kube-system`. Standbys are warm and take over within seconds if the leader stops renewing. Spread control-plane nodes and etcd members across racks or availability zones where possible.',
        ],
        code: {
          lang: 'bash',
          label: 'Read leader election leases',
          source: `kubectl get leases -n kube-system
kubectl get lease -n kube-system kube-scheduler -o yaml
kubectl get nodes -l node-role.kubernetes.io/control-plane`,
        },
        keyPoints: [
          'API servers sit behind a load balancer at one stable endpoint.',
          'Only one controller manager and scheduler reconcile at a time via leader election.',
          'Lease renewal defines failover time, not the number of API servers.',
        ],
        note: 'Leader election uses a Lease with a duration and renew deadline. If a leader stalls past the deadline, a standby acquires the lease and resumes reconciliation; during a network partition two leaders can briefly act, so controllers must remain idempotent.',
      },
      {
        title: 'Upgrade order and version skew',
        kicker: 'STEP 03 · UPGRADES',
        body: [
          'Kubernetes upgrades move **one minor version at a time**: upgrade the control plane and etcd first, then kubelets and kube-proxy node by node, staying within the documented version skew policy. The API server must never be older than kubelet; kubelets may lag behind the API server by up to a few minor versions, so check the current skew table before skipping versions.',
          'Back up etcd before starting, review deprecated API removals for the target release, and upgrade add-ons such as CoreDNS, CNI plugins, ingress controllers and metrics-server after the control plane. Managed control planes usually handle the first step for you and may restrict how far node pools can lag behind.',
        ],
        code: {
          lang: 'bash',
          label: 'Check component versions',
          source: `kubectl version
kubectl get nodes -o custom-columns=NAME:.metadata.name,VERSION:.status.nodeInfo.kubeletVersion
kubectl api-resources --api-group=policy`,
        },
        keyPoints: [
          'Upgrade one minor version at a time, control plane before nodes.',
          'Respect the published version skew between API server and kubelet.',
          'Back up etcd and check deprecated API removals before upgrading.',
        ],
      },
      {
        title: 'Draining nodes without disrupting users',
        kicker: 'STEP 04 · DRAIN',
        body: [
          '`kubectl cordon` marks a node unschedulable, and `kubectl drain` evicts its pods through the Eviction API. PodDisruptionBudgets constrain how many pods of a workload can be disrupted at once, so drains and autoscaler scale-downs protect availability. DaemonSet pods are ignored by drain unless `--ignore-daemonsets` is passed, and pods with local or `emptyDir` data need explicit confirmation.',
          'Plan maintenance around replication: a StatefulSet with one replica will be down during drain no matter what PDBs say, and a PDB with `minAvailable` equal to replicas blocks voluntary evictions by design. Check PDBs and pod distribution before draining, then uncordon the node after it is healthy again.',
        ],
        code: {
          lang: 'bash',
          label: 'Safely drain a node',
          source: `kubectl get pdb -A
kubectl cordon node-2
kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data
kubectl uncordon node-2`,
        },
        keyPoints: [
          'Cordon stops new pods; drain evicts existing ones through the Eviction API.',
          'PDBs cap voluntary disruptions but cannot fix a single-replica workload.',
          '`--ignore-daemonsets` and `--delete-emptydir-data` acknowledge data loss.',
        ],
      },
      {
        title: 'Resilience beyond the control plane',
        kicker: 'STEP 05 · PRACTICE',
        body: [
          'High availability is not only control-plane redundancy. Replicas must be spread across nodes and zones with anti-affinity or topology spread constraints, readiness probes must remove unhealthy pods, and PDBs must permit rollout and maintenance. Back up persistent data and cluster state with tools such as Velero, and rehearse restores.',
          'Game days and chaos experiments expose assumptions: killing a control-plane node, draining a zone or injecting latency into etcd. Keep manifests in GitOps so rebuilding a cluster is routine, and document an upgrade runbook covering pre-checks, etcd snapshots, control-plane upgrade, node pools, add-ons and post-upgrade validation.',
        ],
        keyPoints: [
          'Spread replicas across failure domains and keep PDBs consistent with capacity.',
          'Back up workloads and cluster resources, not only etcd.',
          'Rehearse failure and restore scenarios before you need them.',
        ],
      },
    ],
    checkpoint: {
      question:
        'A cluster runs a three-member etcd cluster. One member\u2019s disk fails permanently. What is the cluster\u2019s state?',
      options: [
        'Writes stop immediately because etcd requires all three members.',
        'Quorum remains with two of three members, so writes continue, but losing one more member would break quorum and the failed member should be replaced promptly.',
        'The API server recreates the failed etcd member automatically on another node.',
        'The cluster becomes read-only until all three members are healthy.',
      ],
      answer: 1,
      explanation:
        'Raft quorum for three members is two. With one member down, the remaining two still form a majority and writes continue, but there is no further fault tolerance. Add or replace the failed member carefully so quorum is preserved during membership changes.',
    },
    commands: [
      { label: 'Control-plane pods', command: 'kubectl get pods -n kube-system' },
      { label: 'Leader leases', command: 'kubectl get leases -n kube-system' },
      { label: 'Node versions', command: 'kubectl get nodes -o wide' },
      { label: 'Cordon node', command: 'kubectl cordon node-2' },
      { label: 'Drain node', command: 'kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data' },
      { label: 'Uncordon node', command: 'kubectl uncordon node-2' },
    ],
  },
  {
    id: 'k8s-17-delivery',
    order: 17,
    level: 'architect',
    concept: 'Delivery',
    title: 'GitOps and progressive delivery',
    subtitle:
      'GitOps reconciles cluster state from Git, while progressive delivery exposes changes to a fraction of traffic.',
    minutes: 10,
    objectives: [
      'Explain pull-based GitOps reconciliation and drift correction.',
      'Compare canary, blue-green and shadow deployment strategies.',
      'Design automated analysis and rollback around health signals.',
    ],
    diagram: 'gitops',
    scenes: [
      {
        title: 'Git as the source of truth',
        kicker: 'STEP 01 · PRINCIPLES',
        body: [
          '**GitOps** treats a Git repository as the declarative source of truth for cluster state. Manifests and environment overlays are reviewed, versioned and audited like code. A reconciliation controller in the cluster continuously compares desired state in Git with live objects and applies the difference, rather than a pipeline pushing manifests from outside.',
          'Because the controller runs inside the cluster, it needs read access to the repository and write access to the resources it manages. Pull-based delivery also avoids exposing cluster credentials to CI systems and gives every change an immutable commit history for rollback and audit.',
        ],
        keyPoints: [
          'Desired state lives in Git and is reviewed like code.',
          'A controller inside the cluster pulls and applies changes.',
          'Commit history provides auditability and rollback.',
        ],
      },
      {
        title: 'Reconciliation controllers in practice',
        kicker: 'STEP 02 · SYNC',
        body: [
          'Argo CD models deployments as `Application` objects pointing at a Git path and cluster, while Flux uses `GitRepository`, `Kustomization` and `HelmRelease` resources. Both watch Git, render manifests with Kustomize or Helm, apply them, and report sync and health status such as `OutOfSync`, `Synced`, `Healthy` or `Degraded`.',
          'Sync waves and dependency ordering let you apply CRDs, namespaces or platform add-ons before workloads. Pruning removes objects deleted from Git, and health checks evaluate workload readiness before marking a sync successful. Keep secrets out of plain Git by using Sealed Secrets, SOPS-encrypted files or an external secret store.',
        ],
        code: {
          lang: 'yaml',
          label: 'An Argo CD Application',
          source: `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://git.example.com/platform/clusters.git
    targetRevision: main
    path: apps/web/overlays/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: web
  syncPolicy:
    automated:
      prune: true
      selfHeal: true`,
        },
        keyPoints: [
          'Argo CD uses Application objects; Flux uses GitRepository and Kustomization.',
          'Pruning deletes resources removed from Git.',
          'Sync waves order dependencies during a sync.',
        ],
        note: 'Sync status and health status are separate signals: `Synced` means the manifests were applied, while `Healthy` means the workloads report ready. A sync can succeed while health remains `Progressing` or `Degraded`.',
      },
      {
        title: 'Drift detection and self-healing',
        kicker: 'STEP 03 · DRIFT',
        body: [
          'Drift is any difference between Git and the live cluster, whether from a manual `kubectl edit`, a hotfix or a controller defaulting a field. With automated sync and self-healing enabled, the GitOps controller reverts drift back to the committed state, which keeps the cluster reproducible but requires everyone to change state through Git.',
          'Some fields are legitimately managed by other controllers, such as autoscaler replica counts or certificate controller annotations. Use ignore rules for those fields rather than disabling self-heal globally. Schema migrations and one-off operations still need a controlled path, documented so operators do not fight the reconciler.',
        ],
        keyPoints: [
          'Self-heal reverts manual cluster edits to the Git version.',
          'Ignore rules cover fields owned by other controllers.',
          'Manual hotfixes must be back-ported to Git to avoid immediate reversion.',
        ],
      },
      {
        title: 'Canary, blue-green and shadow traffic',
        kicker: 'STEP 04 · PROGRESSIVE',
        body: [
          '**Progressive delivery** exposes a new version gradually and measures it before full rollout. A canary sends a small percentage of traffic to the new pods, checks metrics and logs, and increases weight step by step. Blue-green runs the new version alongside the old and switches traffic at once, enabling instant cutback. Shadow or mirrored traffic copies real requests to the new version without returning its responses to users.',
          'Tools such as Argo Rollouts and Flagger implement these strategies on top of Deployments or Services by creating extra ReplicaSets and adjusting Service selectors or gateway traffic splits. Gateway API and service meshes can also drive weight-based traffic splitting, while feature flags decouple deploy from release at the application layer.',
        ],
        code: {
          lang: 'bash',
          label: 'Driving a rollout with the Argo Rollouts plugin',
          source: `kubectl argo rollouts get rollout web --watch
kubectl argo rollouts promote web
kubectl argo rollouts abort web`,
        },
        keyPoints: [
          'Canary shifts a fraction of traffic; blue-green switches at once.',
          'Shadow traffic mirrors requests without affecting user responses.',
          'Feature flags separate deployment from feature release.',
        ],
      },
      {
        title: 'Automated analysis and rollback',
        kicker: 'STEP 05 · SAFETY',
        body: [
          'A progressive rollout is only as safe as its verification. Analysis runs query error rate, latency, saturation or custom metrics at each step; failed analysis automatically aborts the rollout and shifts traffic back to the stable version. Manual approval gates can sit between steps for higher-risk changes.',
          'Health checks should reflect user experience rather than pod liveness alone. Pair GitOps rollback, by reverting the commit, with controller rollback so recovery is both fast and auditable. The end state is a delivery system where every change is reviewed in Git, deployed gradually, measured automatically and reversible in minutes.',
        ],
        keyPoints: [
          'Analysis gates decide whether a rollout advances or aborts.',
          'Failed analysis should automatically return traffic to the stable version.',
          'Git revert plus controller rollback keeps recovery auditable.',
        ],
        note: 'Progressive delivery controllers manage extra ReplicaSets and Services, so GitOps tooling should be configured to ignore the fields those controllers own, such as replica counts and selector patches, to avoid sync fights.',
      },
    ],
    checkpoint: {
      question:
        'A GitOps controller is configured with automated sync and self-healing. An engineer runs `kubectl scale deployment/web --replicas=10` against a Deployment whose Git manifest specifies 3 replicas. What happens?',
      options: [
        'The change persists because kubectl writes directly to the API server.',
        'The controller detects drift from Git and scales the Deployment back to 3 replicas.',
        'The Deployment is deleted and recreated from the Git manifest.',
        'The controller disables self-healing until the next commit.',
      ],
      answer: 1,
      explanation:
        'With self-healing enabled, the GitOps controller compares the live object with the rendered Git state and reconciles differences back to the desired state. Changes must be committed to Git and, where appropriate, fields owned by other controllers excluded with ignore rules.',
    },
    commands: [
      { label: 'Argo CD applications', command: 'kubectl get applications -n argocd' },
      { label: 'Flux kustomizations', command: 'kubectl get kustomizations -n flux-system' },
      { label: 'Rollout status', command: 'kubectl argo rollouts get rollout web' },
      { label: 'Promote rollout', command: 'kubectl argo rollouts promote web' },
      { label: 'Abort rollout', command: 'kubectl argo rollouts abort web' },
    ],
  },
];
