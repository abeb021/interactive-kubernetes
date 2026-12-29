import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const observabilityChapter: Chapter = {
  "id": "k8s-15-observability",
  "order": 15,
  "level": "architect",
  "concept": "Observability",
  "title": "Observability and debugging",
  "subtitle": "Events, logs, metrics and traces give you the evidence to debug pods and understand system behavior.",
  "minutes": 10,
  "objectives": [
    "Locate events, container logs and resource metrics during an incident.",
    "Diagnose common pod failure states using kubectl describe and logs.",
    "Explain how metrics, dashboards and traces complement logs and events."
  ],
  "commands": [
    {
      "label": "Cluster events",
      "command": "kubectl get events -A --sort-by=.lastTimestamp"
    },
    {
      "label": "Pod events",
      "command": "kubectl describe pod api-7d9c8b6f5-x2k9p"
    },
    {
      "label": "Previous logs",
      "command": "kubectl logs api-7d9c8b6f5-x2k9p --previous"
    },
    {
      "label": "Follow logs",
      "command": "kubectl logs -f deployment/api"
    },
    {
      "label": "Ephemeral debug container",
      "command": "kubectl debug -it api-7d9c8b6f5-x2k9p --image=busybox:1.36 --target=api"
    },
    {
      "label": "Top pods",
      "command": "kubectl top pods"
    }
  ],
  "checkpoint": {
    "question": "A pod shows `CrashLoopBackOff` and `kubectl logs` on the current container has little useful output. What is the best next step?",
    "options": [
      "Delete the pod and hope it schedules on a different node.",
      "Use `kubectl logs --previous` and `kubectl describe pod` to inspect the crashed instance and exit reason.",
      "Scale the Deployment down to zero and back up.",
      "Run `kubectl top nodes` to check cluster capacity."
    ],
    "answer": 1,
    "explanation": "After a container restarts, the current container may be too new to show the failure. `--previous` reads plus `describe` events, last state and exit code expose the crash cause, such as an OOM kill, application error or failed probe."
  },
  "sections": [
    {
      "id": "the-four-signals",
      "kicker": "STEP 01 · SIGNALS",
      "title": "The four signals",
      "transcript": "**Events** are short-lived API objects emitted by controllers and kubelet: scheduling failures, image pulls, probe failures, restarts. **Logs** come from container stdout and stderr, collected by kubelet or a node agent. **Metrics** are numeric time series from cAdvisor, node exporters, kube-state-metrics and application instrumentation. **Traces** follow a request across services.\n\nEach answers a different question. Events explain what the control plane did to a pod; logs show what the process said; metrics reveal trends and saturation; traces show where latency accumulated across calls. A good debugging loop starts with describe and events, then reads logs, then checks metrics and traces.\n\n**Key points.** Events explain control-plane actions and failures. Container logs come from stdout and stderr. Metrics show trends; traces show cross-service request paths."
    },
    {
      "id": "kubectl-as-a-diagnostic-tool",
      "kicker": "STEP 02 · KUBECTL",
      "title": "Kubectl as a diagnostic tool",
      "transcript": "`kubectl get -o wide` shows nodes, IPs and restart counts at a glance; `kubectl describe` shows conditions, volumes and recent events for one object. `kubectl logs -f` follows a container, `-c` picks a container, and `--previous` reads logs from the container before the last restart, which is essential for crashes.\n\n`kubectl exec` runs commands in a container, and `kubectl debug` attaches an ephemeral container to a running pod without restarting it, or starts a copy with a debugging image for a distroless workload. `kubectl port-forward` exposes a pod or Service locally for direct testing, and `kubectl top` reads metrics-server data when installed.\n\n**Key points.** `describe` plus events is the fastest first triage step. `logs --previous` shows why the last container instance exited. `kubectl debug` adds an ephemeral container without restarting the pod.",
      "code": {
        "lang": "bash",
        "label": "A practical debugging sequence",
        "source": "kubectl describe pod api-7d9c8b6f5-x2k9p\nkubectl logs api-7d9c8b6f5-x2k9p -c api --previous\nkubectl debug -it api-7d9c8b6f5-x2k9p --image=nicolaka/netshoot --target=api\nkubectl top pods\nkubectl port-forward svc/web 8080:80",
        "steps": [
          {
            "at": "shows conditions volumes",
            "occurrence": 1,
            "annotation": "describe plus events is the fastest first triage step.",
            "focus": [
              "kubectl describe pod api-7d9c8b6f5-x2k9p"
            ]
          },
          {
            "at": "running pod without",
            "occurrence": 1,
            "annotation": "logs --previous shows why the last container instance exited.",
            "focus": [
              "kubectl logs api-7d9c8b6f5-x2k9p -c api --previous"
            ]
          },
          {
            "at": "--previous shows why",
            "occurrence": 1,
            "annotation": "kubectl debug adds an ephemeral container without restarting the pod.",
            "focus": [
              "kubectl describe pod api-7d9c8b6f5-x2k9p",
              "kubectl debug -it api-7d9c8b6f5-x2k9p --image=nicolaka/netshoot --target=api"
            ]
          }
        ]
      }
    },
    {
      "id": "common-pod-failure-states",
      "kicker": "STEP 03 · TRIAGE",
      "title": "Common pod failure states",
      "transcript": "`Pending` means the pod is not scheduled: check `FailedScheduling` events for resource shortfalls, taints, affinity or unbound PVCs. `ImagePullBackOff` and `ErrImagePull` mean the image tag is wrong, the registry is unreachable or an `imagePullSecret` is missing. `CreateContainerConfigError` usually points to a missing ConfigMap or Secret key.\n\n`CrashLoopBackOff` means a container keeps exiting: read `--previous` logs and the exit code. `OOMKilled` with exit code 137 means the memory limit was exceeded. A pod stuck in `Terminating` often has a finalizer or a node that is unreachable. `Completed` pods are normal for Jobs, while `Unknown` usually means the node stopped reporting.\n\n**Key points.** Read the event reason before guessing at an image or app bug. Exit code 137 usually signals an OOM kill or SIGKILL. A finalizer or unreachable node keeps pods Terminating.\n\n**Under the hood.** Exit code 137 means the process received SIGKILL, most often from the OOM killer after exceeding a memory limit. Exit code 143 means SIGTERM, which usually indicates a graceful termination or a liveness restart.",
      "code": {
        "lang": "bash",
        "label": "Triage common states",
        "source": "kubectl get pods -A --field-selector=status.phase=Pending\nkubectl describe pod api-7d9c8b6f5-x2k9p | grep -A12 Events\nkubectl logs api-7d9c8b6f5-x2k9p --previous\nkubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.containerStatuses[0].lastState}'",
        "steps": [
          {
            "at": "errimagepull mean the",
            "occurrence": 1,
            "annotation": "Read the event reason before guessing at an image or app bug.",
            "focus": [
              "kubectl get pods -A --field-selector=status.phase=Pending"
            ]
          },
          {
            "at": "exit code 137",
            "occurrence": 1,
            "annotation": "Exit code 137 usually signals an OOM kill or SIGKILL.",
            "focus": [
              "kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A12 Events"
            ]
          },
          {
            "at": "reason before guessing",
            "occurrence": 1,
            "annotation": "A finalizer or unreachable node keeps pods Terminating.",
            "focus": [
              "kubectl get pods -A --field-selector=status.phase=Pending"
            ]
          },
          {
            "at": "oom killer after",
            "occurrence": 1,
            "annotation": "Exit code 137 means the process received SIGKILL, most often from the OOM killer after exceeding a memory limit. Exit code 143 means SIGTERM, which usually indicates a graceful termination or a liveness restart.",
            "focus": [
              "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.containerStatuses[0].lastState}'"
            ]
          }
        ]
      }
    },
    {
      "id": "metrics-dashboards-and-alerts",
      "kicker": "STEP 04 · METRICS",
      "title": "Metrics, dashboards and alerts",
      "transcript": "metrics-server provides the CPU and memory numbers behind `kubectl top` and the HorizontalPodAutoscaler; it is not a long-term metrics store. Production observability usually runs Prometheus or a compatible system scraping kubelet and cAdvisor, node exporters, kube-state-metrics for object state, and application `/metrics` endpoints.\n\nDashboards and alerts should reflect user-facing behavior and saturation: request rate, error rate, latency and resource utilization, often called RED and USE methods. Alert on symptoms such as high error budgets or failed rollouts rather than raw CPU spikes, and keep alert rules in version control alongside the workloads they monitor.\n\n**Key points.** metrics-server powers `kubectl top` and HPA, not long-term history. kube-state-metrics exports Kubernetes object state as metrics. Alert on user-facing symptoms and keep rules in version control."
    },
    {
      "id": "logs-traces-and-correlation",
      "kicker": "STEP 05 · CORRELATION",
      "title": "Logs, traces and correlation",
      "transcript": "Container logs should go to stdout and stderr as structured JSON with a timestamp, level, service and request or trace ID. A DaemonSet collector or a node-level agent ships them to a central store such as Loki or an Elasticsearch-based stack, where retention and access control live outside the cluster.\n\nDistributed tracing with OpenTelemetry propagates trace context across services, and an OpenTelemetry Collector batches and exports spans to a backend. Correlating a trace ID from an error log with the matching trace and service latency metric turns isolated symptoms into a clear request path. Sampling keeps trace volume manageable.\n\n**Key points.** Structured logs with trace IDs make correlation possible. OpenTelemetry propagates context across services. Sampling controls tracing cost without losing error visibility.\n\n**Under the hood.** Kubernetes events have a default one-hour TTL and are not durable history. Ship them to a log or event store if you need them for post-incident review or alerting."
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
