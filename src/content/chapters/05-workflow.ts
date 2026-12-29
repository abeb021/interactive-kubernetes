import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const workflowChapter: Chapter = {
  "id": "k8s-05-workflow",
  "order": 5,
  "level": "foundations",
  "concept": "Workflow",
  "title": "The declarative kubectl workflow",
  "subtitle": "Move from one-off commands to versioned manifests, validated applies and watchful verification.",
  "minutes": 9,
  "objectives": [
    "Choose between imperative commands and declarative manifests.",
    "Validate changes with dry runs, diff and schema docs before applying.",
    "Use rollout status, events and version control to verify and recover."
  ],
  "commands": [
    {
      "label": "Dry run server-side",
      "command": "kubectl apply --dry-run=server -f deployment.yaml"
    },
    {
      "label": "Preview changes",
      "command": "kubectl diff -f deployment.yaml"
    },
    {
      "label": "Apply server-side",
      "command": "kubectl apply --server-side --field-manager=manual -f deployment.yaml"
    },
    {
      "label": "Watch rollout",
      "command": "kubectl rollout status deployment/web"
    },
    {
      "label": "Recent events",
      "command": "kubectl get events --sort-by=.lastTimestamp | tail -20"
    },
    {
      "label": "Rollback",
      "command": "kubectl rollout undo deployment/web"
    }
  ],
  "checkpoint": {
    "question": "You want to see exactly what fields applying a Deployment manifest will change before the change is persisted. Which command is designed for that?",
    "options": [
      "kubectl apply --dry-run=client -f deployment.yaml",
      "kubectl diff -f deployment.yaml",
      "kubectl replace -f deployment.yaml",
      "kubectl explain deployment.spec"
    ],
    "answer": 1,
    "explanation": "`kubectl diff` sends a server-side dry-run request and prints the unified diff between the live object and the proposed change, while still running validation and admission. Client-side dry run only checks local syntax and does not compare with the live object."
  },
  "sections": [
    {
      "id": "imperative-vs-declarative",
      "kicker": "STEP 01 · MODEL",
      "title": "Imperative vs declarative",
      "transcript": "Imperative commands such as `kubectl run` or `kubectl scale` change the cluster directly and are useful for exploration and debugging. Declarative workflows keep desired state in files, apply them with `kubectl apply` or a GitOps controller, and let controllers reconcile the difference. The manifest becomes reviewable, diffable and reproducible.\n\nA declarative file records intent, not just a mutation. When you scale a Deployment by editing `replicas` in the manifest and re-applying, the file stays the source of truth. When you run `kubectl scale` alone, the file drifts away from the cluster.\n\n**Key points.** Imperative commands are for exploration; manifests are for durable state. Declarative apply converges repeated runs to the same result. Any manual change not reflected in files is drift waiting to be reverted."
    },
    {
      "id": "author-and-validate-before-you-apply",
      "kicker": "STEP 02 · CHECK",
      "title": "Author and validate before you apply",
      "transcript": "Start from a known-good manifest or generate one with `--dry-run=client -o yaml`. Check field names and defaults with `kubectl explain`, then run a client-side dry run for syntax and a server-side dry run to exercise admission, validation and defaulting without persisting anything.\n\n`kubectl diff -f` shows the change the server would apply. Reading that diff before applying catches accidental deletions, unexpected defaulted fields and image tag changes. For environment-specific overlays, Kustomize builds the final manifest locally so the output can be reviewed and diffed.\n\n**Key points.** Client dry run checks syntax; server dry run also runs admission. `kubectl diff` previews the server-side change without saving it. `kubectl explain` documents fields from the cluster’s own schemas.",
      "code": {
        "lang": "bash",
        "label": "Validate, diff, then apply",
        "source": "kubectl apply --dry-run=client -f deployment.yaml -o yaml > /dev/null\nkubectl apply --dry-run=server -f deployment.yaml\nkubectl diff -f deployment.yaml\nkubectl explain deployment.spec.strategy",
        "steps": [
          {
            "at": "field names and",
            "occurrence": 1,
            "annotation": "Client dry run checks syntax; server dry run also runs admission.",
            "focus": [
              "kubectl apply --dry-run=client -f deployment.yaml -o yaml > /dev/null",
              "kubectl apply --dry-run=server -f deployment.yaml"
            ]
          },
          {
            "at": "applying catches accidental",
            "occurrence": 1,
            "annotation": "kubectl diff previews the server-side change without saving it.",
            "focus": [
              "kubectl diff -f deployment.yaml"
            ]
          },
          {
            "at": "previews the server-side",
            "occurrence": 1,
            "annotation": "kubectl explain documents fields from the cluster’s own schemas.",
            "focus": [
              "kubectl explain deployment.spec.strategy"
            ]
          }
        ]
      }
    },
    {
      "id": "apply-with-ownership-in-mind",
      "kicker": "STEP 03 · APPLY",
      "title": "Apply with ownership in mind",
      "transcript": "`kubectl apply` performs a patch against the live object. Client-side apply computes a three-way merge using the last-applied-configuration annotation, while **server-side apply** moves field ownership tracking to the API server, works without the annotation, and reports conflicts when another field manager owns a changed field.\n\nPass `--server-side` with a meaningful `--field-manager` in automation. Conflicts are signals, not noise: decide which manager should own the field, then use `--force-conflicts` only when you intend to take ownership. `kubectl create` fails if the object exists; `kubectl replace` overwrites the full spec.\n\n**Key points.** Server-side apply tracks field ownership on the server. Use a stable field manager name per automation system. Fix apply conflicts by deciding ownership, not by blind force.\n\n**Under the hood.** Client-side apply stores the previously applied manifest in an annotation, which can grow large and diverge from other writers. Server-side apply avoids that annotation and handles concurrent writers more predictably.",
      "code": {
        "lang": "bash",
        "label": "Server-side apply with explicit ownership",
        "source": "kubectl apply --server-side --field-manager=platform-ci -f deployment.yaml\n# error: Apply failed with 1 conflict: conflict with \"kubectl-client-side-apply\" using apps/v1: .spec.replicas\nkubectl apply --server-side --field-manager=platform-ci --force-conflicts -f deployment.yaml",
        "steps": [
          {
            "at": "last-applied-configuration annotation while",
            "occurrence": 1,
            "annotation": "Server-side apply tracks field ownership on the server.",
            "focus": [
              "kubectl apply --server-side --field-manager=platform-ci -f deployment.yaml",
              "# error: Apply failed with 1 conflict: conflict with \"kubectl-client-side-apply\" using apps/v1: .spec.replicas",
              "kubectl apply --server-side --field-manager=platform-ci --force-conflicts -f deployment.yaml"
            ]
          },
          {
            "at": "signals not noise",
            "occurrence": 1,
            "annotation": "Use a stable field manager name per automation system.",
            "focus": [
              "# error: Apply failed with 1 conflict: conflict with \"kubectl-client-side-apply\" using apps/v1: .spec.replicas"
            ]
          },
          {
            "at": "tracks field ownership",
            "occurrence": 1,
            "annotation": "Fix apply conflicts by deciding ownership, not by blind force.",
            "focus": [
              "kubectl apply --server-side --field-manager=platform-ci -f deployment.yaml",
              "# error: Apply failed with 1 conflict: conflict with \"kubectl-client-side-apply\" using apps/v1: .spec.replicas",
              "kubectl apply --server-side --field-manager=platform-ci --force-conflicts -f deployment.yaml"
            ]
          },
          {
            "at": "annotation which can",
            "occurrence": 1,
            "annotation": "Client-side apply stores the previously applied manifest in an annotation, which can grow large and diverge from other writers. Server-side apply avoids that annotation and handles concurrent writers more predictably.",
            "focus": [
              "kubectl apply --server-side --field-manager=platform-ci -f deployment.yaml",
              "# error: Apply failed with 1 conflict: conflict with \"kubectl-client-side-apply\" using apps/v1: .spec.replicas",
              "kubectl apply --server-side --field-manager=platform-ci --force-conflicts -f deployment.yaml"
            ]
          }
        ]
      }
    },
    {
      "id": "watch-the-cluster-converge",
      "kicker": "STEP 04 · VERIFY",
      "title": "Watch the cluster converge",
      "transcript": "An apply returns after the API server stores the object, not after the workload is healthy. Verify with `kubectl rollout status` for workloads, `kubectl get -w` or `kubectl wait` for conditions, and `kubectl describe` or `kubectl get events` for the events behind a stalled rollout.\n\nReadiness and progress conditions tell you whether controllers have acted on your change. A successful apply with a pod stuck in `Pending` or `CrashLoopBackOff` is a failed change, not a finished one.\n\n**Key points.** Apply success only means the API server accepted the object. `rollout status` and `kubectl wait` verify convergence. Events explain why a controller or scheduler did not make progress.",
      "code": {
        "lang": "bash",
        "label": "Verify the rollout",
        "source": "kubectl rollout status deployment/web --timeout=120s\nkubectl get pods -l app=web -w\nkubectl get events --sort-by=.lastTimestamp | tail -20",
        "steps": [
          {
            "at": "workload is healthy",
            "occurrence": 1,
            "annotation": "Apply success only means the API server accepted the object.",
            "focus": [
              "kubectl rollout status deployment/web --timeout=120s"
            ]
          },
          {
            "at": "controllers have acted",
            "occurrence": 1,
            "annotation": "rollout status and kubectl wait verify convergence.",
            "focus": [
              "kubectl rollout status deployment/web --timeout=120s"
            ]
          },
          {
            "at": "kubectl wait verify",
            "occurrence": 1,
            "annotation": "Events explain why a controller or scheduler did not make progress.",
            "focus": [
              "kubectl get events --sort-by=.lastTimestamp | tail -20"
            ]
          }
        ]
      }
    },
    {
      "id": "version-roll-back-and-package",
      "kicker": "STEP 05 · RECOVER",
      "title": "Version, roll back and package",
      "transcript": "Keep manifests in Git and review changes through pull requests so every cluster change has an audit trail. When a workload regresses, `kubectl rollout undo` returns to the previous ReplicaSet. With GitOps, reverting the commit lets the controller restore the previous state.\n\nKustomize handles overlays through bases and patches without templating, while Helm packages parameterized manifests as versioned charts with release state. Both produce Kubernetes YAML. The important discipline is that the rendered output is deterministic and reviewed before it reaches the server.\n\n**Key points.** Commit manifests and review changes like application code. `rollout undo` is fast incident recovery; revert Git for durable state. Kustomize and Helm generate manifests; the cluster still stores plain objects.\n\n**Under the hood.** Helm stores release revisions as Secrets or ConfigMaps in the release namespace, which is why `helm rollback` works without Git history. GitOps pipelines often render charts during reconciliation instead of running `helm install` directly."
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
