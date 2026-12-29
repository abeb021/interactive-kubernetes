import { useMemo, useState } from 'react';

interface DemoPod {
  id: string;
  name: string;
  labels: string[];
}

type LabelKey = 'app' | 'tier' | 'env';

const LABEL_OPTIONS = [
  'app=web',
  'app=api',
  'app=db',
  'tier=frontend',
  'tier=backend',
  'tier=data',
  'env=prod',
  'env=staging',
];

const INITIAL_PODS: DemoPod[] = [
  { id: 'web-1', name: 'web-1', labels: ['app=web', 'tier=frontend', 'env=prod'] },
  { id: 'web-2', name: 'web-2', labels: ['app=web', 'tier=frontend', 'env=staging'] },
  { id: 'api-1', name: 'api-1', labels: ['app=api', 'tier=backend', 'env=prod'] },
  { id: 'db-1', name: 'db-1', labels: ['app=db', 'tier=data', 'env=prod'] },
];

type SelectorId = 'app-web' | 'app-in' | 'frontend-prod' | 'not-prod';

const SELECTORS: { id: SelectorId; label: string; kind: string; test: (labels: Map<LabelKey, string>) => boolean }[] = [
  {
    id: 'app-web',
    label: 'app=web',
    kind: 'equality',
    test: (labels) => labels.get('app') === 'web',
  },
  {
    id: 'app-in',
    label: 'app in (web, api)',
    kind: 'set-based',
    test: (labels) => {
      const app = labels.get('app');
      return app === 'web' || app === 'api';
    },
  },
  {
    id: 'frontend-prod',
    label: 'tier=frontend, env=prod',
    kind: 'conjunction',
    test: (labels) => labels.get('tier') === 'frontend' && labels.get('env') === 'prod',
  },
  {
    id: 'not-prod',
    label: 'env!=prod',
    kind: 'inequality',
    test: (labels) => labels.has('env') && labels.get('env') !== 'prod',
  },
];

function labelMap(labels: string[]): Map<LabelKey, string> {
  const map = new Map<LabelKey, string>();
  for (const label of labels) {
    const [k, v] = label.split('=');
    if (k && v) map.set(k as LabelKey, v);
  }
  return map;
}

export function SelectorDemo() {
  const [pods, setPods] = useState<DemoPod[]>(INITIAL_PODS);
  const [selectorId, setSelectorId] = useState<SelectorId>('app-web');
  const selector = SELECTORS.find((s) => s.id === selectorId) ?? SELECTORS[0];

  const matches = useMemo(() => {
    const result: Record<string, boolean> = {};
    for (const pod of pods) result[pod.id] = selector.test(labelMap(pod.labels));
    return result;
  }, [pods, selector]);

  const matchCount = Object.values(matches).filter(Boolean).length;

  const removeLabel = (podId: string, label: string) => {
    setPods((prev) => prev.map((pod) => (pod.id === podId ? { ...pod, labels: pod.labels.filter((l) => l !== label) } : pod)));
  };

  const addLabel = (podId: string, label: string) => {
    if (!label) return;
    setPods((prev) =>
      prev.map((pod) => {
        if (pod.id !== podId) return pod;
        const key = label.split('=')[0] as LabelKey;
        const withoutSameKey = pod.labels.filter((l) => !l.startsWith(`${key}=`));
        return { ...pod, labels: [...withoutSameKey, label] };
      }),
    );
  };

  const reset = () => {
    setPods(INITIAL_PODS);
    setSelectorId('app-web');
  };

  return (
    <section className="selector-demo" data-testid="selector-demo" aria-label="Interactive label selector demo">
      <div className="demo-head">
        <span className="anno">Try it · label selector</span>
        <button type="button" className="mini-btn" onClick={reset}>
          reset
        </button>
      </div>
      <p className="demo-lede">
        Pick a selector and edit pod labels. Matched pods would be picked by a Service, ReplicaSet or NetworkPolicy;
        the rest are left out.
      </p>
      <div className="selector-options" role="group" aria-label="Selector expression">
        {SELECTORS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`selector-option${selectorId === item.id ? ' is-active' : ''}`}
            aria-pressed={selectorId === item.id}
            onClick={() => setSelectorId(item.id)}
            data-testid={`selector-${item.id}`}
          >
            <code>{item.label}</code>
            <span>{item.kind}</span>
          </button>
        ))}
      </div>
      <div className="selector-summary" role="status" aria-live="polite">
        <span className="status-ok" data-testid="selector-match-count">
          {matchCount} of {pods.length} pods match
        </span>
        <code>{selector.label}</code>
      </div>
      <div className="selector-pods">
        {pods.map((pod) => {
          const matched = Boolean(matches[pod.id]);
          const available = LABEL_OPTIONS.filter(
            (opt) => !pod.labels.includes(opt) && !pod.labels.some((l) => l.startsWith(`${opt.split('=')[0]}=`)),
          );
          return (
            <div
              key={pod.id}
              className={`selector-pod${matched ? ' is-matched' : ' is-unmatched'}`}
              data-pod={pod.id}
              data-matched={matched ? 'true' : 'false'}
            >
              <div className="selector-pod-head">
                <span className="selector-pod-name">{pod.name}</span>
                <span className="selector-pod-state">{matched ? 'matches ✓' : 'excluded'}</span>
              </div>
              <div className="selector-pod-labels">
                {pod.labels.length === 0 && <span className="selector-empty">no labels</span>}
                {pod.labels.map((label) => (
                  <button
                    key={label}
                    type="button"
                    className="label-chip"
                    onClick={() => removeLabel(pod.id, label)}
                    aria-label={`Remove label ${label} from ${pod.name}`}
                    title="Remove label"
                  >
                    {label} <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
              <select
                className="lab-select selector-add"
                aria-label={`Add label to ${pod.name}`}
                value=""
                onChange={(event) => addLabel(pod.id, event.target.value)}
              >
                <option value="">add label…</option>
                {available.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </section>
  );
}
