import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const objectsChapter: Chapter = {
  "id": "k8s-02-objects",
  "order": 2,
  "level": "foundations",
  "concept": "API objects",
  "title": "Objects, manifests and reconciliation",
  "subtitle": "Every Kubernetes object is a desired-state record, and every controller is a loop that drives observed status toward that spec.",
  "minutes": 9,
  "objectives": [
    "Read any manifest in terms of apiVersion, kind, metadata, spec and status.",
    "Explain how watches, work queues and reconciliation produce convergence.",
    "Use generation, observedGeneration and conditions to judge whether a controller has caught up."
  ],
  "commands": [
    {
      "label": "Apply a manifest",
      "command": "kubectl apply -f deployment.yaml"
    },
    {
      "label": "Server dry run",
      "command": "kubectl apply --dry-run=server -f deployment.yaml"
    },
    {
      "label": "Show diff",
      "command": "kubectl diff -f deployment.yaml"
    },
    {
      "label": "Inspect live object",
      "command": "kubectl get deployment web -o yaml"
    },
    {
      "label": "Explain fields",
      "command": "kubectl explain deployment.status"
    }
  ],
  "checkpoint": {
    "question": "A Deployment reports `metadata.generation: 4` while `status.observedGeneration: 3`. What does that indicate?",
    "options": [
      "The Deployment controller has not yet processed the latest spec change.",
      "The Deployment has four replicas but only three are ready.",
      "The API server failed to persist the fourth revision to etcd.",
      "The ReplicaSet controller deleted the third revision during a rollout."
    ],
    "answer": 0,
    "explanation": "`generation` increments on each spec change, and controllers copy the generation they have reconciled into `status.observedGeneration`. A lag means the controller is still working from an older view of the spec, so its status may not yet reflect your latest edit."
  },
  "sections": [
    {
      "id": "anatomy-of-an-api-object",
      "kicker": "STEP 01 · SHAPE",
      "title": "Anatomy of an API object",
      "transcript": "Every Kubernetes object shares the same envelope: `apiVersion` and `kind` identify the type, `metadata` carries the name, namespace, labels and ownership, `spec` describes the state you want, and `status` records what the system observed. You write `spec`; controllers own `status`. A Deployment is no different from a Service or a custom resource in this respect.\n\nOnly a few fields are mutable after creation. For example, a Deployment’s `spec.selector` is immutable. Immutability protects the identity and ownership relationships controllers rely on, so changing an immutable field usually means replacing the object.\n\n**Key points.** `spec` is desired state; `status` is observed state. `metadata` identifies and organizes the object. Send only the fields you own; controllers fill in the rest.",
      "code": {
        "lang": "yaml",
        "label": "A small Deployment manifest",
        "source": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\n  namespace: default\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: web\n  template:\n    metadata:\n      labels:\n        app: web\n    spec:\n      containers:\n        - name: web\n          image: nginx:1.27\n# status is written by the controller, not by you",
        "baseReveal": 4,
        "steps": [
          {
            "at": "metadata carries the",
            "occurrence": 1,
            "annotation": "spec is desired state; status is observed state.",
            "reveal": 7,
            "focus": [
              "apiVersion: apps/v1",
              "kind: Deployment",
              "metadata:",
              "name: web",
              "namespace: default",
              "spec:",
              "replicas: 2"
            ]
          },
          {
            "at": "fields are mutable",
            "occurrence": 1,
            "annotation": "metadata identifies and organizes the object.",
            "reveal": 13,
            "focus": [
              "selector:",
              "matchLabels:",
              "app: web",
              "template:",
              "metadata:",
              "labels:"
            ]
          },
          {
            "at": "identifies and organizes",
            "occurrence": 1,
            "annotation": "Send only the fields you own; controllers fill in the rest.",
            "reveal": 19,
            "focus": [
              "app: web",
              "spec:",
              "containers:",
              "- name: web",
              "image: nginx:1.27",
              "# status is written by the controller, not by you"
            ]
          }
        ]
      }
    },
    {
      "id": "types-schemas-and-discovery",
      "kicker": "STEP 02 · API MACHINERY",
      "title": "Types, schemas and discovery",
      "transcript": "The API is built from resources organized by group and version, such as `apps/v1` Deployments or `networking.k8s.io/v1` NetworkPolicies. Each has an OpenAPI schema, defaulting rules and validation, which is why `kubectl explain` and a server-side dry run catch typos before anything is stored.\n\n**CustomResourceDefinitions** add new kinds to the same machinery, and aggregated API servers can serve their own resource types. Because everything passes through one API surface with consistent semantics, tools such as GitOps controllers and client-go informers work against custom resources exactly as they do against built-ins.\n\n**Key points.** Group and version select the schema that validates an object. Defaults are applied by the API server before validation completes. Custom resources inherit the same watch, RBAC and apply behavior.\n\n**Under the hood.** Custom resources gain the spec/status split when the CRD enables the status subresource. Without it, status writes go through the main resource endpoint and conflict more easily with spec updates.",
      "code": {
        "lang": "bash",
        "label": "Inspect the schema",
        "source": "kubectl explain deployment.spec.strategy.rollingUpdate --recursive\nkubectl api-resources --namespaced=true --verbs=list",
        "steps": [
          {
            "at": "networkpolicies each has",
            "occurrence": 1,
            "annotation": "Group and version select the schema that validates an object.",
            "focus": [
              "kubectl explain deployment.spec.strategy.rollingUpdate --recursive"
            ]
          },
          {
            "at": "serve their own",
            "occurrence": 1,
            "annotation": "Defaults are applied by the API server before validation completes.",
            "focus": [
              "kubectl api-resources --namespaced=true --verbs=list"
            ]
          },
          {
            "at": "schema that validates",
            "occurrence": 1,
            "annotation": "Custom resources inherit the same watch, RBAC and apply behavior.",
            "focus": [
              "kubectl api-resources --namespaced=true --verbs=list"
            ]
          },
          {
            "at": "enables the status",
            "occurrence": 1,
            "annotation": "Custom resources gain the spec/status split when the CRD enables the status subresource. Without it, status writes go through the main resource endpoint and conflict more easily with spec updates.",
            "focus": [
              "kubectl api-resources --namespaced=true --verbs=list"
            ]
          }
        ]
      }
    },
    {
      "id": "the-reconciliation-loop",
      "kicker": "STEP 03 · CONVERGE",
      "title": "The reconciliation loop",
      "transcript": "A controller watches objects through an informer, which keeps a local cache and pushes change notifications into a work queue. For each queued key, the controller reads the latest object from the cache, compares observed state with desired state, and issues whatever writes are needed. That process is called **reconciliation**.\n\nBecause the queue is fed by current state rather than by individual transitions, duplicate or missed events do not corrupt the outcome. Re-running the loop produces the same convergence, which is what makes controllers safe to restart and safe to run concurrently under leader election.\n\n**Key points.** Watch streams keep a cache fresh; work queues deduplicate and retry. Reconcile reads current state, then acts; it does not depend on event order. Errors are retried with backoff until the loop succeeds or the object changes.\n\n**Under the hood.** Informer resync periods re-deliver every cached object at a low frequency, giving controllers a safety net against missed notifications or external drift.",
      "code": {
        "lang": "go",
        "label": "Shape of a reconcile function",
        "source": "func (c *Controller) reconcile(ctx context.Context, key string) error {\n\tdeploy, err := c.getDeployment(ctx, key)\n\tif apierrors.IsNotFound(err) {\n\t\treturn nil\n\t}\n\tif err != nil {\n\t\treturn err\n\t}\n\trs, err := c.ensureReplicaSet(ctx, deploy)\n\tif err != nil {\n\t\treturn err\n\t}\n\treturn c.updateStatus(ctx, deploy, rs)\n}",
        "baseReveal": 2,
        "steps": [
          {
            "at": "work queue for",
            "occurrence": 1,
            "annotation": "Watch streams keep a cache fresh; work queues deduplicate and retry.",
            "reveal": 4,
            "focus": [
              "func (c *Controller) reconcile(ctx context.Context, key string) error {",
              "deploy, err := c.getDeployment(ctx, key)",
              "if apierrors.IsNotFound(err) {",
              "return nil"
            ]
          },
          {
            "at": "rather than by",
            "occurrence": 1,
            "annotation": "Reconcile reads current state, then acts; it does not depend on event order.",
            "reveal": 7,
            "focus": [
              "}",
              "if err != nil {",
              "return err"
            ]
          },
          {
            "at": "streams keep a",
            "occurrence": 1,
            "annotation": "Errors are retried with backoff until the loop succeeds or the object changes.",
            "reveal": 11,
            "focus": [
              "}",
              "rs, err := c.ensureReplicaSet(ctx, deploy)",
              "if err != nil {",
              "return err"
            ]
          },
          {
            "at": "resync periods re-deliver",
            "occurrence": 1,
            "annotation": "Informer resync periods re-deliver every cached object at a low frequency, giving controllers a safety net against missed notifications or external drift.",
            "reveal": 14,
            "focus": [
              "}",
              "return c.updateStatus(ctx, deploy, rs)"
            ]
          }
        ]
      }
    },
    {
      "id": "generation-conditions-and-observedgeneration",
      "kicker": "STEP 04 · PROGRESS",
      "title": "Generation, conditions and observedGeneration",
      "transcript": "The API server increments `metadata.generation` whenever the `spec` of an object with a status subresource changes. Controllers copy the generation they have processed into `status.observedGeneration`. If `observedGeneration` lags behind `generation`, the controller has not yet reconciled your latest edit.\n\nControllers also publish `status.conditions` with fields such as `type`, `status`, `reason`, `message` and `lastTransitionTime`. Waiting for `Available=True` or `Progressing=True` at the right generation is more reliable than watching replica counts alone.\n\n**Key points.** A spec change bumps `generation`; the controller reports the handled value. Conditions summarize health with stable reasons and messages. `kubectl wait` blocks on conditions instead of sleeping.",
      "code": {
        "lang": "bash",
        "label": "Check controller progress",
        "source": "kubectl get deployment web -o jsonpath='{.metadata.generation} {.status.observedGeneration}'\nkubectl wait --for=condition=Available deployment/web --timeout=120s",
        "steps": [
          {
            "at": "object with a",
            "occurrence": 1,
            "annotation": "A spec change bumps generation; the controller reports the handled value.",
            "focus": [
              "kubectl get deployment web -o jsonpath='{.metadata.generation} {.status.observedGeneration}'"
            ]
          },
          {
            "at": "status reason message",
            "occurrence": 1,
            "annotation": "Conditions summarize health with stable reasons and messages.",
            "focus": [
              "kubectl wait --for=condition=Available deployment/web --timeout=120s"
            ]
          },
          {
            "at": "health with stable",
            "occurrence": 1,
            "annotation": "kubectl wait blocks on conditions instead of sleeping.",
            "focus": [
              "kubectl wait --for=condition=Available deployment/web --timeout=120s"
            ]
          }
        ]
      }
    },
    {
      "id": "idempotency-and-ownership",
      "kicker": "STEP 05 · OWNERSHIP",
      "title": "Idempotency and ownership",
      "transcript": "Reconciliation depends on **idempotency**: applying the same manifest twice should produce the same state. Server-side `apply` tracks field ownership per manager, so two tools editing the same object surface conflicts instead of silently overwriting each other’s fields.\n\nControllers link dependent objects with `ownerReferences`, and Kubernetes garbage collection deletes them when the owner disappears. Labels select and group objects; ownership records control their lifecycle. Finalizers pause deletion so a controller can clean up external resources before the object is removed.\n\n**Key points.** Server-side apply records which manager owns each field. `ownerReferences` drive cascading deletion; labels do not. Finalizers hold an object in `Terminating` until cleanup completes.",
      "code": {
        "lang": "yaml",
        "label": "Ownership link on a child object",
        "source": "metadata:\n  ownerReferences:\n    - apiVersion: apps/v1\n      kind: ReplicaSet\n      name: web-5f8c9d7b6\n      uid: 1f0c2b7e-9a4d-4c2f-8e11-6a2c9d3b7f04\n      controller: true\n      blockOwnerDeletion: true",
        "steps": [
          {
            "at": "state server-side apply",
            "occurrence": 1,
            "annotation": "Server-side apply records which manager owns each field.",
            "focus": [
              "metadata:",
              "ownerReferences:",
              "- apiVersion: apps/v1"
            ]
          },
          {
            "at": "owner disappears labels",
            "occurrence": 1,
            "annotation": "ownerReferences drive cascading deletion; labels do not.",
            "focus": [
              "ownerReferences:"
            ]
          },
          {
            "at": "drive cascading deletion",
            "occurrence": 1,
            "annotation": "Finalizers hold an object in Terminating until cleanup completes.",
            "focus": [
              "controller: true",
              "blockOwnerDeletion: true"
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
