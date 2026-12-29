import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const configChapter: Chapter = {
  id: 'k8s-09-config',
  order: 9,
  level: 'operator',
  concept: 'Configuration',
  title: 'ConfigMaps and Secrets',
  subtitle: 'Keep settings out of images and know when they refresh.',
  commands: [
    { label: 'Create ConfigMap', command: 'kubectl create configmap web-config --from-file=nginx.conf' },
    {
      label: 'Create Secret',
      command: 'kubectl create secret generic web-tls --from-file=tls.crt --from-file=tls.key',
    },
    { label: 'List ConfigMaps', command: 'kubectl get configmaps' },
    { label: 'List Secrets', command: 'kubectl get secrets' },
    { label: 'Restart to reload env', command: 'kubectl rollout restart deployment/web' },
  ],
  checkpoint: {
    question:
      'You update a ConfigMap consumed as an env var by a running Deployment. The value in the Pod does not change. Why?',
    options: [
      'Environment variables are read at container start, so the Pod must restart.',
      'ConfigMaps cannot be used as environment variables.',
      'The API server rejected the update because Pods reference it.',
      'The kubelet only refreshes ConfigMaps when the node reboots.',
    ],
    answer: 0,
    explanation:
      'Env vars are a snapshot taken when the container starts. Restart the Pods to pick up a new value; mounted volume files do refresh.',
  },
  sections: [
    diagramSection(
      'configmaps-vs-secrets',
      'ConfigMaps vs Secrets',
      '**ConfigMaps** hold ordinary settings. **Secrets** hold confidential values, but they are only base64-encoded unless you enable encryption at rest.',
      0,
    ),
    codeSection(
      'creating-them',
      'Creating them',
      'Create both from literals or files. Keys become environment variable names or filenames.',
      code(
        'bash',
        'create config',
        `
kubectl create configmap web-config --from-file=app.properties
kubectl create secret generic db-auth --from-literal=password='s3cret'
kubectl get configmap web-config -o yaml
`,
        [
          {
            at: 'Create',
            focus: ['create configmap', 'create secret'],
            cursor: '--from-file',
            annotation: 'From files or literals.',
          },
          {
            at: 'filenames',
            focus: ['get configmap'],
            annotation: 'Inspect what was stored.',
          },
        ],
      ),
    ),
    codeSection(
      'env-snapshot',
      'Env vars are a snapshot',
      'A container reads env vars once at startup. Change the ConfigMap and running Pods will not notice until they restart.',
      code(
        'yaml',
        'pod env',
        `
spec:
  containers:
    - name: web
      image: nginx:1.27
      envFrom:
        - configMapRef:
            name: web-config
`,
        [
          {
            at: 'startup',
            focus: ['envFrom:', 'configMapRef:', 'name: web-config'],
            cursor: 'web-config',
            annotation: 'Loaded once, at container start.',
          },
          {
            at: 'restart',
            focus: ['name: web'],
            annotation: 'A new Pod reads the new value.',
          },
        ],
      ),
    ),
    diagramSection(
      'volumes-keep-up',
      'Volumes keep up',
      'Mount a ConfigMap as a volume and kubelet refreshes the files. The app still has to watch for changes — and `subPath` mounts never update.',
      1,
    ),
    diagramSection(
      'secret-protection',
      'Hold Secrets tightly',
      'Secrets are only as safe as their RBAC. Limit `get` and `list`, encrypt etcd, and use an external store when secrets must not live in the cluster.',
      2,
    ),
    codeSection(
      'projections-and-permissions',
      'Projections and permissions',
      'Projected volumes combine sources, and `defaultMode` sets file permissions. `immutable: true` freezes a ConfigMap or Secret.',
      code(
        'yaml',
        'projected volume',
        `
volumes:
  - name: config
    projected:
      defaultMode: 0400
      sources:
        - configMap:
            name: web-config
        - secret:
            name: db-auth
# set immutable: true on the ConfigMap or Secret to freeze it
`,
        [
          {
            at: 'defaultMode',
            focus: ['defaultMode: 0400'],
            cursor: '0400',
            annotation: 'Read-only for the owner.',
          },
          {
            at: 'immutable',
            focus: ['immutable: true'],
            annotation: 'Frozen after creation; replace it to change it.',
          },
        ],
      ),
    ),
    diagramSection(
      'safe-config-rollouts',
      'Safe config rollouts',
      'To change config safely: create a new versioned ConfigMap, point the Pod template at it, and roll the Deployment.',
      4,
    ),
    codeSection(
      'reloading-env',
      'Reloading env',
      'After changing env-backed config, restart the Pods in a controlled way.',
      code(
        'bash',
        'restart',
        `
kubectl rollout restart deployment/web
kubectl rollout status deployment/web
`,
        [
          {
            at: 'restart',
            focus: ['rollout restart'],
            cursor: 'restart',
            annotation: 'A rolling restart, one Pod at a time.',
          },
          {
            at: 'controlled',
            focus: ['rollout status'],
            annotation: 'Wait for readiness.',
          },
        ],
      ),
    ),
    checkpointSection(),
  ],
};

export default configChapter;
