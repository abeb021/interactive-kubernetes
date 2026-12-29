import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const deliveryChapter: Chapter = {
  "id": "k8s-17-delivery",
  "order": 17,
  "level": "architect",
  "concept": "Delivery",
  "title": "GitOps and progressive delivery",
  "subtitle": "GitOps reconciles cluster state from Git, while progressive delivery exposes changes to a fraction of traffic.",
  "minutes": 10,
  "objectives": [
    "Explain pull-based GitOps reconciliation and drift correction.",
    "Compare canary, blue-green and shadow deployment strategies.",
    "Design automated analysis and rollback around health signals."
  ],
  "commands": [
    {
      "label": "Argo CD applications",
      "command": "kubectl get applications -n argocd"
    },
    {
      "label": "Flux kustomizations",
      "command": "kubectl get kustomizations -n flux-system"
    },
    {
      "label": "Rollout status",
      "command": "kubectl argo rollouts get rollout web"
    },
    {
      "label": "Promote rollout",
      "command": "kubectl argo rollouts promote web"
    },
    {
      "label": "Abort rollout",
      "command": "kubectl argo rollouts abort web"
    }
  ],
  "checkpoint": {
    "question": "A GitOps controller is configured with automated sync and self-healing. An engineer runs `kubectl scale deployment/web --replicas=10` against a Deployment whose Git manifest specifies 3 replicas. What happens?",
    "options": [
      "The change persists because kubectl writes directly to the API server.",
      "The controller detects drift from Git and scales the Deployment back to 3 replicas.",
      "The Deployment is deleted and recreated from the Git manifest.",
      "The controller disables self-healing until the next commit."
    ],
    "answer": 1,
    "explanation": "With self-healing enabled, the GitOps controller compares the live object with the rendered Git state and reconciles differences back to the desired state. Changes must be committed to Git and, where appropriate, fields owned by other controllers excluded with ignore rules."
  },
  "sections": [
    {
      "id": "git-as-the-source-of-truth",
      "kicker": "STEP 01 · PRINCIPLES",
      "title": "Git as the source of truth",
      "transcript": "**GitOps** treats a Git repository as the declarative source of truth for cluster state. Manifests and environment overlays are reviewed, versioned and audited like code. A reconciliation controller in the cluster continuously compares desired state in Git with live objects and applies the difference, rather than a pipeline pushing manifests from outside.\n\nBecause the controller runs inside the cluster, it needs read access to the repository and write access to the resources it manages. Pull-based delivery also avoids exposing cluster credentials to CI systems and gives every change an immutable commit history for rollback and audit.\n\n**Key points.** Desired state lives in Git and is reviewed like code. A controller inside the cluster pulls and applies changes. Commit history provides auditability and rollback."
    },
    {
      "id": "reconciliation-controllers-in-practice",
      "kicker": "STEP 02 · SYNC",
      "title": "Reconciliation controllers in practice",
      "transcript": "Argo CD models deployments as `Application` objects pointing at a Git path and cluster, while Flux uses `GitRepository`, `Kustomization` and `HelmRelease` resources. Both watch Git, render manifests with Kustomize or Helm, apply them, and report sync and health status such as `OutOfSync`, `Synced`, `Healthy` or `Degraded`.\n\nSync waves and dependency ordering let you apply CRDs, namespaces or platform add-ons before workloads. Pruning removes objects deleted from Git, and health checks evaluate workload readiness before marking a sync successful. Keep secrets out of plain Git by using Sealed Secrets, SOPS-encrypted files or an external secret store.\n\n**Key points.** Argo CD uses Application objects; Flux uses GitRepository and Kustomization. Pruning deletes resources removed from Git. Sync waves order dependencies during a sync.\n\n**Under the hood.** Sync status and health status are separate signals: `Synced` means the manifests were applied, while `Healthy` means the workloads report ready. A sync can succeed while health remains `Progressing` or `Degraded`.",
      "code": {
        "lang": "yaml",
        "label": "An Argo CD Application",
        "source": "apiVersion: argoproj.io/v1alpha1\nkind: Application\nmetadata:\n  name: web\n  namespace: argocd\nspec:\n  project: default\n  source:\n    repoURL: https://git.example.com/platform/clusters.git\n    targetRevision: main\n    path: apps/web/overlays/prod\n  destination:\n    server: https://kubernetes.default.svc\n    namespace: web\n  syncPolicy:\n    automated:\n      prune: true\n      selfHeal: true",
        "baseReveal": 3,
        "steps": [
          {
            "at": "kustomization and helmrelease",
            "occurrence": 1,
            "annotation": "Argo CD uses Application objects; Flux uses GitRepository and Kustomization.",
            "reveal": 5,
            "focus": [
              "apiVersion: argoproj.io/v1alpha1",
              "kind: Application",
              "metadata:",
              "name: web",
              "namespace: argocd"
            ]
          },
          {
            "at": "platform add-ons before",
            "occurrence": 1,
            "annotation": "Pruning deletes resources removed from Git.",
            "reveal": 9,
            "focus": [
              "spec:",
              "project: default",
              "source:",
              "repoURL: https://git.example.com/platform/clusters.git"
            ]
          },
          {
            "at": "key points argo",
            "occurrence": 1,
            "annotation": "Sync waves order dependencies during a sync.",
            "reveal": 14,
            "focus": [
              "targetRevision: main",
              "path: apps/web/overlays/prod",
              "destination:",
              "server: https://kubernetes.default.svc",
              "namespace: web"
            ]
          },
          {
            "at": "manifests were applied",
            "occurrence": 1,
            "annotation": "Sync status and health status are separate signals: Synced means the manifests were applied, while Healthy means the workloads report ready. A sync can succeed while health remains Progressing or Degraded.",
            "reveal": 18,
            "focus": [
              "syncPolicy:",
              "automated:",
              "prune: true",
              "selfHeal: true"
            ]
          }
        ]
      }
    },
    {
      "id": "drift-detection-and-self-healing",
      "kicker": "STEP 03 · DRIFT",
      "title": "Drift detection and self-healing",
      "transcript": "Drift is any difference between Git and the live cluster, whether from a manual `kubectl edit`, a hotfix or a controller defaulting a field. With automated sync and self-healing enabled, the GitOps controller reverts drift back to the committed state, which keeps the cluster reproducible but requires everyone to change state through Git.\n\nSome fields are legitimately managed by other controllers, such as autoscaler replica counts or certificate controller annotations. Use ignore rules for those fields rather than disabling self-heal globally. Schema migrations and one-off operations still need a controlled path, documented so operators do not fight the reconciler.\n\n**Key points.** Self-heal reverts manual cluster edits to the Git version. Ignore rules cover fields owned by other controllers. Manual hotfixes must be back-ported to Git to avoid immediate reversion."
    },
    {
      "id": "canary-blue-green-and-shadow-traffic",
      "kicker": "STEP 04 · PROGRESSIVE",
      "title": "Canary, blue-green and shadow traffic",
      "transcript": "**Progressive delivery** exposes a new version gradually and measures it before full rollout. A canary sends a small percentage of traffic to the new pods, checks metrics and logs, and increases weight step by step. Blue-green runs the new version alongside the old and switches traffic at once, enabling instant cutback. Shadow or mirrored traffic copies real requests to the new version without returning its responses to users.\n\nTools such as Argo Rollouts and Flagger implement these strategies on top of Deployments or Services by creating extra ReplicaSets and adjusting Service selectors or gateway traffic splits. Gateway API and service meshes can also drive weight-based traffic splitting, while feature flags decouple deploy from release at the application layer.\n\n**Key points.** Canary shifts a fraction of traffic; blue-green switches at once. Shadow traffic mirrors requests without affecting user responses. Feature flags separate deployment from feature release.",
      "code": {
        "lang": "bash",
        "label": "Driving a rollout with the Argo Rollouts plugin",
        "source": "kubectl argo rollouts get rollout web --watch\nkubectl argo rollouts promote web\nkubectl argo rollouts abort web",
        "steps": [
          {
            "at": "small percentage of",
            "occurrence": 1,
            "annotation": "Canary shifts a fraction of traffic; blue-green switches at once.",
            "focus": [
              "kubectl argo rollouts get rollout web --watch"
            ]
          },
          {
            "at": "argo rollouts and",
            "occurrence": 1,
            "annotation": "Shadow traffic mirrors requests without affecting user responses.",
            "focus": [
              "kubectl argo rollouts promote web"
            ]
          },
          {
            "at": "traffic blue-green switches",
            "occurrence": 1,
            "annotation": "Feature flags separate deployment from feature release.",
            "focus": [
              "kubectl argo rollouts abort web"
            ]
          }
        ]
      }
    },
    {
      "id": "automated-analysis-and-rollback",
      "kicker": "STEP 05 · SAFETY",
      "title": "Automated analysis and rollback",
      "transcript": "A progressive rollout is only as safe as its verification. Analysis runs query error rate, latency, saturation or custom metrics at each step; failed analysis automatically aborts the rollout and shifts traffic back to the stable version. Manual approval gates can sit between steps for higher-risk changes.\n\nHealth checks should reflect user experience rather than pod liveness alone. Pair GitOps rollback, by reverting the commit, with controller rollback so recovery is both fast and auditable. The end state is a delivery system where every change is reviewed in Git, deployed gradually, measured automatically and reversible in minutes.\n\n**Key points.** Analysis gates decide whether a rollout advances or aborts. Failed analysis should automatically return traffic to the stable version. Git revert plus controller rollback keeps recovery auditable.\n\n**Under the hood.** Progressive delivery controllers manage extra ReplicaSets and Services, so GitOps tooling should be configured to ignore the fields those controllers own, such as replica counts and selector patches, to avoid sync fights."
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
