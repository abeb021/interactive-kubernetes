import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const servicesChapter: Chapter = {
  "id": "k8s-07-services",
  "order": 7,
  "level": "operator",
  "concept": "Services",
  "title": "Services, endpoints and kube-proxy",
  "subtitle": "Services give ephemeral pods a stable virtual IP and DNS name by tracking ready endpoints.",
  "minutes": 12,
  "objectives": [
    "Explain how Services select pods and populate EndpointSlices.",
    "Compare Service types and the dataplanes behind ClusterIP.",
    "Diagnose missing endpoints, port mismatches and DNS failures."
  ],
  "labId": "service",
  "commands": [
    {
      "label": "List services",
      "command": "kubectl get svc -o wide"
    },
    {
      "label": "Show endpoints",
      "command": "kubectl get endpointslices -A"
    },
    {
      "label": "Describe service",
      "command": "kubectl describe svc web"
    },
    {
      "label": "Port forward",
      "command": "kubectl port-forward svc/web 8080:80"
    },
    {
      "label": "Test from a pod",
      "command": "kubectl run netshoot --rm -it --image=nicolaka/netshoot -- curl -sv http://web:80"
    }
  ],
  "checkpoint": {
    "question": "Pods are Running and match a Service selector, but the Service has no ready endpoints. Which is the most likely cause?",
    "options": [
      "The readiness probe is failing, so pods are not counted as ready endpoints.",
      "Kube-proxy is not running on the client node.",
      "The Service ClusterIP is outside the pod CIDR.",
      "The pods are missing the `kubernetes.io/service-name` label."
    ],
    "answer": 0,
    "explanation": "EndpointSlice only marks matching pods ready when their readiness condition is true. A failing readiness probe keeps pods out of ready routing even though they are Running, and the fix is to inspect `kubectl describe pod` and the readiness probe output."
  },
  "sections": [
    {
      "id": "a-stable-address-for-ephemeral-pods",
      "kicker": "STEP 01 · VIRTUAL IP",
      "title": "A stable address for ephemeral pods",
      "transcript": "Pod IPs change every time a pod is replaced, so clients cannot rely on them. A **Service** provides a stable virtual IP (ClusterIP) and DNS name that stays fixed while pods come and go behind it. The Service selects pods with a label selector and forwards traffic to the selected, ready pod IPs on the target port.\n\nA Service is layer 4: it forwards TCP or UDP (or SCTP) connections to a backend without parsing HTTP. If you need host- or path-based HTTP routing, TLS termination or header rules, a Service is the backend for an Ingress or Gateway route rather than the router itself.\n\n**Key points.** ClusterIP and DNS stay stable while pod IPs churn. Services select pods by labels and target a named or numeric port. Services forward flows at layer 4, not HTTP requests."
    },
    {
      "id": "from-selector-to-endpointslice",
      "kicker": "STEP 02 · ENDPOINTS",
      "title": "From selector to EndpointSlice",
      "transcript": "The EndpointSlice controller watches Services and pods and writes **EndpointSlice** objects containing the IP, port and readiness of every matching pod. Each slice holds up to 100 endpoints and is labeled with `kubernetes.io/service-name`, which scales better than the legacy single Endpoints object.\n\nEndpoints are only added when a pod is ready and has an IP assigned. Pods that are unready stay in the slice with `ready: false` (unless `publishNotReadyAddresses` is set) and receive no normal traffic. A selector change or pod deletion triggers an immediate slice update.\n\n**Key points.** EndpointSlices carry pod IPs, ports and readiness per Service. Unready pods are tracked but excluded from normal routing. Slices are chunked to keep updates small in large clusters.\n\n**Under the hood.** A slice with a headless Service still lists pod endpoints, and clients querying DNS receive the pod IPs directly. The Endpoints API is deprecated in favor of EndpointSlice in current Kubernetes releases.",
      "code": {
        "lang": "bash",
        "label": "Inspect endpoints",
        "source": "kubectl get endpointslices -l kubernetes.io/service-name=web\nkubectl get endpointslices -l kubernetes.io/service-name=web -o yaml",
        "steps": [
          {
            "at": "matching pod each",
            "occurrence": 1,
            "annotation": "EndpointSlices carry pod IPs, ports and readiness per Service.",
            "focus": [
              "kubectl get endpointslices -l kubernetes.io/service-name=web",
              "kubectl get endpointslices -l kubernetes.io/service-name=web -o yaml"
            ]
          },
          {
            "at": "pods that are",
            "occurrence": 1,
            "annotation": "Unready pods are tracked but excluded from normal routing.",
            "focus": [
              "kubectl get endpointslices -l kubernetes.io/service-name=web -o yaml"
            ]
          },
          {
            "at": "readiness per service",
            "occurrence": 1,
            "annotation": "Slices are chunked to keep updates small in large clusters.",
            "focus": [
              "kubectl get endpointslices -l kubernetes.io/service-name=web -o yaml"
            ]
          },
          {
            "at": "querying dns receive",
            "occurrence": 1,
            "annotation": "A slice with a headless Service still lists pod endpoints, and clients querying DNS receive the pod IPs directly. The Endpoints API is deprecated in favor of EndpointSlice in current Kubernetes releases.",
            "focus": [
              "kubectl get endpointslices -l kubernetes.io/service-name=web -o yaml"
            ]
          }
        ]
      }
    },
    {
      "id": "kube-proxy-and-the-dataplane",
      "kicker": "STEP 03 · DATAPLANE",
      "title": "Kube-proxy and the dataplane",
      "transcript": "The ClusterIP is virtual: no interface answers on it. On each node, **kube-proxy** watches Services and EndpointSlices and programs packet-handling rules so traffic to the virtual IP is translated to a backend pod IP. The iptables mode picks a random endpoint per connection using statistic matching, while IPVS uses kernel load-balancing tables.\n\neBPF-based CNIs such as Cilium can implement Service translation directly in the kernel and skip kube-proxy entirely. With kube-proxy, the nftables mode is maturing as the successor to iptables, and IPVS mode is being phased out. All modes preserve the same Service API semantics.\n\n**Key points.** ClusterIP rules turn a virtual IP into a backend pod IP. Kube-proxy and CNI dataplanes implement the same Service objects. eBPF dataplanes can bypass kube-proxy completely.\n\n**Under the hood.** Because Service traffic is DNATed at the node before delivery, NetworkPolicy generally evaluates it against the backend pod’s IP and port, not the ClusterIP."
    },
    {
      "id": "service-types-and-headless-services",
      "kicker": "STEP 04 · TYPES",
      "title": "Service types and headless Services",
      "transcript": "`ClusterIP` exposes a Service only inside the cluster and is the default. `NodePort` allocates a port on every node that forwards to the Service. `LoadBalancer` adds a cloud or environment load balancer in front of a NodePort-style path. `ExternalName` returns a DNS CNAME to an external hostname instead of proxying traffic.\n\nSetting `clusterIP: None` makes the Service **headless**: DNS returns the ready pod IPs directly instead of a virtual IP. StatefulSets use a headless Service to provide stable per-pod DNS names such as `web-0.web.default.svc.cluster.local`, which is essential for peer-to-peer cluster bootstrapping.\n\n**Key points.** ClusterIP, NodePort, LoadBalancer and ExternalName cover internal, node, external and alias exposure. A headless Service exposes pod IPs through DNS. Named target ports map cleanly to container port names.",
      "code": {
        "lang": "yaml",
        "label": "A ClusterIP Service with a named target port",
        "source": "apiVersion: v1\nkind: Service\nmetadata:\n  name: web\nspec:\n  selector:\n    app: web\n  ports:\n    - name: http\n      port: 80\n      targetPort: http\n  type: ClusterIP",
        "baseReveal": 2,
        "steps": [
          {
            "at": "port on every",
            "occurrence": 1,
            "annotation": "ClusterIP, NodePort, LoadBalancer and ExternalName cover internal, node, external and alias exposure.",
            "reveal": 4,
            "focus": [
              "apiVersion: v1",
              "kind: Service",
              "metadata:",
              "name: web"
            ]
          },
          {
            "at": "ready pod ips",
            "occurrence": 1,
            "annotation": "A headless Service exposes pod IPs through DNS.",
            "reveal": 8,
            "focus": [
              "spec:",
              "selector:",
              "app: web",
              "ports:"
            ]
          },
          {
            "at": "headless service exposes",
            "occurrence": 1,
            "annotation": "Named target ports map cleanly to container port names.",
            "reveal": 12,
            "focus": [
              "- name: http",
              "port: 80",
              "targetPort: http",
              "type: ClusterIP"
            ]
          }
        ]
      }
    },
    {
      "id": "debugging-services-end-to-end",
      "kicker": "STEP 05 · DIAGNOSE",
      "title": "Debugging Services end to end",
      "transcript": "When a Service fails, check the chain in order. Confirm the selector matches pod labels in the same namespace, confirm the target port matches a container port name or number, and confirm endpoints exist and are ready. `kubectl get endpointslices` and `kubectl describe service web` reveal most mismatches quickly.\n\nFrom inside a pod, resolve the DNS name and test the target port. Remember that readiness removes endpoints, NetworkPolicy can drop allowed traffic, and an application listening only on `127.0.0.1` is unreachable through the pod IP. `kubectl get service web -o wide` also shows the ClusterIP and external address.\n\n**Key points.** Selector, port mapping and readiness are the first three checks. Test DNS and connectivity from a pod, not only from your laptop. An empty endpoint list is usually a label or readiness problem.",
      "code": {
        "lang": "bash",
        "label": "Test a Service from a pod",
        "source": "kubectl get svc web -o wide\nkubectl get endpointslices -l kubernetes.io/service-name=web\nkubectl run netshoot --rm -it --image=nicolaka/netshoot -- sh\n# inside the pod:\ncurl -sv http://web.default.svc.cluster.local\nnc -vz web 80",
        "steps": [
          {
            "at": "labels in the",
            "occurrence": 1,
            "annotation": "Selector, port mapping and readiness are the first three checks.",
            "focus": [
              "# inside the pod:"
            ]
          },
          {
            "at": "removes endpoints networkpolicy",
            "occurrence": 1,
            "annotation": "Test DNS and connectivity from a pod, not only from your laptop.",
            "focus": [
              "# inside the pod:"
            ]
          },
          {
            "at": "pod not only",
            "occurrence": 1,
            "annotation": "An empty endpoint list is usually a label or readiness problem.",
            "focus": [
              "curl -sv http://web.default.svc.cluster.local",
              "nc -vz web 80"
            ]
          }
        ]
      }
    },
    {
      "id": "lab",
      "kicker": "Hands-on",
      "title": "Drive the mechanism yourself",
      "transcript": "Now move from reading to operating. This live lab runs entirely in your browser — nothing here can touch a real cluster.\n\n**Try it.** Toggle pods, readiness, Service selectors and Ingress path rules, then send requests and trace how traffic reaches a pod or fails with 404 or 503.\n\nChange the inputs, break the setup on purpose, and replay the scenario until the rules feel obvious. The lab stays interactive alongside the chapter, and it also has a standalone page under Labs.",
      "labId": "service"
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
