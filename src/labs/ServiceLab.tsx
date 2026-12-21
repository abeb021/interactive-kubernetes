import { useState } from 'react';

type AppLabel = 'api' | 'web';
type SvcName = 'api' | 'web';

interface Pod {
  id: string;
  name: string;
  app: AppLabel;
  ready: boolean;
}

interface IngressRule {
  id: string;
  path: string;
  match: 'prefix' | 'exact';
  service: SvcName;
}

interface TraceStep {
  label: string;
  detail: string;
  state: 'ok' | 'fail' | 'skip';
}

interface RequestResult {
  path: string;
  status: 200 | 404 | 503;
  statusText: string;
  summary: string;
  steps: TraceStep[];
  service: SvcName | null;
  podName: string | null;
  inIngress: boolean;
}

interface LogLine {
  id: number;
  text: string;
  bad?: boolean;
}

interface SvcState {
  ingressOn: boolean;
  servicesOn: boolean;
  directService: SvcName;
  selectors: Record<SvcName, AppLabel>;
  rules: IngressRule[];
  pods: Pod[];
  nextId: number;
  path: string;
  reqSeq: number;
  trace: RequestResult | null;
  logs: LogLine[];
  seq: number;
}

const SERVICE_META: Record<SvcName, { port: number; ip: string; nodePort: number }> = {
  api: { port: 8080, ip: '10.96.0.12', nodePort: 30080 },
  web: { port: 80, ip: '10.96.0.24', nodePort: 30081 },
};

const PATHS = ['/api/users', '/', '/missing'];

function makeInitial(): SvcState {
  return {
    ingressOn: true,
    servicesOn: true,
    directService: 'web',
    selectors: { api: 'api', web: 'web' },
    rules: [
      { id: 'r-api', path: '/api', match: 'prefix', service: 'api' },
      { id: 'r-web', path: '/', match: 'exact', service: 'web' },
    ],
    pods: [
      { id: 'p1', name: 'api-1', app: 'api', ready: true },
      { id: 'p2', name: 'api-2', app: 'api', ready: false },
      { id: 'p3', name: 'web-1', app: 'web', ready: true },
      { id: 'p4', name: 'web-2', app: 'web', ready: true },
    ],
    nextId: 10,
    path: '/api/users',
    reqSeq: 0,
    trace: null,
    logs: [{ id: 1, text: 'Cluster ready. Send a request to trace how it is routed.' }],
    seq: 1,
  };
}

function ruleMatches(rule: IngressRule, path: string): boolean {
  if (rule.match === 'exact') return path === rule.path;
  return path === rule.path || path.startsWith(`${rule.path}/`);
}

