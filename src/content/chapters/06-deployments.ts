import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const deploymentsChapter: Chapter = {
  "id": "k8s-06-deployments",
  "order": 6,
  "level": "operator",
  "concept": "Deployments",
  "title": "Deployments and rolling updates",
  "subtitle": "Deployments manage ReplicaSets to roll out new pod templates gradually, without dropping capacity.",
  "minutes": 11,
  "objectives": [
    "Explain the Deployment, ReplicaSet and Pod ownership chain.",
    "Configure rolling update parameters and readiness gating.",
    "Inspect, pause and undo rollouts with kubectl."
  ],
  "labId": "rollout",
  "commands": [
    {
      "label": "Rollout status",
      "command": "kubectl rollout status deployment/web"
    },
    {
      "label": "Revision history",
      "command": "kubectl rollout history deployment/web"
    },
    {
      "label": "Trigger restart",
      "command": "kubectl rollout restart deployment/web"
    },
    {
      "label": "Pause rollout",
      "command": "kubectl rollout pause deployment/web"
    },
    {
      "label": "Undo rollout",
      "command": "kubectl rollout undo deployment/web"
    },
    {
      "label": "Scale deployment",
      "command": "kubectl scale deployment/web --replicas=4"
    }
  ],
  "checkpoint": {
    "question": "A Deployment uses `RollingUpdate` with `maxUnavailable: 0` and `maxSurge: 1`. New pods start, but their readiness probes keep failing. What happens to the rollout?",
    "options": [
      "The Deployment scales down all old pods immediately and keeps retrying the new ones.",
      "Old pods stay at full capacity and the rollout stops making progress until it hits `progressDeadlineSeconds`.",
      "The controller automatically reverts to the previous ReplicaSet after one failed probe.",
      "Kubelet restarts the old pods in place with the new image."
    ],
    "answer": 1,
    "explanation": "With `maxUnavailable: 0`, old pods are only removed as new pods become available. Unready new pods never satisfy that condition, so old capacity remains and the rollout stalls, eventually reporting `ProgressDeadlineExceeded` unless something is fixed or rolled back."
  },
  "sections": [
    {
      "id": "deployments-own-replicasets",
      "kicker": "STEP 01 · OWNERSHIP",
      "title": "Deployments own ReplicaSets",
      "transcript": "A **Deployment** declares a pod template and a replica count, and creates a **ReplicaSet** for each template revision. The ReplicaSet controller keeps the desired number of pods running. When the template changes, the Deployment creates a new ReplicaSet and shifts replicas from the old one to the new one according to its update strategy.\n\nPods are named with the ReplicaSet’s pod-template hash, which is why a new template produces new pods rather than mutating existing ones. The Deployment’s `spec.selector` must match the pod template labels and is immutable after creation.\n\n**Key points.** Deployments manage ReplicaSets; ReplicaSets manage Pods. Each pod template change creates a new ReplicaSet and new pod names. The selector and pod template labels must agree."
    },
    {
      "id": "rollingupdate-and-recreate-strategies",
      "kicker": "STEP 02 · STRATEGY",
      "title": "RollingUpdate and Recreate strategies",
      "transcript": "`RollingUpdate` is the default strategy. `maxSurge` caps how many extra pods may exist above the desired count, and `maxUnavailable` caps how many pods may be unavailable during the rollout; both default to 25%. Setting `maxUnavailable: 0` with a positive surge gives a zero-downtime rollout as long as new pods become ready.\n\n`Recreate` kills all old pods before creating new ones. That is useful for workloads that cannot run two versions at once or require exclusive access to a volume, at the cost of downtime. Both parameters accept percentages or absolute integers.\n\n**Key points.** `maxSurge` trades extra capacity for speed; `maxUnavailable` trades availability. `maxUnavailable: 0` still allows a stuck new pod to block the rollout. `Recreate` intentionally introduces downtime.",
      "code": {
        "lang": "yaml",
        "label": "Rolling update settings",
        "source": "spec:\n  strategy:\n    type: RollingUpdate\n    rollingUpdate:\n      maxSurge: 1\n      maxUnavailable: 0\n  minReadySeconds: 10\n  progressDeadlineSeconds: 300",
        "steps": [
          {
            "at": "above the desired",
            "occurrence": 1,
            "annotation": "maxSurge trades extra capacity for speed; maxUnavailable trades availability.",
            "focus": [
              "maxSurge: 1",
              "maxUnavailable: 0"
            ]
          },
          {
            "at": "ones that is",
            "occurrence": 1,
            "annotation": "maxUnavailable: 0 still allows a stuck new pod to block the rollout.",
            "focus": [
              "maxUnavailable: 0"
            ]
          },
          {
            "at": "maxunavailable 0 still",
            "occurrence": 1,
            "annotation": "Recreate intentionally introduces downtime.",
            "focus": [
              "minReadySeconds: 10",
              "progressDeadlineSeconds: 300"
            ]
          }
        ]
      }
    },
    {
      "id": "readiness-gates-the-rollout",
      "kicker": "STEP 03 · TRAFFIC",
      "title": "Readiness gates the rollout",
      "transcript": "A new pod is only counted as available when it is `Ready`. That requires its readiness probe to pass and, when configured, `minReadySeconds` to elapse without the pod becoming unready. Until then, the Deployment will not scale down old pods beyond the `maxUnavailable` budget.\n\nReadiness also controls Service endpoints: a pod that is running but not ready is removed from EndpointSlices, so users do not receive traffic during warm-up or after a dependency failure. Without a readiness probe, Kubernetes assumes a running container is ready as soon as it starts.\n\n**Key points.** The rollout waits for ready pods before removing old capacity. Readiness removes pods from traffic without restarting them. `minReadySeconds` stabilizes readiness before counting a pod available.\n\n**Under the hood.** The Deployment controller sets a `Progressing` condition and adds the `NewReplicaSetAvailable` reason when the rollout completes. A rollout is complete only when the new ReplicaSet reaches the desired replica count and old ReplicaSets scale to zero."
    },
    {
      "id": "revisions-progress-deadlines-and-rollback",
      "kicker": "STEP 04 · CONTROL",
      "title": "Revisions, progress deadlines and rollback",
      "transcript": "Each template change creates a new revision, and the Deployment keeps old ReplicaSets up to `revisionHistoryLimit` for rollback. `kubectl rollout history` lists revisions; `kubectl rollout undo --to-revision` restores one by scaling it up and the current one down under the same rollout strategy.\n\n`progressDeadlineSeconds` marks a rollout as failed if it makes no progress for that long, setting the `Progressing=False` condition with reason `ProgressDeadlineExceeded`. The Deployment controller does not automatically roll back on that condition; automation or an operator must act on it.\n\n**Key points.** Old ReplicaSets enable fast rollback without rebuilding pods from scratch. `progressDeadlineSeconds` marks failure; it does not revert by itself. Annotate change causes so `rollout history` is readable.\n\n**Under the hood.** The change-cause annotation is metadata on the Deployment template, not a controller input. It is copied to each revision so `rollout history` can show why a revision existed, which helps during incident review.",
      "code": {
        "lang": "bash",
        "label": "Rollout inspection and undo",
        "source": "kubectl rollout status deployment/web\nkubectl rollout history deployment/web\nkubectl annotate deployment/web kubernetes.io/change-cause=\"nginx:1.27\"\nkubectl rollout undo deployment/web --to-revision=3\nkubectl rollout pause deployment/web && kubectl rollout resume deployment/web",
        "steps": [
          {
            "at": "rollback kubectl rollout",
            "occurrence": 1,
            "annotation": "Old ReplicaSets enable fast rollback without rebuilding pods from scratch.",
            "focus": [
              "kubectl rollout status deployment/web",
              "kubectl rollout history deployment/web"
            ]
          },
          {
            "at": "progress for that",
            "occurrence": 1,
            "annotation": "progressDeadlineSeconds marks failure; it does not revert by itself.",
            "focus": [
              "kubectl annotate deployment/web kubernetes.io/change-cause=\"nginx:1.27\"",
              "kubectl rollout undo deployment/web --to-revision=3"
            ]
          },
          {
            "at": "rebuilding pods from",
            "occurrence": 1,
            "annotation": "Annotate change causes so rollout history is readable.",
            "focus": [
              "kubectl rollout history deployment/web",
              "kubectl rollout pause deployment/web && kubectl rollout resume deployment/web"
            ]
          },
          {
            "at": "input it is",
            "occurrence": 1,
            "annotation": "The change-cause annotation is metadata on the Deployment template, not a controller input. It is copied to each revision so rollout history can show why a revision existed, which helps during incident review.",
            "focus": [
              "kubectl rollout history deployment/web",
              "kubectl rollout pause deployment/web && kubectl rollout resume deployment/web"
            ]
          }
        ]
      }
    },
    {
      "id": "debugging-a-stuck-rollout",
      "kicker": "STEP 05 · FAILURE",
      "title": "Debugging a stuck rollout",
      "transcript": "A rollout stalls most often because new pods never become ready: a bad image tag causes `ImagePullBackOff`, a crash on startup causes `CrashLoopBackOff`, a failed readiness probe keeps pods unready, or insufficient resources leave them `Pending`. `kubectl describe deployment` and `kubectl get rs,pods` show which ReplicaSet is short and why.\n\n`kubectl rollout pause` freezes further changes while you inspect, and `kubectl rollout restart` performs a controlled template change that recreates pods without editing the manifest. `kubectl rollout undo` is the fastest recovery; the durable fix is correcting the manifest in Git.\n\n**Key points.** Check the new ReplicaSet and its pods for readiness and events. `pause` stops the controller from making further changes mid-investigation. `undo` restores service quickly; fix Git immediately afterward.",
      "code": {
        "lang": "bash",
        "label": "Inspect a stalled rollout",
        "source": "kubectl get deployment,rs,pods -l app=web\nkubectl describe deployment web | tail -20\nkubectl describe pod web-5f8c9d7b6-2xk4p | tail -20",
        "steps": [
          {
            "at": "tag causes imagepullbackoff",
            "occurrence": 1,
            "annotation": "Check the new ReplicaSet and its pods for readiness and events.",
            "focus": [
              "kubectl get deployment,rs,pods -l app=web"
            ]
          },
          {
            "at": "kubectl rollout restart",
            "occurrence": 1,
            "annotation": "pause stops the controller from making further changes mid-investigation.",
            "focus": [
              "kubectl describe deployment web | tail -20"
            ]
          },
          {
            "at": "pause stops the",
            "occurrence": 1,
            "annotation": "undo restores service quickly; fix Git immediately afterward.",
            "focus": [
              "kubectl describe pod web-5f8c9d7b6-2xk4p | tail -20"
            ]
          }
        ]
      }
    },
    {
      "id": "lab",
      "kicker": "Hands-on",
      "title": "Drive the mechanism yourself",
      "transcript": "Now move from reading to operating. This live lab runs entirely in your browser — nothing here can touch a real cluster.\n\n**Try it.** Drive a rolling update and rollback tick by tick with adjustable replicas, maxSurge and maxUnavailable, watching ReplicaSets create and terminate pods.\n\nChange the inputs, break the setup on purpose, and replay the scenario until the rules feel obvious. The lab stays interactive alongside the chapter, and it also has a standalone page under Labs.",
      "labId": "rollout"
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
