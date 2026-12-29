import type { Chapter } from '../types';

// Generated from the original interactive-kubernetes lesson and edited into the guided format.
export const rbacChapter: Chapter = {
  "id": "k8s-14-rbac",
  "order": 14,
  "level": "architect",
  "concept": "Security",
  "title": "RBAC, service accounts and admission",
  "subtitle": "Authentication establishes identity, RBAC decides allowed verbs, and admission enforces policy before storage.",
  "minutes": 11,
  "objectives": [
    "Distinguish authentication, authorization and admission in the API request pipeline.",
    "Grant least-privilege access with Roles, ClusterRoles and bindings.",
    "Explain service account tokens and Pod Security Admission enforcement."
  ],
  "commands": [
    {
      "label": "Check permission",
      "command": "kubectl auth can-i list pods -n checkout"
    },
    {
      "label": "Check as service account",
      "command": "kubectl auth can-i create pods --as=system:serviceaccount:checkout:web -n checkout"
    },
    {
      "label": "List roles",
      "command": "kubectl get roles,rolebindings -n checkout"
    },
    {
      "label": "List cluster roles",
      "command": "kubectl get clusterroles"
    },
    {
      "label": "Pod security labels",
      "command": "kubectl get namespace checkout --show-labels"
    }
  ],
  "checkpoint": {
    "question": "A pod runs as ServiceAccount `web` in namespace `checkout`. A RoleBinding in `checkout` grants `pod-reader` to that ServiceAccount. Can the pod list pods in namespace `staging`?",
    "options": [
      "Yes, because ServiceAccounts are cluster-scoped identities.",
      "No, because the Role and RoleBinding only grant permissions within namespace `checkout`.",
      "Yes, if the pod mounts a projected service account token.",
      "No, because ServiceAccounts can never list pods without cluster-admin."
    ],
    "answer": 1,
    "explanation": "A Role always applies within its namespace, and a RoleBinding grants that Role’s permissions only in the binding’s namespace. To allow cross-namespace access, you would need a matching RoleBinding in each namespace or a ClusterRoleBinding."
  },
  "sections": [
    {
      "id": "authn-authz-and-admission",
      "kicker": "STEP 01 · PIPELINE",
      "title": "Authn, authz and admission",
      "transcript": "Every request to the API server passes three gates. **Authentication** maps credentials such as client certificates, bearer tokens, OIDC JWTs or service account tokens to a user and groups. **Authorization** checks whether that identity may perform the verb on the resource, usually through RBAC. **Admission** then inspects and possibly mutates the object before it is stored.\n\nUsers and groups are not stored as API objects; they come from the authenticator. ServiceAccounts are API objects used by pods. Anonymous access and permissive authorization modes can weaken the pipeline, so production clusters should authenticate clients explicitly and avoid granting broad default permissions.\n\n**Key points.** Authentication identifies; authorization permits; admission polices. Users and groups come from credentials, not from API objects. Admission runs only after authentication and authorization succeed."
    },
    {
      "id": "roles-clusterroles-and-bindings",
      "kicker": "STEP 02 · RBAC",
      "title": "Roles, ClusterRoles and bindings",
      "transcript": "An RBAC rule names `apiGroups`, `resources` and `verbs`, optionally narrowed with `resourceNames`. A **Role** and **RoleBinding** grant permissions inside one namespace. A **ClusterRole** is cluster-scoped and can be bound cluster-wide with a **ClusterRoleBinding**, or bound into specific namespaces with a RoleBinding, a pattern used for shared roles such as view or edit.\n\nBindings attach a role to a subject: a user, group or ServiceAccount. Built-in ClusterRoles such as `view`, `edit` and `admin` cover common needs; `cluster-admin` grants everything and should be reserved for break-glass access. Aggregated ClusterRoles combine rules from labeled ClusterRoles, which is how controllers extend default roles.\n\n**Key points.** Roles are namespaced; ClusterRoles are not. A RoleBinding can bind a ClusterRole inside one namespace. Deny rules do not exist; permissions are additive allow lists.\n\n**Under the hood.** RBAC is purely additive. If an identity has too much access, inspect every binding that includes it, including group memberships from OIDC or client certificates, with `kubectl auth can-i --list --as=...`.",
      "code": {
        "lang": "yaml",
        "label": "A namespaced Role and RoleBinding",
        "source": "apiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  namespace: checkout\n  name: pod-reader\nrules:\n  - apiGroups: [\"\"]\n    resources: [\"pods\", \"pods/log\"]\n    verbs: [\"get\", \"list\", \"watch\"]\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  namespace: checkout\n  name: read-pods\nsubjects:\n  - kind: ServiceAccount\n    name: web\n    namespace: checkout\nroleRef:\n  apiGroup: rbac.authorization.k8s.io\n  kind: Role\n  name: pod-reader",
        "baseReveal": 3,
        "steps": [
          {
            "at": "inside one namespace",
            "occurrence": 1,
            "annotation": "Roles are namespaced; ClusterRoles are not.",
            "reveal": 6,
            "focus": [
              "apiVersion: rbac.authorization.k8s.io/v1",
              "kind: Role",
              "metadata:",
              "namespace: checkout",
              "name: pod-reader",
              "rules:"
            ]
          },
          {
            "at": "subject a user",
            "occurrence": 1,
            "annotation": "A RoleBinding can bind a ClusterRole inside one namespace.",
            "reveal": 12,
            "focus": [
              "- apiGroups: [\"\"]",
              "resources: [\"pods\", \"pods/log\"]",
              "verbs: [\"get\", \"list\", \"watch\"]",
              "---",
              "apiVersion: rbac.authorization.k8s.io/v1",
              "kind: RoleBinding"
            ]
          },
          {
            "at": "key points roles",
            "occurrence": 1,
            "annotation": "Deny rules do not exist; permissions are additive allow lists.",
            "reveal": 18,
            "focus": [
              "metadata:",
              "namespace: checkout",
              "name: read-pods",
              "subjects:",
              "- kind: ServiceAccount",
              "name: web"
            ]
          },
          {
            "at": "access inspect every",
            "occurrence": 1,
            "annotation": "RBAC is purely additive. If an identity has too much access, inspect every binding that includes it, including group memberships from OIDC or client certificates, with kubectl auth can-i --list --as=....",
            "reveal": 23,
            "focus": [
              "namespace: checkout",
              "roleRef:",
              "apiGroup: rbac.authorization.k8s.io",
              "kind: Role",
              "name: pod-reader"
            ]
          }
        ]
      }
    },
    {
      "id": "serviceaccounts-and-projected-tokens",
      "kicker": "STEP 03 · WORKLOAD IDENTITY",
      "title": "ServiceAccounts and projected tokens",
      "transcript": "Every pod runs as a **ServiceAccount**, `default` if none is specified. Modern clusters project a short-lived, audience-bound service account token into the pod via a projected volume; the kubelet requests it from the TokenRequest API and rotates it. Long-lived Secret-based tokens still exist for legacy use but are no longer created automatically.\n\nDisable token mounting with `automountServiceAccountToken: false` on pods or service accounts that do not call the API server. Pair workload identity with cloud provider integrations such as OIDC federation so pods receive scoped cloud credentials instead of static keys sitting in Secrets.\n\n**Key points.** Projected service account tokens are time-bound and audience-bound. Disable automounting for pods that never call the API server. Workload identity federation avoids long-lived cloud keys.",
      "code": {
        "lang": "yaml",
        "label": "Disable API token mounting for a pod",
        "source": "spec:\n  automountServiceAccountToken: false\n  serviceAccountName: web\n  containers:\n    - name: web\n      image: registry.example.com/web:1.4.2",
        "steps": [
          {
            "at": "short-lived audience-bound service",
            "occurrence": 1,
            "annotation": "Projected service account tokens are time-bound and audience-bound.",
            "focus": [
              "spec:",
              "automountServiceAccountToken: false"
            ]
          },
          {
            "at": "pods or service",
            "occurrence": 1,
            "annotation": "Disable automounting for pods that never call the API server.",
            "focus": [
              "serviceAccountName: web",
              "containers:"
            ]
          },
          {
            "at": "disable automounting for",
            "occurrence": 1,
            "annotation": "Workload identity federation avoids long-lived cloud keys.",
            "focus": [
              "- name: web",
              "image: registry.example.com/web:1.4.2"
            ]
          }
        ]
      }
    },
    {
      "id": "admission-controllers-and-policy",
      "kicker": "STEP 04 · ADMISSION",
      "title": "Admission controllers and policy",
      "transcript": "**Mutating** admission controllers can alter objects, injecting sidecars, setting defaults or applying LimitRange values. **Validating** admission controllers only accept or reject them. Webhooks let operators add custom mutating and validating logic over HTTPS, and CEL-based ValidatingAdmissionPolicy and MutatingAdmissionPolicy offer in-process policy without a webhook server.\n\nAdmission is the right place for guardrails that must hold regardless of who applies a manifest: requiring resource limits, forbidding latest tags, restricting hostPath or privileged containers, or enforcing naming and label standards. Webhook traffic should use a clear failure policy so a downed webhook does not block all cluster changes or silently fail open.\n\n**Key points.** Mutating admission runs before validating admission. Webhooks and CEL admission policies enforce custom guardrails. ValidatingAdmissionPolicy offers in-process policy without a webhook."
    },
    {
      "id": "pod-security-admission-and-least-privilege",
      "kicker": "STEP 05 · POD SECURITY",
      "title": "Pod Security Admission and least privilege",
      "transcript": "**Pod Security Admission** replaced PodSecurityPolicy (removed in Kubernetes 1.25) with three built-in Pod Security Standards: `privileged`, `baseline` and `restricted`. Namespaces opt in with labels such as `pod-security.kubernetes.io/enforce: restricted`, plus optional `audit` and `warn` modes for staged rollout.\n\n`restricted` requires non-root, no privilege escalation, dropped capabilities and seccomp profiles, among other controls. Combine it with RBAC least privilege, NetworkPolicy, read-only root filesystems and image provenance checks for defense in depth. Start with warn and audit labels to find violations before enforcing.\n\n**Key points.** PodSecurityPolicy is gone; Pod Security Admission uses namespace labels. Start with audit and warn before enforcing restricted. Use `kubectl auth can-i --as` to test effective permissions.\n\n**Under the hood.** Pod Security Admission evaluates pods when they are admitted into a namespace, including updates and controllers that create pods. Existing pods are not evicted solely by adding an enforce label, so a stricter label can require workload updates.",
      "code": {
        "lang": "bash",
        "label": "Enforce and test pod security",
        "source": "kubectl label namespace checkout pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/warn=restricted\nkubectl auth can-i create deployments --as=system:serviceaccount:checkout:web -n checkout\nkubectl get clusterrolebindings -o wide",
        "steps": [
          {
            "at": "restricted namespaces opt",
            "occurrence": 1,
            "annotation": "PodSecurityPolicy is gone; Pod Security Admission uses namespace labels.",
            "focus": [
              "kubectl label namespace checkout pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/warn=restricted"
            ]
          },
          {
            "at": "rbac least privilege",
            "occurrence": 1,
            "annotation": "Start with audit and warn before enforcing restricted.",
            "focus": [
              "kubectl auth can-i create deployments --as=system:serviceaccount:checkout:web -n checkout"
            ]
          },
          {
            "at": "audit and warn",
            "occurrence": 2,
            "annotation": "Use kubectl auth can-i --as to test effective permissions.",
            "focus": [
              "kubectl auth can-i create deployments --as=system:serviceaccount:checkout:web -n checkout"
            ]
          },
          {
            "at": "pods existing pods",
            "occurrence": 1,
            "annotation": "Pod Security Admission evaluates pods when they are admitted into a namespace, including updates and controllers that create pods. Existing pods are not evicted solely by adding an enforce label, so a stricter label can require workload updates.",
            "focus": [
              "kubectl label namespace checkout pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/warn=restricted"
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
