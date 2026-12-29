import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const networkChapter: Chapter = {
  "id": "k8s-13-network",
  "order": 13,
  "level": "architect",
  "concept": "Networking",
  "title": "Pod networking, DNS and NetworkPolicy",
  "subtitle": "Every pod gets a routable IP, CoreDNS names Services, and NetworkPolicy controls which flows are allowed.",
  "minutes": 13,
  "objectives": [
    "Explain pod IP allocation and how packets move within and across nodes.",
    "Resolve Services with cluster DNS and understand its search domains.",
    "Write ingress and egress NetworkPolicies and recognize default-allow semantics."
  ],
  "labId": "network-policy",
  "commands": [
    {
      "label": "List policies",
      "command": "kubectl get networkpolicy -A"
    },
    {
      "label": "Cluster DNS",
      "command": "kubectl get svc -n kube-system kube-dns"
    },
    {
      "label": "Pod network info",
      "command": "kubectl get pods -o wide"
    },
    {
      "label": "Run netshoot",
      "command": "kubectl run netshoot --rm -it --image=nicolaka/netshoot -- bash"
    },
    {
      "label": "Node routes",
      "command": "ip route"
    }
  ],
  "checkpoint": {
    "question": "A pod is selected by a NetworkPolicy with `policyTypes: [\"Ingress\"]` and an empty `ingress: []` list. What traffic is allowed to it?",
    "options": [
      "All ingress traffic, because the empty rule list matches everything.",
      "No ingress traffic, because selecting the pod for Ingress isolates it and no rules allow any source.",
      "Only traffic from the same namespace, which is the default fallback.",
      "Only traffic from the cluster DNS service on port 53."
    ],
    "answer": 1,
    "explanation": "Once a pod is selected by a policy for a direction, that direction is isolated and only explicitly allowed traffic passes. With `policyTypes: [Ingress]` and no ingress rules, every inbound connection to the selected pods is denied."
  },
  "sections": [
    {
      "id": "the-flat-pod-network-model",
      "kicker": "STEP 01 · MODEL",
      "title": "The flat pod network model",
      "transcript": "Kubernetes requires a flat network where every pod gets its own IP address and any pod can reach any other pod IP without NAT, whether or not they share a node. Containers in a pod share that IP, so applications do not need to know about nodes, overlays or port maps. The **CNI** plugin implements this model.\n\nCommon CNIs include Calico and Cilium for policy and routing, Flannel for simple overlays, and cloud-specific plugins that wire pods into VPC routing. Managed clusters often include a default CNI; installing a different one changes how routing and NetworkPolicy enforcement work.\n\n**Key points.** Every pod has a unique IP reachable without NAT from other pods. Containers in a pod share the pod IP and port space. The CNI plugin implements pod networking and often policy enforcement."
    },
    {
      "id": "same-node-and-cross-node-packet-paths",
      "kicker": "STEP 02 · DATAPATH",
      "title": "Same-node and cross-node packet paths",
      "transcript": "On a node, each pod gets a veth pair: one end sits in the pod’s network namespace, the other on the host. Traffic between two pods on the same node is switched locally through a bridge or routing table. Traffic leaving the node goes through the node’s routing rules to the destination pod’s node or gateway.\n\nOverlay CNIs such as VXLAN or IPIP encapsulate pod packets inside node-to-node packets so nodes only need IP reachability to each other. Native-routing CNIs use BGP or cloud routes to advertise pod CIDRs. Either way, pod CIDRs must not overlap with host or external networks.\n\n**Key points.** veth pairs connect pod namespaces to the host network stack. Overlays tunnel pod traffic; native routing advertises pod CIDRs. Plan non-overlapping node, pod and service CIDRs up front.\n\n**Under the hood.** Each node receives a pod CIDR slice from the cluster CIDR. CNI IPAM plugins allocate addresses from that slice, and the control plane configures node podCIDRs for plugins that expect them."
    },
    {
      "id": "service-discovery-with-coredns",
      "kicker": "STEP 03 · DNS",
      "title": "Service discovery with CoreDNS",
      "transcript": "**CoreDNS** runs as a Deployment in `kube-system` and is exposed through the `kube-dns` Service. A Service named `api` in namespace `checkout` resolves as `api.checkout.svc.cluster.local`, with shorter forms like `api.checkout` and `api` working via the search domains in `/etc/resolv.conf`. ClusterIP Services resolve to the virtual IP; headless Services resolve to pod IPs.\n\nPods also get individual DNS records such as `10-244-1-7.default.pod.cluster.local` when enabled. The default `ndots:5` causes repeated search-list lookups for names with fewer than five dots, which can add latency and is a common reason to use fully qualified names or tune DNS configuration for high-throughput clients.\n\n**Key points.** CoreDNS is the cluster DNS server behind the `kube-dns` Service. Service FQDNs follow `<service>.<namespace>.svc.cluster.local`. Headless Services resolve to pod IPs; ClusterIP Services to the virtual IP.",
      "code": {
        "lang": "bash",
        "label": "Resolve a Service name from a pod",
        "source": "kubectl run dns-test --rm -it --image=busybox:1.36 -- nslookup web.default.svc.cluster.local\nkubectl get svc -n kube-system kube-dns\nkubectl get configmap -n kube-system coredns -o yaml",
        "steps": [
          {
            "at": "service named api",
            "occurrence": 1,
            "annotation": "CoreDNS is the cluster DNS server behind the kube-dns Service.",
            "focus": [
              "kubectl get svc -n kube-system kube-dns",
              "kubectl get configmap -n kube-system coredns -o yaml"
            ]
          },
          {
            "at": "enabled the default",
            "occurrence": 1,
            "annotation": "Service FQDNs follow <service>.<namespace>.svc.cluster.local.",
            "focus": [
              "kubectl get svc -n kube-system kube-dns"
            ]
          },
          {
            "at": "service service fqdns",
            "occurrence": 1,
            "annotation": "Headless Services resolve to pod IPs; ClusterIP Services to the virtual IP.",
            "focus": [
              "kubectl get configmap -n kube-system coredns -o yaml"
            ]
          }
        ]
      }
    },
    {
      "id": "services-on-the-wire",
      "kicker": "STEP 04 · SERVICE PATH",
      "title": "Services on the wire",
      "transcript": "When a pod connects to a ClusterIP, the packet is handled by node-level Service rules: kube-proxy in iptables, nftables or IPVS mode, or eBPF replacement logic built into the CNI. The destination is translated to a selected ready pod IP, with conntrack remembering the mapping for the life of the connection.\n\nBecause traffic is translated per connection, clients cannot pin to a specific pod, and long-lived connections ignore endpoint changes until they close. Headless Services and client-side load balancing exist for systems that need per-pod addressing. Service routing happens below the application, so pods only need the DNS name and port.\n\n**Key points.** ClusterIP traffic is DNATed to a ready backend per connection. Long-lived connections stick to their backend until closed. Headless Services give clients direct pod addressing."
    },
    {
      "id": "networkpolicy-default-allow-becomes-isolation",
      "kicker": "STEP 05 · POLICY",
      "title": "NetworkPolicy: default allow becomes isolation",
      "transcript": "By default all pod-to-pod traffic is allowed. A **NetworkPolicy** selects pods with `podSelector` and, as soon as it selects them for a direction, denies all traffic in that direction except what its rules allow. Policies are additive: multiple policies never conflict, they only widen the allowed set for the pods they select.\n\nIngress rules allow traffic from selected namespaces, pods or CIDR blocks to selected ports. Egress rules control outbound destinations. Both selectors can use `namespaceSelector`, `podSelector`, `ipBlock` and `ports`, and the policy is enforced by the CNI plugin on the node where traffic enters or leaves the pod.\n\n**Key points.** Selecting a pod for a direction isolates it for that direction. Policies are additive allow lists; there are no deny rules. Enforcement depends on the CNI plugin supporting NetworkPolicy.\n\n**Under the hood.** A policy with `policyTypes: [\"Ingress\"]` and no `ingress` rules denies all ingress to the selected pods. Adding an egress rule does not open ingress, and adding another policy can only add allowed sources.",
      "code": {
        "lang": "yaml",
        "label": "Default-deny for api with explicit ingress and egress",
        "source": "apiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: api-ingress\n  namespace: checkout\nspec:\n  podSelector:\n    matchLabels:\n      app: api\n  policyTypes: [\"Ingress\", \"Egress\"]\n  ingress:\n    - from:\n        - podSelector:\n            matchLabels:\n              app: web\n      ports:\n        - protocol: TCP\n          port: 8080\n  egress:\n    - to:\n        - podSelector:\n            matchLabels:\n              app: db\n      ports:\n        - protocol: TCP\n          port: 5432\n    - ports:\n        - protocol: UDP\n          port: 53\n        - protocol: TCP\n          port: 53",
        "baseReveal": 4,
        "steps": [
          {
            "at": "selects them for",
            "occurrence": 1,
            "annotation": "Selecting a pod for a direction isolates it for that direction.",
            "reveal": 8,
            "focus": [
              "apiVersion: networking.k8s.io/v1",
              "kind: NetworkPolicy",
              "metadata:",
              "name: api-ingress",
              "namespace: checkout",
              "spec:",
              "podSelector:",
              "matchLabels:"
            ]
          },
          {
            "at": "cidr blocks to",
            "occurrence": 1,
            "annotation": "Policies are additive allow lists; there are no deny rules.",
            "reveal": 16,
            "focus": [
              "app: api",
              "policyTypes: [\"Ingress\", \"Egress\"]",
              "ingress:",
              "- from:",
              "- podSelector:",
              "matchLabels:",
              "app: web",
              "ports:"
            ]
          },
          {
            "at": "pod for a",
            "occurrence": 1,
            "annotation": "Enforcement depends on the CNI plugin supporting NetworkPolicy.",
            "reveal": 24,
            "focus": [
              "- protocol: TCP",
              "port: 8080",
              "egress:",
              "- to:",
              "- podSelector:",
              "matchLabels:",
              "app: db",
              "ports:"
            ]
          },
          {
            "at": "ingress to the",
            "occurrence": 1,
            "annotation": "A policy with policyTypes: [\"Ingress\"] and no ingress rules denies all ingress to the selected pods. Adding an egress rule does not open ingress, and adding another policy can only add allowed sources.",
            "reveal": 31,
            "focus": [
              "- protocol: TCP",
              "port: 5432",
              "- ports:",
              "- protocol: UDP",
              "port: 53"
            ]
          }
        ]
      }
    },
    {
      "id": "egress-dns-and-cluster-edges",
      "kicker": "STEP 06 · EGRESS",
      "title": "Egress, DNS and cluster edges",
      "transcript": "Once you apply an egress policy, remember DNS: pods normally query CoreDNS on port 53, so allow UDP and TCP 53 to the DNS pods or to `kube-system` if the application resolves names. Blocking DNS breaks Service names even when the destination traffic is allowed. Egress rules also apply to traffic leaving for the internet through a gateway or NAT.\n\nTo control traffic exiting the cluster, route egress through an egress gateway or firewall and combine `ipBlock` rules with namespace selectors. Some CNIs enforce policy at layer 7 for HTTP or provide FQDN-based egress. Verify enforcement with real connection tests, because a CNI without policy support accepts NetworkPolicy objects without enforcing them.\n\n**Key points.** Allow DNS on port 53 whenever you enforce egress policy. Egress gateways centralize outbound inspection and NAT. Test policy enforcement from pods, not from the control plane.",
      "code": {
        "lang": "bash",
        "label": "Verify policy behavior from inside the cluster",
        "source": "kubectl get networkpolicy -A\nkubectl describe networkpolicy -n checkout api-ingress\nkubectl run netshoot --rm -it --image=nicolaka/netshoot -- bash\n# inside the pod:\ncurl -sv http://api.checkout.svc.cluster.local:8080/health\nnc -vz db.checkout.svc.cluster.local 5432",
        "steps": [
          {
            "at": "allow udp and",
            "occurrence": 1,
            "annotation": "Allow DNS on port 53 whenever you enforce egress policy.",
            "focus": [
              "kubectl get networkpolicy -A",
              "kubectl describe networkpolicy -n checkout api-ingress"
            ]
          },
          {
            "at": "egress gateway or",
            "occurrence": 1,
            "annotation": "Egress gateways centralize outbound inspection and NAT.",
            "focus": [
              "kubectl run netshoot --rm -it --image=nicolaka/netshoot -- bash",
              "# inside the pod:"
            ]
          },
          {
            "at": "egress policy egress",
            "occurrence": 1,
            "annotation": "Test policy enforcement from pods, not from the control plane.",
            "focus": [
              "# inside the pod:"
            ]
          }
        ]
      }
    },
    {
      "id": "lab",
      "kicker": "Hands-on",
      "title": "Drive the mechanism yourself",
      "transcript": "Now move from reading to operating. This live lab runs entirely in your browser — nothing here can touch a real cluster.\n\n**Try it.** Edit additive ingress and egress allow rules between frontend, api, db and an external endpoint, then test connections to see default-allow versus isolation in action.\n\nChange the inputs, break the setup on purpose, and replay the scenario until the rules feel obvious. The lab stays interactive alongside the chapter, and it also has a standalone page under Labs.",
      "labId": "network-policy"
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
