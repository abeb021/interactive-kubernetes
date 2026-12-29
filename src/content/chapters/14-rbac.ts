import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const rbacChapter: Chapter = {
  id: 'k8s-14-rbac',
  order: 14,
  level: 'architect',
  concept: 'Security',
  title: 'RBAC and admission',
  subtitle: 'Who are you, what may you do, and what does policy allow?',
  commands: [
    { label: 'Check permission', command: 'kubectl auth can-i list pods -n checkout' },
    {
      label: 'Check as service account',
      command: 'kubectl auth can-i create pods --as=system:serviceaccount:checkout:web -n checkout',
    },
    { label: 'List roles', command: 'kubectl get roles,rolebindings -n checkout' },
    { label: 'List cluster roles', command: 'kubectl get clusterroles' },
    { label: 'Pod security labels', command: 'kubectl get namespace checkout --show-labels' },
  ],
  checkpoint: {
    question:
      'A Pod runs as ServiceAccount `web` in `checkout`. A RoleBinding in `checkout` grants it `pod-reader`. Can it list Pods in `staging`?',
    options: [
      'Yes, because ServiceAccounts are cluster-scoped identities.',
      'No, because a Role and RoleBinding only grant access inside `checkout`.',
      'Yes, if the Pod mounts a projected token.',
      'No, because ServiceAccounts can never list Pods without cluster-admin.',
    ],
    answer: 1,
    explanation:
      'RoleBindings grant permissions only in their own namespace. To read Pods in `staging`, the ServiceAccount would need a binding there.',
  },
  sections: [
    diagramSection(
      'three-gates',
      'Three gates',
      'Every API request runs three gates. **Authentication** says who you are, **authorization** says what you can do, and **admission** can change or reject the object.',
      0,
    ),
    diagramSection(
      'allow-only',
      'RBAC is allow-only',
      'RBAC has no deny rules. If no binding grants the verb, the request is rejected.',
      1,
    ),
    codeSection(
      'roles-and-bindings',
      'Roles and bindings',
      'A Role lists verbs on resources. A RoleBinding grants it to users, groups, or ServiceAccounts inside one namespace.',
      code(
        'yaml',
        'role and rolebinding',
        `
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: checkout
  name: pod-reader
rules:
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  namespace: checkout
  name: web-reader
subjects:
  - kind: ServiceAccount
    name: web
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
`,
        [
          {
            at: 'Role lists',
            focus: ['kind: Role', 'resources: ["pods"]', 'verbs: ["get", "list", "watch"]'],
            cursor: 'verbs',
            annotation: 'Rules: which verbs on which resources.',
          },
          {
            at: 'RoleBinding',
            focus: ['kind: RoleBinding', 'subjects:', 'kind: ServiceAccount', 'name: web'],
            cursor: 'subjects',
            annotation: 'Who gets the Role — here, ServiceAccount web.',
          },
        ],
      ),
    ),
    codeSection(
      'cluster-roles',
      'ClusterRoles go wider',
      'ClusterRoles apply cluster-wide, or can be bound inside one namespace for namespaced resources.',
      code(
        'bash',
        'check permissions',
        `
kubectl create role pod-reader --verb=get,list,watch --resource=pods
kubectl create rolebinding web-reader --role=pod-reader --serviceaccount=default:web
kubectl auth can-i list pods --as=system:serviceaccount:default:web
# yes
`,
        [
          {
            at: 'ClusterRoles',
            focus: ['create role pod-reader'],
            annotation: 'A Role lives in one namespace; a ClusterRole does not.',
          },
          {
            at: 'bound inside',
            focus: ['create rolebinding'],
            cursor: '--serviceaccount=default:web',
            annotation: 'Bind it in one namespace.',
          },
          {
            at: 'namespaced',
            focus: ['auth can-i', '# yes'],
            annotation: 'Test the effective permission.',
          },
        ],
      ),
    ),
    diagramSection(
      'serviceaccounts',
      'ServiceAccounts',
      'Pods get an identity from a **ServiceAccount**. The API server projects a short-lived token into the Pod; set `automountServiceAccountToken: false` when the app never calls the API.',
      2,
    ),
    diagramSection(
      'admission-enforces',
      'Admission enforces policy',
      'After RBAC, admission controllers add defaults or reject objects. Webhooks enforce your own rules; Pod Security Admission enforces built-in profiles.',
      3,
    ),
    codeSection(
      'pod-security-admission',
      'Pod Security Admission',
      'Pod Security Admission uses namespace labels. Start with `warn` and `audit`, fix workloads, then switch to `enforce=restricted`.',
      code(
        'bash',
        'namespace labels',
        `
kubectl label namespace shop \\
  pod-security.kubernetes.io/warn=restricted \\
  pod-security.kubernetes.io/audit=restricted

kubectl label namespace shop \\
  pod-security.kubernetes.io/enforce=restricted --overwrite
`,
        [
          {
            at: 'warn',
            focus: ['warn=restricted', 'audit=restricted'],
            cursor: 'warn=restricted',
            annotation: 'Report violations without blocking.',
          },
          {
            at: 'switch',
            focus: ['enforce=restricted'],
            cursor: 'enforce=restricted',
            annotation: 'Now violating Pods are rejected.',
          },
        ],
      ),
    ),
    diagramSection(
      'least-privilege',
      'Least privilege',
      'Start restricted: no root, no privilege escalation, dropped capabilities. Grant only the RBAC verbs and resources a workload actually uses.',
      4,
    ),
    checkpointSection(),
  ],
};

export default rbacChapter;