function evaluateRequest(state: SvcState, path: string): RequestResult {
  const steps: TraceStep[] = [];
  steps.push({ label: 'client', detail: `GET ${path} from browser`, state: 'ok' });

  let service: SvcName | null = null;
  const inIngress = state.ingressOn;

  if (state.ingressOn) {
    const rule = state.rules.find((r) => ruleMatches(r, path));
    if (!rule) {
      steps.push({
        label: 'ingress',
        detail: `no Ingress rule matches ${path} (checked: ${state.rules
          .map((r) => `${r.match === 'exact' ? '=' : '^'}${r.path}`)
          .join(', ')})`,
        state: 'fail',
      });
      return {
        path,
        status: 404,
        statusText: '404 Not Found',
        summary: `Ingress default backend: no rule matches ${path}`,
        steps,
        service: null,
        podName: null,
        inIngress: true,
      };
    }
    service = rule.service;
    steps.push({
      label: 'ingress',
      detail: `${rule.match === 'exact' ? 'exact' : 'prefix'} rule ${rule.path} → Service ${
        rule.service
      }:${SERVICE_META[rule.service].port}`,
      state: 'ok',
    });
  } else {
    service = state.directService;
    steps.push({
      label: 'ingress',
      detail: `Ingress is off — client connects directly to Service ${service}:${SERVICE_META[service].port}`,
      state: 'skip',
    });
  }

  if (!state.servicesOn) {
    steps.push({
      label: 'service',
      detail: `Service ${service} does not exist — connection refused`,
      state: 'fail',
    });
    steps.push({ label: 'endpoints', detail: 'not reached', state: 'skip' });
    return {
      path,
      status: 503,
      statusText: '503 Service Unavailable',
      summary: `Service ${service} is disabled, so there is no ClusterIP to route to`,
      steps,
      service,
      podName: null,
      inIngress,
    };
  }

  const meta = SERVICE_META[service];
  const selectorValue = state.selectors[service];
  steps.push({
    label: 'service',
    detail: `Service ${service} ${meta.ip}:${meta.port} (NodePort ${meta.nodePort}) · selector app=${selectorValue}`,
    state: 'ok',
  });

  const matched = state.pods.filter((p) => p.app === selectorValue);
  const ready = matched.filter((p) => p.ready);

  if (matched.length === 0) {
    steps.push({
      label: 'endpoints',
      detail: `selector app=${selectorValue} matches no pods — EndpointSlice is empty`,
      state: 'fail',
    });
    return {
      path,
      status: 503,
      statusText: '503 Service Unavailable',
      summary: `Service ${service} has no endpoints: selector app=${selectorValue} matches no pods`,
      steps,
      service,
      podName: null,
      inIngress: false,
    };
  }

  if (ready.length === 0) {
    steps.push({
      label: 'endpoints',
      detail: `${matched.length} pod(s) match app=${selectorValue} but none is Ready — EndpointSlice has no ready addresses`,
      state: 'fail',
    });
    return {
      path,
      status: 503,
      statusText: '503 Service Unavailable',
      summary: `Service ${service} has 0 ready endpoints (matching pods: ${matched
        .map((p) => p.name)
        .join(', ')} are NotReady)`,
      steps,
      service,
      podName: null,
      inIngress: false,
    };
  }

  const chosen = ready[state.reqSeq % ready.length];
  steps.push({
    label: 'endpoints',
    detail: `EndpointSlice ${service} has ${ready.length} ready address(es): ${ready
      .map((p) => p.name)
      .join(', ')}`,
    state: 'ok',
  });
  steps.push({
    label: 'pod',
    detail: `kube-proxy DNAT → pod ${chosen.name} (${chosen.app}) handles ${path} → 200 OK`,
    state: 'ok',
  });

  return {
    path,
    status: 200,
    statusText: '200 OK',
    summary: `${path} → Service ${service}:${meta.port} → pod ${chosen.name}`,
    steps,
    service,
    podName: chosen.name,
    inIngress,
  };
}

