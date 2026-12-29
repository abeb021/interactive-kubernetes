import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection, labSection } from '../dsl';

const networkChapter: Chapter = {
  id: 'k8s-13-network',
  order: 13,
  level: 'architect',
  concept: 'Networking',
  title: 'Pod networking and policy',
  subtitle: 'Flat Pod IPs, CoreDNS names, and allow-only NetworkPolicies.',
  commands: [
    { label: 'List policies', command: 'kubectl get networkpolicy -A' },
    { label: 'Cluster DNS', command: 'kubectl get svc -n kube-system kube-dns' },
    { label: 'Pod network info', command: 'kubectl get pods -o wide' },
    { label: 'Run netshoot', command: 'kubectl run netshoot --rm -it --image=nicolaka/netshoot -- bash' },
    { label: 'Node routes', command: 'ip route' },
  ],
  checkpoint: {
    question:
      'A Pod is selected by a NetworkPolicy with `policyTypes: ["Ingress"]` and an empty `ingress: []` list. What traffic reaches it?',
    options: [
      'All ingress, because an empty rule list matches everything.',
      'No ingress, because selecting the Pod isolates it and no rules allow a source.',
      'Only traffic from the same namespace.',
      'Only DNS traffic on port 53.',
    ],
    answer: 1,
    explanation:
      'Selecting a Pod for Ingress switches that direction from allow-all to allow-only-what-matches. With no rules, nothing matches.',
  },
  sections: [
    diagramSection(
      'every-pod-gets-an-ip',
      'Every Pod gets an IP',
      'Every Pod gets its own IP, and every Pod can reach every other Pod IP. No NAT between Pods, even across nodes.',
      0,
    ),
    diagramSection(
      'same-node-cross-node',
      'Same node, cross node',
      'On one node, traffic crosses a bridge or eBPF program. Across nodes, the CNI routes it or wraps it in an overlay.',
      1,
    ),
    diagramSection(
      'service-ip-is-virtual',
      'The Service IP is virtual',
      'A ClusterIP belongs to no Pod. Node rules DNAT it to a ready backend, and conntrack remembers the choice for the connection.',
      3,
    ),
    diagramSection(
      'dns-resolves-names',
      'DNS resolves names',
      'CoreDNS turns `api.default.svc.cluster.local` into a ClusterIP. Short names like `api` work because of the Pod’s DNS search list.',
      2,
    ),
    codeSection(
      'try-a-name',
      'Try a name',
      'From inside a Pod, `getent hosts` shows what a name resolves to. This is the fastest way to tell DNS from routing.',
      code(
        'bash',
        'dns from inside a Pod',
        `
kubectl exec -it web -- sh
getent hosts api.default.svc.cluster.local
cat /etc/resolv.conf
`,
        [
          {
            at: 'getent',
            focus: ['getent hosts'],
            cursor: 'api.default.svc.cluster.local',
            annotation: 'A ClusterIP means DNS worked.',
          },
          {
            at: 'routing',
            focus: ['cat /etc/resolv.conf'],
            annotation: 'Check the search list for short names.',
          },
        ],
      ),
    ),
    diagramSection(
      'default-allow',
      'Default allow',
      'Without NetworkPolicies, all Pods can talk to all Pods. A policy selects Pods and switches one direction from allow-all to allow-only-what-matches.',
      4,
    ),
    codeSection(
      'policies-are-additive',
      'Policies are additive',
      'Policies never deny directly. They add allowed peers and ports; if a Pod is selected for ingress, everything else is denied.',
      code(
        'yaml',
        'networkpolicy.yaml',
        `
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-api
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web
      ports:
        - protocol: TCP
          port: 8080
`,
        [
          {
            at: 'selected',
            focus: ['podSelector:', 'app: api'],
            cursor: 'app: api',
            annotation: 'This policy selects the api Pods.',
          },
          {
            at: 'peers',
            focus: ['from:', 'app: web'],
            cursor: 'app: web',
            annotation: 'Only Pods labeled app=web may connect.',
          },
          {
            at: 'ports',
            focus: ['ports:', 'port: 8080'],
            cursor: '8080',
            annotation: 'And only on TCP 8080.',
          },
        ],
      ),
    ),
    diagramSection(
      'egress-and-dns',
      'Egress and DNS',
      'Select a Pod for egress and it loses outbound access until you allow it. Remember DNS: allow UDP and TCP port 53 to CoreDNS.',
      5,
    ),
    codeSection(
      'deny-by-default',
      'Deny by default',
      'A default-deny policy is just an empty selector with no allow rules. Start there, then add only the paths you need.',
      code(
        'yaml',
        'default-deny.yaml',
        `
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
`,
        [
          {
            at: 'empty selector',
            focus: ['podSelector: {}'],
            cursor: 'podSelector',
            annotation: '{} selects every Pod in the namespace.',
          },
          {
            at: 'allow rules',
            focus: ['policyTypes: [Ingress, Egress]'],
            annotation: 'Both directions isolated; no rules means no traffic.',
          },
        ],
      ),
    ),
    labSection(
      'lab',
      'NetworkPolicy lab',
      'Your turn. Write allow rules between frontend, api, db, and the outside, then test which connections pass.',
      'network-policy',
    ),
    checkpointSection(),
  ],
};

export default networkChapter;
