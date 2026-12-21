import { useMemo, useState } from 'react';

type PodKey = 'frontend' | 'api' | 'db';
type DestKey = PodKey | 'external';
type Direction = 'ingress' | 'egress';
type TargetKey = PodKey | 'all';

interface PodMeta {
  key: PodKey;
  name: string;
  labels: Record<string, string>;
  ip: string;
}

interface Policy {
  id: string;
  name: string;
  direction: Direction;
  target: TargetKey;
  rule: { peers: string[]; ports: number[] } | null;
  enabled: boolean;
}

interface CheckResult {
  selectedBy: string[];
  allowed: boolean;
  matchedPolicy: string | null;
  reason: string;
}

interface EvalResult {
  allowed: boolean;
  samePod: boolean;
  egress: CheckResult | null;
  ingress: CheckResult | null;
  summary: string;
}

interface LogLine {
  id: number;
  text: string;
  allowed?: boolean;
}

interface NPState {
  policies: Policy[];
  source: PodKey;
  dest: DestKey;
  port: number;
  logs: LogLine[];
  seq: number;
}

const PODS: PodMeta[] = [
  { key: 'frontend', name: 'frontend', labels: { app: 'web' }, ip: '10.244.1.10' },
  { key: 'api', name: 'api', labels: { app: 'api' }, ip: '10.244.1.11' },
  { key: 'db', name: 'db', labels: { app: 'db' }, ip: '10.244.1.12' },
];

const POD_KEYS: PodKey[] = ['frontend', 'api', 'db'];
const DEST_KEYS: DestKey[] = ['frontend', 'api', 'db', 'external'];
const PORT_OPTIONS = [80, 8080, 5432, 443];
const PEER_OPTIONS: Record<Direction, string[]> = {
  ingress: ['frontend', 'api', 'db'],
  egress: ['frontend', 'api', 'db', 'external'],
};

const podLabel = (key: string) => (key === 'external' ? 'external' : key);

function initialPolicies(): Policy[] {
  return [
    {
      id: 'api-ingress',
      name: 'allow-api-ingress',
      direction: 'ingress',
      target: 'api',
      rule: { peers: ['frontend'], ports: [8080] },
      enabled: true,
    },
    {
      id: 'db-ingress',
      name: 'allow-db-ingress',
      direction: 'ingress',
      target: 'db',
      rule: { peers: ['api'], ports: [5432] },
      enabled: true,
    },
    {
      id: 'api-egress',
      name: 'allow-api-egress',
      direction: 'egress',
      target: 'api',
      rule: { peers: ['external'], ports: [443] },
      enabled: false,
    },
    {
      id: 'deny-ingress',
      name: 'default-deny-ingress',
      direction: 'ingress',
      target: 'all',
      rule: null,
      enabled: false,
    },
    {
      id: 'deny-egress',
      name: 'default-deny-egress',
      direction: 'egress',
      target: 'all',
      rule: null,
      enabled: false,
    },
  ];
}

function makeInitial(): NPState {
  return {
    policies: initialPolicies(),
    source: 'frontend',
    dest: 'api',
    port: 8080,
    logs: [{ id: 1, text: 'Policies applied. Test a connection or toggle a policy to see isolation change.' }],
    seq: 1,
  };
}

function evaluateDirection(
  policies: Policy[],
  direction: Direction,
  targetPod: PodKey,
  peer: string,
  port: number,
): CheckResult {
  const selecting = policies.filter(
    (p) => p.enabled && p.direction === direction && (p.target === targetPod || p.target === 'all'),
  );
  const selectedBy = selecting.map((p) => p.name);
  if (selecting.length === 0) {
    return {
      selectedBy,
      allowed: true,
      matchedPolicy: null,
      reason: `no ${direction} policy selects ${targetPod} → allowed by default`,
    };
  }
  for (const p of selecting) {
    if (!p.rule) continue;
    const peerOk = p.rule.peers.length === 0 || p.rule.peers.includes(peer);
    const portOk = p.rule.ports.length === 0 || p.rule.ports.includes(port);
    if (peerOk && portOk) {
      return {
        selectedBy,
        allowed: true,
        matchedPolicy: p.name,
        reason: `${p.name} matches ${direction === 'ingress' ? 'from' : 'to'} ${peer} on port ${port}`,
      };
    }
  }
  return {
    selectedBy,
    allowed: false,
    matchedPolicy: null,
    reason: `isolated by ${selectedBy.join(', ')}, but no rule matches ${peer} on port ${port} → denied`,
  };
}

