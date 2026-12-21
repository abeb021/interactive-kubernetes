import { useMemo, useState } from 'react';

interface Taint {
  key: string;
  value: string;
  effect: 'NoSchedule';
}

interface PodSpec {
  id: string;
  name: string;
  cpu: number;
  mem: number;
  nodeSelector?: Record<string, string>;
  tolerations?: Taint[];
  note: string;
}

interface NodeState {
  id: string;
  labels: Record<string, string>;
  cpu: number;
  mem: number;
  baseCpu: number;
  baseMem: number;
  taint: Taint;
  taintOn: boolean;
  cordoned: boolean;
}

interface FilterCheck {
  label: string;
  ok: boolean;
  detail: string;
}

interface NodeEval {
  nodeId: string;
  checks: FilterCheck[];
  passed: boolean;
  score: number | null;
  cpuAfterPct: number;
  memAfterPct: number;
  usedCpu: number;
  usedMem: number;
  freeCpu: number;
  freeMem: number;
}

interface LogLine {
  id: number;
  text: string;
  bad?: boolean;
}

interface LastRun {
  podId: string;
  name: string;
  evals: NodeEval[];
  chosen: string | null;
  score: number | null;
}

interface SchedState {
  nodes: NodeState[];
  placement: Record<string, string>;
  logs: LogLine[];
  seq: number;
  lastRun: LastRun | null;
  notice: { text: string; bad?: boolean } | null;
}

const PODS: PodSpec[] = [
  { id: 'web-1', name: 'web-1', cpu: 0.5, mem: 1, note: 'small stateless pod' },
  { id: 'batch-1', name: 'batch-1', cpu: 3, mem: 6, note: 'big worker; needs a mostly free node' },
  {
    id: 'gpu-train',
    name: 'gpu-train',
    cpu: 2,
    mem: 4,
    nodeSelector: { gpu: 'true' },
    tolerations: [{ key: 'dedicated', value: 'gpu', effect: 'NoSchedule' }],
    note: 'nodeSelector gpu=true + tolerates dedicated=gpu',
  },
  {
    id: 'cache-ssd',
    name: 'cache-ssd',
    cpu: 1,
    mem: 2,
    nodeSelector: { disk: 'ssd' },
    note: 'nodeSelector disk=ssd',
  },
  { id: 'mem-hog', name: 'mem-hog', cpu: 1, mem: 10, note: 'large memory request (10 GiB)' },
];

const INITIAL_NODES: NodeState[] = [
  {
    id: 'node-a',
    labels: { zone: 'a', disk: 'ssd' },
    cpu: 4,
    mem: 8,
    baseCpu: 0.5,
    baseMem: 1,
    taint: { key: 'maintenance', value: 'true', effect: 'NoSchedule' },
    taintOn: false,
    cordoned: false,
  },
  {
    id: 'node-b',
    labels: { zone: 'b', disk: 'hdd' },
    cpu: 4,
    mem: 8,
    baseCpu: 1,
    baseMem: 2,
    taint: { key: 'spot', value: 'true', effect: 'NoSchedule' },
    taintOn: false,
    cordoned: false,
  },
  {
    id: 'node-c',
    labels: { zone: 'c', disk: 'ssd', gpu: 'true' },
    cpu: 8,
    mem: 16,
    baseCpu: 1,
    baseMem: 2,
    taint: { key: 'dedicated', value: 'gpu', effect: 'NoSchedule' },
    taintOn: true,
    cordoned: false,
  },
];

const taintText = (t: Taint) => `${t.key}=${t.value}:${t.effect}`;

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''));

function activeTaints(node: NodeState): Taint[] {
  const list: Taint[] = [];
  if (node.taintOn) list.push(node.taint);
  if (node.cordoned) {
    list.push({ key: 'node.kubernetes.io', value: 'unschedulable', effect: 'NoSchedule' });
  }
  return list;
}

function tolerates(pod: PodSpec, taint: Taint): boolean {
  return (pod.tolerations ?? []).some(
    (t) => t.key === taint.key && t.effect === taint.effect && (t.value === '' || t.value === taint.value),
  );
}

