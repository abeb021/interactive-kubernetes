import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const labelsChapter: Chapter = {
  "id": "k8s-04-labels",
  "order": 4,
  "level": "foundations",
  "concept": "Selectors",
  "title": "Labels, selectors and namespaces",
  "subtitle": "Labels and selectors connect objects loosely, while namespaces organize names, quotas and access.",
  "minutes": 9,
  "objectives": [
    "Write equality and set-based selectors and predict which objects they match.",
    "Explain how Services and workload controllers rely on label selectors.",
    "Describe what namespaces scope and what they do not isolate."
  ],
  "commands": [
    {
      "label": "Show labels",
      "command": "kubectl get pods --show-labels"
    },
    {
      "label": "Filter by selector",
      "command": "kubectl get pods -l 'app=web,env=prod'"
    },
    {
      "label": "Add a label",
      "command": "kubectl label pod web-5f8c9d7b6-2xk4p tier=frontend"
    },
    {
      "label": "List namespaces",
      "command": "kubectl get namespaces"
    },
    {
      "label": "Pods in namespace",
      "command": "kubectl get pods -n checkout -o wide"
    }
  ],
  "checkpoint": {
    "question": "A Service `web` in namespace `default` selects `app=web`, but its EndpointSlice is empty while pods labeled `app=web` run in namespace `staging`. Why?",
    "options": [
      "A NetworkPolicy in `staging` is blocking traffic between namespaces.",
      "Services select pods only within their own namespace, so the staging pods cannot match.",
      "EndpointSlices only include pods that share the Service’s name prefix.",
      "The staging pods need a `kubernetes.io/service-name` label to be selected."
    ],
    "answer": 1,
    "explanation": "Namespaced objects such as Services, Deployments and EndpointSlice selectors operate only within their own namespace. A Service in `default` cannot select pods in `staging`; move the Service or the pods so they share a namespace."
  },
  "sections": [
    {
      "id": "labels-and-annotations",
      "kicker": "STEP 01 · TAGS",
      "title": "Labels and annotations",
      "transcript": "**Labels** are key/value pairs attached to objects so they can be identified and selected. Keys have an optional DNS subdomain prefix and a name of up to 63 characters; values are also limited to 63 characters. Good labels describe stable identity such as `app.kubernetes.io/name: web`, `app.kubernetes.io/instance: checkout`, or `topology.kubernetes.io/zone`.\n\n**Annotations** store non-identifying metadata such as build URLs, checksums or controller configuration. They are not selectable and can hold larger, structured values. Use labels for anything you query or group by, and annotations for anything you only need to read.\n\n**Key points.** Labels are small, selectable key/value pairs. Annotations carry non-selectable metadata and larger values. Use consistent well-known label keys across resources.",
      "code": {
        "lang": "yaml",
        "label": "Labels and annotations",
        "source": "metadata:\n  labels:\n    app.kubernetes.io/name: web\n    app.kubernetes.io/instance: checkout\n    app.kubernetes.io/version: \"1.4.2\"\n  annotations:\n    checksum/config: 6f1c2a9e...\n    example.com/owner: platform-team",
        "steps": [
          {
            "at": "selected keys have",
            "occurrence": 1,
            "annotation": "Labels are small, selectable key/value pairs.",
            "focus": [
              "labels:"
            ]
          },
          {
            "at": "build urls checksums",
            "occurrence": 1,
            "annotation": "Annotations carry non-selectable metadata and larger values.",
            "focus": [
              "metadata:",
              "annotations:"
            ]
          },
          {
            "at": "keyvalue pairs annotations",
            "occurrence": 1,
            "annotation": "Use consistent well-known label keys across resources.",
            "focus": [
              "checksum/config: 6f1c2a9e...",
              "example.com/owner: platform-team"
            ]
          }
        ]
      }
    },
    {
      "id": "selectors-equality-and-set-based",
      "kicker": "STEP 02 · FILTER",
      "title": "Selectors: equality and set-based",
      "transcript": "Equality-based selectors use `key=value`, `key==value` and `key!=value`. Set-based selectors use `key in (a,b)`, `key notin (a,b)` and `key` or `!key` for existence. Both forms can be combined; comma-separated terms are ANDed, and every term must match.\n\n`kubectl get pods -l` uses the same syntax, and YAML accepts both `matchLabels` (equality map) and `matchExpressions` (set-based list). An empty selector matches everything in scope, which is why an accidentally empty selector on a controller can adopt objects you did not intend.\n\n**Key points.** Comma-separated selector terms are logical AND. `matchLabels` and `matchExpressions` can be combined in one selector. An empty selector matches all objects in its scope.\n\n**Under the hood.** On the wire, `matchLabels` entries are normalized into equality-based `matchExpressions`. Both forms produce the same selector semantics, and either can be used in Deployments, NetworkPolicies and other selectors.",
      "code": {
        "lang": "bash",
        "label": "Ad-hoc label queries",
        "source": "kubectl get pods -l 'app=web,env in (prod,staging)'\nkubectl get pods -l 'tier!=cache,canary'\nkubectl get pods -l '!debug'",
        "steps": [
          {
            "at": "key or key",
            "occurrence": 1,
            "annotation": "Comma-separated selector terms are logical AND.",
            "focus": [
              "kubectl get pods -l 'app=web,env in (prod,staging)'"
            ]
          },
          {
            "at": "map and matchexpressions",
            "occurrence": 1,
            "annotation": "matchLabels and matchExpressions can be combined in one selector.",
            "focus": [
              "kubectl get pods -l 'app=web,env in (prod,staging)'"
            ]
          },
          {
            "at": "terms are logical",
            "occurrence": 1,
            "annotation": "An empty selector matches all objects in its scope.",
            "focus": [
              "kubectl get pods -l 'app=web,env in (prod,staging)'"
            ]
          },
          {
            "at": "matchexpressions both forms",
            "occurrence": 1,
            "annotation": "On the wire, matchLabels entries are normalized into equality-based matchExpressions. Both forms produce the same selector semantics, and either can be used in Deployments, NetworkPolicies and other selectors.",
            "focus": [
              "kubectl get pods -l 'app=web,env in (prod,staging)'"
            ]
          }
        ]
      },
      "demo": "selector"
    },
    {
      "id": "selectors-drive-controllers-and-services",
      "kicker": "STEP 03 · WIRING",
      "title": "Selectors drive controllers and Services",
      "transcript": "A Deployment uses its selector to adopt ReplicaSets and the pods they create; a Service uses its selector to determine which pod IPs belong in its EndpointSlices. Neither relationship is hard-coded. It is recomputed as labels and readiness change, which is why consistent labels across templates are critical.\n\nOwnership is separate from selection. ReplicaSets and pods carry `ownerReferences`, which prevent two controllers from fighting over the same pod and drive garbage collection. A Service matching a pod does not own it, so deleting the Service leaves the pod untouched.\n\n**Key points.** A Deployment selector must match its pod template and is immutable. Services route only to ready pods matching every selector term. Labels express selection; `ownerReferences` express lifecycle ownership."
    },
    {
      "id": "namespaces-scope-names-quotas-and-access",
      "kicker": "STEP 04 · SCOPE",
      "title": "Namespaces scope names, quotas and access",
      "transcript": "**Namespaces** divide a cluster into virtual scopes. Names of namespaced resources must be unique within a namespace, not across the cluster. Built-in namespaces include `default` for unassigned objects, `kube-system` for cluster components, `kube-public` for public bootstrap data and `kube-node-lease` for node heartbeats.\n\nNamespaces are the unit for RBAC scoping, `ResourceQuota` caps and `LimitRange` defaults. A RoleBinding in one namespace grants access only there, and a quota on that namespace limits aggregate requests. Cluster-scoped resources such as Nodes and PersistentVolumes sit outside namespaces.\n\n**Key points.** Namespaced names are unique within a namespace, not cluster-wide. RBAC roles, resource quotas and LimitRanges scope to a namespace. Nodes, PersistentVolumes and StorageClasses are cluster-scoped.",
      "code": {
        "lang": "bash",
        "label": "Working with namespaces",
        "source": "kubectl get namespaces\nkubectl create namespace checkout\nkubectl get pods -n checkout --show-labels\nkubectl auth can-i list pods --namespace checkout",
        "steps": [
          {
            "at": "unique within a",
            "occurrence": 1,
            "annotation": "Namespaced names are unique within a namespace, not cluster-wide.",
            "focus": [
              "kubectl create namespace checkout"
            ]
          },
          {
            "at": "defaults a rolebinding",
            "occurrence": 1,
            "annotation": "RBAC roles, resource quotas and LimitRanges scope to a namespace.",
            "focus": [
              "kubectl create namespace checkout"
            ]
          },
          {
            "at": "roles resource quotas",
            "occurrence": 1,
            "annotation": "Nodes, PersistentVolumes and StorageClasses are cluster-scoped.",
            "focus": [
              "kubectl auth can-i list pods --namespace checkout"
            ]
          }
        ]
      }
    },
    {
      "id": "what-namespaces-do-not-isolate",
      "kicker": "STEP 05 · LIMITS",
      "title": "What namespaces do not isolate",
      "transcript": "By default, pods in different namespaces can reach each other freely over the pod network, and some cluster-scoped resources remain visible cluster-wide. Namespaces are an organizational and policy boundary, not a hard security boundary. Isolation requires **NetworkPolicy**, RBAC and admission policies layered on top.\n\nDNS reflects the namespace layout: a Service is reachable at `web.default.svc.cluster.local`, or simply `web` from inside the same namespace. Services, ConfigMaps and Secrets are namespaced, and selectors on namespaced objects match only objects in that same namespace.\n\n**Key points.** Cross-namespace traffic is allowed until a NetworkPolicy isolates it. A Service selector only matches pods in the Service’s own namespace. Use fully qualified DNS names when crossing namespaces.\n\n**Under the hood.** Some cluster-scoped objects are still namespaced by convention through labels or admission, but those rules are policy, not a guarantee of the core API server.",
      "code": {
        "lang": "bash",
        "label": "Fully qualified service name",
        "source": "kubectl exec -it web-5f8c9d7b6-2xk4p -- nslookup api.checkout.svc.cluster.local\n# Server: 10.96.0.10\n# Address: 10.96.0.10:53\n# Name: api.checkout.svc.cluster.local\n# Address: 10.96.12.44",
        "steps": [
          {
            "at": "cluster-scoped resources remain",
            "occurrence": 1,
            "annotation": "Cross-namespace traffic is allowed until a NetworkPolicy isolates it.",
            "focus": [
              "kubectl exec -it web-5f8c9d7b6-2xk4p -- nslookup api.checkout.svc.cluster.local",
              "# Server: 10.96.0.10"
            ]
          },
          {
            "at": "reachable at webdefaultsvcclusterlocal",
            "occurrence": 1,
            "annotation": "A Service selector only matches pods in the Service’s own namespace.",
            "focus": [
              "# Address: 10.96.0.10:53",
              "# Name: api.checkout.svc.cluster.local"
            ]
          },
          {
            "at": "allowed until a",
            "occurrence": 1,
            "annotation": "Use fully qualified DNS names when crossing namespaces.",
            "focus": [
              "# Address: 10.96.12.44"
            ]
          },
          {
            "at": "convention through labels",
            "occurrence": 1,
            "annotation": "Some cluster-scoped objects are still namespaced by convention through labels or admission, but those rules are policy, not a guarantee of the core API server.",
            "focus": [
              "# Server: 10.96.0.10"
            ]
          }
        ]
      }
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