function evaluateConnection(policies: Policy[], source: PodKey, dest: DestKey, port: number): EvalResult {
  if (dest === source) {
    return {
      allowed: true,
      samePod: true,
      egress: null,
      ingress: null,
      summary: 'source and destination are the same pod — loopback traffic never leaves the pod and bypasses NetworkPolicy',
    };
  }
  const egress = evaluateDirection(policies, 'egress', source, dest, port);
  const ingress = dest === 'external' ? null : evaluateDirection(policies, 'ingress', dest, source, port);
  const allowed = egress.allowed && (ingress ? ingress.allowed : true);
  if (allowed) {
    const matched: string[] = [];
    if (egress.matchedPolicy) matched.push(egress.matchedPolicy);
    if (ingress?.matchedPolicy) matched.push(ingress.matchedPolicy);
    const summary =
      matched.length > 0
        ? `${source} → ${dest}:${port} allowed by ${matched.join(' + ')}${
            egress.selectedBy.length === 0 || !ingress || ingress.selectedBy.length === 0
              ? ' (other direction allowed by default)'
              : ''
          }`
        : `${source} → ${dest}:${port} allowed by default: ${
            egress.selectedBy.length === 0 && (!ingress || ingress.selectedBy.length === 0)
              ? 'no policy selects either endpoint for this direction'
              : 'no isolation on the unrestricted side'
          }`;
    return { allowed: true, samePod: false, egress, ingress, summary };
  }
  const reasons: string[] = [];
  if (!egress.allowed) reasons.push(`egress from ${source}: ${egress.reason}`);
  if (ingress && !ingress.allowed) reasons.push(`ingress to ${dest}: ${ingress.reason}`);
  return {
    allowed: false,
    samePod: false,
    egress,
    ingress,
    summary: `${source} → ${dest}:${port} denied — ${reasons.join('; ')}`,
  };
}

const POD_BOX: Record<PodKey, { x: number; y: number }> = {
  frontend: { x: 24, y: 74 },
  db: { x: 316, y: 74 },
  api: { x: 170, y: 196 },
};
const POD_W = 124;
const POD_H = 86;
const EXT_BOX = { x: 520, y: 138, w: 148, h: 78 };

function nodeCenter(key: string): { x: number; y: number } {
  if (key === 'external') {
    return { x: EXT_BOX.x + EXT_BOX.w / 2, y: EXT_BOX.y + EXT_BOX.h / 2 };
  }
  const box = POD_BOX[key as PodKey];
  return { x: box.x + POD_W / 2, y: box.y + POD_H / 2 };
}

function selectingNames(policies: Policy[], direction: Direction, pod: PodKey): string[] {
  return policies
    .filter((p) => p.enabled && p.direction === direction && (p.target === pod || p.target === 'all'))
    .map((p) => p.name);
}

