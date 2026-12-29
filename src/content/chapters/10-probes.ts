import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const probesChapter: Chapter = {
  "id": "k8s-10-probes",
  "order": 10,
  "level": "operator",
  "concept": "Health",
  "title": "Probes and pod lifecycle",
  "subtitle": "Probes tell kubelet when to restart a container and when to send it traffic; termination tells it how to stop cleanly.",
  "minutes": 10,
  "objectives": [
    "Choose liveness, readiness and startup probes for the right failure modes.",
    "Tune threshold and timing fields for reliable detection.",
    "Explain graceful termination and how probes interact with endpoint removal."
  ],
  "labId": "probes",
  "commands": [
    {
      "label": "Pod details and events",
      "command": "kubectl describe pod api-7d9c8b6f5-x2k9p"
    },
    {
      "label": "Previous logs",
      "command": "kubectl logs api-7d9c8b6f5-x2k9p --previous"
    },
    {
      "label": "Watch pod phase",
      "command": "kubectl get pod api-7d9c8b6f5-x2k9p -w"
    },
    {
      "label": "Delete gracefully",
      "command": "kubectl delete pod api-7d9c8b6f5-x2k9p --grace-period=30"
    }
  ],
  "checkpoint": {
    "question": "An API pod has a readiness probe that checks its downstream database. The database has a brief outage, then recovers. What happens to the pod?",
    "options": [
      "Kubelet restarts the container repeatedly until the database recovers.",
      "The pod is removed from Service endpoints while the probe fails, then re-added after recovery without a restart.",
      "The pod is deleted and recreated by the ReplicaSet with a new IP.",
      "The pod stays in the EndpointSlice and continues receiving traffic the whole time."
    ],
    "answer": 1,
    "explanation": "Readiness failures only affect traffic routing: the pod is marked not ready, removed from EndpointSlices, and re-added when the probe succeeds again. Only liveness failures restart the container, and it is best practice not to let a deep dependency check drive liveness."
  },
  "sections": [
    {
      "id": "three-probes-two-different-effects",
      "kicker": "STEP 01 · CONCEPTS",
      "title": "Three probes, two different effects",
      "transcript": "**Readiness** answers whether a container should receive traffic right now; failure removes its pod IP from EndpointSlices without restarting it. **Liveness** answers whether the process is healthy enough to keep running; failure restarts the container in place. **Startup** protects slow-starting apps by disabling liveness and readiness checks until the startup probe succeeds once.\n\nKubelet runs all probes on the node. A container with no readiness probe is considered ready as soon as it is running, and a container with no liveness probe is never restarted for failing health. It only restarts if the process exits, according to the pod’s restart policy.\n\n**Key points.** Readiness gates traffic; liveness triggers restarts; startup delays both. A pod without a readiness probe is ready as soon as it is running. Use startup probes for slow boots instead of long-lived liveness delays."
    },
    {
      "id": "probe-mechanisms-and-timing",
      "kicker": "STEP 02 · MECHANICS",
      "title": "Probe mechanisms and timing",
      "transcript": "A probe can make an `httpGet` request, open a `tcpSocket`, run a command with `exec`, or call a `grpc` health check. `initialDelaySeconds` delays the first check, `periodSeconds` sets the interval, `timeoutSeconds` bounds each attempt, and `failureThreshold` sets consecutive failures before action. `successThreshold` is 1 by default and must be 1 for liveness and startup probes.\n\nStartup probes budget roughly `failureThreshold * periodSeconds` before failing, so a slow boot can be allowed several minutes without loosening liveness checks for the rest of the pod’s life. Keep liveness probes shallow: an endpoint that checks downstream databases turns a dependency blip into a restart storm.\n\n**Key points.** HTTP, TCP, exec and gRPC are the supported probe actions. `failureThreshold` consecutive failures trigger the probe action. Liveness should test process health, not deep dependency chains.\n\n**Under the hood.** Kubelet starts executing probes only after the container is running, and `initialDelaySeconds` counts from container start. For slow boots, a startup probe is usually clearer than a long initial delay repeated on both liveness and readiness.",
      "code": {
        "lang": "yaml",
        "label": "Readiness, liveness and startup probes",
        "source": "containers:\n  - name: api\n    image: registry.example.com/api:1.4.2\n    ports:\n      - name: http\n        containerPort: 8080\n    startupProbe:\n      httpGet:\n        path: /healthz\n        port: http\n      periodSeconds: 2\n      failureThreshold: 30\n    livenessProbe:\n      httpGet:\n        path: /healthz\n        port: http\n      periodSeconds: 10\n      failureThreshold: 3\n    readinessProbe:\n      httpGet:\n        path: /ready\n        port: http\n      periodSeconds: 5\n      failureThreshold: 2",
        "baseReveal": 3,
        "steps": [
          {
            "at": "health check initialdelayseconds",
            "occurrence": 1,
            "annotation": "HTTP, TCP, exec and gRPC are the supported probe actions.",
            "reveal": 6,
            "focus": [
              "containers:",
              "- name: api",
              "image: registry.example.com/api:1.4.2",
              "ports:",
              "- name: http",
              "containerPort: 8080"
            ]
          },
          {
            "at": "failing so a",
            "occurrence": 1,
            "annotation": "failureThreshold consecutive failures trigger the probe action.",
            "reveal": 12,
            "focus": [
              "startupProbe:",
              "httpGet:",
              "path: /healthz",
              "port: http",
              "periodSeconds: 2",
              "failureThreshold: 30"
            ]
          },
          {
            "at": "tcp exec and",
            "occurrence": 1,
            "annotation": "Liveness should test process health, not deep dependency chains.",
            "reveal": 18,
            "focus": [
              "livenessProbe:",
              "httpGet:",
              "path: /healthz",
              "port: http",
              "periodSeconds: 10",
              "failureThreshold: 3"
            ]
          },
          {
            "at": "container start for",
            "occurrence": 1,
            "annotation": "Kubelet starts executing probes only after the container is running, and initialDelaySeconds counts from container start. For slow boots, a startup probe is usually clearer than a long initial delay repeated on both liveness and readiness.",
            "reveal": 24,
            "focus": [
              "readinessProbe:",
              "httpGet:",
              "path: /ready",
              "port: http",
              "periodSeconds: 5",
              "failureThreshold: 2"
            ]
          }
        ]
      }
    },
    {
      "id": "when-liveness-restarts-a-container",
      "kicker": "STEP 03 · LIVENESS",
      "title": "When liveness restarts a container",
      "transcript": "After `failureThreshold` consecutive liveness failures, kubelet kills the container and the container runtime restarts it in the same pod. The pod’s `restartCount` increments and the container state shows `Waiting` with reason `CrashLoopBackOff` while kubelet backs off between attempts. The pod IP and name stay the same.\n\n`CrashLoopBackOff` is a symptom, not a cause: it can come from an application crash, a failed liveness probe, missing configuration or an OOM kill. `kubectl describe pod` shows the last state and exit code, and `kubectl logs --previous` shows logs from the crashed instance.\n\n**Key points.** Liveness failure restarts the container inside the same pod. Restart backoff appears as `CrashLoopBackOff`. `--previous` logs are essential when the current container is new.",
      "code": {
        "lang": "bash",
        "label": "Inspect a restart loop",
        "source": "kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A8 \"Last State\"\nkubectl logs api-7d9c8b6f5-x2k9p -c api --previous\nkubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.containerStatuses[0].restartCount}'",
        "steps": [
          {
            "at": "restarts it in",
            "occurrence": 1,
            "annotation": "Liveness failure restarts the container inside the same pod.",
            "focus": [
              "kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A8 \"Last State\"",
              "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.containerStatuses[0].restartCount}'"
            ]
          },
          {
            "at": "application crash a",
            "occurrence": 1,
            "annotation": "Restart backoff appears as CrashLoopBackOff.",
            "focus": [
              "kubectl logs api-7d9c8b6f5-x2k9p -c api --previous"
            ]
          },
          {
            "at": "pod restart backoff",
            "occurrence": 1,
            "annotation": "--previous logs are essential when the current container is new.",
            "focus": [
              "kubectl logs api-7d9c8b6f5-x2k9p -c api --previous"
            ]
          }
        ]
      }
    },
    {
      "id": "readiness-controls-traffic-not-restarts",
      "kicker": "STEP 04 · READINESS",
      "title": "Readiness controls traffic, not restarts",
      "transcript": "A readiness failure removes the pod from Service endpoints, so traffic drains away from an instance that is warming up, overloaded or unable to reach its database. When the probe passes again, the pod is re-added to EndpointSlices. Readiness can fail any number of times without restarting the container, which is exactly what you want for recoverable conditions.\n\nIf every replica fails readiness, the Service has no ready endpoints and clients get connection failures. That is preferable to routing to broken instances, but it means readiness probes should test only what the pod needs to serve traffic, not every optional dependency.\n\n**Key points.** Readiness changes endpoint membership, not container lifecycle. Recovery re-adds the pod without a restart. Probe only the dependencies required to serve requests.\n\n**Under the hood.** Readiness also affects rolling updates: a Deployment considers a pod available only after it is ready for `minReadySeconds`, so readiness failures stall rollouts rather than silently routing traffic to broken pods."
    },
    {
      "id": "graceful-termination",
      "kicker": "STEP 05 · SHUTDOWN",
      "title": "Graceful termination",
      "transcript": "When a pod is deleted or evicted, the API server marks it terminating and the EndpointSlice controller removes it from ready endpoints. Kubelet runs any `preStop` hook, then sends SIGTERM to the container and waits up to `terminationGracePeriodSeconds` (30 by default) before SIGKILL. Containers should handle SIGTERM, stop accepting new work and finish in-flight requests.\n\nEndpoint removal and SIGTERM happen concurrently, so a short `preStop` sleep is a common way to let load balancers and proxies converge before the process stops listening. A `preStop` hook that hangs consumes the grace period and ends in SIGKILL, so keep it short and reliable.\n\n**Key points.** Endpoint removal and SIGTERM race; `preStop` lets proxies catch up. After the grace period, kubelet sends SIGKILL. Exit cleanly on SIGTERM and stop accepting new connections first.",
      "code": {
        "lang": "yaml",
        "label": "Graceful shutdown settings",
        "source": "spec:\n  terminationGracePeriodSeconds: 30\n  containers:\n    - name: api\n      image: registry.example.com/api:1.4.2\n      lifecycle:\n        preStop:\n          exec:\n            command: [\"sh\", \"-c\", \"sleep 5\"]",
        "steps": [
          {
            "at": "endpointslice controller removes",
            "occurrence": 1,
            "annotation": "Endpoint removal and SIGTERM race; preStop lets proxies catch up.",
            "focus": [
              "preStop:"
            ]
          },
          {
            "at": "prestop sleep is",
            "occurrence": 1,
            "annotation": "After the grace period, kubelet sends SIGKILL.",
            "focus": [
              "- name: api",
              "image: registry.example.com/api:1.4.2",
              "lifecycle:"
            ]
          },
          {
            "at": "catch up after",
            "occurrence": 1,
            "annotation": "Exit cleanly on SIGTERM and stop accepting new connections first.",
            "focus": [
              "preStop:",
              "exec:",
              "command: [\"sh\", \"-c\", \"sleep 5\"]"
            ]
          }
        ]
      }
    },
    {
      "id": "lab",
      "kicker": "Hands-on",
      "title": "Drive the mechanism yourself",
      "transcript": "Now move from reading to operating. This live lab runs entirely in your browser — nothing here can touch a real cluster.\n\n**Try it.** Configure liveness, readiness and startup probes against a simulated app, step time forward, and watch failures remove traffic or restart the container.\n\nChange the inputs, break the setup on purpose, and replay the scenario until the rules feel obvious. The lab stays interactive alongside the chapter, and it also has a standalone page under Labs.",
      "labId": "probes"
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