function nodeUsed(node: NodeState, placement: Record<string, string>): { cpu: number; mem: number } {
  let cpu = node.baseCpu;
  let mem = node.baseMem;
  for (const pod of PODS) {
    if (placement[pod.id] === node.id) {
      cpu += pod.cpu;
      mem += pod.mem;
    }
  }
  return { cpu, mem };
}

function evaluatePod(pod: PodSpec, nodes: NodeState[], placement: Record<string, string>): NodeEval[] {
  return nodes.map((node) => {
    const { cpu: usedCpu, mem: usedMem } = nodeUsed(node, placement);
    const freeCpu = node.cpu - usedCpu;
    const freeMem = node.mem - usedMem;
    const checks: FilterCheck[] = [];

    const resOk = freeCpu + 1e-9 >= pod.cpu && freeMem + 1e-9 >= pod.mem;
    checks.push({
      label: 'resources',
      ok: resOk,
      detail: resOk
        ? `fits: needs ${fmt(pod.cpu)} CPU / ${fmt(pod.mem)} GiB, free ${fmt(freeCpu)} / ${fmt(freeMem)}`
        : `insufficient: needs ${fmt(pod.cpu)} CPU / ${fmt(pod.mem)} GiB, free ${fmt(Math.max(0, freeCpu))} / ${fmt(
            Math.max(0, freeMem),
          )}`,
    });

    const taints = activeTaints(node);
    const untolerated = taints.filter((t) => !tolerates(pod, t));
    checks.push({
      label: 'taints',
      ok: untolerated.length === 0,
      detail:
        taints.length === 0
          ? 'no taints'
          : untolerated.length > 0
            ? `not tolerated: ${untolerated.map(taintText).join(', ')}`
            : `tolerates ${taints.map(taintText).join(', ')}`,
    });

    const selEntries = Object.entries(pod.nodeSelector ?? {});
    const mismatches = selEntries.filter(([k, v]) => node.labels[k] !== v);
    checks.push({
      label: 'nodeSelector',
      ok: mismatches.length === 0,
      detail:
        selEntries.length === 0
          ? 'no selector'
          : mismatches.length > 0
            ? `needs ${mismatches.map(([k, v]) => `${k}=${v}`).join(', ')}; node has ${
                node.labels[mismatches[0][0]] ?? 'none'
              }`
            : `matches ${selEntries.map(([k, v]) => `${k}=${v}`).join(', ')}`,
    });

    const passed = checks.every((c) => c.ok);
    let score: number | null = null;
    let cpuAfterPct = 0;
    let memAfterPct = 0;
    if (passed) {
      cpuAfterPct = ((usedCpu + pod.cpu) / node.cpu) * 100;
      memAfterPct = ((usedMem + pod.mem) / node.mem) * 100;
      score = Math.round(
        50 * Math.max(0, 1 - cpuAfterPct / 100) + 50 * Math.max(0, 1 - memAfterPct / 100),
      );
    }
    return {
      nodeId: node.id,
      checks,
      passed,
      score,
      cpuAfterPct,
      memAfterPct,
      usedCpu,
      usedMem,
      freeCpu,
      freeMem,
    };
  });
}

function pickBest(evals: NodeEval[]): NodeEval | null {
  let best: NodeEval | null = null;
  for (const ev of evals) {
    if (!ev.passed || ev.score === null) continue;
    if (best === null || ev.score > (best.score ?? -1)) best = ev;
  }
  return best;
}

function failReasons(ev: NodeEval): string {
  return ev.checks
    .filter((c) => !c.ok)
    .map((c) => `${c.label}: ${c.detail}`)
    .join('; ');
}

function makeInitialState(): SchedState {
  const nodes = INITIAL_NODES.map((n) => ({ ...n, labels: { ...n.labels }, taint: { ...n.taint } }));
  return {
    nodes,
    placement: {},
    logs: [{ id: 1, text: 'Scheduler started: 5 pods in queue, 3 nodes Ready.' }],
    seq: 1,
    lastRun: null,
    notice: null,
  };
}