export function NetworkPolicyLab() {
  const [state, setState] = useState<NPState>(makeInitial);

  const result = useMemo(
    () => evaluateConnection(state.policies, state.source, state.dest, state.port),
    [state.policies, state.source, state.dest, state.port],
  );

  const appendLog = (text: string, allowed?: boolean) => {
    setState((prev) => {
      const seq = prev.seq + 1;
      return { ...prev, seq, logs: [...prev.logs, { id: seq, text, allowed }].slice(-30) };
    });
  };

  const testConnection = () => {
    const res = evaluateConnection(state.policies, state.source, state.dest, state.port);
    appendLog(res.summary, res.allowed);
  };

  const setSource = (source: PodKey) => setState((prev) => ({ ...prev, source }));
  const setDest = (dest: DestKey) => setState((prev) => ({ ...prev, dest }));
  const setPort = (port: number) => setState((prev) => ({ ...prev, port }));

  const togglePolicy = (id: string, enabled: boolean) => {
    setState((prev) => {
      const policy = prev.policies.find((p) => p.id === id);
      if (!policy) return prev;
      const seq = prev.seq + 1;
      const scope = policy.target === 'all' ? 'all pods' : `pods labelled app=${policy.target}`;
      const text = `Policy ${policy.name} ${enabled ? 'enabled' : 'disabled'} (${policy.direction}, selects ${scope}).`;
      return {
        ...prev,
        policies: prev.policies.map((p) => (p.id === id ? { ...p, enabled } : p)),
        seq,
        logs: [...prev.logs, { id: seq, text }].slice(-30),
      };
    });
  };

  const togglePeer = (id: string, peer: string) => {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) => {
        if (p.id !== id || !p.rule) return p;
        const has = p.rule.peers.includes(peer);
        return {
          ...p,
          rule: {
            ...p.rule,
            peers: has ? p.rule.peers.filter((x) => x !== peer) : [...p.rule.peers, peer],
          },
        };
      }),
    }));
  };

  const togglePort = (id: string, port: number) => {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) => {
        if (p.id !== id || !p.rule) return p;
        const has = p.rule.ports.includes(port);
        return {
          ...p,
          rule: {
            ...p.rule,
            ports: has ? p.rule.ports.filter((x) => x !== port) : [...p.rule.ports, port],
          },
        };
      }),
    }));
  };

  const applyScenario = (kind: 'initial' | 'deny' | 'clear') => {
    setState((prev) => {
      const fresh = initialPolicies();
      let policies: Policy[];
      let label: string;
      if (kind === 'initial') {
        policies = fresh;
        label = 'Initial scenario: allow api ingress from frontend:8080, allow db ingress from api:5432.';
      } else if (kind === 'deny') {
        policies = fresh.map((p) =>
          p.id === 'deny-ingress' || p.id === 'deny-egress' ? { ...p, enabled: true } : p,
        );
        label = 'Default-deny scenario: deny-all ingress and egress policies select every pod; only explicit allow rules pass.';
      } else {
        policies = fresh.map((p) => ({ ...p, enabled: false }));
        label = 'Clear-all scenario: no policy selects any pod, so all traffic is allowed by default.';
      }
      const seq = prev.seq + 1;
      return { ...prev, policies, seq, logs: [...prev.logs, { id: seq, text: label }].slice(-30) };
    });
  };

  const reset = () => setState(makeInitial());

  const src = nodeCenter(state.source);
  const dst = nodeCenter(state.dest);
  const mx = (src.x + dst.x) / 2;
  const my = (src.y + dst.y) / 2;
  const arrowId = result.allowed ? 'lab-np-arrow-ok' : 'lab-np-arrow-bad';

  const diagramLabel = `NetworkPolicy diagram. Cluster pods: ${PODS.map((p) => `${p.name} app=${p.labels.app}`).join(
    ', ',
  )}; external endpoint outside the cluster. Testing ${state.source} to ${state.dest} on port ${state.port}: ${
    result.allowed ? 'allowed' : 'denied'
  }.`;

  const log = state.logs;

  return (
    <div className="lab-shell lab-np">
      <div className="lab-head">
        <span className="lab-title">NetworkPolicy Lab</span>
        <span className="anno anno-weak">label selectors · default allow vs isolation</span>
      </div>
      <p className="lab-note">
        NetworkPolicies are additive allow-lists. A pod is <strong>isolated</strong> for a direction (ingress or
        egress) as soon as <em>any</em> policy selects it in that direction; from then on only traffic matching a rule
        is permitted, and everything else is denied. If no policy selects a pod for that direction, all traffic is
        allowed by default. A connection succeeds only when both egress at the source and ingress at the destination
        allow it.
      </p>

      <div className="lab-grid-2">
        <div className="lab-np-left">
          <div className="lab-np-diagram">
            <svg viewBox="0 0 680 328" role="img" aria-label={diagramLabel} preserveAspectRatio="xMidYMid meet">
              <defs>
                <marker id="lab-np-arrow-ok" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
                  <path d="M0,0 L9,4.5 L0,9 Z" fill="#7ee08a" />
                </marker>
                <marker id="lab-np-arrow-bad" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
                  <path d="M0,0 L9,4.5 L0,9 Z" fill="#ff8a80" />
                </marker>
              </defs>

              <rect x="8" y="46" width="452" height="272" className="lab-np-cluster" />
              <text x="20" y="34" className="lab-np-svg-anno">
                KUBERNETES CLUSTER · namespace default
              </text>
              <text x="20" y="66" className="lab-np-svg-line lab-np-svg-dim">
                every pod has labels app=…
              </text>

              <line
                x1={src.x}
                y1={src.y}
                x2={dst.x}
                y2={dst.y}
                className={`lab-np-svg-link ${result.allowed ? 'is-allowed' : 'is-denied'}`}
                markerEnd={`url(#${arrowId})`}
              />

              <rect x={EXT_BOX.x} y={EXT_BOX.y} width={EXT_BOX.w} height={EXT_BOX.h} className="lab-np-svgnode is-external" />
              <text x={EXT_BOX.x + 12} y={EXT_BOX.y + 22} className="lab-np-svg-title">
                external
              </text>
              <text x={EXT_BOX.x + 12} y={EXT_BOX.y + 40} className="lab-np-svg-line">
                203.0.113.50
              </text>
              <text x={EXT_BOX.x + 12} y={EXT_BOX.y + 56} className="lab-np-svg-line lab-np-svg-dim">
                outside the cluster
              </text>
              <text x={EXT_BOX.x + 12} y={EXT_BOX.y + 70} className="lab-np-svg-line lab-np-svg-dim">
                egress destinations
              </text>

              {PODS.map((pod) => {
                const box = POD_BOX[pod.key];
                const ing = selectingNames(state.policies, 'ingress', pod.key);
                const egr = selectingNames(state.policies, 'egress', pod.key);
                const isolated = ing.length > 0 || egr.length > 0;
                const isSrc = state.source === pod.key;
                const isDst = state.dest === pod.key;
                return (
                  <g key={pod.key}>
                    <g
                      className={`lab-np-svgnode${isolated ? ' is-isolated' : ''}${isSrc ? ' is-src' : ''}${
                        isDst ? ' is-dst' : ''
                      }`}
                    >
                      <rect x={box.x} y={box.y} width={POD_W} height={POD_H} />
                      <text x={box.x + 10} y={box.y + 19} className="lab-np-svg-title">
                        {pod.name}
                      </text>
                      <text x={box.x + POD_W - 10} y={box.y + 19} textAnchor="end" className="lab-np-svg-line lab-np-svg-label">
                        app={pod.labels.app}
                      </text>
                      <text x={box.x + 10} y={box.y + 35} className="lab-np-svg-line lab-np-svg-dim">
                        {pod.ip}
                      </text>
                      <text
                        x={box.x + 10}
                        y={box.y + 52}
                        className={`lab-np-svg-line lab-np-svg-policy${ing.length > 0 ? ' is-on' : ''}`}
                      >
                        in: {ing.length > 0 ? `isolated (${ing.length})` : 'default allow'}
                      </text>
                      <text
                        x={box.x + 10}
                        y={box.y + 67}
                        className={`lab-np-svg-line lab-np-svg-policy${egr.length > 0 ? ' is-on' : ''}`}
                      >
                        out: {egr.length > 0 ? `isolated (${egr.length})` : 'default allow'}
                      </text>
                      <text x={box.x + 10} y={box.y + 81} className="lab-np-svg-line lab-np-svg-tag">
                        {isSrc ? 'SOURCE' : ''}
                        {isSrc && isDst ? ' + ' : ''}
                        {isDst ? 'DESTINATION' : ''}
                      </text>
                    </g>
                  </g>
                );
              })}

              <text x={mx} y={my - 8} textAnchor="middle" className="lab-np-svg-port">
                :{state.port}
              </text>
            </svg>
          </div>

          <div className="lab-np-summary">
            <div className="anno anno-weak">effective rules per pod</div>
            <div className="lab-np-summary-grid">
              {PODS.map((pod) => {
                const ing = selectingNames(state.policies, 'ingress', pod.key);
                const egr = selectingNames(state.policies, 'egress', pod.key);
                return (
                  <div className="lab-np-sum-card" key={pod.key}>
                    <div className="lab-row lab-np-sum-head">
                      <span className="mono">{pod.name}</span>
                      <span className="lab-np-chip">app={pod.labels.app}</span>
                    </div>
                    <div className="lab-np-sum-row">
                      <span className="anno anno-weak">ingress</span>
                      <span className={ing.length > 0 ? 'status-warn' : 'status-ok'}>
                        {ing.length > 0 ? `isolated · ${ing.join(', ')}` : 'default allow'}
                      </span>
                    </div>
                    <div className="lab-np-sum-row">
                      <span className="anno anno-weak">egress</span>
                      <span className={egr.length > 0 ? 'status-warn' : 'status-ok'}>
                        {egr.length > 0 ? `isolated · ${egr.join(', ')}` : 'default allow'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lab-np-right">
          <div className="lab-controls">
            <div className="lab-row lab-np-test-head">
              <span className="anno anno-weak">test a connection</span>
              <span className={`badge ${result.allowed ? 'status-ok' : 'status-bad'}`}>
                {result.allowed ? 'allowed' : 'denied'}
              </span>
            </div>
            <div className="lab-np-test-grid">
              <label className="lab-field">
                <span>source pod</span>
                <select
                  className="lab-select"
                  value={state.source}
                  onChange={(e) => setSource(e.target.value as PodKey)}
                >
                  {POD_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k} (app={PODS.find((p) => p.key === k)?.labels.app})
                    </option>
                  ))}
                </select>
              </label>
              <label className="lab-field">
                <span>destination</span>
                <select
                  className="lab-select"
                  value={state.dest}
                  onChange={(e) => setDest(e.target.value as DestKey)}
                >
                  {DEST_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k === 'external'
                        ? 'external (203.0.113.50)'
                        : `${k} (app=${PODS.find((p) => p.key === k)?.labels.app})`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="lab-field">
                <span>port</span>
                <select
                  className="lab-select"
                  value={state.port}
                  onChange={(e) => setPort(Number(e.target.value))}
                >
                  {PORT_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                      {p === 8080 ? ' (api)' : p === 5432 ? ' (db)' : p === 443 ? ' (https)' : ' (http)'}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="lab-row">
              <button type="button" className="lab-btn is-primary" onClick={testConnection}>
                Test connection
              </button>
              <button type="button" className="lab-btn" onClick={reset}>
                Reset
              </button>
            </div>
          </div>

          <div role="status" aria-live="polite" className={`lab-readout lab-np-verdict${result.allowed ? ' is-ok' : ' is-bad'}`}>
            <div className="lab-row lab-np-verdict-head">
              <strong className={result.allowed ? 'status-ok' : 'status-bad'}>
                {result.allowed ? 'ALLOWED' : 'DENIED'}
              </strong>
              <span className="mono">
                {state.source} → {state.dest}:{state.port}
              </span>
            </div>
            {result.samePod ? (
              <p className="lab-np-verdict-text">{result.summary}</p>
            ) : (
              <ul className="lab-np-trace">
                <li>
                  <span className="anno anno-weak">egress from {state.source}</span>{' '}
                  <span className={result.egress?.allowed ? 'status-ok' : 'status-bad'}>
                    {result.egress?.allowed ? 'allow' : 'deny'}
                  </span>{' '}
                  — <span>{result.egress?.reason}</span>
                </li>
                <li>
                  <span className="anno anno-weak">
                    {result.ingress ? `ingress to ${state.dest}` : 'ingress at destination'}
                  </span>{' '}
                  {result.ingress ? (
                    <>
                      <span className={result.ingress.allowed ? 'status-ok' : 'status-bad'}>
                        {result.ingress.allowed ? 'allow' : 'deny'}
                      </span>{' '}
                      — <span>{result.ingress.reason}</span>
                    </>
                  ) : (
                    <span className="muted">not applicable — destination is outside the cluster</span>
                  )}
                </li>
              </ul>
            )}
          </div>

          <div className="lab-row lab-np-scenarios">
            <span className="anno anno-weak">scenarios</span>
            <button type="button" className="lab-btn" onClick={() => applyScenario('initial')}>
              Initial
            </button>
            <button type="button" className="lab-btn" onClick={() => applyScenario('deny')}>
              Default deny
            </button>
            <button type="button" className="lab-btn" onClick={() => applyScenario('clear')}>
              Clear all policies
            </button>
          </div>

          <div>
            <div className="anno anno-weak lab-np-logtitle">connection log</div>
            <ul className="lab-log lab-np-log" aria-label="Connection log">
              {[...log].reverse().map((line) => (
                <li
                  key={line.id}
                  className={line.allowed === undefined ? undefined : line.allowed ? 'status-ok' : 'status-bad'}
                >
                  {line.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="lab-np-policies-wrap">
        <div className="lab-row lab-np-section-head">
          <span className="anno anno-weak">policies (all additive allow rules)</span>
          <span className="anno anno-weak">empty peer list = any peer · empty port list = any port</span>
        </div>
        <div className="lab-np-policies">
          {state.policies.map((policy) => (
            <div className={`lab-np-policy${policy.enabled ? ' is-on' : ''}`} key={policy.id}>
              <div className="lab-row lab-np-policy-head">
                <label className="lab-np-check">
                  <input
                    type="checkbox"
                    checked={policy.enabled}
                    onChange={(e) => togglePolicy(policy.id, e.target.checked)}
                  />
                  <span className="mono">{policy.name}</span>
                </label>
                <span className="lab-row lab-np-policy-badges">
                  <span className="badge">{policy.direction}</span>
                  <span className="badge">{policy.target === 'all' ? 'selects all pods' : `selects app=${policy.target}`}</span>
                </span>
              </div>

              {policy.rule ? (
                <>
                  <div className="lab-np-rule-row">
                    <span className="anno anno-weak">
                      {policy.direction === 'ingress' ? 'from peers' : 'to peers'}
                    </span>
                    <div className="lab-np-chips">
                      {PEER_OPTIONS[policy.direction].map((peer) => {
                        const on = policy.rule?.peers.includes(peer) ?? false;
                        return (
                          <button
                            key={peer}
                            type="button"
                            className={`lab-np-chip is-toggle${on ? ' is-on' : ''}`}
                            aria-pressed={on}
                            onClick={() => togglePeer(policy.id, peer)}
                          >
                            {podLabel(peer)}
                          </button>
                        );
                      })}
                    </div>
                    {policy.rule.peers.length === 0 && (
                      <span className="lab-np-hint">none selected → matches any peer</span>
                    )}
                  </div>
                  <div className="lab-np-rule-row">
                    <span className="anno anno-weak">ports</span>
                    <div className="lab-np-chips">
                      {PORT_OPTIONS.map((port) => {
                        const on = policy.rule?.ports.includes(port) ?? false;
                        return (
                          <button
                            key={port}
                            type="button"
                            className={`lab-np-chip is-toggle${on ? ' is-on' : ''}`}
                            aria-pressed={on}
                            onClick={() => togglePort(policy.id, port)}
                          >
                            {port}
                          </button>
                        );
                      })}
                    </div>
                    {policy.rule.ports.length === 0 && (
                      <span className="lab-np-hint">none selected → matches any port</span>
                    )}
                  </div>
                </>
              ) : (
                <p className="lab-np-deny-note">
                  No rules. While enabled, this policy selects every pod for {policy.direction} and denies all traffic
                  in that direction unless another enabled policy explicitly allows it.
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="lab-readout lab-np-explain">
        <strong>Why a pod is allowed or denied.</strong> <em>No policy selects the pod for a direction</em> → default
        allow. <em>At least one policy selects the pod</em> → isolated: the connection must match a peer and port in at
        least one selecting policy's rules, otherwise it is denied. Enabling{' '}
        <code>allow-api-egress</code> is a good demonstration: once any egress policy selects <code>api</code>, every
        egress flow from <code>api</code> not covered by a rule is denied — including <code>api → db:5432</code> — so
        you would add db and port 5432 to that egress rule (or a second policy) to restore it. Policies are stateful in
        real clusters, so reply traffic for an allowed connection is automatically permitted.
      </div>
    </div>
  );
}
