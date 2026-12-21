import type { Lesson } from './types';

export const OPERATOR_LESSONS: Lesson[] = [
  {
    id: 'k8s-06-deployments',
    order: 6,
    level: 'operator',
    concept: 'Deployments',
    title: 'Deployments and rolling updates',
    subtitle:
      'Deployments manage ReplicaSets to roll out new pod templates gradually, without dropping capacity.',
    minutes: 11,
    objectives: [
      'Explain the Deployment, ReplicaSet and Pod ownership chain.',
      'Configure rolling update parameters and readiness gating.',
      'Inspect, pause and undo rollouts with kubectl.',
    ],
    diagram: 'rollout',
    labId: 'rollout',
    scenes: [
      {
        title: 'Deployments own ReplicaSets',
        kicker: 'STEP 01 · OWNERSHIP',
        body: [
          'A **Deployment** declares a pod template and a replica count, and creates a **ReplicaSet** for each template revision. The ReplicaSet controller keeps the desired number of pods running. When the template changes, the Deployment creates a new ReplicaSet and shifts replicas from the old one to the new one according to its update strategy.',
          'Pods are named with the ReplicaSet\u2019s pod-template hash, which is why a new template produces new pods rather than mutating existing ones. The Deployment\u2019s `spec.selector` must match the pod template labels and is immutable after creation.',
        ],
        keyPoints: [
          'Deployments manage ReplicaSets; ReplicaSets manage Pods.',
          'Each pod template change creates a new ReplicaSet and new pod names.',
          'The selector and pod template labels must agree.',
        ],
      },
      {
        title: 'RollingUpdate and Recreate strategies',
        kicker: 'STEP 02 · STRATEGY',
        body: [
          '`RollingUpdate` is the default strategy. `maxSurge` caps how many extra pods may exist above the desired count, and `maxUnavailable` caps how many pods may be unavailable during the rollout; both default to 25%. Setting `maxUnavailable: 0` with a positive surge gives a zero-downtime rollout as long as new pods become ready.',
          '`Recreate` kills all old pods before creating new ones. That is useful for workloads that cannot run two versions at once or require exclusive access to a volume, at the cost of downtime. Both parameters accept percentages or absolute integers.',
        ],
        code: {
          lang: 'yaml',
          label: 'Rolling update settings',
          source: `spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  minReadySeconds: 10
  progressDeadlineSeconds: 300`,
        },
        keyPoints: [
          '`maxSurge` trades extra capacity for speed; `maxUnavailable` trades availability.',
          '`maxUnavailable: 0` still allows a stuck new pod to block the rollout.',
          '`Recreate` intentionally introduces downtime.',
        ],
      },
      {
        title: 'Readiness gates the rollout',
        kicker: 'STEP 03 · TRAFFIC',
        body: [
          'A new pod is only counted as available when it is `Ready`. That requires its readiness probe to pass and, when configured, `minReadySeconds` to elapse without the pod becoming unready. Until then, the Deployment will not scale down old pods beyond the `maxUnavailable` budget.',
          'Readiness also controls Service endpoints: a pod that is running but not ready is removed from EndpointSlices, so users do not receive traffic during warm-up or after a dependency failure. Without a readiness probe, Kubernetes assumes a running container is ready as soon as it starts.',
        ],
        keyPoints: [
          'The rollout waits for ready pods before removing old capacity.',
          'Readiness removes pods from traffic without restarting them.',
          '`minReadySeconds` stabilizes readiness before counting a pod available.',
        ],
        note: 'The Deployment controller sets a `Progressing` condition and adds the `NewReplicaSetAvailable` reason when the rollout completes. A rollout is complete only when the new ReplicaSet reaches the desired replica count and old ReplicaSets scale to zero.',
      },
      {
        title: 'Revisions, progress deadlines and rollback',
        kicker: 'STEP 04 · CONTROL',
        body: [
          'Each template change creates a new revision, and the Deployment keeps old ReplicaSets up to `revisionHistoryLimit` for rollback. `kubectl rollout history` lists revisions; `kubectl rollout undo --to-revision` restores one by scaling it up and the current one down under the same rollout strategy.',
          '`progressDeadlineSeconds` marks a rollout as failed if it makes no progress for that long, setting the `Progressing=False` condition with reason `ProgressDeadlineExceeded`. The Deployment controller does not automatically roll back on that condition; automation or an operator must act on it.',
        ],
        code: {
          lang: 'bash',
          label: 'Rollout inspection and undo',
          source: `kubectl rollout status deployment/web
kubectl rollout history deployment/web
kubectl annotate deployment/web kubernetes.io/change-cause="nginx:1.27"
kubectl rollout undo deployment/web --to-revision=3
kubectl rollout pause deployment/web && kubectl rollout resume deployment/web`,
        },
        keyPoints: [
          'Old ReplicaSets enable fast rollback without rebuilding pods from scratch.',
          '`progressDeadlineSeconds` marks failure; it does not revert by itself.',
          'Annotate change causes so `rollout history` is readable.',
        ],
        note: 'The change-cause annotation is metadata on the Deployment template, not a controller input. It is copied to each revision so `rollout history` can show why a revision existed, which helps during incident review.',
      },
      {
        title: 'Debugging a stuck rollout',
        kicker: 'STEP 05 · FAILURE',
        body: [
          'A rollout stalls most often because new pods never become ready: a bad image tag causes `ImagePullBackOff`, a crash on startup causes `CrashLoopBackOff`, a failed readiness probe keeps pods unready, or insufficient resources leave them `Pending`. `kubectl describe deployment` and `kubectl get rs,pods` show which ReplicaSet is short and why.',
          '`kubectl rollout pause` freezes further changes while you inspect, and `kubectl rollout restart` performs a controlled template change that recreates pods without editing the manifest. `kubectl rollout undo` is the fastest recovery; the durable fix is correcting the manifest in Git.',
        ],
        code: {
          lang: 'bash',
          label: 'Inspect a stalled rollout',
          source: `kubectl get deployment,rs,pods -l app=web
kubectl describe deployment web | tail -20
kubectl describe pod web-5f8c9d7b6-2xk4p | tail -20`,
        },
        keyPoints: [
          'Check the new ReplicaSet and its pods for readiness and events.',
          '`pause` stops the controller from making further changes mid-investigation.',
          '`undo` restores service quickly; fix Git immediately afterward.',
        ],
      },
    ],
    checkpoint: {
      question:
        'A Deployment uses `RollingUpdate` with `maxUnavailable: 0` and `maxSurge: 1`. New pods start, but their readiness probes keep failing. What happens to the rollout?',
      options: [
        'The Deployment scales down all old pods immediately and keeps retrying the new ones.',
        'Old pods stay at full capacity and the rollout stops making progress until it hits `progressDeadlineSeconds`.',
        'The controller automatically reverts to the previous ReplicaSet after one failed probe.',
        'Kubelet restarts the old pods in place with the new image.',
      ],
      answer: 1,
      explanation:
        'With `maxUnavailable: 0`, old pods are only removed as new pods become available. Unready new pods never satisfy that condition, so old capacity remains and the rollout stalls, eventually reporting `ProgressDeadlineExceeded` unless something is fixed or rolled back.',
    },
    commands: [
      { label: 'Rollout status', command: 'kubectl rollout status deployment/web' },
      { label: 'Revision history', command: 'kubectl rollout history deployment/web' },
      { label: 'Trigger restart', command: 'kubectl rollout restart deployment/web' },
      { label: 'Pause rollout', command: 'kubectl rollout pause deployment/web' },
      { label: 'Undo rollout', command: 'kubectl rollout undo deployment/web' },
      { label: 'Scale deployment', command: 'kubectl scale deployment/web --replicas=4' },
    ],
  },
  {
    id: 'k8s-07-services',
    order: 7,
    level: 'operator',
    concept: 'Services',
    title: 'Services, endpoints and kube-proxy',
    subtitle:
      'Services give ephemeral pods a stable virtual IP and DNS name by tracking ready endpoints.',
    minutes: 12,
    objectives: [
      'Explain how Services select pods and populate EndpointSlices.',
      'Compare Service types and the dataplanes behind ClusterIP.',
      'Diagnose missing endpoints, port mismatches and DNS failures.',
    ],
    diagram: 'service',
    labId: 'service',
    scenes: [
      {
        title: 'A stable address for ephemeral pods',
        kicker: 'STEP 01 · VIRTUAL IP',
        body: [
          'Pod IPs change every time a pod is replaced, so clients cannot rely on them. A **Service** provides a stable virtual IP (ClusterIP) and DNS name that stays fixed while pods come and go behind it. The Service selects pods with a label selector and forwards traffic to the selected, ready pod IPs on the target port.',
          'A Service is layer 4: it forwards TCP or UDP (or SCTP) connections to a backend without parsing HTTP. If you need host- or path-based HTTP routing, TLS termination or header rules, a Service is the backend for an Ingress or Gateway route rather than the router itself.',
        ],
        keyPoints: [
          'ClusterIP and DNS stay stable while pod IPs churn.',
          'Services select pods by labels and target a named or numeric port.',
          'Services forward flows at layer 4, not HTTP requests.',
        ],
      },
      {
        title: 'From selector to EndpointSlice',
        kicker: 'STEP 02 · ENDPOINTS',
        body: [
          'The EndpointSlice controller watches Services and pods and writes **EndpointSlice** objects containing the IP, port and readiness of every matching pod. Each slice holds up to 100 endpoints and is labeled with `kubernetes.io/service-name`, which scales better than the legacy single Endpoints object.',
          'Endpoints are only added when a pod is ready and has an IP assigned. Pods that are unready stay in the slice with `ready: false` (unless `publishNotReadyAddresses` is set) and receive no normal traffic. A selector change or pod deletion triggers an immediate slice update.',
        ],
        code: {
          lang: 'bash',
          label: 'Inspect endpoints',
          source: `kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl get endpointslices -l kubernetes.io/service-name=web -o yaml`,
        },
        keyPoints: [
          'EndpointSlices carry pod IPs, ports and readiness per Service.',
          'Unready pods are tracked but excluded from normal routing.',
          'Slices are chunked to keep updates small in large clusters.',
        ],
        note: 'A slice with a headless Service still lists pod endpoints, and clients querying DNS receive the pod IPs directly. The Endpoints API is deprecated in favor of EndpointSlice in current Kubernetes releases.',
      },
      {
        title: 'Kube-proxy and the dataplane',
        kicker: 'STEP 03 · DATAPLANE',
        body: [
          'The ClusterIP is virtual: no interface answers on it. On each node, **kube-proxy** watches Services and EndpointSlices and programs packet-handling rules so traffic to the virtual IP is translated to a backend pod IP. The iptables mode picks a random endpoint per connection using statistic matching, while IPVS uses kernel load-balancing tables.',
          'eBPF-based CNIs such as Cilium can implement Service translation directly in the kernel and skip kube-proxy entirely. With kube-proxy, the nftables mode is maturing as the successor to iptables, and IPVS mode is being phased out. All modes preserve the same Service API semantics.',
        ],
        keyPoints: [
          'ClusterIP rules turn a virtual IP into a backend pod IP.',
          'Kube-proxy and CNI dataplanes implement the same Service objects.',
          'eBPF dataplanes can bypass kube-proxy completely.',
        ],
        note: 'Because Service traffic is DNATed at the node before delivery, NetworkPolicy generally evaluates it against the backend pod\u2019s IP and port, not the ClusterIP.',
      },
      {
        title: 'Service types and headless Services',
        kicker: 'STEP 04 · TYPES',
        body: [
          '`ClusterIP` exposes a Service only inside the cluster and is the default. `NodePort` allocates a port on every node that forwards to the Service. `LoadBalancer` adds a cloud or environment load balancer in front of a NodePort-style path. `ExternalName` returns a DNS CNAME to an external hostname instead of proxying traffic.',
          'Setting `clusterIP: None` makes the Service **headless**: DNS returns the ready pod IPs directly instead of a virtual IP. StatefulSets use a headless Service to provide stable per-pod DNS names such as `web-0.web.default.svc.cluster.local`, which is essential for peer-to-peer cluster bootstrapping.',
        ],
        code: {
          lang: 'yaml',
          label: 'A ClusterIP Service with a named target port',
          source: `apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - name: http
      port: 80
      targetPort: http
  type: ClusterIP`,
        },
        keyPoints: [
          'ClusterIP, NodePort, LoadBalancer and ExternalName cover internal, node, external and alias exposure.',
          'A headless Service exposes pod IPs through DNS.',
          'Named target ports map cleanly to container port names.',
        ],
      },
      {
        title: 'Debugging Services end to end',
        kicker: 'STEP 05 · DIAGNOSE',
        body: [
          'When a Service fails, check the chain in order. Confirm the selector matches pod labels in the same namespace, confirm the target port matches a container port name or number, and confirm endpoints exist and are ready. `kubectl get endpointslices` and `kubectl describe service web` reveal most mismatches quickly.',
          'From inside a pod, resolve the DNS name and test the target port. Remember that readiness removes endpoints, NetworkPolicy can drop allowed traffic, and an application listening only on `127.0.0.1` is unreachable through the pod IP. `kubectl get service web -o wide` also shows the ClusterIP and external address.',
        ],
        code: {
          lang: 'bash',
          label: 'Test a Service from a pod',
          source: `kubectl get svc web -o wide
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl run netshoot --rm -it --image=nicolaka/netshoot -- sh
# inside the pod:
curl -sv http://web.default.svc.cluster.local
nc -vz web 80`,
        },
        keyPoints: [
          'Selector, port mapping and readiness are the first three checks.',
          'Test DNS and connectivity from a pod, not only from your laptop.',
          'An empty endpoint list is usually a label or readiness problem.',
        ],
      },
    ],
    checkpoint: {
      question:
        'Pods are Running and match a Service selector, but the Service has no ready endpoints. Which is the most likely cause?',
      options: [
        'The readiness probe is failing, so pods are not counted as ready endpoints.',
        'Kube-proxy is not running on the client node.',
        'The Service ClusterIP is outside the pod CIDR.',
        'The pods are missing the `kubernetes.io/service-name` label.',
      ],
      answer: 0,
      explanation:
        'EndpointSlice only marks matching pods ready when their readiness condition is true. A failing readiness probe keeps pods out of ready routing even though they are Running, and the fix is to inspect `kubectl describe pod` and the readiness probe output.',
    },
    commands: [
      { label: 'List services', command: 'kubectl get svc -o wide' },
      { label: 'Show endpoints', command: 'kubectl get endpointslices -A' },
      { label: 'Describe service', command: 'kubectl describe svc web' },
      { label: 'Port forward', command: 'kubectl port-forward svc/web 8080:80' },
      { label: 'Test from a pod', command: 'kubectl run netshoot --rm -it --image=nicolaka/netshoot -- curl -sv http://web:80' },
    ],
  },
  {
    id: 'k8s-08-ingress',
    order: 8,
    level: 'operator',
    concept: 'Ingress',
    title: 'Ingress and Gateway routing',
    subtitle:
      'Ingress and Gateway controllers turn L7 HTTP routing and TLS into shared, declarative infrastructure.',
    minutes: 10,
    objectives: [
      'Distinguish L4 Service forwarding from L7 HTTP host and path routing.',
      'Read an Ingress manifest and explain the controller\u2019s role.',
      'Map Gateway API resources to Ingress concepts and when to choose each.',
    ],
    diagram: 'ingress',
    labId: 'service',
    scenes: [
      {
        title: 'L4 Services vs L7 routing',
        kicker: 'STEP 01 · LAYERS',
        body: [
          'A Service operates at layer 4: it forwards TCP or UDP flows to pods without understanding HTTP. **Ingress** and the **Gateway API** operate at layer 7, routing HTTP requests by host header, path, headers or method, terminating TLS at the edge, and sending traffic to different Services depending on the request.',
          'Most clusters share a single ingress controller, such as ingress-nginx, Envoy Gateway, Traefik or a cloud load balancer controller. It watches routing objects and programs its own proxy. Ingress is an API object; the controller is the data plane that makes it real.',
        ],
        keyPoints: [
          'Services forward L4 flows; Ingress and Gateway route L7 HTTP.',
          'An Ingress object does nothing without a controller handling its class.',
          'One controller can serve routing for many namespaces.',
        ],
      },
      {
        title: 'The Ingress resource',
        kicker: 'STEP 02 · RULES',
        body: [
          'An Ingress lists rules mapping a host and path to a backend Service and port. `pathType: Prefix` matches path segments, `Exact` matches only the literal path, and `ImplementationSpecific` leaves matching to the controller. A `defaultBackend` handles requests that match no rule, and `tls` entries reference Secrets holding certificates and keys.',
          'Ingress exposes only HTTP and HTTPS semantics. Controller-specific behavior such as timeouts, body size limits, rewrite rules and authentication usually arrives through annotations, which is a portability weakness the Gateway API addresses.',
        ],
        code: {
          lang: 'yaml',
          label: 'Host and path routing with TLS',
          source: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web
spec:
  ingressClassName: nginx
  tls:
    - hosts: ["app.example.com"]
      secretName: app-tls
  rules:
    - host: app.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: api
                port:
                  number: 80`,
        },
        keyPoints: [
          'Each rule maps host and path to a Service backend and port.',
          '`pathType` controls whether matching is prefix or exact.',
          'TLS Secrets are referenced by name in the Ingress spec.',
        ],
      },
      {
        title: 'How an ingress controller works',
        kicker: 'STEP 03 · CONTROLLER',
        body: [
          'The controller watches Ingress objects, their referenced Services and EndpointSlices, and TLS Secrets. It renders a configuration for its proxy, such as nginx server blocks, Envoy routes or cloud load balancer rules, and reloads or hot-updates it. It also reports status, such as the load balancer address, back on the Ingress object.',
          'Because the proxy routes to Service endpoints, pod readiness and EndpointSlices still determine where requests go. A request returning 502 or 503 usually means the proxy is healthy but the backend is unready, unreachable or listening on the wrong port. An Ingress whose class no controller handles is silently ignored.',
        ],
        code: {
          lang: 'bash',
          label: 'Check controller and status',
          source: `kubectl get ingressclass
kubectl get ingress web -o wide
kubectl describe ingress web
kubectl logs -n ingress-nginx deployment/ingress-nginx-controller --tail=50`,
        },
        keyPoints: [
          'The controller translates Ingress plus endpoints into proxy config.',
          'Cross-namespace backend references are not allowed without extra controller support.',
          'Check the controller logs and Ingress events for configuration errors.',
        ],
        note: 'Ingress `status` is populated by the controller, not the API server. If `kubectl get ingress` shows no address, verify the controller is running and that `ingressClassName` matches a registered IngressClass before debugging the backend.',
      },
      {
        title: 'TLS termination at the edge',
        kicker: 'STEP 04 · TLS',
        body: [
          '`spec.tls` tells the controller which Secret contains the certificate and key for each host. The proxy terminates TLS using that certificate and forwards plain HTTP to the backend Service unless you also configure backend TLS or re-encryption. Certificate rotation happens when the Secret is updated and the controller reloads it.',
          'For automated certificates, cert-manager watches Ingress or Gateway resources and provisions certificates through ACME or an internal CA into Secrets. Redirecting HTTP to HTTPS, HSTS headers and strict TLS versions are controller configuration details, so verify them per controller rather than assuming defaults.',
        ],
        keyPoints: [
          'TLS terminates at the proxy; backend traffic is plain HTTP by default.',
          'Rotating the Secret updates the served certificate after reload.',
          'HTTP-to-HTTPS redirects are controller configuration, not Ingress API fields.',
        ],
      },
      {
        title: 'Gateway API: the successor model',
        kicker: 'STEP 05 · GATEWAY',
        body: [
          'The **Gateway API** splits routing into role-oriented resources. `GatewayClass` names a controller implementation, `Gateway` declares listeners, ports and TLS for a load balancer, and `HTTPRoute` attaches to a Gateway and defines matching and backend rules. Platform teams own the Gateway; application teams own routes in their namespaces.',
          'Gateway API supports header and query matching, traffic splitting by weight, request mirroring and cross-namespace references through explicit `ReferenceGrant` objects, features Ingress never standardized. Ingress remains stable and supported, but new designs with complex routing generally start on the Gateway API, where feature development continues.',
        ],
        code: {
          lang: 'yaml',
          label: 'An HTTPRoute attached to a Gateway',
          source: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: web
spec:
  parentRefs:
    - name: public-gateway
  hostnames: ["app.example.com"]
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /api
      backendRefs:
        - name: api
          port: 80`,
        },
        keyPoints: [
          'GatewayClass selects the implementation; Gateway declares listeners.',
          'HTTPRoute owns matching, filters and weighted backend references.',
          '`ReferenceGrant` explicitly allows cross-namespace references.',
        ],
        note: 'Gateway API also defines `GRPCRoute`, `TLSRoute`, `TCPRoute` and UDP routing for cases outside HTTP, with conformance tests that keep controller behavior consistent.',
      },
    ],
    checkpoint: {
      question:
        'Which component actually routes HTTP requests for an Ingress object?',
      options: [
        'The ingress controller\u2019s proxy, which watches the Ingress and programs its own configuration.',
        'kube-proxy, which parses the Host header and forwards to a Service.',
        'The API server, which rewrites requests before they reach the cluster.',
        'The kubelet on each node, which terminates TLS for the Ingress.',
      ],
      answer: 0,
      explanation:
        'Ingress is a declarative API object; a controller must watch it and configure a proxy or load balancer to implement the rules. Kube-proxy only handles layer-4 Service translation and never parses HTTP.',
    },
    commands: [
      { label: 'Ingress classes', command: 'kubectl get ingressclass' },
      { label: 'List ingresses', command: 'kubectl get ingress -A' },
      { label: 'Describe ingress', command: 'kubectl describe ingress web' },
      { label: 'Gateway API resources', command: 'kubectl get gateway,httproute -A' },
    ],
  },
  {
    id: 'k8s-09-config',
    order: 9,
    level: 'operator',
    concept: 'Configuration',
    title: 'ConfigMaps, Secrets and volumes',
    subtitle:
      'Separate configuration from images with ConfigMaps, Secrets and volumes that update on their own terms.',
    minutes: 9,
    objectives: [
      'Decide between ConfigMap and Secret and between environment variables and volumes.',
      'Predict how configuration updates reach running pods.',
      'Explain Secret protection at rest and external secret integration.',
    ],
    diagram: 'config',
    scenes: [
      {
        title: 'ConfigMaps and Secrets',
        kicker: 'STEP 01 · OBJECTS',
        body: [
          'A **ConfigMap** stores non-sensitive configuration as keys and values or files. A **Secret** stores sensitive values such as passwords, tokens and certificates using the same basic shape with base64-encoded `data` or plain `stringData` on input. Both are namespaced, capped at about 1 MiB, and must be referenced by pods in the same namespace.',
          'Base64 is encoding, not encryption. A Secret is protected by RBAC against ordinary users, but anyone who can read Secrets or access etcd can see the value unless encryption at rest or an external key provider is configured.',
        ],
        keyPoints: [
          'ConfigMaps hold general config; Secrets hold sensitive data.',
          'Both are namespaced and limited to roughly 1 MiB.',
          'Base64 encoding provides no confidentiality on its own.',
        ],
      },
      {
        title: 'Environment variables vs volumes',
        kicker: 'STEP 02 · CONSUMPTION',
        body: [
          'Environment variables from `env.valueFrom` or `envFrom` are convenient for simple settings, but they are snapshotted when the container starts. Editing the ConfigMap or Secret does not change a running container\u2019s environment; you must restart or replace the pod. If a referenced key is missing, the pod fails to start unless the reference is marked `optional`.',
          'Volume mounts expose each key as a file and are refreshed in place by the kubelet eventually, on its sync interval. Mounted files update without restarting the container, but applications must watch or re-read them. `subPath` mounts do not receive updates, and `immutable: true` prevents edits until the object is replaced.',
        ],
        code: {
          lang: 'yaml',
          label: 'Mounting config and secret files',
          source: `spec:
  containers:
    - name: web
      image: nginx:1.27
      envFrom:
        - configMapRef:
            name: web-env
      volumeMounts:
        - name: config
          mountPath: /etc/web
          readOnly: true
        - name: tls
          mountPath: /etc/tls
          readOnly: true
  volumes:
    - name: config
      configMap:
        name: web-config
    - name: tls
      secret:
        secretName: web-tls
        defaultMode: 0400`,
        },
        keyPoints: [
          'Env vars are fixed at container start; volume files can refresh.',
          '`subPath` mounts do not receive updates.',
          'Missing non-optional keys prevent the pod from starting.',
        ],
        note: 'The kubelet refreshes mounted ConfigMap and Secret volumes on its sync period, and the API server uses a cache with TTL before updates propagate. Treat propagation as eventual, not instant.',
      },
      {
        title: 'Secret protection and external stores',
        kicker: 'STEP 03 · SAFETY',
        body: [
          'Enable **encryption at rest** in the API server by configuring an `EncryptionConfiguration` with a KMS provider or a local key, and restrict `get`, `list` and `watch` on Secrets with RBAC. Avoid passing secrets as command-line arguments or baking them into images, where they leak into logs, history and image layers.',
          'Teams often store secrets in an external vault and sync them with the External Secrets Operator, or mount them directly with the Secrets Store CSI Driver. That keeps the source of truth under the vault\u2019s audit and rotation controls while still presenting a normal Kubernetes Secret or volume to pods.',
        ],
        keyPoints: [
          'Encrypt Secrets at rest with KMS or a local encryption provider.',
          'Restrict Secret reads tightly with RBAC.',
          'External secret operators keep the vault as the source of truth.',
        ],
      },
      {
        title: 'Volumes, projections and permissions',
        kicker: 'STEP 04 · VOLUMES',
        body: [
          'A volume mounted with a ConfigMap or Secret is a projected read-only view of key/value data. `defaultMode` and `items` control file permissions and which keys appear. A `projected` volume can combine ConfigMaps, Secrets, `downwardAPI` metadata and a bound service account token into one directory.',
          '`emptyDir` provides scratch space shared by containers in a pod and disappears with the pod. Persistent storage uses PersistentVolumeClaims, while `hostPath` ties a pod to a node\u2019s filesystem and should be limited to system agents. Mount paths must not collide, and `readOnly: true` is a good default for config.',
        ],
        keyPoints: [
          'Projected volumes merge multiple config sources into one directory.',
          '`defaultMode` and `items` shape file permissions and contents.',
          'Use PVCs for durable data; `emptyDir` is pod-scoped scratch space.',
        ],
      },
      {
        title: 'Patterns for safe config changes',
        kicker: 'STEP 05 · ROLLOUT',
        body: [
          'If your application cannot reload configuration dynamically, make config part of the deployment: hash it into a pod annotation or mount it with a checksum, and roll pods whenever it changes. With GitOps or Helm, checksum annotations on the pod template trigger a new ReplicaSet when the ConfigMap content changes.',
          'Immutability helps too. Versioned ConfigMaps with names like `web-config-v3` make rollbacks obvious and avoid half-updated mounts. Deleting a ConfigMap that pods still reference causes new pods to fail at creation, so clean up old versions only after old pods are gone.',
        ],
        code: {
          lang: 'bash',
          label: 'Roll pods after config changes',
          source: `kubectl create configmap web-config --from-file=nginx.conf --dry-run=client -o yaml | kubectl apply -f -
kubectl rollout restart deployment/web
kubectl describe pod web-5f8c9d7b6-2xk4p | grep -A4 Mounts`,
        },
        keyPoints: [
          'Restart pods when env-var configuration changes.',
          'Checksum annotations automate restarts through the pod template hash.',
          'Versioned immutable ConfigMaps make rollbacks explicit.',
        ],
        note: 'Configuration content is opaque data to Kubernetes. The API server cannot validate that a mounted file makes sense to your process, so validate rendered config in CI and keep the previous version available for rollback.',
      },
    ],
    checkpoint: {
      question:
        'You update a ConfigMap consumed as an environment variable by a running Deployment. The value inside the running pod is unchanged. Why?',
      options: [
        'Environment variables are resolved at container start, so the pod must be restarted to pick up the new value.',
        'ConfigMaps cannot be consumed as environment variables in current Kubernetes.',
        'The API server rejected the ConfigMap update because the pods still reference it.',
        'The kubelet only refreshes ConfigMaps when the node reboots.',
      ],
      answer: 0,
      explanation:
        'A container\u2019s environment is fixed when the container process starts. Updating the ConfigMap changes what new containers see, but existing containers keep their old environment until they restart; volume-mounted ConfigMaps can refresh on disk instead.',
    },
    commands: [
      { label: 'Create ConfigMap', command: 'kubectl create configmap web-config --from-file=nginx.conf' },
      { label: 'Create Secret', command: 'kubectl create secret generic web-tls --from-file=tls.crt --from-file=tls.key' },
      { label: 'List ConfigMaps', command: 'kubectl get configmaps' },
      { label: 'List Secrets', command: 'kubectl get secrets' },
      { label: 'Restart to reload env', command: 'kubectl rollout restart deployment/web' },
    ],
  },
  {
    id: 'k8s-10-probes',
    order: 10,
    level: 'operator',
    concept: 'Health',
    title: 'Probes and pod lifecycle',
    subtitle:
      'Probes tell kubelet when to restart a container and when to send it traffic; termination tells it how to stop cleanly.',
    minutes: 10,
    objectives: [
      'Choose liveness, readiness and startup probes for the right failure modes.',
      'Tune threshold and timing fields for reliable detection.',
      'Explain graceful termination and how probes interact with endpoint removal.',
    ],
    diagram: 'probes',
    labId: 'probes',
    scenes: [
      {
        title: 'Three probes, two different effects',
        kicker: 'STEP 01 · CONCEPTS',
        body: [
          '**Readiness** answers whether a container should receive traffic right now; failure removes its pod IP from EndpointSlices without restarting it. **Liveness** answers whether the process is healthy enough to keep running; failure restarts the container in place. **Startup** protects slow-starting apps by disabling liveness and readiness checks until the startup probe succeeds once.',
          'Kubelet runs all probes on the node. A container with no readiness probe is considered ready as soon as it is running, and a container with no liveness probe is never restarted for failing health. It only restarts if the process exits, according to the pod\u2019s restart policy.',
        ],
        keyPoints: [
          'Readiness gates traffic; liveness triggers restarts; startup delays both.',
          'A pod without a readiness probe is ready as soon as it is running.',
          'Use startup probes for slow boots instead of long-lived liveness delays.',
        ],
      },
      {
        title: 'Probe mechanisms and timing',
        kicker: 'STEP 02 · MECHANICS',
        body: [
          'A probe can make an `httpGet` request, open a `tcpSocket`, run a command with `exec`, or call a `grpc` health check. `initialDelaySeconds` delays the first check, `periodSeconds` sets the interval, `timeoutSeconds` bounds each attempt, and `failureThreshold` sets consecutive failures before action. `successThreshold` is 1 by default and must be 1 for liveness and startup probes.',
          'Startup probes budget roughly `failureThreshold * periodSeconds` before failing, so a slow boot can be allowed several minutes without loosening liveness checks for the rest of the pod\u2019s life. Keep liveness probes shallow: an endpoint that checks downstream databases turns a dependency blip into a restart storm.',
        ],
        code: {
          lang: 'yaml',
          label: 'Readiness, liveness and startup probes',
          source: `containers:
  - name: api
    image: registry.example.com/api:1.4.2
    ports:
      - name: http
        containerPort: 8080
    startupProbe:
      httpGet:
        path: /healthz
        port: http
      periodSeconds: 2
      failureThreshold: 30
    livenessProbe:
      httpGet:
        path: /healthz
        port: http
      periodSeconds: 10
      failureThreshold: 3
    readinessProbe:
      httpGet:
        path: /ready
        port: http
      periodSeconds: 5
      failureThreshold: 2`,
        },
        keyPoints: [
          'HTTP, TCP, exec and gRPC are the supported probe actions.',
          '`failureThreshold` consecutive failures trigger the probe action.',
          'Liveness should test process health, not deep dependency chains.',
        ],
        note: 'Kubelet starts executing probes only after the container is running, and `initialDelaySeconds` counts from container start. For slow boots, a startup probe is usually clearer than a long initial delay repeated on both liveness and readiness.',
      },
      {
        title: 'When liveness restarts a container',
        kicker: 'STEP 03 · LIVENESS',
        body: [
          'After `failureThreshold` consecutive liveness failures, kubelet kills the container and the container runtime restarts it in the same pod. The pod\u2019s `restartCount` increments and the container state shows `Waiting` with reason `CrashLoopBackOff` while kubelet backs off between attempts. The pod IP and name stay the same.',
          '`CrashLoopBackOff` is a symptom, not a cause: it can come from an application crash, a failed liveness probe, missing configuration or an OOM kill. `kubectl describe pod` shows the last state and exit code, and `kubectl logs --previous` shows logs from the crashed instance.',
        ],
        code: {
          lang: 'bash',
          label: 'Inspect a restart loop',
          source: `kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A8 "Last State"
kubectl logs api-7d9c8b6f5-x2k9p -c api --previous
kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.containerStatuses[0].restartCount}'`,
        },
        keyPoints: [
          'Liveness failure restarts the container inside the same pod.',
          'Restart backoff appears as `CrashLoopBackOff`.',
          '`--previous` logs are essential when the current container is new.',
        ],
      },
      {
        title: 'Readiness controls traffic, not restarts',
        kicker: 'STEP 04 · READINESS',
        body: [
          'A readiness failure removes the pod from Service endpoints, so traffic drains away from an instance that is warming up, overloaded or unable to reach its database. When the probe passes again, the pod is re-added to EndpointSlices. Readiness can fail any number of times without restarting the container, which is exactly what you want for recoverable conditions.',
          'If every replica fails readiness, the Service has no ready endpoints and clients get connection failures. That is preferable to routing to broken instances, but it means readiness probes should test only what the pod needs to serve traffic, not every optional dependency.',
        ],
        keyPoints: [
          'Readiness changes endpoint membership, not container lifecycle.',
          'Recovery re-adds the pod without a restart.',
          'Probe only the dependencies required to serve requests.',
        ],
        note: 'Readiness also affects rolling updates: a Deployment considers a pod available only after it is ready for `minReadySeconds`, so readiness failures stall rollouts rather than silently routing traffic to broken pods.',
      },
      {
        title: 'Graceful termination',
        kicker: 'STEP 05 · SHUTDOWN',
        body: [
          'When a pod is deleted or evicted, the API server marks it terminating and the EndpointSlice controller removes it from ready endpoints. Kubelet runs any `preStop` hook, then sends SIGTERM to the container and waits up to `terminationGracePeriodSeconds` (30 by default) before SIGKILL. Containers should handle SIGTERM, stop accepting new work and finish in-flight requests.',
          'Endpoint removal and SIGTERM happen concurrently, so a short `preStop` sleep is a common way to let load balancers and proxies converge before the process stops listening. A `preStop` hook that hangs consumes the grace period and ends in SIGKILL, so keep it short and reliable.',
        ],
        code: {
          lang: 'yaml',
          label: 'Graceful shutdown settings',
          source: `spec:
  terminationGracePeriodSeconds: 30
  containers:
    - name: api
      image: registry.example.com/api:1.4.2
      lifecycle:
        preStop:
          exec:
            command: ["sh", "-c", "sleep 5"]`,
        },
        keyPoints: [
          'Endpoint removal and SIGTERM race; `preStop` lets proxies catch up.',
          'After the grace period, kubelet sends SIGKILL.',
          'Exit cleanly on SIGTERM and stop accepting new connections first.',
        ],
      },
    ],
    checkpoint: {
      question:
        'An API pod has a readiness probe that checks its downstream database. The database has a brief outage, then recovers. What happens to the pod?',
      options: [
        'Kubelet restarts the container repeatedly until the database recovers.',
        'The pod is removed from Service endpoints while the probe fails, then re-added after recovery without a restart.',
        'The pod is deleted and recreated by the ReplicaSet with a new IP.',
        'The pod stays in the EndpointSlice and continues receiving traffic the whole time.',
      ],
      answer: 1,
      explanation:
        'Readiness failures only affect traffic routing: the pod is marked not ready, removed from EndpointSlices, and re-added when the probe succeeds again. Only liveness failures restart the container, and it is best practice not to let a deep dependency check drive liveness.',
    },
    commands: [
      { label: 'Pod details and events', command: 'kubectl describe pod api-7d9c8b6f5-x2k9p' },
      { label: 'Previous logs', command: 'kubectl logs api-7d9c8b6f5-x2k9p --previous' },
      { label: 'Watch pod phase', command: 'kubectl get pod api-7d9c8b6f5-x2k9p -w' },
      { label: 'Delete gracefully', command: 'kubectl delete pod api-7d9c8b6f5-x2k9p --grace-period=30' },
    ],
  },
  {
    id: 'k8s-11-scheduling',
    order: 11,
    level: 'operator',
    concept: 'Scheduling',
    title: 'Resources, QoS and scheduling',
    subtitle:
      'Requests, limits, QoS, affinity and taints decide where pods run and how the node treats them under pressure.',
    minutes: 13,
    objectives: [
      'Set requests and limits and predict CPU throttling, OOM kills and QoS class.',
      'Trace how the scheduler filters and scores nodes.',
      'Use affinity, topology spread, taints, tolerations and priority classes.',
    ],
    diagram: 'resources',
    labId: 'scheduler',
    scenes: [
      {
        title: 'Requests vs limits',
        kicker: 'STEP 01 · RESOURCES',
        body: [
          'A **request** is the amount of CPU and memory the scheduler reserves for a container; a **limit** is the ceiling the kernel enforces at runtime. CPU is compressible: exceeding a CPU limit throttles the container through CFS quotas. Memory is not compressible: exceeding a memory limit triggers the OOM killer and the container exits with code 137.',
          'Requests should reflect normal working size and limits the peak you are willing to tolerate. Setting a memory limit below real usage causes restarts; setting it far above usage lets one pod consume a node and starve neighbors. `kubectl top pod` and metrics show actual usage so you can tune both.',
        ],
        code: {
          lang: 'yaml',
          label: 'Typical resource settings',
          source: `resources:
  requests:
    cpu: 250m
    memory: 256Mi
  limits:
    cpu: "1"
    memory: 512Mi`,
        },
        keyPoints: [
          'The scheduler uses requests; the kernel enforces limits.',
          'CPU overage throttles; memory overage causes OOMKill.',
          'Requests should match real usage, not just the minimum.',
        ],
      },
      {
        title: 'QoS classes and eviction order',
        kicker: 'STEP 02 · QOS',
        body: [
          'Kubernetes assigns each pod a **QoS class** from its containers. `Guaranteed` requires every container to set CPU and memory requests equal to its limits. `Burstable` means at least one request or limit is set but the pod is not Guaranteed. `BestEffort` means no container sets requests or limits at all.',
          'Under node pressure, kubelet evicts pods in order: BestEffort first, then Burstable pods exceeding their requests, then Guaranteed as a last resort. QoS does not affect scheduling directly, but it determines who survives memory pressure and how the kernel OOM score is set.',
        ],
        code: {
          lang: 'bash',
          label: 'Check pod QoS class',
          source: `kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.qosClass}'
kubectl describe node node-1 | grep -A6 "Conditions"`,
        },
        keyPoints: [
          'Guaranteed means requests equal limits for CPU and memory on every container.',
          'BestEffort pods are evicted first under resource pressure.',
          'QoS is derived, not set directly in the pod spec.',
        ],
      },
      {
        title: 'The scheduling cycle',
        kicker: 'STEP 03 · FILTER AND SCORE',
        body: [
          'The scheduler processes pods in priority order. In the **filter** phase, each node is checked for sufficient allocatable CPU and memory after existing requests, taints and tolerations, node affinity, pod affinity and anti-affinity, volume constraints and host ports. Nodes that fail any predicate are excluded.',
          'In the **score** phase, surviving nodes are ranked using plugins such as least-allocated, balanced allocation, image locality and topology spread. The highest-scoring node wins, ties break, and the scheduler binds the pod by writing `spec.nodeName`. If no node passes filtering, the pod stays `Pending` with a `FailedScheduling` event.',
        ],
        code: {
          lang: 'bash',
          label: 'Why scheduling failed',
          source: `kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A6 Events
kubectl describe node node-1 | grep -A10 Allocated
kubectl get pods --field-selector spec.nodeName=node-1 -o wide`,
        },
        keyPoints: [
          'Filtering eliminates impossible nodes; scoring ranks the rest.',
          'Allocatable minus sum of requests is the node\u2019s free scheduling capacity.',
          'Scheduler events explain rejections in plain language.',
        ],
        note: 'The scheduler uses a snapshot of node and pod state and assumes its bindings commit; optimistic concurrency and pod preemption handle races when actual usage diverges.',
      },
      {
        title: 'Affinity, anti-affinity and topology spread',
        kicker: 'STEP 04 · PLACEMENT',
        body: [
          '`nodeAffinity` selects nodes by labels, with `requiredDuringSchedulingIgnoredDuringExecution` for hard rules and `preferredDuringSchedulingIgnoredDuringExecution` for soft weights. Pod affinity and anti-affinity work the same way using labels of other pods and a `topologyKey` such as `kubernetes.io/hostname` or `topology.kubernetes.io/zone`.',
          'Pod anti-affinity keeps replicas of the same app on different nodes or zones, and topology spread constraints balance replicas across domains with `maxSkew` and `whenUnsatisfiable`. Anti-affinity has scale limits because every pod evaluation checks existing pods; spread constraints are often cheaper for large deployments.',
        ],
        code: {
          lang: 'yaml',
          label: 'Spread replicas across zones',
          source: `topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels:
        app: api`,
        },
        keyPoints: [
          'Required rules block scheduling; preferred rules only influence scoring.',
          '`topologyKey` defines the failure domain to spread across.',
          'Topology spread is usually more scalable than pod anti-affinity.',
        ],
      },
      {
        title: 'Taints and tolerations',
        kicker: 'STEP 05 · TAINTS',
        body: [
          'A **taint** on a node repels pods unless the pod has a matching **toleration**. Effects are `NoSchedule` (no new pods), `PreferNoSchedule` (soft avoidance) and `NoExecute` (evicts running pods that do not tolerate it). Control-plane nodes commonly carry a `NoSchedule` taint so application pods stay off them.',
          'Tolerations are not node selection: a pod that tolerates a taint may still land anywhere. To pin a workload to a dedicated node pool, combine a taint with a toleration and node affinity or a node selector. Operators also use taints to cordon nodes for maintenance before draining.',
        ],
        code: {
          lang: 'bash',
          label: 'Taint a dedicated node pool',
          source: `kubectl taint nodes node-1 dedicated=gpu:NoSchedule
kubectl describe node node-1 | grep Taints
# matching toleration in the pod spec:
# tolerations:
#   - key: dedicated
#     operator: Equal
#     value: gpu
#     effect: NoSchedule`,
        },
        keyPoints: [
          'Taints repel; tolerations allow but do not select.',
          '`NoExecute` evicts running pods that lack a matching toleration.',
          'Pair tolerations with affinity to pin pods to a dedicated pool.',
        ],
      },
      {
        title: 'Priority and preemption',
        kicker: 'STEP 06 · PREEMPTION',
        body: [
          '`PriorityClass` objects give pods an integer priority. When a high-priority pod cannot be scheduled, the scheduler may **preempt** lower-priority pods on a node by marking them for deletion so the higher-priority pod fits. BestEffort and low-priority batch jobs are typical preemption victims.',
          'Preemption respects termination grace and PodDisruptionBudgets where possible, and it never evicts a pod with equal or higher priority. Reserve high priority for critical system and platform workloads, because a single misconfigured high-priority deployment can evict much of a node.',
        ],
        code: {
          lang: 'yaml',
          label: 'A priority class and pod reference',
          source: `apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: platform-critical
value: 1000000
globalDefault: false
description: "Platform controllers that must schedule first"
---
spec:
  priorityClassName: platform-critical`,
        },
        keyPoints: [
          'Higher priority pods can preempt lower priority pods when stuck Pending.',
          'Preemption never displaces equal or higher priority pods.',
          'Use high priority sparingly for platform-critical workloads.',
        ],
        note: 'Preemption is best-effort: the scheduler nominates victims whose removal lets the pending pod fit with minimal disruption, marks them for deletion, and binds the higher-priority pod once capacity is available.',
      },
    ],
    checkpoint: {
      question:
        'A node has 4 GiB of allocatable memory. Pod A requests 3 GiB and currently uses 2 GiB; Pod B requests 2 GiB. Will the scheduler place Pod B on the node?',
      options: [
        'Yes, because Pod A is only using 2 GiB, leaving 2 GiB free.',
        'No, because scheduling uses requests, so the node has only about 1 GiB of allocatable memory left.',
        'Yes, because BestEffort pods always fit regardless of requests.',
        'No, because limits are summed and Pod A blocks all memory.',
      ],
      answer: 1,
      explanation:
        'The scheduler subtracts the sum of existing pod requests from node allocatable memory, not current usage. With Pod A requesting 3 GiB of a 4 GiB node, only 1 GiB remains for scheduling, so Pod B\u2019s 2 GiB request does not fit.',
    },
    commands: [
      { label: 'Pod resource usage', command: 'kubectl top pods' },
      { label: 'Node usage', command: 'kubectl top nodes' },
      { label: 'Node details', command: 'kubectl describe node node-1' },
      { label: 'Cordon node', command: 'kubectl cordon node-1' },
      { label: 'Pod QoS class', command: "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.qosClass}'" },
      { label: 'Taint node', command: 'kubectl taint nodes node-1 dedicated=gpu:NoSchedule' },
    ],
  },
  {
    id: 'k8s-12-stateful',
    order: 12,
    level: 'operator',
    concept: 'Storage',
    title: 'StatefulSets and persistent storage',
    subtitle:
      'StatefulSets give pods stable identities and storage, while PVs, PVCs and StorageClasses manage the volumes.',
    minutes: 11,
    objectives: [
      'Explain StatefulSet identity, ordering and per-pod PVCs.',
      'Describe how PVCs bind to PVs and how StorageClasses provision volumes.',
      'Choose between StatefulSets, Deployments and DaemonSets for a workload.',
    ],
    diagram: 'stateful',
    scenes: [
      {
        title: 'Stable identity for stateful workloads',
        kicker: 'STEP 01 · IDENTITY',
        body: [
          'A **StatefulSet** gives each replica a stable ordinal name such as `web-0`, `web-1` and `web-2`, a stable DNS name when paired with a headless Service, and a stable PersistentVolumeClaim. When a pod is rescheduled, it keeps the same name, claim and role in the cluster, which lets databases and quorum systems bootstrap peers reliably.',
          'Deployment pods are interchangeable and get random suffixes; StatefulSet pods are not. That identity is why StatefulSets suit databases, message brokers and consensus systems, and why most stateless services should stay on Deployments.',
        ],
        keyPoints: [
          'Ordinal pod names and identities survive rescheduling.',
          'Each replica gets its own PVC from the volume claim template.',
          'Stateless interchangeable replicas belong on a Deployment.',
        ],
      },
      {
        title: 'Ordering, DNS and updates',
        kicker: 'STEP 02 · LIFECYCLE',
        body: [
          'By default `podManagementPolicy: OrderedReady` starts pods sequentially and waits for each to be ready before starting the next, and deletes them in reverse order on scale-down. `Parallel` relaxes startup ordering when the application handles peer discovery itself. A headless Service named in `serviceName` gives pods DNS entries like `web-0.web.default.svc.cluster.local`.',
          'Rolling updates replace pods from the highest ordinal down, guided by `updateStrategy.rollingUpdate.partition`, which keeps ordinals below the partition on the old revision. Partitions are useful for staged rollouts or canary testing the last ordinals first.',
        ],
        code: {
          lang: 'yaml',
          label: 'StatefulSet with a claim template',
          source: `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: web
spec:
  serviceName: web
  replicas: 3
  podManagementPolicy: OrderedReady
  updateStrategy:
    type: RollingUpdate
    rollingUpdate:
      partition: 0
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
          image: registry.example.com/web:1.4.2
          volumeMounts:
            - name: data
              mountPath: /var/lib/web
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: fast-ssd
        resources:
          requests:
            storage: 20Gi`,
        },
        keyPoints: [
          'OrderedReady starts and stops pods in ordinal order.',
          'A headless Service provides stable per-pod DNS names.',
          '`partition` enables staged rolling updates by ordinal.',
        ],
        note: 'Deleting a StatefulSet does not automatically delete its PVCs unless you configure persistent volume claim retention. Data safety is intentional here, but it means cleanup must be deliberate.',
      },
      {
        title: 'PVs, PVCs and StorageClasses',
        kicker: 'STEP 03 · STORAGE',
        body: [
          'A **PersistentVolume** is a cluster-scoped piece of storage. A **PersistentVolumeClaim** is a namespaced request for storage by size, access mode and optionally a StorageClass. The binding controller pairs a claim with a volume, and pods mount the claim as a volume. A **StorageClass** with a provisioner enables dynamic provisioning by a CSI driver.',
          'Access modes include `ReadWriteOnce`, `ReadOnlyMany`, `ReadWriteMany` and `ReadWriteOncePod`, though the underlying driver must support them. The reclaim policy controls what happens after a claim is deleted: `Delete` removes the backend volume, while `Retain` keeps it for manual recovery. `WaitForFirstConsumer` delays provisioning until a pod schedules, preserving topology affinity.',
        ],
        keyPoints: [
          'PVCs request storage; PVs supply it; StorageClasses provision it dynamically.',
          'The CSI driver must actually support the requested access mode.',
          '`WaitForFirstConsumer` keeps volumes in the pod\u2019s zone or node topology.',
        ],
        note: 'A PVC binds to a pre-existing PV or is provisioned dynamically by its StorageClass. Once bound, the claim\u2019s `volumeName` points at the PV, and the claim does not rebind to another volume while it exists.',
      },
      {
        title: 'Choosing the right workload controller',
        kicker: 'STEP 04 · CHOICE',
        body: [
          'Use a **Deployment** for stateless services and workers where any replica can serve any request. Use a **StatefulSet** when replicas need stable identity, ordered startup or dedicated storage. Use a **DaemonSet** for one pod per node such as CNI agents, log collectors and node exporters, and a **Job** or **CronJob** for run-to-completion work.',
          'StatefulSets do not make an application highly available by themselves. Quorum configuration, backups, upgrade logic and failover usually belong in an operator that understands the database, while the StatefulSet supplies the stable building blocks.',
        ],
        keyPoints: [
          'Deployments for stateless, StatefulSets for identity, DaemonSets for per-node agents.',
          'Jobs and CronJobs run to completion instead of staying running.',
          'Operators encode application-specific backup, failover and upgrade logic.',
        ],
      },
      {
        title: 'Debugging persistent storage',
        kicker: 'STEP 05 · TROUBLESHOOT',
        body: [
          'A PVC stuck in `Pending` usually has no matching PV, an unschedulable `WaitForFirstConsumer` pod, a missing StorageClass or a provisioner error; `kubectl describe pvc` shows the event. A pod stuck in `ContainerCreating` may be waiting for a volume to attach or mount, especially after rescheduling on a new node.',
          '`ReadWriteOnce` volumes attach to one node at a time, so two pods on different nodes cannot share them. `kubectl get pv,pvc` and the `VolumeAttachment` objects reveal attach conflicts. Data in a `Retain` volume survives claim deletion but must be cleaned up manually to avoid orphaned storage bills.',
        ],
        code: {
          lang: 'bash',
          label: 'Trace a storage problem',
          source: `kubectl get pvc,pv
kubectl describe pvc data-web-0
kubectl describe pod web-0 | grep -A10 Volumes
kubectl get storageclass
kubectl get volumeattachment`,
        },
        keyPoints: [
          'PVC events explain provisioning and scheduling stalls.',
          '`ReadWriteOnce` permits one node attachment at a time.',
          '`Retain` volumes need manual cleanup after claims are deleted.',
        ],
      },
    ],
    checkpoint: {
      question:
        'Which workload kind gives each replica a stable ordinal name, stable DNS and its own PersistentVolumeClaim?',
      options: [
        'A Deployment with a shared PersistentVolumeClaim.',
        'A DaemonSet with a hostPath volume.',
        'A StatefulSet with `volumeClaimTemplates` and a headless Service.',
        'A ReplicaSet with an `emptyDir` volume.',
      ],
      answer: 2,
      explanation:
        'StatefulSets assign stable ordinal pod names, keep stable identity across restarts, and create a dedicated PVC per replica from `volumeClaimTemplates`. Pairing them with a headless Service gives each pod a stable DNS record.',
    },
    commands: [
      { label: 'List storage', command: 'kubectl get storageclass,pvc,pv' },
      { label: 'Describe claim', command: 'kubectl describe pvc data-web-0' },
      { label: 'StatefulSet pods', command: 'kubectl get pods -l app=web -o wide' },
      { label: 'Rollout status', command: 'kubectl rollout status statefulset/web' },
      { label: 'Scale StatefulSet', command: 'kubectl scale statefulset/web --replicas=4' },
    ],
  },
];
