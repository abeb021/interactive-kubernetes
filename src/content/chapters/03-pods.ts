import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const podsChapter: Chapter = {
  "id": "k8s-03-pods",
  "order": 3,
  "level": "foundations",
  "concept": "Pods",
  "title": "Pods: the atomic unit",
  "subtitle": "A pod is a co-scheduled group of containers sharing a network identity and volumes, and the smallest unit Kubernetes schedules.",
  "minutes": 10,
  "objectives": [
    "Explain what containers in a pod share and what stays isolated.",
    "Describe pod phases, restart policies and why pods are ephemeral.",
    "Name init-container and sidecar patterns and inspect a running pod."
  ],
  "commands": [
    {
      "label": "Run an ad-hoc pod",
      "command": "kubectl run tmp --rm -it --image=busybox:1.36 -- sh"
    },
    {
      "label": "Pods with node and IP",
      "command": "kubectl get pods -o wide"
    },
    {
      "label": "Container logs",
      "command": "kubectl logs web-5f8c9d7b6-2xk4p -c nginx"
    },
    {
      "label": "Exec into pod",
      "command": "kubectl exec -it web-5f8c9d7b6-2xk4p -- sh"
    },
    {
      "label": "Pod details",
      "command": "kubectl describe pod web-5f8c9d7b6-2xk4p"
    }
  ],
  "checkpoint": {
    "question": "Two containers run in the same pod. Which statement is true about what they share?",
    "options": [
      "They share a root filesystem and process tree by default.",
      "They share the pod network namespace and IP, but have separate filesystems unless a volume is mounted.",
      "They can be scheduled on different nodes as long as they use the same labels.",
      "They must listen on different pod IPs to avoid port conflicts."
    ],
    "answer": 1,
    "explanation": "Containers in a pod join the same sandbox network namespace, so they share one IP and port space and reach each other over localhost. Filesystems and process namespaces stay separate unless a volume is mounted and shared."
  },
  "sections": [
    {
      "id": "the-atomic-scheduling-unit",
      "kicker": "STEP 01 · UNIT",
      "title": "The atomic scheduling unit",
      "transcript": "Kubernetes does not schedule containers directly; it schedules **pods**. A pod is one or more containers that always land on the same node, start together under one lifecycle, and share a network namespace and set of volumes. The grouping is deliberate: many applications need tightly coupled helpers such as log shippers, TLS proxies or config reloaders beside the main process.\n\nBecause the pod is the unit of replication, scaling and placement, containers inside one pod cannot be spread across nodes. If parts of your system need independent scaling or failure isolation, they belong in separate pods that talk over the network.\n\n**Key points.** Pods, not containers, are scheduled, scaled and replaced. All containers in a pod share one node and one lifecycle. Split components into separate pods when they need independent scaling."
    },
    {
      "id": "the-pause-container-and-shared-namespaces",
      "kicker": "STEP 02 · SANDBOX",
      "title": "The pause container and shared namespaces",
      "transcript": "When a pod starts, the runtime first creates a **pause** container whose only job is to hold the pod’s network namespace and other shared namespaces open. The application containers then join those namespaces. That is why every container in a pod sees the same IP address and can reach its siblings on `localhost`.\n\nContainers in a pod share networking and explicitly mounted volumes, but not filesystems, process trees or environment variables by default. Process isolation, service account tokens and cgroup limits still apply per container, while pod-level fields such as the pod IP and restart policy apply to the group.\n\n**Key points.** One pod IP and port space; containers talk over `localhost`. The pause container keeps the network namespace alive across container restarts. Share data through volumes, not by reaching into another container’s filesystem.\n\n**Under the hood.** Container runtime interfaces create the sandbox first through CNI, then attach each container through the runtime service. The pod IP is assigned to the sandbox, not to any individual application container."
    },
    {
      "id": "lifecycle-phases-and-restart-policy",
      "kicker": "STEP 03 · LIFECYCLE",
      "title": "Lifecycle phases and restart policy",
      "transcript": "A pod moves through `Pending`, `Running`, `Succeeded`, `Failed` and occasionally `Unknown`. `Pending` covers scheduling, image pulls and volume setup; `Running` means at least one container is active; `Succeeded` and `Failed` describe containers that exited and will not restart. Individual containers have their own states such as `Waiting`, `Running` and `Terminated` with reasons like `CrashLoopBackOff`.\n\nThe pod’s `restartPolicy` defaults to `Always`, which Deployments, StatefulSets and DaemonSets require. `OnFailure` and `Never` suit one-shot Jobs. A pod is ephemeral: it is not rescheduled or repaired in place, and a controller creates a replacement with a new name and IP when needed.\n\n**Key points.** Pod phase is coarse; container state and reasons carry the detail. Restarting a container happens inside the same pod, keeping its IP. Replacing a pod gives it a new name, IP and UID.\n\n**Under the hood.** Deletion sets `metadata.deletionTimestamp` and starts the grace period. The object stays visible as `Terminating` until containers stop and finalizers clear, so a stuck `Terminating` pod usually means the kubelet is unreachable or a finalizer is unfinished.",
      "code": {
        "lang": "bash",
        "label": "Inspect pod state",
        "source": "kubectl get pod web-5f8c9d7b6-2xk4p -o wide\nkubectl describe pod web-5f8c9d7b6-2xk4p\nkubectl get pod web-5f8c9d7b6-2xk4p -o jsonpath='{.status.phase} {.status.podIP}'",
        "steps": [
          {
            "at": "means at least",
            "occurrence": 1,
            "annotation": "Pod phase is coarse; container state and reasons carry the detail.",
            "focus": [
              "kubectl get pod web-5f8c9d7b6-2xk4p -o wide",
              "kubectl describe pod web-5f8c9d7b6-2xk4p",
              "kubectl get pod web-5f8c9d7b6-2xk4p -o jsonpath='{.status.phase} {.status.podIP}'"
            ]
          },
          {
            "at": "daemonsets require onfailure",
            "occurrence": 1,
            "annotation": "Restarting a container happens inside the same pod, keeping its IP.",
            "focus": [
              "kubectl get pod web-5f8c9d7b6-2xk4p -o wide",
              "kubectl describe pod web-5f8c9d7b6-2xk4p",
              "kubectl get pod web-5f8c9d7b6-2xk4p -o jsonpath='{.status.phase} {.status.podIP}'"
            ]
          },
          {
            "at": "reasons carry the",
            "occurrence": 1,
            "annotation": "Replacing a pod gives it a new name, IP and UID.",
            "focus": [
              "kubectl get pod web-5f8c9d7b6-2xk4p -o wide",
              "kubectl describe pod web-5f8c9d7b6-2xk4p",
              "kubectl get pod web-5f8c9d7b6-2xk4p -o jsonpath='{.status.phase} {.status.podIP}'"
            ]
          },
          {
            "at": "terminating until containers",
            "occurrence": 1,
            "annotation": "Deletion sets metadata.deletionTimestamp and starts the grace period. The object stays visible as Terminating until containers stop and finalizers clear, so a stuck Terminating pod usually means the kubelet is unreachable or a finalizer is unfinished.",
            "focus": [
              "kubectl get pod web-5f8c9d7b6-2xk4p -o wide",
              "kubectl describe pod web-5f8c9d7b6-2xk4p",
              "kubectl get pod web-5f8c9d7b6-2xk4p -o jsonpath='{.status.phase} {.status.podIP}'"
            ]
          }
        ]
      }
    },
    {
      "id": "init-containers-and-multi-container-patterns",
      "kicker": "STEP 04 · PATTERNS",
      "title": "Init containers and multi-container patterns",
      "transcript": "**Init containers** run one at a time, in order, before the application containers start, and each must exit successfully. They are ideal for waiting on dependencies, rendering configuration from templates or preparing a volume. A native sidecar is an init container with `restartPolicy: Always`, which starts before the main containers and keeps running alongside them.\n\nRegular multi-container pods usually follow a **sidecar** pattern: a helper runs for the whole pod lifetime, such as a proxy, log forwarder or metrics exporter. Because it shares the pod network namespace, a sidecar can intercept or proxy traffic without changing the application’s code or image.\n\n**Key points.** Init containers run sequentially to completion before app containers start. Sidecars run alongside the main container for traffic or telemetry. All containers in a pod must be healthy for the pod to be ready."
    },
    {
      "id": "writing-and-inspecting-a-pod",
      "kicker": "STEP 05 · MANIFEST",
      "title": "Writing and inspecting a pod",
      "transcript": "A pod manifest lists containers, ports, volumes and resource requests. Ports are informational at the pod level: a container listens on whatever port it wants, and clients reach it at the pod IP. Labels on the pod are what Services and controllers use to find it, so a missing or mistyped label means traffic will not route.\n\nUse `kubectl logs` for a container, `-c` when a pod has several, and `kubectl exec -it` for a shell when the image includes one. `kubectl describe` shows events, mounted volumes, pod IP and container state, making it the fastest first look when a pod is not behaving.\n\n**Key points.** Labels connect pods to Services and controllers. `kubectl logs -c` selects a container in a multi-container pod. `emptyDir` lives for the pod lifetime and is shared by its containers.",
      "code": {
        "lang": "yaml",
        "label": "Pod with an init container and shared volume",
        "source": "apiVersion: v1\nkind: Pod\nmetadata:\n  name: web\n  labels:\n    app: web\nspec:\n  initContainers:\n    - name: init-content\n      image: busybox:1.36\n      command: [\"sh\", \"-c\", \"echo hello > /work/index.html\"]\n      volumeMounts:\n        - name: work\n          mountPath: /work\n  containers:\n    - name: nginx\n      image: nginx:1.27\n      ports:\n        - containerPort: 80\n      volumeMounts:\n        - name: work\n          mountPath: /usr/share/nginx/html\n      resources:\n        requests:\n          cpu: 100m\n          memory: 128Mi\n  volumes:\n    - name: work\n      emptyDir: {}",
        "baseReveal": 5,
        "steps": [
          {
            "at": "pod level a",
            "occurrence": 1,
            "annotation": "Labels connect pods to Services and controllers.",
            "reveal": 10,
            "focus": [
              "apiVersion: v1",
              "kind: Pod",
              "metadata:",
              "name: web",
              "labels:",
              "app: web",
              "spec:",
              "initContainers:",
              "- name: init-content",
              "image: busybox:1.36"
            ]
          },
          {
            "at": "pod has several",
            "occurrence": 1,
            "annotation": "kubectl logs -c selects a container in a multi-container pod.",
            "reveal": 20,
            "focus": [
              "command: [\"sh\", \"-c\", \"echo hello > /work/index.html\"]",
              "volumeMounts:",
              "- name: work",
              "mountPath: /work",
              "containers:",
              "- name: nginx",
              "image: nginx:1.27",
              "ports:",
              "- containerPort: 80"
            ]
          },
          {
            "at": "container in a",
            "occurrence": 1,
            "annotation": "emptyDir lives for the pod lifetime and is shared by its containers.",
            "reveal": 29,
            "focus": [
              "- name: work",
              "mountPath: /usr/share/nginx/html",
              "resources:",
              "requests:",
              "cpu: 100m",
              "memory: 128Mi",
              "volumes:",
              "emptyDir: {}"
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