function schedulePods(state: SchedState, podIds: string[]): SchedState {
  const placement = { ...state.placement };
  const logs = [...state.logs];
  let seq = state.seq;
  const pushLog = (text: string, bad = false) => {
    seq += 1;
    logs.push({ id: seq, text, bad });
  };
  const bound: string[] = [];
  const failed: string[] = [];
  let lastRun: LastRun | null = state.lastRun;

  for (const podId of podIds) {
    const pod = PODS.find((p) => p.id === podId);
    if (!pod || placement[pod.id]) continue;
    const evals = evaluatePod(pod, state.nodes, placement);
    const best = pickBest(evals);
    if (best) {
      placement[pod.id] = best.nodeId;
      bound.push(`${pod.name} → ${best.nodeId}`);
      pushLog(`Bound ${pod.name} → ${best.nodeId} (score ${best.score}).`);
      lastRun = { podId: pod.id, name: pod.name, evals, chosen: best.nodeId, score: best.score };
    } else {
      failed.push(pod.name);
      const summary = evals.map((ev) => `${ev.nodeId}: ${failReasons(ev)}`).join(' | ');
      pushLog(`FailedScheduling ${pod.name}: 0/3 nodes available. ${summary}`, true);
      lastRun = { podId: pod.id, name: pod.name, evals, chosen: null, score: null };
    }
  }

  const total = podIds.length;
  let notice: SchedState['notice'] = null;
  if (total === 1) {
    if (bound.length === 1) notice = { text: `Scheduled ${bound[0]}` };
    else if (failed.length === 1) notice = { text: `${failed[0]} stays Pending — no node passed the filters`, bad: true };
  } else {
    const okCount = bound.length;
    notice = {
      text: `Auto-schedule: ${okCount} of ${total} pods bound${failed.length ? `, ${failed.length} still Pending (${failed.join(', ')})` : ''}`,
      bad: failed.length > 0,
    };
  }

  return {
    ...state,
    placement,
    logs: logs.slice(-40),
    seq,
    lastRun,
    notice,
  };
}

