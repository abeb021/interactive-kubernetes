import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection } from '../dsl';

const workflowChapter: Chapter = {
  id: 'k8s-05-workflow',
  order: 5,
  level: 'foundations',
  concept: 'Workflow',
  title: 'The declarative workflow',
  subtitle: 'Write, validate, apply, watch, and keep it in Git.',
  commands: [
    { label: 'Dry run server-side', command: 'kubectl apply --dry-run=server -f deployment.yaml' },
    { label: 'Preview changes', command: 'kubectl diff -f deployment.yaml' },
    {
      label: 'Apply server-side',
      command: 'kubectl apply --server-side --field-manager=manual -f deployment.yaml',
    },
    { label: 'Watch rollout', command: 'kubectl rollout status deployment/web' },
    { label: 'Recent events', command: 'kubectl get events --sort-by=.lastTimestamp | tail -20' },
    { label: 'Rollback', command: 'kubectl rollout undo deployment/web' },
  ],
  checkpoint: {
    question: 'Which command shows exactly what an apply would change before anything is saved?',
    options: [
      'kubectl apply --dry-run=client -f deployment.yaml',
      'kubectl diff -f deployment.yaml',
      'kubectl replace -f deployment.yaml',
      'kubectl explain deployment.spec',
    ],
    answer: 1,
    explanation:
      '`kubectl diff` compares your manifest with the live object, field by field. A dry run validates, but does not show the diff.',
  },
  sections: [
    diagramSection(
      'declare-dont-command',
      'Declare, don’t command',
      'An imperative command does something once. A **declarative manifest** says what you want, and controllers keep the cluster there.',
      0,
    ),
    codeSection(
      'author-and-check',
      'Author and check',
      'Before you apply, let the server check your YAML with `--dry-run=server`. Then `kubectl diff` shows exactly what would change.',
      code(
        'bash',
        'validate first',
        `
kubectl apply -f web.yaml --dry-run=server
kubectl diff -f web.yaml
`,
        [
          {
            at: '--dry-run=server',
            focus: ['dry-run=server'],
            cursor: '--dry-run=server',
            annotation: 'Validation and admission, nothing saved.',
          },
          {
            at: 'diff',
            focus: ['kubectl diff'],
            cursor: 'diff',
            annotation: 'See the exact field changes first.',
          },
        ],
      ),
    ),
    codeSection(
      'apply-ownership',
      'Client-side vs server-side',
      'Client-side apply hides field ownership in an annotation. **Server-side apply** tracks each field’s manager on the API server and reports conflicts.',
      code(
        'bash',
        'two ways to apply',
        `
kubectl apply -f web.yaml
kubectl apply --server-side --field-manager=manual -f web.yaml
# Apply failed: conflict with "kubectl-client-side-apply"
`,
        [
          {
            at: 'Client-side',
            focus: ['kubectl apply -f web.yaml'],
            annotation: 'Ownership lives in last-applied-configuration.',
          },
          {
            at: 'Server-side',
            focus: ['--server-side', 'conflict'],
            cursor: '--server-side',
            annotation: 'Conflicts are surfaced, not overwritten.',
          },
        ],
      ),
    ),
    diagramSection(
      'watch-it-converge',
      'Watch it converge',
      'Apply returns before the work is done. Watch it land: Pods appear, readiness flips, status updates.',
      3,
    ),
    diagramSection(
      'version-and-package',
      'Version and package',
      'Keep manifests in Git. Kustomize overlays and Helm charts package them, and every change has a history you can diff or roll back.',
      4,
    ),
    codeSection(
      'rollback-is-not-the-plan',
      'Rollback is a rescue',
      '`kubectl rollout undo` is a quick rescue. The real source of truth is still the manifest in version control.',
      code(
        'bash',
        'rollback',
        `
kubectl rollout history deployment/web
kubectl rollout undo deployment/web --to-revision=3
`,
        [
          {
            at: 'quick rescue',
            focus: ['rollout undo'],
            cursor: '--to-revision=3',
            annotation: 'Good for an emergency.',
          },
          {
            at: 'manifest',
            focus: ['rollout history'],
            annotation: 'Then fix Git, or the next apply undoes your undo.',
          },
        ],
      ),
    ),
    checkpointSection(),
  ],
};

export default workflowChapter;
