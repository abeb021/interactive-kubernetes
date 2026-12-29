import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection, labSection } from '../dsl';

const ingressChapter: Chapter = {
  id: 'k8s-08-ingress',
  order: 8,
  level: 'operator',
  concept: 'Ingress',
  title: 'Ingress and Gateway',
  subtitle: 'HTTP routing and TLS at the edge of the cluster.',
  commands: [
    { label: 'Ingress classes', command: 'kubectl get ingressclass' },
    { label: 'List ingresses', command: 'kubectl get ingress -A' },
    { label: 'Describe ingress', command: 'kubectl describe ingress web' },
    { label: 'Gateway API resources', command: 'kubectl get gateway,httproute -A' },
  ],
  checkpoint: {
    question: 'Which component actually routes HTTP requests for an Ingress object?',
    options: [
      'The ingress controller’s proxy, which watches the Ingress and programs its own configuration.',
      'kube-proxy, which parses the Host header and forwards to a Service.',
      'The API server, which rewrites requests before they reach the cluster.',
      'The kubelet on each node, which terminates TLS.',
    ],
    answer: 0,
    explanation:
      'An Ingress is only rules. An ingress controller watches those rules and configures a real L7 proxy such as NGINX or Envoy to route traffic.',
  },
  sections: [
    diagramSection(
      'l4-vs-l7',
      'L4 vs L7',
      'A Service forwards TCP and UDP; it does not read HTTP. **Ingress** routes HTTP by host and path, and terminates TLS at the edge.',
      0,
    ),
    diagramSection(
      'rules-not-a-proxy',
      'Rules, not a proxy',
      'An Ingress object is just routing rules. It does nothing until an ingress controller — NGINX, Envoy, Traefik — watches it and programs a real proxy.',
      1,
    ),
    codeSection(
      'host-and-path',
      'Host and path routing',
      'Here `/` goes to the web Service and `/api` goes to the API Service, both on `shop.example.com`.',
      code(
        'yaml',
        'ingress.yaml',
        `
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: nginx
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port:
                  number: 80
`,
        [
          {
            at: 'web Service',
            focus: ['path: /', 'name: web', 'number: 80'],
            cursor: '/',
            annotation: 'Default path routes to web:80.',
          },
          {
            at: 'api',
            source: `
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: nginx
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port:
                  number: 80
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: api
                port:
                  number: 8080
`,
            focus: ['path: /api', 'name: api', 'number: 8080'],
            cursor: 'api',
            annotation: 'Longest matching path wins.',
          },
          {
            at: 'shop.example.com',
            focus: ['host: shop.example.com'],
            annotation: 'One host, two backends.',
          },
        ],
      ),
    ),
    diagramSection(
      'tls-at-the-edge',
      'TLS at the edge',
      'The Ingress references a TLS Secret holding a certificate and key. The controller terminates HTTPS and forwards plain HTTP to the Service unless you add backend TLS.',
      3,
    ),
    diagramSection(
      'controller-data-plane',
      'The controller is the data plane',
      'Controllers watch Ingress resources, reload config, and send traffic to ready endpoints behind the named Services.',
      2,
    ),
    codeSection(
      'gateway-api',
      'Gateway API',
      'Gateway API splits the roles: GatewayClass, Gateway, and HTTPRoute with explicit `backendRefs`. It is the modern successor to Ingress.',
      code(
        'yaml',
        'httproute.yaml',
        `
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop
spec:
  parentRefs:
    - name: public-gateway
  hostnames:
    - shop.example.com
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /api
      backendRefs:
        - name: api
          port: 8080
`,
        [
          {
            at: 'GatewayClass',
            focus: ['parentRefs:', 'name: public-gateway'],
            cursor: 'public-gateway',
            annotation: 'The route attaches to a Gateway.',
          },
          {
            at: 'backendRefs',
            focus: ['backendRefs:', 'name: api', 'port: 8080'],
            cursor: 'backendRefs',
            annotation: 'Explicit Service name and port.',
          },
        ],
      ),
    ),
    codeSection(
      'ingress-debugging',
      'Ingress debugging',
      'Most Ingress bugs are one of four things: no controller, wrong class, wrong Service port, or missing endpoints.',
      code(
        'bash',
        'ingress debugging',
        `
kubectl get ingressclass
kubectl get ingress web
kubectl describe ingress web
kubectl get pods -n ingress-nginx
`,
        [
          {
            at: 'controller',
            focus: ['get ingressclass', 'get pods -n ingress-nginx'],
            cursor: 'ingressclass',
            annotation: 'Is a controller installed?',
          },
          {
            at: 'wrong class',
            focus: ['get ingress web', 'describe ingress'],
            annotation: 'Check the class and events.',
          },
          {
            at: 'endpoints',
            focus: ['describe ingress web'],
            cursor: 'describe',
            annotation: 'Events name the missing Service or port.',
          },
        ],
      ),
    ),
    labSection(
      'lab',
      'Service & Ingress lab',
      'Your turn. Send requests through the Ingress rules, toggle readiness, and watch 404 and 503 appear when routing or endpoints break.',
      'service',
    ),
    checkpointSection(),
  ],
};

export default ingressChapter;
