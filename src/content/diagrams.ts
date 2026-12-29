import type { DiagramEdge, DiagramNode, DiagramSpec, DiagramStep, NodeKind } from './types';

/**
 * Step-driven SVG diagrams, one per chapter. Each chapter section maps to a
 * step (by index), so the picture changes in sync with the transcript and the
 * code panel. Nodes are clickable for a closer explanation.
 */

const node = (
  id: string,
  label: string,
  x: number,
  y: number,
  kind: NodeKind,
  detail: string,
  sub?: string,
  w = 132,
  h = 48,
): DiagramNode => ({ id, label, sub, x, y, w, h, kind, detail });

const edge = (id: string, from: string, to: string, label?: string, dashed?: boolean): DiagramEdge => ({
  id,
  from,
  to,
  label,
  dashed,
});

const step = (active: string[], edges: string[], caption: string): DiagramStep => ({
  active,
  edges,
  caption,
});

export const DIAGRAMS: Record<string, DiagramSpec> = {
  // ── 01 · cluster anatomy & request flow ────────────────────────────────
  'k8s-01-cluster': {
    nodes: [
      node('user', 'kubectl', 14, 150, 'user', 'kubectl reads your manifest, discovers the resource mapping, and sends an HTTPS request to the API server.', 'your terminal', 110),
      node('scheduler', 'kube-scheduler', 184, 34, 'control', 'Watches for pods without spec.nodeName. Filters nodes by resources, taints, affinity and volumes, scores survivors, then writes the binding to the API server.', 'filter → score → bind', 152),
      node('api', 'kube-apiserver', 184, 150, 'control', 'The single front door. Authenticates, authorizes, runs mutating and validating admission, validates the schema, then persists to etcd. Only the API server talks to etcd.', 'authn · authz · admission', 152),
      node('cm', 'controller-manager', 184, 266, 'control', 'Runs reconciliation loops such as Deployment, ReplicaSet, EndpointSlice and Node controllers. Level-triggered: it re-reads state and acts toward the desired spec.', 'reconcile loops', 152),
      node('etcd', 'etcd', 544, 34, 'data', 'Distributed key-value store holding all cluster state, keyed under /registry. Writes commit after a Raft quorum; resourceVersion changes on every write.', 'Raft · source of truth', 150),
      node('kubelet', 'kubelet', 398, 150, 'node', 'Node agent that watches pods bound to its node. Mounts volumes, creates the pod sandbox via CNI, pulls images and starts containers via CRI, runs probes and reports status.', 'node agent', 140),
      node('workload', 'Pod containers', 544, 266, 'pod', 'The running containers. Status, conditions and container states flow back through kubelet to the API server so every controller can react.', 'CRI · CNI · probes', 150),
    ],
    edges: [
      edge('apply', 'user', 'api', 'apply'),
      edge('persist', 'api', 'etcd', 'write'),
      edge('watch', 'cm', 'api', 'watch'),
      edge('bind', 'scheduler', 'api', 'bind'),
      edge('schedule', 'api', 'kubelet', 'watch pods'),
      edge('run', 'kubelet', 'workload', 'start'),
      edge('status', 'workload', 'api', 'status', true),
    ],
    steps: [
      step(
        ['api', 'etcd', 'scheduler', 'cm', 'kubelet', 'workload'],
        [],
        'The control plane decides; worker nodes execute. Every component talks through the API server, never directly to each other.',
      ),
      step(
        ['user', 'api'],
        ['apply', 'watch'],
        'kubectl sends a request to the API server. Authentication answers who; authorization answers whether the verb is allowed; admission mutates and validates.',
      ),
      step(
        ['api', 'etcd'],
        ['persist', 'watch'],
        'The API server writes the object to etcd after admission and schema validation. A Raft quorum must accept the write before it commits.',
      ),
      step(
        ['cm', 'api', 'etcd'],
        ['watch', 'persist'],
        'Controllers watch the API server, compare desired spec with observed status, and create or update child objects such as ReplicaSets and Pods.',
      ),
      step(
        ['scheduler', 'api', 'kubelet'],
        ['bind', 'schedule'],
        'The scheduler picks a node for each unbound pod and records the choice in spec.nodeName. If no node qualifies, the pod stays Pending with a FailedScheduling event.',
      ),
      step(
        ['kubelet', 'workload', 'api'],
        ['schedule', 'run', 'status'],
        'The kubelet starts the pod through CNI and CRI, runs probes, and writes status back. That closes the loop for controllers and the scheduler.',
      ),
    ],
  },

  // ── 02 · API objects & reconciliation ──────────────────────────────────
  'k8s-02-objects': {
    nodes: [
      node('manifest', 'manifest.yaml', 14, 146, 'user', 'The desired state you write: apiVersion, kind, metadata and spec. Annotations and labels add non-identifying metadata.', 'desired state', 122),
      node('api', 'API server', 182, 146, 'control', 'Serves discovery and OpenAPI schemas, validates objects, defaults fields, and exposes watch streams that controllers subscribe to.', 'validate · watch', 142),
      node('controller', 'controller', 182, 34, 'control', 'A loop: read desired state, observe actual state, take the next action, repeat. Level-triggered and safe to restart at any time.', 'reconcile loop', 142),
      node('schema', 'OpenAPI schema', 182, 264, 'config', 'Defines each type’s fields, defaults and validation. CRDs register new schemas; discovery tells clients how to reach them.', 'types & discovery', 142),
      node('etcd', 'etcd', 400, 146, 'data', 'Stores every object. resourceVersion increments on each write and powers optimistic concurrency and reliable watches.', 'persist', 132),
      node('status', 'status', 568, 146, 'config', 'Written by controllers, never by you. Conditions, observedGeneration and counters tell you whether the controller has caught up with your spec.', 'observed state', 132),
    ],
    edges: [
      edge('submit', 'manifest', 'api', 'apply'),
      edge('validate', 'api', 'schema', 'validate'),
      edge('persist', 'api', 'etcd', 'persist'),
      edge('watch', 'controller', 'api', 'watch'),
      edge('write', 'controller', 'status', 'write status'),
    ],
    steps: [
      step(
        ['manifest', 'api', 'schema'],
        ['submit', 'validate'],
        'Every object shares an envelope: apiVersion and kind identify the type, metadata names it, spec is what you want and status is what the system observed.',
      ),
      step(
        ['api', 'schema', 'manifest'],
        ['submit', 'validate'],
        'The API server publishes discovery data and OpenAPI schemas. kubectl uses them to map kinds to endpoints and to validate fields before submitting.',
      ),
      step(
        ['controller', 'api', 'status'],
        ['watch', 'write'],
        'A controller watches objects, compares spec with observed state, takes an action, then writes status. Missed events do not matter because it re-reads current state.',
      ),
      step(
        ['api', 'etcd', 'controller', 'status'],
        ['persist', 'watch', 'write'],
        'metadata.generation increments when spec changes. status.observedGeneration and conditions let you judge whether the controller has processed the latest spec.',
      ),
      step(
        ['manifest', 'api', 'etcd'],
        ['submit', 'persist'],
        'Applying is idempotent: the desired object is the same every time. ownerReferences record ownership so garbage collection removes children with their parent.',
      ),
    ],
  },

  // ── 03 · pods ──────────────────────────────────────────────────────────
  'k8s-03-pods': {
    nodes: [
      node('pod', 'Pod', 250, 28, 'control', 'The atomic scheduling unit: one or more containers that share network, IPC and UTS namespaces and volumes, always scheduled together on one node.', 'shared sandbox', 220, 54),
      node('init', 'init containers', 24, 132, 'config', 'Run to completion one at a time before app containers start. Common for migrations, config rendering and waiting on dependencies.', 'run before apps', 142),
      node('pause', 'pause container', 232, 132, 'node', 'Holds the pod’s network namespace and pod IP alive. App containers join it, so they share localhost and ports.', 'holds namespaces', 132),
      node('app', 'app containers', 382, 132, 'pod', 'Your workload containers. They share the pod IP and can reach each other over localhost. Restart policy applies per pod.', 'workload', 132),
      node('shared', 'shared namespaces + volumes', 200, 236, 'config', 'Network, IPC and UTS namespaces plus any volumes declared at pod level. Files written to an emptyDir are visible to every container.', 'network · IPC · UTS', 260, 48),
      node('volume', 'volumes', 514, 132, 'data', 'emptyDir, configMap, secret, PVC and projected volumes mounted into containers. Volumes belong to the pod lifetime.', 'mounted storage', 142),
    ],
    edges: [
      edge('init-run', 'init', 'app', 'starts first'),
      edge('pause-net', 'pause', 'app', 'netns'),
      edge('mount', 'app', 'volume', 'mounts'),
      edge('shared', 'pod', 'shared', ''),
    ],
    steps: [
      step(
        ['pod', 'pause', 'app', 'shared'],
        ['pause-net'],
        'A pod is the atomic scheduling unit. Containers in one pod always land on the same node, share a network namespace and scale together.',
      ),
      step(
        ['pause', 'pod', 'app', 'shared'],
        ['pause-net'],
        'The pause container owns the pod sandbox and its IP. App containers join that namespace, which is why they talk over localhost and must not duplicate ports.',
      ),
      step(
        ['pod', 'app'],
        [],
        'Pods move through Pending, Running, Succeeded, Failed or Unknown. restartPolicy (Always by default, OnFailure or Never) controls what kubelet does when a container exits.',
      ),
      step(
        ['init', 'pause', 'app', 'shared'],
        ['init-run', 'pause-net'],
        'Init containers finish one by one before app containers start. Sidecars and init containers cover setup, config rendering and helper processes.',
      ),
      step(
        ['app', 'volume', 'shared'],
        ['mount'],
        'A pod manifest declares containers, initContainers, volumes, restartPolicy and labels. Inspect it with kubectl get pod -o yaml, describe and logs.',
      ),
    ],
  },

  // ── 04 · labels, selectors & namespaces ────────────────────────────────
  'k8s-04-labels': {
    nodes: [
      node('selector', 'selector app=web', 252, 24, 'control', 'Selectors match labels. Equality selectors use =, == and !=; set-based selectors use in, notin and existence. Services, ReplicaSets and NetworkPolicies all select by label.', 'equality · set-based', 216, 46),
      node('pod1', 'pod web-1', 44, 148, 'pod', 'labels: app=web, tier=frontend. Matches the selector app=web.', 'app=web · tier=frontend', 170),
      node('pod2', 'pod web-2', 274, 148, 'pod', 'labels: app=web, tier=frontend. Matches the selector app=web.', 'app=web · tier=frontend', 170),
      node('pod3', 'pod db-1', 508, 148, 'data', 'labels: app=db, tier=data. Not matched by app=web, so it stays out of the web Service’s endpoints.', 'app=db · tier=data', 170),
      node('ns', 'Namespace shop', 260, 256, 'config', 'Namespaces scope names, RBAC and quotas. They do not isolate network traffic or give you a separate cluster.', 'names · RBAC · quota', 200, 46),
    ],
    edges: [
      edge('match1', 'selector', 'pod1', 'matches'),
      edge('match2', 'selector', 'pod2', 'matches'),
      edge('ns-owns', 'selector', 'ns', ''),
    ],
    steps: [
      step(
        ['pod1', 'pod2', 'pod3'],
        [],
        'Labels are key/value pairs for identity and selection. Annotations carry non-identifying metadata for tools and humans.',
      ),
      step(
        ['selector', 'pod1', 'pod2'],
        ['match1', 'match2'],
        'A selector is a filter over labels. Equality selectors test single keys; set-based selectors match membership or existence.',
      ),
      step(
        ['selector', 'pod1', 'pod2', 'pod3'],
        ['match1', 'match2'],
        'Controllers and Services find their pods through selectors. The db pod is excluded from app=web, so it never receives web traffic.',
      ),
      step(
        ['ns', 'pod1', 'pod2', 'pod3'],
        ['ns-owns'],
        'Namespaces give you virtual clusters inside one physical cluster: unique names, RBAC boundaries, quotas and limit ranges.',
      ),
      step(
        ['ns', 'pod1', 'pod3'],
        ['ns-owns'],
        'Namespaces do not isolate the network by themselves. Pods in different namespaces can talk freely unless a NetworkPolicy says otherwise.',
      ),
    ],
  },

  // ── 05 · declarative kubectl workflow ──────────────────────────────────
  'k8s-05-workflow': {
    nodes: [
      node('write', 'write manifest', 14, 118, 'user', 'Author YAML in Git. Keep one resource per file or use Kustomize/Helm to compose and parameterize manifests.', 'author', 114, 50),
      node('validate', 'dry-run', 150, 118, 'config', 'kubectl apply --dry-run=server sends the object through admission and validation without persisting it.', 'validate · diff', 114, 50),
      node('apply', 'kubectl apply', 286, 118, 'control', 'Client-side apply patches using last-applied-configuration. Server-side apply tracks field ownership on the API server and surfaces conflicts.', 'patch · prune', 114, 50),
      node('api', 'API server', 422, 118, 'control', 'Validates, applies defaults, runs admission and persists. Field managers record who owns each field.', 'persist', 114, 50),
      node('live', 'live state', 558, 118, 'pod', 'The running objects. kubectl diff compares your manifest with this state before you apply.', 'observed', 114, 50),
      node('git', 'Git · Helm · Kustomize', 286, 244, 'data', 'Version control is your history and rollback path. Helm packages templates and revisions; Kustomize overlays environment-specific patches.', 'source of truth', 190, 48),
    ],
    edges: [
      edge('author', 'write', 'validate', 'dry-run'),
      edge('diff', 'validate', 'apply', 'diff'),
      edge('send', 'apply', 'api', 'apply'),
      edge('persist', 'api', 'live', 'reconcile'),
      edge('source', 'git', 'apply', 'render'),
    ],
    steps: [
      step(
        ['write', 'apply', 'api', 'live'],
        ['send', 'persist'],
        'Imperative commands tell the cluster what to do once; declarative manifests state what you want and leave convergence to controllers.',
      ),
      step(
        ['write', 'validate'],
        ['author'],
        'Before applying: validate schema with --dry-run=server, preview changes with kubectl diff, and keep manifests in version control.',
      ),
      step(
        ['validate', 'apply', 'api'],
        ['diff', 'send'],
        'Server-side apply moves field ownership to the API server, drops the last-applied annotation and reports conflicts when another manager owns a field.',
      ),
      step(
        ['api', 'live', 'apply'],
        ['persist'],
        'Watch convergence with kubectl get -w, rollout status and events. Declarative objects converge asynchronously, not in one request.',
      ),
      step(
        ['git', 'apply', 'api'],
        ['source', 'send'],
        'Version, diff and roll back through Git and Helm history. kubectl rollout undo is an escape hatch; the manifest remains the source of truth.',
      ),
    ],
  },

  // ── 06 · deployments & rollouts ────────────────────────────────────────
  'k8s-06-deployments': {
    nodes: [
      node('deploy', 'Deployment web', 252, 20, 'control', 'Owns ReplicaSets and records revisions. Changing the pod template creates a new ReplicaSet; the rollout strategy controls how replicas move across.', 'desired replicas · strategy', 216, 46),
      node('rs1', 'ReplicaSet v1', 58, 122, 'node', 'The old ReplicaSet, scaled down gradually while v2 pods become ready.', 'old revision', 166, 46),
      node('rs2', 'ReplicaSet v2', 470, 122, 'pod', 'The new ReplicaSet, scaled up within replicas + maxSurge while keeping at least replicas - maxUnavailable available.', 'new revision', 166, 46),
      node('podA', 'pod v1', 34, 244, 'pod', 'An old pod still serving traffic until a replacement is Ready.', '', 104, 42),
      node('podB', 'pod v1', 150, 244, 'pod', 'An old pod still serving traffic until a replacement is Ready.', '', 104, 42),
      node('podC', 'pod v2', 440, 244, 'pod', 'A new pod that must pass readiness before the rollout can continue.', '', 104, 42),
      node('podD', 'pod v2', 560, 244, 'pod', 'A new pod that must pass readiness before the rollout can continue.', '', 104, 42),
    ],
    edges: [
      edge('own1', 'deploy', 'rs1', 'owns'),
      edge('own2', 'deploy', 'rs2', 'owns'),
      edge('rs1a', 'rs1', 'podA', ''),
      edge('rs1b', 'rs1', 'podB', ''),
      edge('rs2a', 'rs2', 'podC', ''),
      edge('rs2b', 'rs2', 'podD', ''),
    ],
    steps: [
      step(
        ['deploy', 'rs1', 'rs2'],
        ['own1', 'own2'],
        'A Deployment owns ReplicaSets. Each template change produces a new ReplicaSet with a hash suffix, while the Deployment keeps the revision history.',
      ),
      step(
        ['deploy', 'rs2', 'podC', 'podD', 'rs1'],
        ['own1', 'own2', 'rs2a', 'rs2b'],
        'RollingUpdate trades surge and availability (maxSurge, maxUnavailable) to replace pods gradually; Recreate stops everything first and is disruptive.',
      ),
      step(
        ['rs1', 'rs2', 'podC', 'podD'],
        ['rs2a', 'rs2b'],
        'Readiness gates the rollout. A new pod that never becomes Ready stalls progress after the progressDeadline, and ReplicaSet status explains why.',
      ),
      step(
        ['deploy', 'rs1', 'rs2'],
        ['own1', 'own2'],
        'revisionHistoryLimit keeps old ReplicaSets for rollback. kubectl rollout undo switches the template back, and progressDeadlineSeconds flags stalled rollouts.',
      ),
      step(
        ['deploy', 'rs2', 'podC'],
        ['own2', 'rs2a'],
        'A stuck rollout usually means image pull, crash loop, failed readiness or insufficient capacity. Inspect rollout status, ReplicaSets, pod events and probe failures.',
      ),
    ],
  },

  // ── 07 · services & endpoints ──────────────────────────────────────────
  'k8s-07-services': {
    nodes: [
      node('client', 'client', 8, 150, 'user', 'Any pod, node process or ingress controller calling the Service’s stable DNS name or ClusterIP.', 'caller', 98),
      node('svc', 'Service web', 156, 150, 'service', 'A stable virtual IP and DNS name backed by a selector. ClusterIP, NodePort, LoadBalancer or ExternalName; headless Services publish pod IPs directly.', 'ClusterIP 10.96.0.10', 158),
      node('ep', 'EndpointSlice', 360, 66, 'config', 'Ready pod IPs and ports published by the EndpointSlice controller. Pods failing readiness are excluded from serving endpoints.', 'ready pod IPs', 144),
      node('pod1', 'pod 10.244.1.10', 550, 30, 'pod', 'A Ready pod matching the Service selector.', 'ready', 150, 42),
      node('pod2', 'pod 10.244.1.11', 550, 96, 'pod', 'A Ready pod matching the Service selector.', 'ready', 150, 42),
      node('pod3', 'pod 10.244.1.12', 550, 162, 'pod', 'A pod that matches the selector but is not Ready, so it is removed from serving endpoints.', 'not ready · excluded', 150, 42),
      node('kp', 'kube-proxy / eBPF', 156, 262, 'node', 'Programs iptables, IPVS or eBPF rules on every node so packets to the ClusterIP are DNATed to a ready pod. eBPF CNIs can replace kube-proxy.', 'dataplane', 158, 46),
    ],
    edges: [
      edge('call', 'client', 'svc', 'ClusterIP'),
      edge('select', 'svc', 'ep', 'selector'),
      edge('serve1', 'ep', 'pod1', 'ready'),
      edge('serve2', 'ep', 'pod2', 'ready'),
      edge('excluded', 'ep', 'pod3', 'excluded', true),
      edge('program', 'kp', 'svc', 'DNAT rules'),
    ],
    steps: [
      step(
        ['client', 'svc', 'pod1', 'pod2'],
        ['call', 'select', 'serve1', 'serve2'],
        'Pods are ephemeral, so clients talk to a Service’s stable ClusterIP and DNS name instead of pod IPs.',
      ),
      step(
        ['svc', 'ep', 'pod1', 'pod2', 'pod3'],
        ['select', 'serve1', 'serve2', 'excluded'],
        'The Service selector feeds the EndpointSlice controller. Only Ready pods become serving endpoints; failing readiness removes traffic without restarting the pod.',
      ),
      step(
        ['client', 'svc', 'kp', 'pod1'],
        ['call', 'program', 'serve1'],
        'kube-proxy or an eBPF dataplane programs each node so traffic to the ClusterIP is load-balanced and DNATed to a ready backend pod.',
      ),
      step(
        ['svc', 'pod1', 'pod2', 'pod3'],
        ['serve1', 'serve2', 'excluded'],
        'ClusterIP is internal only. NodePort opens a port on every node; LoadBalancer provisions an external load balancer; headless Services return pod IPs directly.',
      ),
      step(
        ['client', 'svc', 'ep', 'pod3'],
        ['call', 'select', 'excluded'],
        'Debug end to end: check selector and pod labels, inspect EndpointSlices for ready addresses, test DNS and port names, and remember NetworkPolicies can still block traffic.',
      ),
    ],
  },

  // ── 08 · ingress & gateway ─────────────────────────────────────────────
  'k8s-08-ingress': {
    nodes: [
      node('client', 'client', 8, 146, 'user', 'An external user or service sending HTTPS requests to a hostname like shop.example.', 'HTTPS', 98),
      node('dns', 'DNS record', 150, 26, 'config', 'Resolves shop.example to the ingress controller’s load balancer or node address.', 'shop.example', 168, 44),
      node('ingress', 'Ingress controller', 150, 146, 'control', 'An L7 proxy (NGINX, Envoy, Traefik…) that watches Ingress or Gateway resources, loads routing rules, terminates TLS and forwards to Services.', 'L7 proxy · watches rules', 168),
      node('cert', 'TLS Secret', 150, 266, 'data', 'Holds the certificate and key referenced by the Ingress TLS block. The controller terminates TLS at the edge.', 'cert + key', 168, 44),
      node('svcA', 'Service web', 382, 74, 'service', 'ClusterIP Service receiving traffic for path / on shop.example.', 'path /', 140),
      node('svcB', 'Service api', 382, 218, 'service', 'ClusterIP Service receiving traffic for path /api.', 'path /api', 140),
      node('podA', 'pods web', 564, 74, 'pod', 'Ready web pods behind Service web.', 'endpoints', 136),
      node('podB', 'pods api', 564, 218, 'pod', 'Ready API pods behind Service api.', 'endpoints', 136),
    ],
    edges: [
      edge('dns-lookup', 'dns', 'ingress', 'resolves'),
      edge('https', 'client', 'ingress', 'HTTPS'),
      edge('tls', 'cert', 'ingress', 'TLS'),
      edge('route-root', 'ingress', 'svcA', '/'),
      edge('route-api', 'ingress', 'svcB', '/api'),
      edge('to-pods-a', 'svcA', 'podA', ''),
      edge('to-pods-b', 'svcB', 'podB', ''),
    ],
    steps: [
      step(
        ['client', 'ingress', 'svcA', 'podA'],
        ['https', 'route-root', 'to-pods-a'],
        'Services route at L4 by IP and port. Ingress adds L7 routing on hostname, path and headers, with TLS termination at one shared edge.',
      ),
      step(
        ['ingress', 'svcA', 'svcB'],
        ['route-root', 'route-api'],
        'An Ingress is just rules: hostnames, paths, backend Services and TLS secrets. It does nothing until an ingress controller implements it.',
      ),
      step(
        ['ingress', 'svcA', 'svcB', 'podA', 'podB'],
        ['route-root', 'route-api', 'to-pods-a', 'to-pods-b'],
        'The controller watches Ingress resources, reloads its proxy configuration, and forwards matching requests to the named Services’ ready endpoints.',
      ),
      step(
        ['client', 'ingress', 'cert'],
        ['https', 'tls'],
        'TLS terminates at the edge using the referenced Secret. Traffic from controller to Service is plain HTTP unless you add backend TLS or re-encryption.',
      ),
      step(
        ['dns', 'ingress', 'svcA', 'svcB'],
        ['dns-lookup', 'route-root', 'route-api'],
        'Gateway API splits the same job into GatewayClass, Gateway, HTTPRoute and backend refs, with cleaner ownership for platform and app teams.',
      ),
    ],
  },

  // ── 09 · configmaps, secrets & volumes ─────────────────────────────────
  'k8s-09-config': {
    nodes: [
      node('cm', 'ConfigMap', 26, 54, 'config', 'Non-confidential configuration as key/value data or files. Consumed as env vars, envFrom, CLI args or mounted volume files.', 'non-secret config', 150),
      node('secret', 'Secret', 26, 152, 'data', 'Confidential data, base64-encoded in the API — not encrypted by default. Use encryption at rest, RBAC and external secret stores.', 'base64, not encryption', 150),
      node('app', 'Pod (env)', 314, 54, 'pod', 'Env vars are resolved when the container starts. Changing the ConfigMap or Secret does not update a running container.', 'frozen at start', 136),
      node('mount', 'mounted volume', 314, 152, 'pod', 'Volume-mounted ConfigMaps and Secrets update eventually (kubelet sync). subPath mounts do not receive updates, and defaultMode controls permissions.', 'updates via kubelet', 156),
      node('kubelet', 'kubelet', 314, 258, 'node', 'Projects ConfigMap and Secret volumes into the pod and refreshes them on its sync loop.', 'projects files', 136),
      node('external', 'external store', 544, 152, 'edge', 'Secrets Store CSI, External Secrets Operator or Vault inject secrets without parking long-lived values in etcd.', 'Vault · CSI · ESO', 156),
    ],
    edges: [
      edge('cm-env', 'cm', 'app', 'env'),
      edge('secret-env', 'secret', 'app', 'env'),
      edge('cm-vol', 'cm', 'mount', 'files'),
      edge('secret-vol', 'secret', 'mount', 'files'),
      edge('project', 'kubelet', 'mount', 'sync'),
      edge('ext', 'external', 'mount', 'CSI'),
    ],
    steps: [
      step(
        ['cm', 'secret', 'app'],
        ['cm-env', 'secret-env'],
        'ConfigMaps hold non-secret settings and Secrets hold confidential values. Secret values are only base64-encoded in the API, so enable encryption at rest.',
      ),
      step(
        ['cm', 'secret', 'app', 'mount'],
        ['cm-env', 'secret-env', 'cm-vol', 'secret-vol'],
        'Env vars are frozen when the container starts. Volume-mounted config and secret files are refreshed by kubelet, so apps can watch for file changes.',
      ),
      step(
        ['secret', 'external', 'mount'],
        ['ext', 'secret-vol'],
        'Protect Secrets with narrow RBAC, encryption at rest and audit logging. External stores inject secrets through CSI or an operator instead of storing them in etcd.',
      ),
      step(
        ['cm', 'secret', 'mount', 'kubelet'],
        ['cm-vol', 'secret-vol', 'project'],
        'Projected volumes combine sources; defaultMode sets file permissions; subPath mounts do not update. Immutable ConfigMaps and Secrets protect critical config.',
      ),
      step(
        ['cm', 'app', 'mount'],
        ['cm-vol'],
        'To roll config safely: create a new ConfigMap, reference it by a versioned name, then roll the pods. Reloader-style controllers automate checksum restarts.',
      ),
    ],
  },

  // ── 10 · probes ────────────────────────────────────────────────────────
  'k8s-10-probes': {
    nodes: [
      node('pod', 'Pod', 266, 24, 'control', 'Holds containers whose health is checked by kubelet probes. Probe results drive restarts, endpoint membership and startup gating.', 'containers + status', 188, 46),
      node('liveness', 'liveness', 28, 130, 'config', 'Failure restarts the container according to restartPolicy. Use it for deadlocks or unrecoverable states, never for slow startup.', 'restart', 148),
      node('readiness', 'readiness', 240, 130, 'service', 'Failure removes the pod from Service endpoints without restarting it. Recovery adds it back once the probe passes again.', 'endpoint gate', 164),
      node('startup', 'startup', 478, 130, 'config', 'While a startup probe is running, liveness and readiness are disabled. It gives slow-booting apps time before health checks apply.', 'slow boot gate', 148),
      node('kubelet', 'kubelet', 28, 256, 'node', 'Executes probes over HTTP, TCP or exec inside the container on the configured period, timeout and failure thresholds.', 'runs probes', 148),
      node('svc', 'Service endpoints', 300, 256, 'service', 'Only pods passing readiness remain in EndpointSlices and receive traffic.', 'ready pods only', 190, 44),
    ],
    edges: [
      edge('run-live', 'kubelet', 'liveness', 'exec/http'),
      edge('run-ready', 'kubelet', 'readiness', 'http/tcp'),
      edge('run-start', 'kubelet', 'startup', ''),
      edge('restart', 'liveness', 'pod', 'restart'),
      edge('gate', 'readiness', 'svc', 'gate traffic'),
    ],
    steps: [
      step(
        ['pod', 'liveness', 'readiness', 'startup'],
        [],
        'Three probes, two different effects: liveness restarts a wedged container, readiness controls traffic, and startup protects a slow-booting app.',
      ),
      step(
        ['kubelet', 'liveness', 'readiness', 'startup'],
        ['run-live', 'run-ready', 'run-start'],
        'kubelet runs probes via HTTP GET, TCP connect or exec. Tune initialDelaySeconds, periodSeconds, timeoutSeconds, successThreshold and failureThreshold.',
      ),
      step(
        ['kubelet', 'liveness', 'pod'],
        ['run-live', 'restart'],
        'Consecutive liveness failures trigger a container restart, incrementing restartCount. Inspect kubectl describe pod and previous logs to find why.',
      ),
      step(
        ['readiness', 'svc', 'pod'],
        ['run-ready', 'gate'],
        'Readiness failure removes the pod from Service endpoints without restarting it. That is how rolling updates drain and re-add pods safely.',
      ),
      step(
        ['pod', 'readiness', 'svc'],
        ['gate'],
        'On termination, the pod is removed from endpoints and kubelet runs preStop, sends SIGTERM, waits terminationGracePeriodSeconds and then sends SIGKILL.',
      ),
    ],
  },

  // ── 11 · resources, QoS & scheduling ───────────────────────────────────
  'k8s-11-scheduling': {
    nodes: [
      node('req', 'requests / limits', 14, 42, 'config', 'requests are reserved at scheduling time; limits are enforced at runtime by the container runtime and cgroup. CPU oversubscription throttles; memory overuse gets OOMKilled.', 'reserve vs enforce', 150),
      node('qos', 'QoS class', 14, 250, 'config', 'Guaranteed sets requests equal to limits for all resources. BestEffort sets none. Burstable is everything in between and is evicted before Guaranteed.', 'Guaranteed · Burstable · BestEffort', 150, 54),
      node('pod', 'pending Pod', 14, 146, 'pod', 'A pod with no spec.nodeName yet. It waits in the scheduler queue until a feasible node is found.', 'unbound', 150, 48),
      node('sched', 'kube-scheduler', 206, 146, 'control', 'Watches unbound pods. Filtering removes infeasible nodes, scoring ranks the rest, then binding writes spec.nodeName. No feasible node means Pending + FailedScheduling.', 'filter → score → bind', 156),
      node('n1', 'node-1', 432, 34, 'node', 'A worker node with allocatable CPU/memory, labels and taints. Requests of already-placed pods reduce available capacity.', 'zone-a · taint gpu', 160, 52),
      node('n2', 'node-2', 432, 146, 'node', 'A worker node with allocatable CPU/memory, labels and taints.', 'zone-b', 160, 52),
      node('n3', 'node-3', 432, 258, 'node', 'A worker node with allocatable CPU/memory, labels and taints.', 'zone-c · cordoned', 160, 52),
    ],
    edges: [
      edge('watch', 'pod', 'sched', 'unbound'),
      edge('try1', 'sched', 'n1', 'filter/score'),
      edge('try2', 'sched', 'n2', ''),
      edge('try3', 'sched', 'n3', ''),
    ],
    steps: [
      step(
        ['pod', 'req', 'sched'],
        ['watch'],
        'Requests drive scheduling; limits cap runtime usage. CPU over the limit is throttled; memory over the limit kills the container with OOMKilled.',
      ),
      step(
        ['pod', 'qos', 'n1'],
        ['watch', 'try1'],
        'Requests and limits determine QoS: Guaranteed, Burstable or BestEffort. Under node pressure, BestEffort and Burstable pods are evicted before Guaranteed ones.',
      ),
      step(
        ['pod', 'sched', 'n1', 'n2', 'n3'],
        ['watch', 'try1', 'try2', 'try3'],
        'Each scheduling cycle filters infeasible nodes (resources, taints, affinity, volumes), scores the survivors, then binds the best node by writing spec.nodeName.',
      ),
      step(
        ['sched', 'n1', 'n2', 'n3'],
        ['try1', 'try2', 'try3'],
        'Affinity and anti-affinity match node or pod labels; topologySpreadConstraints balance replicas across zones. Required rules filter; preferred rules only score.',
      ),
      step(
        ['sched', 'n1', 'n3'],
        ['try1', 'try3'],
        'Taints repel pods unless the pod tolerates them. Cordon adds unschedulable, and drain evicts pods after marking the node unschedulable.',
      ),
      step(
        ['pod', 'sched', 'n1'],
        ['watch', 'try1'],
        'Priority classes order the queue. Preemption can evict lower-priority pods to make room for a higher-priority pending pod.',
      ),
    ],
  },

  // ── 12 · statefulsets & storage ────────────────────────────────────────
  'k8s-12-stateful': {
    nodes: [
      node('sts', 'StatefulSet db', 252, 18, 'control', 'Stable ordinal identities (db-0, db-1, …), stable DNS names and per-replica PVCs. Pods are created and deleted in order by default.', 'ordinals · ordered updates', 216, 44),
      node('p0', 'db-0', 44, 124, 'pod', 'Gets a stable name, a stable DNS record and its own PersistentVolumeClaim data-db-0.', '', 112, 42),
      node('p1', 'db-1', 256, 124, 'pod', 'Gets a stable name, a stable DNS record and its own PersistentVolumeClaim data-db-1.', '', 112, 42),
      node('p2', 'db-2', 468, 124, 'pod', 'Gets a stable name, a stable DNS record and its own PersistentVolumeClaim data-db-2.', '', 112, 42),
      node('dns', 'headless Service', 588, 30, 'service', 'A headless Service (clusterIP: None) gives each pod a stable DNS name: db-0.db.default.svc.cluster.local.', 'stable DNS', 124, 50),
      node('pvc0', 'PVC data-db-0', 28, 244, 'config', 'Dynamically provisioned from the StorageClass, or bound to a matching pre-created PV.', '1:1 with pod', 144, 42),
      node('pvc1', 'PVC data-db-1', 240, 244, 'config', 'Dynamically provisioned from the StorageClass, or bound to a matching pre-created PV.', '1:1 with pod', 144, 42),
      node('pvc2', 'PVC data-db-2', 452, 244, 'config', 'A Pending PVC usually means no PV matched, the StorageClass is missing, or volumeBindingMode is WaitForFirstConsumer.', '1:1 with pod', 144, 42),
      node('sc', 'StorageClass', 608, 244, 'data', 'Defines the provisioner, parameters, reclaim policy and volume binding mode (Immediate or WaitForFirstConsumer).', 'dynamic provisioning', 108, 54),
    ],
    edges: [
      edge('ord0', 'sts', 'p0', '0'),
      edge('ord1', 'sts', 'p1', '1'),
      edge('ord2', 'sts', 'p2', '2'),
      edge('claim0', 'p0', 'pvc0', ''),
      edge('claim1', 'p1', 'pvc1', ''),
      edge('claim2', 'p2', 'pvc2', ''),
      edge('provision', 'pvc2', 'sc', 'provision'),
      edge('stable-dns', 'dns', 'p1', 'DNS'),
    ],
    steps: [
      step(
        ['sts', 'p0', 'p1', 'p2', 'dns'],
        ['ord0', 'ord1', 'ord2', 'stable-dns'],
        'StatefulSets give each replica a stable ordinal name, stable DNS through a headless Service, and its own PVC that survives rescheduling.',
      ),
      step(
        ['sts', 'p0', 'p1', 'p2'],
        ['ord0', 'ord1', 'ord2'],
        'By default pods are created in order and deleted in reverse; a rolling update replaces them one at a time. partition lets you stage canary updates.',
      ),
      step(
        ['p1', 'pvc1', 'pvc2', 'sc'],
        ['claim1', 'claim2', 'provision'],
        'A PVC requests storage; a PV supplies it. StorageClasses provision PVs dynamically; reclaim policy (Delete or Retain) decides what happens to the volume after the claim is released.',
      ),
      step(
        ['sts', 'p0', 'dns'],
        ['ord0', 'stable-dns'],
        'Use StatefulSet for stable identity and per-replica storage, Deployment for interchangeable stateless replicas, DaemonSet for one pod per node, and Job/CronJob for run-to-completion work.',
      ),
      step(
        ['pvc0', 'pvc1', 'p0', 'p1'],
        ['claim0', 'claim1'],
        'Debug storage by reading PVC events (Pending, WaitForFirstConsumer), checking the StorageClass and CSI driver, and confirming the pod’s volume mount and access mode.',
      ),
    ],
  },

  // ── 13 · pod networking, policy & DNS ──────────────────────────────────
  'k8s-13-network': {
    nodes: [
      node('fe', 'frontend pod', 20, 34, 'pod', 'frontend: app=web at 10.244.1.10. Sends requests to api and resolves names via CoreDNS.', '10.244.1.10', 128),
      node('be', 'api pod', 20, 146, 'pod', 'api: app=api at 10.244.1.11. Listens on 8080 and calls db on 5432.', '10.244.1.11', 128),
      node('db', 'db pod', 20, 258, 'data', 'db: app=db at 10.244.1.12, port 5432. NetworkPolicy now isolates it to api traffic only.', '10.244.1.12', 128),
      node('dns', 'CoreDNS', 220, 34, 'config', 'Cluster DNS serves Service names like api.default.svc.cluster.local and pod names for headless Services.', 'ClusterIP service', 152),
      node('cni', 'CNI plugin', 220, 146, 'control', 'Calico, Cilium, Flannel or cloud CNI assigns pod IPs and programs routes, overlays or eBPF. NetworkPolicy is only enforced if the CNI supports it.', 'routes · overlay · eBPF', 152),
      node('svc', 'Service api', 426, 146, 'service', 'Virtual IP 10.96.0.20. kube-proxy or eBPF DNATs it to a ready api pod and tracks connections with conntrack.', '10.96.0.20', 140),
      node('np', 'NetworkPolicy', 426, 34, 'edge', 'Additive allow rules selected by pod labels. Once a pod is selected for a direction, only matching peers and ports are allowed in that direction.', 'default allow → isolation', 164),
      node('ext', 'external · egress', 596, 258, 'edge', 'Traffic leaving the cluster. Egress policies and gateways control outbound access; DNS egress must be allowed on port 53.', 'outside world', 110),
    ],
    edges: [
      edge('fe-be', 'fe', 'be', '8080'),
      edge('be-db', 'be', 'db', '5432'),
      edge('fe-dns', 'fe', 'dns', 'DNS'),
      edge('cni-route', 'fe', 'cni', 'route'),
      edge('svc-route', 'fe', 'svc', 'ClusterIP'),
      edge('svc-be', 'svc', 'be', 'DNAT'),
      edge('be-ext', 'be', 'ext', 'egress'),
      edge('np-select', 'np', 'be', 'selects'),
    ],
    steps: [
      step(
        ['fe', 'be', 'db', 'cni'],
        ['fe-be', 'be-db', 'cni-route'],
        'The pod network model is flat: every pod gets its own IP and can reach every pod IP without NAT, whether they share a node or not.',
      ),
      step(
        ['fe', 'be', 'cni', 'dns'],
        ['fe-be', 'cni-route'],
        'Same-node traffic goes through veth pairs and a bridge or eBPF; cross-node traffic is routed by the CNI or encapsulated in an overlay. Service traffic adds DNAT on top.',
      ),
      step(
        ['fe', 'dns', 'svc', 'be'],
        ['fe-dns', 'fe-be'],
        'CoreDNS resolves Service names to ClusterIPs and pod names for headless Services. Search domains let pods use short names like api or api.default.',
      ),
      step(
        ['fe', 'svc', 'be'],
        ['svc-route', 'svc-be'],
        'Packets to a ClusterIP hit local node rules (iptables, IPVS or eBPF), get DNATed to a chosen ready pod, and replies are un-NATed using conntrack.',
      ),
      step(
        ['fe', 'be', 'db', 'np', 'cni'],
        ['fe-be', 'be-db', 'np-select'],
        'By default all traffic is allowed. A NetworkPolicy selects pods and becomes additive allow rules in a direction; selecting a pod for ingress isolates it from everything except matching peers and ports.',
      ),
      step(
        ['be', 'ext', 'dns', 'np'],
        ['be-ext', 'fe-dns'],
        'Egress policies restrict outbound traffic and outbound DNS. Remember to allow UDP/TCP 53 to CoreDNS and required ports to external endpoints or gateways.',
      ),
    ],
  },

  // ── 14 · RBAC, service accounts & admission ────────────────────────────
  'k8s-14-rbac': {
    nodes: [
      node('user', 'human / kubectl', 12, 44, 'user', 'A user authenticated by client cert, OIDC token or cloud identity, mapped to groups. Human users are not Kubernetes objects.', 'credentials', 144),
      node('sa', 'ServiceAccount', 12, 232, 'config', 'A namespaced identity for pods. Token volumes are projected and time-bound; automountServiceAccountToken: false avoids mounting one when unused.', 'pod identity', 144),
      node('api', 'API server', 226, 140, 'control', 'Runs authentication → authorization (RBAC) → admission on every request. No allow rule means deny for RBAC.', 'authn → authz → admission', 164),
      node('role', 'Role / ClusterRole', 446, 44, 'config', 'Sets of rules: apiGroups, resources, verbs and optional resourceNames. Roles are namespaced; ClusterRoles cover cluster-scoped resources or are bound per namespace.', 'rules', 176, 54),
      node('binding', 'RoleBinding', 446, 144, 'config', 'Binds a Role or ClusterRole to users, groups or ServiceAccounts. A ClusterRoleBinding grants cluster-wide access.', 'binds subject → role', 176, 50),
      node('admission', 'Admission / PSA', 446, 256, 'edge', 'Mutating and validating webhooks plus built-in controllers. Pod Security Admission enforces privileged, baseline or restricted per namespace label.', 'mutate + validate', 176, 50),
    ],
    edges: [
      edge('auth', 'user', 'api', 'credentials'),
      edge('sa-auth', 'sa', 'api', 'projected token'),
      edge('eval', 'api', 'binding', 'RBAC eval'),
      edge('grants', 'binding', 'role', 'grants'),
      edge('admit', 'admission', 'api', 'admit'),
      edge('enforce', 'admission', 'sa', 'PSA'),
    ],
    steps: [
      step(
        ['user', 'sa', 'api', 'role', 'admission'],
        ['auth', 'eval', 'admit'],
        'Every request passes three gates: authentication establishes who, authorization checks whether the verb on the resource is allowed, and admission can mutate or reject the object.',
      ),
      step(
        ['user', 'api', 'role', 'binding', 'sa'],
        ['auth', 'eval', 'grants'],
        'RBAC is additive and deny-by-default. Roles list rules; RoleBindings or ClusterRoleBindings attach them to users, groups or ServiceAccounts in a namespace or cluster-wide.',
      ),
      step(
        ['sa', 'api', 'binding'],
        ['sa-auth', 'eval'],
        'Pods authenticate as a ServiceAccount using projected, audience-scoped tokens. Grant only the verbs and resources each workload needs, and disable automount when no API access is required.',
      ),
      step(
        ['api', 'admission'],
        ['admit'],
        'Admission controllers run after RBAC: built-ins enforce quotas, limits and Pod Security, while webhooks enforce custom policy. Mutating webhooks run before validating ones.',
      ),
      step(
        ['admission', 'sa'],
        ['enforce'],
        'Pod Security Admission labels namespaces with privileged, baseline or restricted in enforce, audit and warn modes. Start with warn, fix workloads, then enforce least privilege.',
      ),
    ],
  },

  // ── 15 · observability & debugging ─────────────────────────────────────
  'k8s-15-observability': {
    nodes: [
      node('app', 'workload pods', 14, 146, 'pod', 'Applications emit metrics, logs and traces; the cluster emits events and object state.', 'signals source', 124),
      node('metrics', 'metrics', 196, 34, 'config', 'Counters, gauges and histograms scraped from nodes, kubelets, kube-state-metrics and apps. Watch latency, errors, saturation and restarts.', 'RED / USE', 140, 44),
      node('logs', 'logs', 196, 134, 'config', 'Container stdout/stderr. Collect centrally with Fluent Bit, Promtail or an agent; kubectl logs shows one pod at a time and rotates.', 'stdout / stderr', 140, 44),
      node('traces', 'traces', 196, 234, 'config', 'Distributed spans that follow one request across Services and pods, usually via OpenTelemetry instrumentation.', 'spans · OpenTelemetry', 140, 44),
      node('events', 'events', 362, 234, 'config', 'Scheduling, pulling, probing and eviction events recorded by the API server. They expire after about an hour by default.', 'cluster events', 140, 44),
      node('collector', 'collector', 388, 130, 'node', 'Agents such as OpenTelemetry Collector or Prometheus scrape, enrich and forward signals.', 'agents · scrape', 140, 48),
      node('backend', 'storage / query', 562, 130, 'data', 'Prometheus or Mimir, Loki or Elasticsearch, Tempo or Jaeger: durable stores you query from dashboards.', 'TSDB · logs · traces', 142, 48),
      node('alert', 'dashboards & alerts', 388, 30, 'control', 'SLO dashboards and alert rules that page on symptoms, not every cause.', 'SLOs · alerts', 152, 46),
    ],
    edges: [
      edge('m', 'app', 'metrics', 'metrics'),
      edge('l', 'app', 'logs', 'logs'),
      edge('t', 'app', 'traces', 'traces'),
      edge('e', 'app', 'events', 'events'),
      edge('mc', 'metrics', 'collector', ''),
      edge('lc', 'logs', 'collector', ''),
      edge('tc', 'traces', 'collector', ''),
      edge('ce', 'collector', 'backend', ''),
      edge('ca', 'collector', 'alert', 'rules'),
    ],
    steps: [
      step(
        ['app', 'metrics', 'logs', 'traces', 'events'],
        ['m', 'l', 't', 'e'],
        'The four signals: metrics for trends and alerts, logs for detail, traces for request paths, and Kubernetes events for lifecycle and scheduling clues.',
      ),
      step(
        ['app', 'events', 'logs'],
        ['e', 'l'],
        'kubectl is your first debugger: get -o wide for placement, describe for events and conditions, logs and --previous for crashes, top for usage, and exec or debug for live inspection.',
      ),
      step(
        ['app', 'events', 'logs'],
        ['e', 'l'],
        'Read failure states precisely: Pending usually means scheduling or volumes, ImagePullBackOff means registry or auth, CrashLoopBackOff means the app exits, OOMKilled means a memory limit was hit, and Evicted means node pressure.',
      ),
      step(
        ['metrics', 'collector', 'backend', 'alert'],
        ['mc', 'ce', 'ca'],
        'Scrape metrics into Prometheus, build SLO dashboards, and alert on symptoms such as error rate and latency. Use recording rules for expensive queries.',
      ),
      step(
        ['logs', 'traces', 'collector', 'backend'],
        ['lc', 'tc', 'ce'],
        'Correlate logs and traces with request IDs and exemplars. Structured logs plus trace context turn a spike on a dashboard into the exact failing request.',
      ),
    ],
  },

  // ── 16 · high availability & upgrades ──────────────────────────────────
  'k8s-16-ha': {
    nodes: [
      node('lb', 'API load balancer', 262, 18, 'service', 'Fronts multiple API servers at one stable endpoint. Health-check /readyz so traffic avoids unhealthy instances.', 'stable endpoint', 196, 44),
      node('api1', 'apiserver-1', 48, 122, 'control', 'Stateless API server. Controllers and the scheduler use leader election; standbys stay warm.', 'control plane', 154),
      node('api2', 'apiserver-2', 266, 122, 'control', 'Stateless API server behind the same load balancer.', 'control plane', 154),
      node('api3', 'apiserver-3', 484, 122, 'control', 'Stateless API server across failure domains.', 'control plane', 154),
      node('etcd1', 'etcd-1', 48, 246, 'data', 'Raft member. Three members tolerate one failure; five tolerate two. Even numbers add cost without fault tolerance.', 'leader', 154),
      node('etcd2', 'etcd-2', 266, 246, 'data', 'Raft member. Low-latency SSD storage matters for commit latency.', 'follower', 154),
      node('etcd3', 'etcd-3', 484, 246, 'data', 'Raft member. Losing quorum blocks writes; replace failed members promptly and keep snapshots.', 'follower', 154),
    ],
    edges: [
      edge('lb1', 'lb', 'api1', ''),
      edge('lb2', 'lb', 'api2', ''),
      edge('lb3', 'lb', 'api3', ''),
      edge('e1', 'api1', 'etcd1', ''),
      edge('e2', 'api2', 'etcd2', ''),
      edge('e3', 'api3', 'etcd3', ''),
    ],
    steps: [
      step(
        ['etcd1', 'etcd2', 'etcd3', 'api2'],
        ['e2'],
        'etcd uses Raft: writes commit on a majority. Three members tolerate one failure, five tolerate two; even sizes add cost without more tolerance.',
      ),
      step(
        ['lb', 'api1', 'api2', 'api3', 'etcd2'],
        ['lb1', 'lb2', 'lb3', 'e2'],
        'Run three or more API servers behind one load-balanced endpoint. Controller-manager and scheduler elect a single leader via Lease objects while standbys stay ready.',
      ),
      step(
        ['api1', 'api2', 'api3', 'etcd1', 'etcd2', 'etcd3'],
        ['e1', 'e2', 'e3'],
        'Upgrade control plane first (etcd, then API servers and controllers), then kubelets and nodes one at a time. Stay within supported version skew.',
      ),
      step(
        ['api1', 'lb', 'etcd2'],
        ['lb1', 'e2'],
        'Drain safely: cordon the node, evict pods respecting PodDisruptionBudgets, verify workloads move, then upgrade the node and uncordon it.',
      ),
      step(
        ['lb', 'etcd1', 'etcd2', 'etcd3'],
        ['lb1', 'lb2', 'lb3', 'e1', 'e2', 'e3'],
        'Beyond the control plane: spread nodes across zones, back up etcd regularly with restore drills, set PDBs, and rehearse failure of a control-plane member.',
      ),
    ],
  },

  // ── 17 · GitOps & progressive delivery ─────────────────────────────────
  'k8s-17-delivery': {
    nodes: [
      node('git', 'Git repo', 10, 126, 'data', 'The source of truth: plain manifests, Helm charts or Kustomize overlays. Every change is reviewed, versioned and revertible.', 'desired state', 116, 48),
      node('argo', 'Argo CD / Flux', 160, 126, 'control', 'Reconcilers running in-cluster watch Git and continuously sync the desired state into the cluster. They also detect and repair drift.', 'sync · reconcile', 150),
      node('api', 'cluster API', 346, 126, 'control', 'Receives apply, patch and prune calls. RBAC scopes what the delivery controller can manage.', 'apply · prune', 132),
      node('live', 'live pods', 524, 126, 'pod', 'Actual workloads in the cluster. Manual kubectl edits are reverted on the next reconciliation unless committed to Git.', 'observed state', 152),
      node('rollout', 'Rollout controller', 160, 252, 'service', 'Argo Rollouts or Flagger canary controller. Watches Rollout or canary resources and shifts traffic by steps.', 'canary · blue-green', 150, 48),
      node('canary', 'canary pods', 346, 252, 'pod', 'A small subset of new-version pods receiving a controlled slice of traffic.', 'new version', 132),
      node('analysis', 'analysis', 524, 252, 'config', 'Metrics providers (Prometheus, Datadog…) evaluate success rate and latency. Failed analysis triggers an automatic abort and rollback.', 'metrics · rollback', 152, 48),
    ],
    edges: [
      edge('sync', 'git', 'argo', 'sync'),
      edge('apply', 'argo', 'api', 'apply'),
      edge('reconcile', 'api', 'live', 'reconcile'),
      edge('cr', 'git', 'rollout', 'Rollout'),
      edge('steps', 'rollout', 'canary', 'steps'),
      edge('measure', 'canary', 'analysis', 'measure'),
    ],
    steps: [
      step(
        ['git', 'argo', 'api', 'live'],
        ['sync', 'apply', 'reconcile'],
        'Git is the source of truth. Declarative desired state lives in reviewed commits, and no one needs cluster credentials to propose a change.',
      ),
      step(
        ['git', 'argo', 'api', 'rollout'],
        ['sync', 'cr', 'steps'],
        'Delivery controllers run inside the cluster and reconcile Git against live objects. Argo CD and Flux handle sync and self-heal; Argo Rollouts or Flagger handle progressive rollout objects.',
      ),
      step(
        ['argo', 'api', 'live'],
        ['reconcile', 'sync'],
        'Drift detection compares live state with Git. Controllers either self-heal by reapplying or report OutOfSync; manual cluster edits are reverted unless committed back.',
      ),
      step(
        ['rollout', 'canary', 'live'],
        ['steps', 'measure'],
        'Canary sends a small slice of traffic to new pods and widens gradually. Blue-green switches between two full environments. Shadow traffic mirrors requests without serving responses.',
      ),
      step(
        ['canary', 'analysis', 'argo', 'rollout'],
        ['measure', 'reconcile'],
        'Automated analysis queries metrics at each step. If success rate or latency regresses, the rollout aborts and traffic returns to the stable version; the commit remains for postmortem.',
      ),
    ],
  },
};

export function diagramFor(chapterId: string): DiagramSpec | undefined {
  return DIAGRAMS[chapterId];
}
