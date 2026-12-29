import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const configChapter: Chapter = {
  "id": "k8s-09-config",
  "order": 9,
  "level": "operator",
  "concept": "Configuration",
  "title": "ConfigMaps, Secrets and volumes",
  "subtitle": "Separate configuration from images with ConfigMaps, Secrets and volumes that update on their own terms.",
  "minutes": 9,
  "objectives": [
    "Decide between ConfigMap and Secret and between environment variables and volumes.",
    "Predict how configuration updates reach running pods.",
    "Explain Secret protection at rest and external secret integration."
  ],
  "commands": [
    {
      "label": "Create ConfigMap",
      "command": "kubectl create configmap web-config --from-file=nginx.conf"
    },
    {
      "label": "Create Secret",
      "command": "kubectl create secret generic web-tls --from-file=tls.crt --from-file=tls.key"
    },
    {
      "label": "List ConfigMaps",
      "command": "kubectl get configmaps"
    },
    {
      "label": "List Secrets",
      "command": "kubectl get secrets"
    },
    {
      "label": "Restart to reload env",
      "command": "kubectl rollout restart deployment/web"
    }
  ],
  "checkpoint": {
    "question": "You update a ConfigMap consumed as an environment variable by a running Deployment. The value inside the running pod is unchanged. Why?",
    "options": [
      "Environment variables are resolved at container start, so the pod must be restarted to pick up the new value.",
      "ConfigMaps cannot be consumed as environment variables in current Kubernetes.",
      "The API server rejected the ConfigMap update because the pods still reference it.",
      "The kubelet only refreshes ConfigMaps when the node reboots."
    ],
    "answer": 0,
    "explanation": "A container’s environment is fixed when the container process starts. Updating the ConfigMap changes what new containers see, but existing containers keep their old environment until they restart; volume-mounted ConfigMaps can refresh on disk instead."
  },
  "sections": [
    {
      "id": "configmaps-and-secrets",
      "kicker": "STEP 01 · OBJECTS",
      "title": "ConfigMaps and Secrets",
      "transcript": "A **ConfigMap** stores non-sensitive configuration as keys and values or files. A **Secret** stores sensitive values such as passwords, tokens and certificates using the same basic shape with base64-encoded `data` or plain `stringData` on input. Both are namespaced, capped at about 1 MiB, and must be referenced by pods in the same namespace.\n\nBase64 is encoding, not encryption. A Secret is protected by RBAC against ordinary users, but anyone who can read Secrets or access etcd can see the value unless encryption at rest or an external key provider is configured.\n\n**Key points.** ConfigMaps hold general config; Secrets hold sensitive data. Both are namespaced and limited to roughly 1 MiB. Base64 encoding provides no confidentiality on its own."
    },
    {
      "id": "environment-variables-vs-volumes",
      "kicker": "STEP 02 · CONSUMPTION",
      "title": "Environment variables vs volumes",
      "transcript": "Environment variables from `env.valueFrom` or `envFrom` are convenient for simple settings, but they are snapshotted when the container starts. Editing the ConfigMap or Secret does not change a running container’s environment; you must restart or replace the pod. If a referenced key is missing, the pod fails to start unless the reference is marked `optional`.\n\nVolume mounts expose each key as a file and are refreshed in place by the kubelet eventually, on its sync interval. Mounted files update without restarting the container, but applications must watch or re-read them. `subPath` mounts do not receive updates, and `immutable: true` prevents edits until the object is replaced.\n\n**Key points.** Env vars are fixed at container start; volume files can refresh. `subPath` mounts do not receive updates. Missing non-optional keys prevent the pod from starting.\n\n**Under the hood.** The kubelet refreshes mounted ConfigMap and Secret volumes on its sync period, and the API server uses a cache with TTL before updates propagate. Treat propagation as eventual, not instant.",
      "code": {
        "lang": "yaml",
        "label": "Mounting config and secret files",
        "source": "spec:\n  containers:\n    - name: web\n      image: nginx:1.27\n      envFrom:\n        - configMapRef:\n            name: web-env\n      volumeMounts:\n        - name: config\n          mountPath: /etc/web\n          readOnly: true\n        - name: tls\n          mountPath: /etc/tls\n          readOnly: true\n  volumes:\n    - name: config\n      configMap:\n        name: web-config\n    - name: tls\n      secret:\n        secretName: web-tls\n        defaultMode: 0400",
        "baseReveal": 3,
        "steps": [
          {
            "at": "editing the configmap",
            "occurrence": 1,
            "annotation": "Env vars are fixed at container start; volume files can refresh.",
            "reveal": 6,
            "focus": [
              "spec:",
              "containers:",
              "- name: web",
              "image: nginx:1.27",
              "envFrom:",
              "- configMapRef:"
            ]
          },
          {
            "at": "file and are",
            "occurrence": 1,
            "annotation": "subPath mounts do not receive updates.",
            "reveal": 11,
            "focus": [
              "name: web-env",
              "volumeMounts:",
              "- name: config",
              "mountPath: /etc/web",
              "readOnly: true"
            ]
          },
          {
            "at": "object is replaced",
            "occurrence": 1,
            "annotation": "Missing non-optional keys prevent the pod from starting.",
            "reveal": 17,
            "focus": [
              "- name: tls",
              "mountPath: /etc/tls",
              "readOnly: true",
              "volumes:",
              "- name: config",
              "configMap:"
            ]
          },
          {
            "at": "volumes on its",
            "occurrence": 1,
            "annotation": "The kubelet refreshes mounted ConfigMap and Secret volumes on its sync period, and the API server uses a cache with TTL before updates propagate. Treat propagation as eventual, not instant.",
            "reveal": 22,
            "focus": [
              "name: web-config",
              "- name: tls",
              "secret:",
              "secretName: web-tls",
              "defaultMode: 0400"
            ]
          }
        ]
      }
    },
    {
      "id": "secret-protection-and-external-stores",
      "kicker": "STEP 03 · SAFETY",
      "title": "Secret protection and external stores",
      "transcript": "Enable **encryption at rest** in the API server by configuring an `EncryptionConfiguration` with a KMS provider or a local key, and restrict `get`, `list` and `watch` on Secrets with RBAC. Avoid passing secrets as command-line arguments or baking them into images, where they leak into logs, history and image layers.\n\nTeams often store secrets in an external vault and sync them with the External Secrets Operator, or mount them directly with the Secrets Store CSI Driver. That keeps the source of truth under the vault’s audit and rotation controls while still presenting a normal Kubernetes Secret or volume to pods.\n\n**Key points.** Encrypt Secrets at rest with KMS or a local encryption provider. Restrict Secret reads tightly with RBAC. External secret operators keep the vault as the source of truth."
    },
    {
      "id": "volumes-projections-and-permissions",
      "kicker": "STEP 04 · VOLUMES",
      "title": "Volumes, projections and permissions",
      "transcript": "A volume mounted with a ConfigMap or Secret is a projected read-only view of key/value data. `defaultMode` and `items` control file permissions and which keys appear. A `projected` volume can combine ConfigMaps, Secrets, `downwardAPI` metadata and a bound service account token into one directory.\n\n`emptyDir` provides scratch space shared by containers in a pod and disappears with the pod. Persistent storage uses PersistentVolumeClaims, while `hostPath` ties a pod to a node’s filesystem and should be limited to system agents. Mount paths must not collide, and `readOnly: true` is a good default for config.\n\n**Key points.** Projected volumes merge multiple config sources into one directory. `defaultMode` and `items` shape file permissions and contents. Use PVCs for durable data; `emptyDir` is pod-scoped scratch space."
    },
    {
      "id": "patterns-for-safe-config-changes",
      "kicker": "STEP 05 · ROLLOUT",
      "title": "Patterns for safe config changes",
      "transcript": "If your application cannot reload configuration dynamically, make config part of the deployment: hash it into a pod annotation or mount it with a checksum, and roll pods whenever it changes. With GitOps or Helm, checksum annotations on the pod template trigger a new ReplicaSet when the ConfigMap content changes.\n\nImmutability helps too. Versioned ConfigMaps with names like `web-config-v3` make rollbacks obvious and avoid half-updated mounts. Deleting a ConfigMap that pods still reference causes new pods to fail at creation, so clean up old versions only after old pods are gone.\n\n**Key points.** Restart pods when env-var configuration changes. Checksum annotations automate restarts through the pod template hash. Versioned immutable ConfigMaps make rollbacks explicit.\n\n**Under the hood.** Configuration content is opaque data to Kubernetes. The API server cannot validate that a mounted file makes sense to your process, so validate rendered config in CI and keep the previous version available for rollback.",
      "code": {
        "lang": "bash",
        "label": "Roll pods after config changes",
        "source": "kubectl create configmap web-config --from-file=nginx.conf --dry-run=client -o yaml | kubectl apply -f -\nkubectl rollout restart deployment/web\nkubectl describe pod web-5f8c9d7b6-2xk4p | grep -A4 Mounts",
        "steps": [
          {
            "at": "annotation or mount",
            "occurrence": 1,
            "annotation": "Restart pods when env-var configuration changes.",
            "focus": [
              "kubectl rollout restart deployment/web"
            ]
          },
          {
            "at": "names like web-config-v3",
            "occurrence": 1,
            "annotation": "Checksum annotations automate restarts through the pod template hash.",
            "focus": [
              "kubectl describe pod web-5f8c9d7b6-2xk4p | grep -A4 Mounts"
            ]
          },
          {
            "at": "pods when env-var",
            "occurrence": 1,
            "annotation": "Versioned immutable ConfigMaps make rollbacks explicit.",
            "focus": [
              "kubectl describe pod web-5f8c9d7b6-2xk4p | grep -A4 Mounts"
            ]
          },
          {
            "at": "file makes sense",
            "occurrence": 1,
            "annotation": "Configuration content is opaque data to Kubernetes. The API server cannot validate that a mounted file makes sense to your process, so validate rendered config in CI and keep the previous version available for rollback.",
            "focus": [
              "kubectl describe pod web-5f8c9d7b6-2xk4p | grep -A4 Mounts"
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
