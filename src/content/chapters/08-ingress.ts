import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const ingressChapter: Chapter = {
  "id": "k8s-08-ingress",
  "order": 8,
  "level": "operator",
  "concept": "Ingress",
  "title": "Ingress and Gateway routing",
  "subtitle": "Ingress and Gateway controllers turn L7 HTTP routing and TLS into shared, declarative infrastructure.",
  "minutes": 10,
  "objectives": [
    "Distinguish L4 Service forwarding from L7 HTTP host and path routing.",
    "Read an Ingress manifest and explain the controller’s role.",
    "Map Gateway API resources to Ingress concepts and when to choose each."
  ],
  "labId": "service",
  "commands": [
    {
      "label": "Ingress classes",
      "command": "kubectl get ingressclass"
    },
    {
      "label": "List ingresses",
      "command": "kubectl get ingress -A"
    },
    {
      "label": "Describe ingress",
      "command": "kubectl describe ingress web"
    },
    {
      "label": "Gateway API resources",
      "command": "kubectl get gateway,httproute -A"
    }
  ],
  "checkpoint": {
    "question": "Which component actually routes HTTP requests for an Ingress object?",
    "options": [
      "The ingress controller’s proxy, which watches the Ingress and programs its own configuration.",
      "kube-proxy, which parses the Host header and forwards to a Service.",
      "The API server, which rewrites requests before they reach the cluster.",
      "The kubelet on each node, which terminates TLS for the Ingress."
    ],
    "answer": 0,
    "explanation": "Ingress is a declarative API object; a controller must watch it and configure a proxy or load balancer to implement the rules. Kube-proxy only handles layer-4 Service translation and never parses HTTP."
  },
  "sections": [
    {
      "id": "l4-services-vs-l7-routing",
      "kicker": "STEP 01 · LAYERS",
      "title": "L4 Services vs L7 routing",
      "transcript": "A Service operates at layer 4: it forwards TCP or UDP flows to pods without understanding HTTP. **Ingress** and the **Gateway API** operate at layer 7, routing HTTP requests by host header, path, headers or method, terminating TLS at the edge, and sending traffic to different Services depending on the request.\n\nMost clusters share a single ingress controller, such as ingress-nginx, Envoy Gateway, Traefik or a cloud load balancer controller. It watches routing objects and programs its own proxy. Ingress is an API object; the controller is the data plane that makes it real.\n\n**Key points.** Services forward L4 flows; Ingress and Gateway route L7 HTTP. An Ingress object does nothing without a controller handling its class. One controller can serve routing for many namespaces."
    },
    {
      "id": "the-ingress-resource",
      "kicker": "STEP 02 · RULES",
      "title": "The Ingress resource",
      "transcript": "An Ingress lists rules mapping a host and path to a backend Service and port. `pathType: Prefix` matches path segments, `Exact` matches only the literal path, and `ImplementationSpecific` leaves matching to the controller. A `defaultBackend` handles requests that match no rule, and `tls` entries reference Secrets holding certificates and keys.\n\nIngress exposes only HTTP and HTTPS semantics. Controller-specific behavior such as timeouts, body size limits, rewrite rules and authentication usually arrives through annotations, which is a portability weakness the Gateway API addresses.\n\n**Key points.** Each rule maps host and path to a Service backend and port. `pathType` controls whether matching is prefix or exact. TLS Secrets are referenced by name in the Ingress spec.",
      "code": {
        "lang": "yaml",
        "label": "Host and path routing with TLS",
        "source": "apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: web\nspec:\n  ingressClassName: nginx\n  tls:\n    - hosts: [\"app.example.com\"]\n      secretName: app-tls\n  rules:\n    - host: app.example.com\n      http:\n        paths:\n          - path: /api\n            pathType: Prefix\n            backend:\n              service:\n                name: api\n                port:\n                  number: 80",
        "baseReveal": 4,
        "steps": [
          {
            "at": "port pathtype prefix",
            "occurrence": 1,
            "annotation": "Each rule maps host and path to a Service backend and port.",
            "reveal": 7,
            "focus": [
              "apiVersion: networking.k8s.io/v1",
              "kind: Ingress",
              "metadata:",
              "name: web",
              "spec:",
              "ingressClassName: nginx",
              "tls:"
            ]
          },
          {
            "at": "semantics controller-specific behavior",
            "occurrence": 1,
            "annotation": "pathType controls whether matching is prefix or exact.",
            "reveal": 14,
            "focus": [
              "- hosts: [\"app.example.com\"]",
              "secretName: app-tls",
              "rules:",
              "- host: app.example.com",
              "http:",
              "paths:",
              "- path: /api"
            ]
          },
          {
            "at": "whether matching is",
            "occurrence": 1,
            "annotation": "TLS Secrets are referenced by name in the Ingress spec.",
            "reveal": 20,
            "focus": [
              "pathType: Prefix",
              "backend:",
              "service:",
              "name: api",
              "port:",
              "number: 80"
            ]
          }
        ]
      }
    },
    {
      "id": "how-an-ingress-controller-works",
      "kicker": "STEP 03 · CONTROLLER",
      "title": "How an ingress controller works",
      "transcript": "The controller watches Ingress objects, their referenced Services and EndpointSlices, and TLS Secrets. It renders a configuration for its proxy, such as nginx server blocks, Envoy routes or cloud load balancer rules, and reloads or hot-updates it. It also reports status, such as the load balancer address, back on the Ingress object.\n\nBecause the proxy routes to Service endpoints, pod readiness and EndpointSlices still determine where requests go. A request returning 502 or 503 usually means the proxy is healthy but the backend is unready, unreachable or listening on the wrong port. An Ingress whose class no controller handles is silently ignored.\n\n**Key points.** The controller translates Ingress plus endpoints into proxy config. Cross-namespace backend references are not allowed without extra controller support. Check the controller logs and Ingress events for configuration errors.\n\n**Under the hood.** Ingress `status` is populated by the controller, not the API server. If `kubectl get ingress` shows no address, verify the controller is running and that `ingressClassName` matches a registered IngressClass before debugging the backend.",
      "code": {
        "lang": "bash",
        "label": "Check controller and status",
        "source": "kubectl get ingressclass\nkubectl get ingress web -o wide\nkubectl describe ingress web\nkubectl logs -n ingress-nginx deployment/ingress-nginx-controller --tail=50",
        "steps": [
          {
            "at": "proxy such as",
            "occurrence": 1,
            "annotation": "The controller translates Ingress plus endpoints into proxy config.",
            "focus": [
              "kubectl get ingress web -o wide",
              "kubectl describe ingress web"
            ]
          },
          {
            "at": "endpointslices still determine",
            "occurrence": 1,
            "annotation": "Cross-namespace backend references are not allowed without extra controller support.",
            "focus": [
              "kubectl get ingress web -o wide"
            ]
          },
          {
            "at": "controller translates ingress",
            "occurrence": 1,
            "annotation": "Check the controller logs and Ingress events for configuration errors.",
            "focus": [
              "kubectl get ingress web -o wide",
              "kubectl describe ingress web",
              "kubectl logs -n ingress-nginx deployment/ingress-nginx-controller --tail=50"
            ]
          },
          {
            "at": "kubectl get ingress",
            "occurrence": 1,
            "annotation": "Ingress status is populated by the controller, not the API server. If kubectl get ingress shows no address, verify the controller is running and that ingressClassName matches a registered IngressClass before debugging the backend.",
            "focus": [
              "kubectl get ingressclass",
              "kubectl get ingress web -o wide"
            ]
          }
        ]
      }
    },
    {
      "id": "tls-termination-at-the-edge",
      "kicker": "STEP 04 · TLS",
      "title": "TLS termination at the edge",
      "transcript": "`spec.tls` tells the controller which Secret contains the certificate and key for each host. The proxy terminates TLS using that certificate and forwards plain HTTP to the backend Service unless you also configure backend TLS or re-encryption. Certificate rotation happens when the Secret is updated and the controller reloads it.\n\nFor automated certificates, cert-manager watches Ingress or Gateway resources and provisions certificates through ACME or an internal CA into Secrets. Redirecting HTTP to HTTPS, HSTS headers and strict TLS versions are controller configuration details, so verify them per controller rather than assuming defaults.\n\n**Key points.** TLS terminates at the proxy; backend traffic is plain HTTP by default. Rotating the Secret updates the served certificate after reload. HTTP-to-HTTPS redirects are controller configuration, not Ingress API fields."
    },
    {
      "id": "gateway-api-the-successor-model",
      "kicker": "STEP 05 · GATEWAY",
      "title": "Gateway API: the successor model",
      "transcript": "The **Gateway API** splits routing into role-oriented resources. `GatewayClass` names a controller implementation, `Gateway` declares listeners, ports and TLS for a load balancer, and `HTTPRoute` attaches to a Gateway and defines matching and backend rules. Platform teams own the Gateway; application teams own routes in their namespaces.\n\nGateway API supports header and query matching, traffic splitting by weight, request mirroring and cross-namespace references through explicit `ReferenceGrant` objects, features Ingress never standardized. Ingress remains stable and supported, but new designs with complex routing generally start on the Gateway API, where feature development continues.\n\n**Key points.** GatewayClass selects the implementation; Gateway declares listeners. HTTPRoute owns matching, filters and weighted backend references. `ReferenceGrant` explicitly allows cross-namespace references.\n\n**Under the hood.** Gateway API also defines `GRPCRoute`, `TLSRoute`, `TCPRoute` and UDP routing for cases outside HTTP, with conformance tests that keep controller behavior consistent.",
      "code": {
        "lang": "yaml",
        "label": "An HTTPRoute attached to a Gateway",
        "source": "apiVersion: gateway.networking.k8s.io/v1\nkind: HTTPRoute\nmetadata:\n  name: web\nspec:\n  parentRefs:\n    - name: public-gateway\n  hostnames: [\"app.example.com\"]\n  rules:\n    - matches:\n        - path:\n            type: PathPrefix\n            value: /api\n      backendRefs:\n        - name: api\n          port: 80",
        "baseReveal": 2,
        "steps": [
          {
            "at": "ports and tls",
            "occurrence": 1,
            "annotation": "GatewayClass selects the implementation; Gateway declares listeners.",
            "reveal": 4,
            "focus": [
              "apiVersion: gateway.networking.k8s.io/v1",
              "kind: HTTPRoute",
              "metadata:",
              "name: web"
            ]
          },
          {
            "at": "query matching traffic",
            "occurrence": 1,
            "annotation": "HTTPRoute owns matching, filters and weighted backend references.",
            "reveal": 8,
            "focus": [
              "spec:",
              "parentRefs:",
              "- name: public-gateway",
              "hostnames: [\"app.example.com\"]"
            ]
          },
          {
            "at": "gateway api where",
            "occurrence": 1,
            "annotation": "ReferenceGrant explicitly allows cross-namespace references.",
            "reveal": 12,
            "focus": [
              "rules:",
              "- matches:",
              "- path:",
              "type: PathPrefix"
            ]
          },
          {
            "at": "defines grpcroute tlsroute",
            "occurrence": 1,
            "annotation": "Gateway API also defines GRPCRoute, TLSRoute, TCPRoute and UDP routing for cases outside HTTP, with conformance tests that keep controller behavior consistent.",
            "reveal": 16,
            "focus": [
              "value: /api",
              "backendRefs:",
              "- name: api",
              "port: 80"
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
