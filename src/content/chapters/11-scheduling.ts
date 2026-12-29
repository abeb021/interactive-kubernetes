import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const schedulingChapter: Chapter = {
  "id": "k8s-11-scheduling",
  "order": 11,
  "level": "operator",
  "concept": "Scheduling",
  "title": "Resources, QoS and scheduling",
  "subtitle": "Requests, limits, QoS, affinity and taints decide where pods run and how the node treats them under pressure.",
  "minutes": 13,
  "objectives": [
    "Set requests and limits and predict CPU throttling, OOM kills and QoS class.",
    "Trace how the scheduler filters and scores nodes.",
    "Use affinity, topology spread, taints, tolerations and priority classes."
  ],
  "labId": "scheduler",
  "commands": [
    {
      "label": "Pod resource usage",
      "command": "kubectl top pods"
    },
    {
      "label": "Node usage",
      "command": "kubectl top nodes"
    },
    {
      "label": "Node details",
      "command": "kubectl describe node node-1"
    },
    {
      "label": "Cordon node",
      "command": "kubectl cordon node-1"
    },
    {
      "label": "Pod QoS class",
      "command": "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.qosClass}'"
    },
    {
      "label": "Taint node",
      "command": "kubectl taint nodes node-1 dedicated=gpu:NoSchedule"
    }
  ],
  "checkpoint": {
    "question": "A node has 4 GiB of allocatable memory. Pod A requests 3 GiB and currently uses 2 GiB; Pod B requests 2 GiB. Will the scheduler place Pod B on the node?",
    "options": [
      "Yes, because Pod A is only using 2 GiB, leaving 2 GiB free.",
      "No, because scheduling uses requests, so the node has only about 1 GiB of allocatable memory left.",
      "Yes, because BestEffort pods always fit regardless of requests.",
      "No, because limits are summed and Pod A blocks all memory."
    ],
    "answer": 1,
    "explanation": "The scheduler subtracts the sum of existing pod requests from node allocatable memory, not current usage. With Pod A requesting 3 GiB of a 4 GiB node, only 1 GiB remains for scheduling, so Pod B’s 2 GiB request does not fit."
  },
  "sections": [
    {
      "id": "requests-vs-limits",
      "kicker": "STEP 01 · RESOURCES",
      "title": "Requests vs limits",
      "transcript": "A **request** is the amount of CPU and memory the scheduler reserves for a container; a **limit** is the ceiling the kernel enforces at runtime. CPU is compressible: exceeding a CPU limit throttles the container through CFS quotas. Memory is not compressible: exceeding a memory limit triggers the OOM killer and the container exits with code 137.\n\nRequests should reflect normal working size and limits the peak you are willing to tolerate. Setting a memory limit below real usage causes restarts; setting it far above usage lets one pod consume a node and starve neighbors. `kubectl top pod` and metrics show actual usage so you can tune both.\n\n**Key points.** The scheduler uses requests; the kernel enforces limits. CPU overage throttles; memory overage causes OOMKill. Requests should match real usage, not just the minimum.",
      "code": {
        "lang": "yaml",
        "label": "Typical resource settings",
        "source": "resources:\n  requests:\n    cpu: 250m\n    memory: 256Mi\n  limits:\n    cpu: \"1\"\n    memory: 512Mi",
        "steps": [
          {
            "at": "limit is the",
            "occurrence": 1,
            "annotation": "The scheduler uses requests; the kernel enforces limits.",
            "focus": [
              "requests:",
              "limits:"
            ]
          },
          {
            "at": "peak you are",
            "occurrence": 1,
            "annotation": "CPU overage throttles; memory overage causes OOMKill.",
            "focus": [
              "cpu: 250m",
              "memory: 256Mi",
              "cpu: \"1\"",
              "memory: 512Mi"
            ]
          },
          {
            "at": "enforces limits cpu",
            "occurrence": 1,
            "annotation": "Requests should match real usage, not just the minimum.",
            "focus": [
              "requests:"
            ]
          }
        ]
      }
    },
    {
      "id": "qos-classes-and-eviction-order",
      "kicker": "STEP 02 · QOS",
      "title": "QoS classes and eviction order",
      "transcript": "Kubernetes assigns each pod a **QoS class** from its containers. `Guaranteed` requires every container to set CPU and memory requests equal to its limits. `Burstable` means at least one request or limit is set but the pod is not Guaranteed. `BestEffort` means no container sets requests or limits at all.\n\nUnder node pressure, kubelet evicts pods in order: BestEffort first, then Burstable pods exceeding their requests, then Guaranteed as a last resort. QoS does not affect scheduling directly, but it determines who survives memory pressure and how the kernel OOM score is set.\n\n**Key points.** Guaranteed means requests equal limits for CPU and memory on every container. BestEffort pods are evicted first under resource pressure. QoS is derived, not set directly in the pod spec.",
      "code": {
        "lang": "bash",
        "label": "Check pod QoS class",
        "source": "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.qosClass}'\nkubectl describe node node-1 | grep -A6 \"Conditions\"",
        "steps": [
          {
            "at": "container to set",
            "occurrence": 1,
            "annotation": "Guaranteed means requests equal limits for CPU and memory on every container.",
            "focus": [
              "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.qosClass}'"
            ]
          },
          {
            "at": "burstable pods exceeding",
            "occurrence": 1,
            "annotation": "BestEffort pods are evicted first under resource pressure.",
            "focus": [
              "kubectl describe node node-1 | grep -A6 \"Conditions\""
            ]
          },
          {
            "at": "pods are evicted",
            "occurrence": 1,
            "annotation": "QoS is derived, not set directly in the pod spec.",
            "focus": [
              "kubectl get pod api-7d9c8b6f5-x2k9p -o jsonpath='{.status.qosClass}'"
            ]
          }
        ]
      }
    },
    {
      "id": "the-scheduling-cycle",
      "kicker": "STEP 03 · FILTER AND SCORE",
      "title": "The scheduling cycle",
      "transcript": "The scheduler processes pods in priority order. In the **filter** phase, each node is checked for sufficient allocatable CPU and memory after existing requests, taints and tolerations, node affinity, pod affinity and anti-affinity, volume constraints and host ports. Nodes that fail any predicate are excluded.\n\nIn the **score** phase, surviving nodes are ranked using plugins such as least-allocated, balanced allocation, image locality and topology spread. The highest-scoring node wins, ties break, and the scheduler binds the pod by writing `spec.nodeName`. If no node passes filtering, the pod stays `Pending` with a `FailedScheduling` event.\n\n**Key points.** Filtering eliminates impossible nodes; scoring ranks the rest. Allocatable minus sum of requests is the node’s free scheduling capacity. Scheduler events explain rejections in plain language.\n\n**Under the hood.** The scheduler uses a snapshot of node and pod state and assumes its bindings commit; optimistic concurrency and pod preemption handle races when actual usage diverges.",
      "code": {
        "lang": "bash",
        "label": "Why scheduling failed",
        "source": "kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A6 Events\nkubectl describe node node-1 | grep -A10 Allocated\nkubectl get pods --field-selector spec.nodeName=node-1 -o wide",
        "steps": [
          {
            "at": "allocatable cpu and",
            "occurrence": 1,
            "annotation": "Filtering eliminates impossible nodes; scoring ranks the rest.",
            "focus": [
              "kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A6 Events"
            ]
          },
          {
            "at": "plugins such as",
            "occurrence": 1,
            "annotation": "Allocatable minus sum of requests is the node’s free scheduling capacity.",
            "focus": [
              "kubectl describe node node-1 | grep -A10 Allocated"
            ]
          },
          {
            "at": "event key points",
            "occurrence": 1,
            "annotation": "Scheduler events explain rejections in plain language.",
            "focus": [
              "kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A6 Events"
            ]
          },
          {
            "at": "node and pod",
            "occurrence": 1,
            "annotation": "The scheduler uses a snapshot of node and pod state and assumes its bindings commit; optimistic concurrency and pod preemption handle races when actual usage diverges.",
            "focus": [
              "kubectl describe pod api-7d9c8b6f5-x2k9p | grep -A6 Events",
              "kubectl describe node node-1 | grep -A10 Allocated"
            ]
          }
        ]
      }
    },
    {
      "id": "affinity-anti-affinity-and-topology-spread",
      "kicker": "STEP 04 · PLACEMENT",
      "title": "Affinity, anti-affinity and topology spread",
      "transcript": "`nodeAffinity` selects nodes by labels, with `requiredDuringSchedulingIgnoredDuringExecution` for hard rules and `preferredDuringSchedulingIgnoredDuringExecution` for soft weights. Pod affinity and anti-affinity work the same way using labels of other pods and a `topologyKey` such as `kubernetes.io/hostname` or `topology.kubernetes.io/zone`.\n\nPod anti-affinity keeps replicas of the same app on different nodes or zones, and topology spread constraints balance replicas across domains with `maxSkew` and `whenUnsatisfiable`. Anti-affinity has scale limits because every pod evaluation checks existing pods; spread constraints are often cheaper for large deployments.\n\n**Key points.** Required rules block scheduling; preferred rules only influence scoring. `topologyKey` defines the failure domain to spread across. Topology spread is usually more scalable than pod anti-affinity.",
      "code": {
        "lang": "yaml",
        "label": "Spread replicas across zones",
        "source": "topologySpreadConstraints:\n  - maxSkew: 1\n    topologyKey: topology.kubernetes.io/zone\n    whenUnsatisfiable: ScheduleAnyway\n    labelSelector:\n      matchLabels:\n        app: api",
        "steps": [
          {
            "at": "soft weights pod",
            "occurrence": 1,
            "annotation": "Required rules block scheduling; preferred rules only influence scoring.",
            "focus": [
              "topologySpreadConstraints:",
              "- maxSkew: 1",
              "topologyKey: topology.kubernetes.io/zone"
            ]
          },
          {
            "at": "balance replicas across",
            "occurrence": 1,
            "annotation": "topologyKey defines the failure domain to spread across.",
            "focus": [
              "topologyKey: topology.kubernetes.io/zone"
            ]
          },
          {
            "at": "failure domain to",
            "occurrence": 1,
            "annotation": "Topology spread is usually more scalable than pod anti-affinity.",
            "focus": [
              "app: api"
            ]
          }
        ]
      }
    },
    {
      "id": "taints-and-tolerations",
      "kicker": "STEP 05 · TAINTS",
      "title": "Taints and tolerations",
      "transcript": "A **taint** on a node repels pods unless the pod has a matching **toleration**. Effects are `NoSchedule` (no new pods), `PreferNoSchedule` (soft avoidance) and `NoExecute` (evicts running pods that do not tolerate it). Control-plane nodes commonly carry a `NoSchedule` taint so application pods stay off them.\n\nTolerations are not node selection: a pod that tolerates a taint may still land anywhere. To pin a workload to a dedicated node pool, combine a taint with a toleration and node affinity or a node selector. Operators also use taints to cordon nodes for maintenance before draining.\n\n**Key points.** Taints repel; tolerations allow but do not select. `NoExecute` evicts running pods that lack a matching toleration. Pair tolerations with affinity to pin pods to a dedicated pool.",
      "code": {
        "lang": "bash",
        "label": "Taint a dedicated node pool",
        "source": "kubectl taint nodes node-1 dedicated=gpu:NoSchedule\nkubectl describe node node-1 | grep Taints\n# matching toleration in the pod spec:\n# tolerations:\n#   - key: dedicated\n#     operator: Equal\n#     value: gpu\n#     effect: NoSchedule",
        "steps": [
          {
            "at": "effects are noschedule",
            "occurrence": 1,
            "annotation": "Taints repel; tolerations allow but do not select.",
            "focus": [
              "kubectl describe node node-1 | grep Taints",
              "# tolerations:"
            ]
          },
          {
            "at": "pin a workload",
            "occurrence": 1,
            "annotation": "NoExecute evicts running pods that lack a matching toleration.",
            "focus": [
              "# matching toleration in the pod spec:"
            ]
          },
          {
            "at": "pods that lack",
            "occurrence": 1,
            "annotation": "Pair tolerations with affinity to pin pods to a dedicated pool.",
            "focus": [
              "# tolerations:",
              "#   - key: dedicated"
            ]
          }
        ]
      }
    },
    {
      "id": "priority-and-preemption",
      "kicker": "STEP 06 · PREEMPTION",
      "title": "Priority and preemption",
      "transcript": "`PriorityClass` objects give pods an integer priority. When a high-priority pod cannot be scheduled, the scheduler may **preempt** lower-priority pods on a node by marking them for deletion so the higher-priority pod fits. BestEffort and low-priority batch jobs are typical preemption victims.\n\nPreemption respects termination grace and PodDisruptionBudgets where possible, and it never evicts a pod with equal or higher priority. Reserve high priority for critical system and platform workloads, because a single misconfigured high-priority deployment can evict much of a node.\n\n**Key points.** Higher priority pods can preempt lower priority pods when stuck Pending. Preemption never displaces equal or higher priority pods. Use high priority sparingly for platform-critical workloads.\n\n**Under the hood.** Preemption is best-effort: the scheduler nominates victims whose removal lets the pending pod fit with minimal disruption, marks them for deletion, and binds the higher-priority pod once capacity is available.",
      "code": {
        "lang": "yaml",
        "label": "A priority class and pod reference",
        "source": "apiVersion: scheduling.k8s.io/v1\nkind: PriorityClass\nmetadata:\n  name: platform-critical\nvalue: 1000000\nglobalDefault: false\ndescription: \"Platform controllers that must schedule first\"\n---\nspec:\n  priorityClassName: platform-critical",
        "steps": [
          {
            "at": "preempt lower-priority pods",
            "occurrence": 1,
            "annotation": "Higher priority pods can preempt lower priority pods when stuck Pending.",
            "focus": [
              "apiVersion: scheduling.k8s.io/v1",
              "kind: PriorityClass",
              "metadata:"
            ]
          },
          {
            "at": "never evicts a",
            "occurrence": 1,
            "annotation": "Preemption never displaces equal or higher priority pods.",
            "focus": [
              "name: platform-critical",
              "value: 1000000",
              "globalDefault: false"
            ]
          },
          {
            "at": "preempt lower priority",
            "occurrence": 1,
            "annotation": "Use high priority sparingly for platform-critical workloads.",
            "focus": [
              "name: platform-critical",
              "priorityClassName: platform-critical"
            ]
          },
          {
            "at": "pending pod fit",
            "occurrence": 1,
            "annotation": "Preemption is best-effort: the scheduler nominates victims whose removal lets the pending pod fit with minimal disruption, marks them for deletion, and binds the higher-priority pod once capacity is available.",
            "focus": [
              "priorityClassName: platform-critical"
            ]
          }
        ]
      }
    },
    {
      "id": "lab",
      "kicker": "Hands-on",
      "title": "Drive the mechanism yourself",
      "transcript": "Now move from reading to operating. This live lab runs entirely in your browser — nothing here can touch a real cluster.\n\n**Try it.** Place queued pods onto a three-node cluster and watch filtering, scoring, taints, node selectors and binding decide where each pod lands — or why it stays Pending.\n\nChange the inputs, break the setup on purpose, and replay the scenario until the rules feel obvious. The lab stays interactive alongside the chapter, and it also has a standalone page under Labs.",
      "labId": "scheduler"
    },
    {
      "id": "lab-resources",
      "kicker": "Hands-on",
      "title": "Tune requests, limits and QoS",
      "transcript": "Now move from reading to operating. This live lab runs entirely in your browser — nothing here can touch a real cluster.\n\n**Try it.** Adjust requests, limits and workload load on a shared node to trigger Pending scheduling, CPU throttling and OOMKills while the QoS class updates live.\n\nChange the inputs, break the setup on purpose, and replay the scenario until the rules feel obvious. The lab stays interactive alongside the chapter, and it also has a standalone page under Labs.",
      "labId": "resources"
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