function EndpointSliceView({
  name,
  selector,
  pods,
}: {
  name: SvcName;
  selector: AppLabel;
  pods: Pod[];
}) {
  const matched = pods.filter((p) => p.app === selector);
  const ready = matched.filter((p) => p.ready);
  const notReady = matched.filter((p) => !p.ready);
  const meta = SERVICE_META[name];
  return (
    <div className="lab-svc-slice">
      <div className="lab-row lab-svc-slice-head">
        <span className="mono">EndpointSlice {name}</span>
        <span className="anno anno-weak">selector app={selector}</span>
      </div>
      <div className="lab-svc-slice-body">
        <span className="anno anno-weak">ready</span>
        {ready.length === 0 ? (
          <span className="status-bad mono">none</span>
        ) : (
          <span className="lab-svc-endpoints">
            {ready.map((p) => (
              <span className="lab-svc-endpoint" key={p.id}>
                {p.name}:{meta.port}
              </span>
            ))}
          </span>
        )}
      </div>
      {notReady.length > 0 && (
        <div className="lab-svc-slice-body">
          <span className="anno anno-weak">excluded</span>
          <span className="lab-svc-excluded">
            {notReady.map((p) => (
              <span key={p.id}>{p.name} (NotReady)</span>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}

export function ServiceLab() {
  const [state, setState] = useState<SvcState>(makeInitial);

  const trace = state.trace;

  const update = (patch: (prev: SvcState) => SvcState) => {
    setState((prev) => {
      const next = patch(prev);
      return { ...next, trace: null };
    });
  };

  const sendRequest = () => {
    setState((prev) => {
      const result = evaluateRequest(prev, prev.path);
      const seq = prev.seq + 1;
      const text =
        result.status === 200
          ? `GET ${result.path} → 200 OK · ${result.summary}`
          : `GET ${result.path} → ${result.status} ${result.summary}`;
      return {
        ...prev,
        trace: result,
        reqSeq: prev.reqSeq + 1,
        seq,
        logs: [...prev.logs, { id: seq, text, bad: result.status !== 200 }].slice(-30),
      };
    });
  };

  const togglePodReady = (id: string, ready: boolean) => {
    update((prev) => ({
      ...prev,
      pods: prev.pods.map((p) => (p.id === id ? { ...p, ready } : p)),
    }));
  };

  const addPod = (app: AppLabel) => {
    update((prev) => {
      const id = `p${prev.nextId}`;
      const pod: Pod = { id, name: `${app}-${prev.nextId}`, app, ready: true };
      return { ...prev, pods: [...prev.pods, pod], nextId: prev.nextId + 1 };
    });
  };

  const removePod = (id: string) => {
    update((prev) => ({ ...prev, pods: prev.pods.filter((p) => p.id !== id) }));
  };

  const setPath = (path: string) => {
    setState((prev) => ({ ...prev, path, trace: null }));
  };

  const reset = () => setState(makeInitial());

  const stepState = (label: string): TraceStep | undefined => trace?.steps.find((s) => s.label === label);

  const boxClass = (base: string, label: string) => {
    const step = stepState(label);
    if (!trace || !step || step.state === 'skip') return base;
    return `${base} is-${step.state === 'ok' ? 'active' : 'failed'}`;
  };

  const lineClass = (label: string, activeWhen: boolean) => {
    const step = stepState(label);
    if (!trace || !activeWhen) return 'lab-svc-link';
    if (step?.state === 'ok') return 'lab-svc-link is-active';
    if (step?.state === 'fail') return 'lab-svc-link is-failed';
    return 'lab-svc-link';
  };

  const linkMarker = (label: string, activeWhen: boolean) => {
    const step = stepState(label);
    if (!trace || !activeWhen || !step || step.state === 'skip') return 'url(#lab-svc-arrow)';
    return step.state === 'ok' ? 'url(#lab-svc-arrow-ok)' : 'url(#lab-svc-arrow-bad)';
  };

  const usedService = trace?.service ?? null;
  const activeIngress = trace?.inIngress ?? state.ingressOn;
  const svcApiActive = usedService === 'api';
  const svcWebActive = usedService === 'web';
  const apiReady = state.pods.filter((p) => p.app === state.selectors.api && p.ready);
  const webReady = state.pods.filter((p) => p.app === state.selectors.web && p.ready);

  const diagramLabel = trace
    ? `Request ${trace.path} result ${trace.statusText}. ${
        trace.inIngress ? 'Path went through Ingress' : 'Ingress bypassed'
      }; ${trace.service ? `Service ${trace.service}` : 'no Service'}; ${
        trace.podName ? `served by pod ${trace.podName}` : 'no pod served it'
      }.`
    : 'Service routing diagram: client, Ingress, Services api and web, and their EndpointSlices.';

  const svcBox = (service: SvcName, y: number) => {
    const meta = SERVICE_META[service];
    const selector = state.selectors[service];
    const readyList = service === 'api' ? apiReady : webReady;
    const pending = state.pods.filter((p) => p.app === selector && !p.ready);
    const isUsed = usedService === service;
    const svcCls = isUsed ? boxClass('lab-svc-svgbox', 'service') : 'lab-svc-svgbox';
    const epCls = isUsed ? boxClass('lab-svc-svgbox is-endpoints', 'endpoints') : 'lab-svc-svgbox is-endpoints';
    return (
      <g>
        <g className={svcCls + (isUsed ? ' is-used' : '')}>
          <rect x="348" y={y} width="150" height="64" />
          <text x="358" y={y + 19} className="lab-svc-svg-title">
            {state.servicesOn ? `Service ${service}` : `Service ${service} (off)`}
          </text>
          <text x="358" y={y + 35} className="lab-svc-svg-line">
            {meta.ip}:{meta.port}
          </text>
          <text x="358" y={y + 50} className="lab-svc-svg-line">
            selector app={selector}
          </text>
        </g>
        <g className={epCls + (isUsed ? ' is-used' : '')}>
          <rect x="536" y={y} width="168" height="64" />
          <text x="546" y={y + 19} className="lab-svc-svg-title">
            EndpointSlice {service}
          </text>
          <text
            x="546"
            y={y + 35}
            className={`lab-svc-svg-line${state.servicesOn && readyList.length === 0 ? ' lab-svc-svg-bad' : ''}`}
          >
            {!state.servicesOn
              ? 'service disabled'
              : readyList.length === 0
                ? 'no ready endpoints'
                : `${readyList.length} ready: ${readyList
                    .slice(0, 2)
                    .map((p) => p.name)
                    .join(', ')}${readyList.length > 2 ? '…' : ''}`}
          </text>
          <text x="546" y={y + 50} className="lab-svc-svg-line lab-svc-svg-dim">
            {state.servicesOn && pending.length > 0
              ? `${pending.length} matched pod(s) NotReady`
              : state.servicesOn
                ? 'only Ready pods listed'
                : 'no ClusterIP'}
          </text>
        </g>
      </g>
    );
  };

  return (
    <div className="lab-shell lab-svc">
      <div className="lab-head">
        <span className="lab-title">Service &amp; Ingress Lab</span>
        <span className="anno anno-weak">selectors · readiness · L7 routing</span>
      </div>
      <p className="lab-note">
        A <strong>Service</strong> finds pods by label selector <em>and</em> only sends traffic to Ready pods. An{' '}
        <strong>Ingress</strong> adds host/path routing in front of Services. Toggle pods, edit selectors and path
        rules, then send a request to see exactly where it succeeds or fails.
      </p>

      <div className="lab-grid-2">
        <div className="lab-svc-left">
          <div className="lab-svc-diagram">
            <svg
              viewBox="0 0 720 264"
              role="img"
              aria-label={diagramLabel}
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <marker id="lab-svc-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#8a8a8a" />
                </marker>
                <marker id="lab-svc-arrow-ok" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="var(--accent)" />
                </marker>
                <marker id="lab-svc-arrow-bad" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#ff8a80" />
                </marker>
              </defs>

              <g className={boxClass('lab-svc-svgbox is-client', 'client')}>
                <rect x="8" y="88" width="104" height="64" />
                <text x="18" y="108" className="lab-svc-svg-title">
                  Client
                </text>
                <text x="18" y="124" className="lab-svc-svg-line">
                  browser
                </text>
                <text x="18" y="139" className="lab-svc-svg-line lab-svc-svg-dim">
                  GET {state.path}
                </text>
              </g>

              <line
                x1="112"
                y1="120"
                x2="148"
                y2="120"
                className={state.ingressOn ? lineClass('ingress', true) : 'lab-svc-link is-off-dash'}
                markerEnd={state.ingressOn ? linkMarker('ingress', true) : 'url(#lab-svc-arrow)'}
              />

              <g className={boxClass('lab-svc-svgbox is-ingress', 'ingress') + (state.ingressOn ? '' : ' is-off')}>
                <rect x="152" y="62" width="160" height="116" />
                <text x="162" y="81" className="lab-svc-svg-title">
                  Ingress {state.ingressOn ? 'ON' : 'OFF'}
                </text>
                {state.rules.map((rule, i) => (
                  <text key={rule.id} x="162" y={100 + i * 17} className="lab-svc-svg-line">
                    {rule.match === 'exact' ? '=' : '^'}
                    {rule.path} → {rule.service}:{SERVICE_META[rule.service].port}
                  </text>
                ))}
                <text x="162" y="166" className="lab-svc-svg-line lab-svc-svg-dim">
                  {state.ingressOn ? 'host/path rules' : 'bypassed: direct to Service'}
                </text>
              </g>

              {state.ingressOn ? (
                <>
                  <line
                    x1="312"
                    y1="96"
                    x2="346"
                    y2="62"
                    className={lineClass('service', svcApiActive && activeIngress)}
                    markerEnd={linkMarker('service', svcApiActive && activeIngress)}
                  />
                  <line
                    x1="312"
                    y1="144"
                    x2="346"
                    y2="178"
                    className={lineClass('service', svcWebActive && activeIngress)}
                    markerEnd={linkMarker('service', svcWebActive && activeIngress)}
                  />
                </>
              ) : (
                <>
                  <path
                    d="M 112 104 L 140 104 L 140 18 L 334 18 L 334 46 L 346 46"
                    fill="none"
                    className={lineClass('service', svcApiActive)}
                    markerEnd={linkMarker('service', svcApiActive)}
                  />
                  <path
                    d="M 112 136 L 128 136 L 128 236 L 334 236 L 334 186 L 346 186"
                    fill="none"
                    className={lineClass('service', svcWebActive)}
                    markerEnd={linkMarker('service', svcWebActive)}
                  />
                </>
              )}

              {svcBox('api', 24)}
              {svcBox('web', 140)}

              <line
                x1="498"
                y1="56"
                x2="534"
                y2="56"
                className={lineClass('endpoints', svcApiActive)}
                markerEnd={linkMarker('endpoints', svcApiActive)}
              />
              <line
                x1="498"
                y1="172"
                x2="534"
                y2="172"
                className={lineClass('endpoints', svcWebActive)}
                markerEnd={linkMarker('endpoints', svcWebActive)}
              />

              <text x="8" y="256" className="lab-svc-svg-line lab-svc-svg-dim">
                kube-proxy programs each Service ClusterIP on every node; EndpointSlice controller keeps only Ready pod
                IPs in the list.
              </text>
            </svg>
          </div>

          {trace && (
            <div className={`lab-svc-outcome${trace.status === 200 ? ' is-ok' : ' is-bad'}`} role="status" aria-live="polite">
              <div className="lab-row lab-svc-outcome-head">
                <span className={`lab-svc-status ${trace.status === 200 ? 'status-ok' : 'status-bad'}`}>
                  {trace.statusText}
                </span>
                <span className="anno anno-weak">last request · {trace.path}</span>
              </div>
              <p className="lab-svc-outcome-text">{trace.summary}</p>
            </div>
          )}

          <div className="lab-svc-slices">
            <div className="anno anno-weak">endpoint slices (live)</div>
            <div className="lab-svc-slice-grid">
              <EndpointSliceView name="api" selector={state.selectors.api} pods={state.pods} />
              <EndpointSliceView name="web" selector={state.selectors.web} pods={state.pods} />
            </div>
          </div>
        </div>

        <div className="lab-controls lab-svc-controls">
          <div className="lab-row lab-svc-toggles">
            <label className="lab-svc-check">
              <input
                type="checkbox"
                checked={state.ingressOn}
                onChange={(e) => update((prev) => ({ ...prev, ingressOn: e.target.checked }))}
              />
              <span>Ingress enabled</span>
            </label>
            <label className="lab-svc-check">
              <input
                type="checkbox"
                checked={state.servicesOn}
                onChange={(e) => update((prev) => ({ ...prev, servicesOn: e.target.checked }))}
              />
              <span>Services enabled</span>
            </label>
          </div>

          {!state.ingressOn && (
            <label className="lab-field">
              <span>
                direct request target <strong>ClusterIP / NodePort</strong>
              </span>
              <select
                className="lab-select"
                value={state.directService}
                onChange={(e) => update((prev) => ({ ...prev, directService: e.target.value as SvcName }))}
              >
                <option value="web">Service web :80 (NodePort 30081)</option>
                <option value="api">Service api :8080 (NodePort 30080)</option>
              </select>
            </label>
          )}

          <div className="lab-svc-group">
            <span className="anno anno-weak">service selectors (match pod label app=…)</span>
            <div className="lab-svc-two">
              <label className="lab-field">
                <span>
                  Service api selector <strong>app={state.selectors.api}</strong>
                </span>
                <select
                  className="lab-select"
                  value={state.selectors.api}
                  onChange={(e) =>
                    update((prev) => ({
                      ...prev,
                      selectors: { ...prev.selectors, api: e.target.value as AppLabel },
                    }))
                  }
                >
                  <option value="api">app=api</option>
                  <option value="web">app=web</option>
                </select>
              </label>
              <label className="lab-field">
                <span>
                  Service web selector <strong>app={state.selectors.web}</strong>
                </span>
                <select
                  className="lab-select"
                  value={state.selectors.web}
                  onChange={(e) =>
                    update((prev) => ({
                      ...prev,
                      selectors: { ...prev.selectors, web: e.target.value as AppLabel },
                    }))
                  }
                >
                  <option value="web">app=web</option>
                  <option value="api">app=api</option>
                </select>
              </label>
            </div>
          </div>

          <div className="lab-svc-group">
            <span className="anno anno-weak">ingress path rules</span>
            {state.rules.map((rule) => (
              <div className="lab-svc-rule" key={rule.id}>
                <span className="lab-svc-rule-path">
                  {rule.match === 'exact' ? 'Exact' : 'Prefix'} {rule.path}
                </span>
                <span aria-hidden="true">→</span>
                <label className="lab-svc-rule-target">
                  <span className="sr-only">Service for {rule.path}</span>
                  <select
                    className="lab-select"
                    value={rule.service}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        rules: prev.rules.map((r) =>
                          r.id === rule.id ? { ...r, service: e.target.value as SvcName } : r,
                        ),
                      }))
                    }
                  >
                    <option value="api">Service api :8080</option>
                    <option value="web">Service web :80</option>
                  </select>
                </label>
              </div>
            ))}
            <span className="lab-note">
              Exact rules match one path; Prefix <code>/api</code> also matches <code>/api/users</code>. The{' '}
              <code>/</code> rule is Exact here so <code>/missing</code> produces a 404.
            </span>
          </div>

          <div className="lab-svc-group">
            <span className="anno anno-weak">send a request</span>
            <div className="seg lab-svc-paths" role="group" aria-label="Request path">
              {PATHS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`seg-btn${state.path === p ? ' is-active' : ''}`}
                  aria-pressed={state.path === p}
                  onClick={() => setPath(p)}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="lab-row">
              <button type="button" className="lab-btn is-primary" onClick={sendRequest}>
                Send request
              </button>
              <button type="button" className="lab-btn" onClick={reset}>
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="lab-svc-pods-wrap">
        <div className="lab-row lab-svc-section-head">
          <span className="anno anno-weak">pods (labels + readiness)</span>
          <span className="lab-row">
            <button type="button" className="lab-btn" onClick={() => addPod('api')}>
              + api pod
            </button>
            <button type="button" className="lab-btn" onClick={() => addPod('web')}>
              + web pod
            </button>
          </span>
        </div>
        <div className="lab-svc-pods">
          {state.pods.map((pod) => (
            <div className={`lab-svc-pod${pod.ready ? '' : ' is-notready'}`} key={pod.id}>
              <div className="lab-row lab-svc-pod-head">
                <span className="mono">{pod.name}</span>
                <span className={`badge ${pod.ready ? 'status-ok' : 'status-warn'}`}>
                  {pod.ready ? 'Ready' : 'NotReady'}
                </span>
              </div>
              <div className="lab-svc-pod-labels">
                <span className="lab-svc-chip">app={pod.app}</span>
              </div>
              <div className="lab-row lab-svc-pod-ctl">
                <label className="lab-svc-check">
                  <input
                    type="checkbox"
                    checked={pod.ready}
                    onChange={(e) => togglePodReady(pod.id, e.target.checked)}
                  />
                  <span>ready</span>
                </label>
                <button
                  type="button"
                  className="lab-btn lab-svc-remove"
                  onClick={() => removePod(pod.id)}
                  aria-label={`Remove pod ${pod.name}`}
                >
                  remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="lab-grid-2 lab-svc-bottom">
        <div>
          <div className="anno anno-weak lab-svc-logtitle">request trace</div>
          {trace ? (
            <ol className="lab-svc-steps">
              {trace.steps.map((step) => (
                <li key={step.label} className={`lab-svc-step is-${step.state}`}>
                  <span className="lab-svc-step-mark">
                    {step.state === 'ok' ? 'OK' : step.state === 'fail' ? 'FAIL' : 'SKIP'}
                  </span>
                  <span className="lab-svc-step-label">{step.label}</span>
                  <span className="lab-svc-step-detail">{step.detail}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="lab-note">
              No request traced yet. Press <strong>Send request</strong> to walk the path from client to pod.
            </p>
          )}
        </div>
        <div>
          <div className="anno anno-weak lab-svc-logtitle">request log</div>
          <ul className="lab-log lab-svc-log" aria-label="Request log">
            {[...state.logs].reverse().map((line) => (
              <li key={line.id} className={line.bad ? 'status-bad' : undefined}>
                {line.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