function NodeCard({
  node,
  used,
  placedPods,
  onTaint,
  onDrain,
  onCapacity,
}: {
  node: NodeState;
  used: { cpu: number; mem: number };
  placedPods: PodSpec[];
  onTaint: (on: boolean) => void;
  onDrain: () => void;
  onCapacity: (field: 'cpu' | 'mem', value: number) => void;
}) {
  const cpuPct = Math.min(100, (used.cpu / node.cpu) * 100);
  const memPct = Math.min(100, (used.mem / node.mem) * 100);
  const cpuOver = used.cpu > node.cpu + 1e-9;
  const memOver = used.mem > node.mem + 1e-9;
  const taintActive = node.taintOn || node.cordoned;

  return (
    <div className="lab-sched-node">
      <div className="lab-sched-node-head">
        <span className="lab-sched-node-id">{node.id}</span>
        <span className="lab-row">
          {node.cordoned && <span className="badge status-warn">cordoned</span>}
          {node.taintOn && <span className="badge status-warn">tainted</span>}
          {!taintActive && <span className="badge status-ok">schedulable</span>}
        </span>
      </div>

      <div className="lab-sched-labels">
        {Object.entries(node.labels).map(([k, v]) => (
          <span className="lab-sched-chip" key={k}>
            {k}={v}
          </span>
        ))}
      </div>

      <div className="lab-sched-metric">
        <div className="lab-sched-metric-head">
          <span>CPU allocated</span>
          <strong className={cpuOver ? 'status-bad' : undefined}>
            {fmt(used.cpu)} / {fmt(node.cpu)} cores
          </strong>
        </div>
        <div
          className="lab-sched-bar"
          role="img"
          aria-label={`${node.id} CPU allocation: ${fmt(used.cpu)} of ${fmt(node.cpu)} cores`}
        >
          <i style={{ width: `${cpuPct}%` }} className={cpuOver ? 'is-bad' : undefined} />
        </div>
      </div>

      <div className="lab-sched-metric">
        <div className="lab-sched-metric-head">
          <span>Memory allocated</span>
          <strong className={memOver ? 'status-bad' : undefined}>
            {fmt(used.mem)} / {fmt(node.mem)} GiB
          </strong>
        </div>
        <div
          className="lab-sched-bar"
          role="img"
          aria-label={`${node.id} memory allocation: ${fmt(used.mem)} of ${fmt(node.mem)} GiB`}
        >
          <i style={{ width: `${memPct}%` }} className={memOver ? 'is-bad' : undefined} />
        </div>
      </div>

      <div className="lab-sched-placed">
        <span className="anno anno-weak">placed pods</span>
        {placedPods.length === 0 ? (
          <span className="lab-sched-empty">none ({fmt(node.baseCpu)} CPU / {fmt(node.baseMem)} GiB system reserve)</span>
        ) : (
          <div className="lab-sched-placed-list">
            {placedPods.map((p) => (
              <span className="lab-sched-pod-chip" key={p.id}>
                {p.name} <span className="muted">{fmt(p.cpu)}c / {fmt(p.mem)}G</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="lab-sched-node-ctl">
        <label className="lab-sched-check">
          <input type="checkbox" checked={node.taintOn} onChange={(e) => onTaint(e.target.checked)} />
          <span>
            taint <code>{taintText(node.taint)}</code>
          </span>
        </label>
        <button type="button" className="lab-btn" onClick={onDrain}>
          {node.cordoned ? 'Uncordon' : 'Drain node'}
        </button>
      </div>

      <div className="lab-sched-sliders">
        <label className="lab-field">
          <span>
            allocatable CPU <strong>{fmt(node.cpu)} cores</strong>
          </span>
          <input
            className="lab-slider"
            type="range"
            min={2}
            max={12}
            step={1}
            value={node.cpu}
            onChange={(e) => onCapacity('cpu', Number(e.target.value))}
            aria-label={`${node.id} allocatable CPU cores`}
          />
        </label>
        <label className="lab-field">
          <span>
            allocatable memory <strong>{fmt(node.mem)} GiB</strong>
          </span>
          <input
            className="lab-slider"
            type="range"
            min={4}
            max={24}
            step={2}
            value={node.mem}
            onChange={(e) => onCapacity('mem', Number(e.target.value))}
            aria-label={`${node.id} allocatable memory GiB`}
          />
        </label>
      </div>
    </div>
  );
}

export function SchedulerLab() {
  const [state, setState] = useState<SchedState>(makeInitialState);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const pending = useMemo(() => PODS.filter((p) => !state.placement[p.id]), [state.placement]);
  const selected = useMemo(
    () => pending.find((p) => p.id === selectedId) ?? pending[0] ?? null,
    [pending, selectedId],
  );

  const previewEvals = useMemo(
    () => (selected ? evaluatePod(selected, state.nodes, state.placement) : []),
    [selected, state.nodes, state.placement],
  );
  const previewBest = useMemo(() => pickBest(previewEvals), [previewEvals]);

  const panel: LastRun | null = selected
    ? {
        podId: selected.id,
        name: selected.name,
        evals: previewEvals,
        chosen: previewBest?.nodeId ?? null,
        score: previewBest?.score ?? null,
      }
    : state.lastRun;

  const panelIsLive = selected !== null;
  const panelPod = panel ? PODS.find((p) => p.id === panel.podId) ?? selected : null;
  const panelBest = panel ? panel.evals.find((e) => e.nodeId === panel.chosen) ?? null : null;

  const runOne = () => {
    if (!selected) return;
    setState((prev) => schedulePods(prev, [selected.id]));
    setSelectedId(null);
  };

  const runAll = () => {
    setState((prev) => {
      const ids = PODS.filter((p) => !prev.placement[p.id]).map((p) => p.id);
      if (ids.length === 0) return { ...prev, notice: { text: 'Queue is empty — reset to try again.' } };
      return schedulePods(prev, ids);
    });
    setSelectedId(null);
  };

  const reset = () => {
    setState(makeInitialState());
    setSelectedId(null);
  };

  const updateNode = (nodeId: string, updater: (n: NodeState) => NodeState) => {
    setState((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
    }));
  };

  const toggleTaint = (nodeId: string, on: boolean) => {
    setState((prev) => {
      const node = prev.nodes.find((n) => n.id === nodeId);
      if (!node) return prev;
      const seq = prev.seq + 1;
      const text = on
        ? `Added taint ${taintText(node.taint)} on ${nodeId}.`
        : `Removed taint ${taintText(node.taint)} from ${nodeId}.`;
      return {
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, taintOn: on } : n)),
        logs: [...prev.logs, { id: seq, text }].slice(-40),
        seq,
      };
    });
  };

  const drainNode = (nodeId: string) => {
    setState((prev) => {
      const node = prev.nodes.find((n) => n.id === nodeId);
      if (!node) return prev;
      const turningOn = !node.cordoned;
      const placement = { ...prev.placement };
      let evicted = 0;
      if (turningOn) {
        for (const pod of PODS) {
          if (placement[pod.id] === nodeId) {
            delete placement[pod.id];
            evicted += 1;
          }
        }
      } else {
        // pods evicted by an earlier drain stay Pending; nothing to restore.
      }
      const seq = prev.seq + 1;
      const text = turningOn
        ? `Drained ${nodeId}: cordoned and evicted ${evicted} pod${evicted === 1 ? '' : 's'} back to Pending.`
        : `Uncordoned ${nodeId}: node is schedulable again.`;
      return {
        ...prev,
        placement,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, cordoned: turningOn } : n)),
        logs: [...prev.logs, { id: seq, text }].slice(-40),
        seq,
        notice: { text },
      };
    });
  };

  const setCapacity = (nodeId: string, field: 'cpu' | 'mem', value: number) => {
    updateNode(nodeId, (n) => ({ ...n, [field]: value }));
  };

  const flowNode = panel?.chosen ?? 'none';
  const flowLabel = panel
    ? `Decision pipeline for ${panel.name}: filter keeps ${
        panel.evals.filter((e) => e.passed).length
      } of ${panel.evals.length} nodes; score picks ${panel.chosen ?? 'no node'}; bind result ${
        panel.chosen ? `bound to ${panel.chosen}` : 'pod remains Pending'
      }.`
    : 'Decision pipeline: filter, score, bind. Select a pod to preview.';

  return (
    <div className="lab-shell lab-sched">
      <div className="lab-head">
        <span className="lab-title">Scheduler Lab</span>
        <span className="anno anno-weak">filter → score → bind</span>
      </div>
      <p className="lab-note">
        kube-scheduler places pods in two phases. <strong>Filtering</strong> removes nodes that cannot run the pod
        (resources, taints, nodeSelector). <strong>Scoring</strong> ranks the survivors, preferring the least
        allocated node. Pick a pending pod, inspect its preview decision, then schedule it or run the whole queue.
        Requests (not actual usage) are what the scheduler reserves.
      </p>

      <div className="lab-sched-nodes" aria-label="Cluster nodes">
        {state.nodes.map((node) => {
          const used = nodeUsed(node, state.placement);
          const placedPods = PODS.filter((p) => state.placement[p.id] === node.id);
          return (
            <NodeCard
              key={node.id}
              node={node}
              used={used}
              placedPods={placedPods}
              onTaint={(on) => toggleTaint(node.id, on)}
              onDrain={() => drainNode(node.id)}
              onCapacity={(field, value) => setCapacity(node.id, field, value)}
            />
          );
        })}
      </div>

      <div className="lab-grid-2 lab-sched-body">
        <div className="lab-sched-col">
          <div className="lab-row lab-sched-actions">
            <button type="button" className="lab-btn is-primary" onClick={runOne} disabled={!selected}>
              Schedule next
            </button>
            <button type="button" className="lab-btn" onClick={runAll} disabled={pending.length === 0}>
              Auto-schedule all
            </button>
            <button type="button" className="lab-btn" onClick={reset}>
              Reset
            </button>
          </div>
          <div role="status" aria-live="polite" className="lab-sched-notice">
            {state.notice ? (
              <span className={state.notice.bad ? 'status-warn' : 'status-ok'}>{state.notice.text}</span>
            ) : (
              <span className="muted">
                {pending.length} of {PODS.length} pods Pending · {PODS.length - pending.length} bound
              </span>
            )}
          </div>

          <div className="lab-sched-queue">
            <div className="lab-row lab-sched-section-head">
              <span className="anno anno-weak">pending queue</span>
              <span className="anno anno-weak">{pending.length} waiting</span>
            </div>
            {pending.length === 0 ? (
              <p className="lab-note">No pending pods. Drain a node or press Reset to schedule again.</p>
            ) : (
              <ul className="lab-sched-podlist">
                {pending.map((pod) => {
                  const isSel = selected?.id === pod.id;
                  return (
                    <li key={pod.id}>
                      <button
                        type="button"
                        className={`lab-sched-pod${isSel ? ' is-selected' : ''}`}
                        aria-pressed={isSel}
                        onClick={() => setSelectedId(pod.id)}
                      >
                        <span className="lab-sched-pod-top">
                          <strong>{pod.name}</strong>
                          <span className="mono">
                            {fmt(pod.cpu)} CPU · {fmt(pod.mem)} GiB
                          </span>
                        </span>
                        <span className="lab-sched-pod-req">
                          {pod.nodeSelector && (
                            <span className="lab-sched-chip">
                              nodeSelector {Object.entries(pod.nodeSelector).map(([k, v]) => `${k}=${v}`).join(',')}
                            </span>
                          )}
                          {pod.tolerations?.map((t) => (
                            <span className="lab-sched-chip" key={t.key}>
                              tolerates {taintText(t)}
                            </span>
                          ))}
                          {!pod.nodeSelector && !pod.tolerations && <span className="muted">no affinity rules</span>}
                        </span>
                        <span className="lab-sched-pod-note">{pod.note}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="lab-sched-logwrap">
            <div className="anno anno-weak">scheduler events</div>
            <ul className="lab-log lab-sched-log" aria-label="Scheduler event log">
              {[...state.logs].reverse().map((line) => (
                <li key={line.id} className={line.bad ? 'status-bad' : undefined}>
                  {line.text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="lab-sched-col">
          <div className="lab-sched-decision">
            <div className="lab-row lab-sched-section-head">
              <span className="anno anno-weak">
                {panelIsLive ? 'live preview · selected pod' : 'last scheduling attempt'}
              </span>
              {panelPod && (
                <span className="anno anno-weak">
                  {panelPod.name} · {fmt(panelPod.cpu)} CPU / {fmt(panelPod.mem)} GiB
                </span>
              )}
            </div>

            <svg
              className="lab-sched-flow"
              viewBox="0 0 640 72"
              role="img"
              aria-label={flowLabel}
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <marker id="lab-sched-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="currentColor" />
                </marker>
              </defs>
              <g className="lab-sched-flow-box is-pod">
                <rect x="2" y="12" width="132" height="48" />
                <text x="68" y="31" textAnchor="middle" className="lab-sched-flow-k">
                  POD
                </text>
                <text x="68" y="47" textAnchor="middle" className="lab-sched-flow-v">
                  {panelPod ? panelPod.name : '—'}
                </text>
              </g>
              <line x1="136" y1="36" x2="164" y2="36" markerEnd="url(#lab-sched-arrow)" className="lab-sched-flow-link" />
              <g className="lab-sched-flow-box">
                <rect x="166" y="12" width="132" height="48" />
                <text x="232" y="31" textAnchor="middle" className="lab-sched-flow-k">
                  1 · FILTER
                </text>
                <text x="232" y="47" textAnchor="middle" className="lab-sched-flow-v">
                  {panel ? `${panel.evals.filter((e) => e.passed).length} / ${panel.evals.length} pass` : '—'}
                </text>
              </g>
              <line x1="300" y1="36" x2="328" y2="36" markerEnd="url(#lab-sched-arrow)" className="lab-sched-flow-link" />
              <g className="lab-sched-flow-box">
                <rect x="330" y="12" width="132" height="48" />
                <text x="396" y="31" textAnchor="middle" className="lab-sched-flow-k">
                  2 · SCORE
                </text>
                <text x="396" y="47" textAnchor="middle" className="lab-sched-flow-v">
                  {panel && panel.score !== null ? `best ${panel.score}` : 'no fit'}
                </text>
              </g>
              <line x1="464" y1="36" x2="492" y2="36" markerEnd="url(#lab-sched-arrow)" className="lab-sched-flow-link" />
              <g className={`lab-sched-flow-box${panel && panel.chosen ? ' is-bind' : ' is-pending'}`}>
                <rect x="494" y="12" width="144" height="48" />
                <text x="566" y="31" textAnchor="middle" className="lab-sched-flow-k">
                  3 · BIND
                </text>
                <text x="566" y="47" textAnchor="middle" className="lab-sched-flow-v">
                  {flowNode === 'none' ? 'Pending' : flowNode}
                </text>
              </g>
            </svg>

            {!panel || !panelPod ? (
              <p className="lab-note">Select a pending pod to preview its scheduling decision.</p>
            ) : (
              <div className="lab-sched-phases">
                <div className="lab-sched-phase">
                  <div className="lab-row lab-sched-section-head">
                    <span className="anno">phase 1 · filter</span>
                    <span className="anno anno-weak">resources · taints · nodeSelector</span>
                  </div>
                  <ul className="lab-sched-nodelist">
                    {panel.evals.map((ev) => (
                      <li key={ev.nodeId} className={`lab-sched-eval${ev.passed ? '' : ' is-rejected'}`}>
                        <div className="lab-row lab-sched-eval-head">
                          <span className="mono">{ev.nodeId}</span>
                          <span className={`anno ${ev.passed ? 'status-ok' : 'status-bad'}`}>
                            {ev.passed ? 'pass' : 'fail'}
                          </span>
                        </div>
                        <ul className="lab-sched-checks">
                          {ev.checks.map((c) => (
                            <li key={c.label} className={c.ok ? 'is-ok' : 'is-bad'}>
                              <span className="lab-sched-mark">{c.ok ? 'PASS' : 'FAIL'}</span>
                              <span className="lab-sched-check-label">{c.label}</span>
                              <span className="lab-sched-check-detail">{c.detail}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lab-sched-phase">
                  <div className="lab-row lab-sched-section-head">
                    <span className="anno">phase 2 · score</span>
                    <span className="anno anno-weak">highest free fraction wins</span>
                  </div>
                  {panel.evals.every((e) => !e.passed) ? (
                    <p className="lab-sched-empty">
                      No node survived filtering. The pod stays Pending until capacity, taints, or labels change.
                    </p>
                  ) : (
                    <ul className="lab-sched-scores">
                      {panel.evals
                        .filter((e) => e.passed && e.score !== null)
                        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
                        .map((ev) => (
                          <li key={ev.nodeId} className={panel.chosen === ev.nodeId ? 'is-chosen' : undefined}>
                            <div className="lab-row lab-sched-eval-head">
                              <span className="mono">
                                {ev.nodeId}
                                {panel.chosen === ev.nodeId ? ' ← best' : ''}
                              </span>
                              <span className="mono">score {ev.score}</span>
                            </div>
                            <div className="lab-sched-scorebar" aria-hidden="true">
                              <i style={{ width: `${ev.score ?? 0}%` }} />
                            </div>
                            <span className="lab-sched-score-note">
                              after bind: CPU {Math.round(ev.cpuAfterPct)}% · mem {Math.round(ev.memAfterPct)}%
                            </span>
                          </li>
                        ))}
                    </ul>
                  )}
                </div>

                <div className="lab-sched-phase">
                  <div className="lab-row lab-sched-section-head">
                    <span className="anno">phase 3 · bind</span>
                    <span className="anno anno-weak">pod.spec.nodeName</span>
                  </div>
                  <div className="lab-readout">
                    {panel.chosen && panelBest ? (
                      <>
                        <span className="status-ok">BIND</span> {panelPod.name} → {panel.chosen} (score{' '}
                        {panelBest.score}).{' '}
                        {panelIsLive
                          ? 'Prepared for the next "Schedule next" click.'
                          : 'Already applied by the scheduler.'}
                      </>
                    ) : (
                      <>
                        <span className="status-bad">PENDING</span> {panelPod.name} has no feasible node. NodeEvents
                        are written to the log; the pod waits in the queue.
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="lab-sched-foot lab-note">
        Requests are reserved at scheduling time; limits are enforced later at runtime. A drain cordons the node
        (adds <code>node.kubernetes.io/unschedulable:NoSchedule</code>) and returns its pods to the pending queue so
        you can watch them be rescheduled.
      </div>
    </div>
  );
}
