import { useState } from 'react';

type Qos = 'Guaranteed' | 'Burstable' | 'BestEffort';

interface ResVals {
  cpuReq: number;
  memReq: number;
  cpuLimit: number;
  memLimit: number;
  cpuUse: number;
  memUse: number;
}

interface LogLine {
  id: number;
  text: string;
  bad?: boolean;
}

interface ResState extends ResVals {
  restarts: number;
  logs: LogLine[];
  seq: number;
}

interface Derived {
  effCpuReq: number;
  effMemReq: number;
  scheduled: boolean;
  qos: Qos;
  throttlePct: number;
  oom: boolean;
}

const NODE_CPU = 8;
const NODE_MEM = 16;
const BG_PODS = [
  { name: 'kube-system', cpu: 1, mem: 1.5 },
  { name: 'logging', cpu: 0.5, mem: 1 },
];
const BG_CPU = BG_PODS.reduce((sum, p) => sum + p.cpu, 0);
const BG_MEM = BG_PODS.reduce((sum, p) => sum + p.mem, 0);
const REM_CPU = NODE_CPU - BG_CPU;
const REM_MEM = NODE_MEM - BG_MEM;
const EPS = 1e-9;

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(parseFloat(n.toFixed(2))));

function derive(v: ResVals): Derived {
  const effCpuReq = v.cpuReq > 0 ? v.cpuReq : v.cpuLimit;
  const effMemReq = v.memReq > 0 ? v.memReq : v.memLimit;
  const scheduled = effCpuReq <= REM_CPU + EPS && effMemReq <= REM_MEM + EPS;
  const noneSet = v.cpuReq === 0 && v.memReq === 0 && v.cpuLimit === 0 && v.memLimit === 0;
  let qos: Qos = 'Burstable';
  if (noneSet) qos = 'BestEffort';
  else if (
    v.cpuLimit > 0 &&
    v.memLimit > 0 &&
    Math.abs(effCpuReq - v.cpuLimit) < EPS &&
    Math.abs(effMemReq - v.memLimit) < EPS
  ) {
    qos = 'Guaranteed';
  }
  const throttlePct =
    scheduled && v.cpuLimit > 0 && v.cpuUse > v.cpuLimit + EPS
      ? Math.round((1 - v.cpuLimit / v.cpuUse) * 100)
      : 0;
  const oom = scheduled && v.memLimit > 0 && v.memUse > v.memLimit + EPS;
  return { effCpuReq, effMemReq, scheduled, qos, throttlePct, oom };
}

function makeInitial(): ResState {
  const vals: ResVals = {
    cpuReq: 1.5,
    memReq: 3,
    cpuLimit: 2,
    memLimit: 4,
    cpuUse: 2.5,
    memUse: 3.5,
  };
  const d = derive(vals);
  return {
    ...vals,
    restarts: 0,
    logs: [
      {
        id: 1,
        text: 'Pod app created on node-1: requests 1.5 CPU / 3 GiB, limits 2 CPU / 4 GiB → QoS Burstable.',
      },
      {
        id: 2,
        text: `Load applied: 2.5 CPU / 3.5 GiB. CPU usage exceeds the 2-core limit → throttled about ${d.throttlePct}%.`,
      },
    ],
    seq: 2,
  };
}

const QOS_PRESETS: Record<Qos, { label: string; vals: Partial<ResVals> }> = {
  Guaranteed: {
    label: 'Guaranteed',
    vals: { cpuReq: 2, memReq: 4, cpuLimit: 2, memLimit: 4 },
  },
  Burstable: {
    label: 'Burstable',
    vals: { cpuReq: 1.5, memReq: 3, cpuLimit: 2, memLimit: 4 },
  },
  BestEffort: {
    label: 'BestEffort',
    vals: { cpuReq: 0, memReq: 0, cpuLimit: 0, memLimit: 0 },
  },
};

function ScaleRow({
  kind,
  scale,
  usage,
  request,
  limit,
  y,
  bad,
  warn,
  muted,
}: {
  kind: 'CPU' | 'Memory';
  scale: number;
  usage: number;
  request: number;
  limit: number;
  y: number;
  bad: boolean;
  warn: boolean;
  muted: boolean;
}) {
  const x0 = 24;
  const width = 592;
  const x = (v: number) => x0 + (Math.min(v, scale) / scale) * width;
  const unit = kind === 'CPU' ? 'cores' : 'GiB';
  return (
    <g>
      <text x={x0} y={y - 12} className="lab-res-svg-title">
        {kind.toUpperCase()} ({unit})
      </text>
      <text x={x0 + width} y={y - 12} textAnchor="end" className="lab-res-svg-value">
        usage {fmt(usage)} {unit}
      </text>
      <rect x={x0} y={y} width={width} height={14} className="lab-res-svg-track" />
      {!muted && (
        <rect
          x={x0}
          y={y}
          width={Math.max(0, x(usage) - x0)}
          height={14}
          className={`lab-res-svg-usage${bad ? ' is-bad' : warn ? ' is-warn' : ''}`}
        />
      )}
      {request > 0 && (
        <g className="lab-res-svg-marker is-req">
          <line x1={x(request)} y1={y - 5} x2={x(request)} y2={y + 19} />
          <text x={x(request)} y={y + 33} textAnchor="middle">
            request {fmt(request)}
          </text>
        </g>
      )}
      {limit > 0 ? (
        <g className="lab-res-svg-marker is-limit">
          <line x1={x(limit)} y1={y - 5} x2={x(limit)} y2={y + 19} />
          <text x={x(limit)} y={y + 33} textAnchor="middle">
            limit {fmt(limit)}
          </text>
        </g>
      ) : (
        <text x={x0 + width} y={y + 33} textAnchor="end" className="lab-res-svg-marker is-none">
          limit unset (no ceiling)
        </text>
      )}
    </g>
  );
}

export function ResourcesLab() {
  const [state, setState] = useState<ResState>(makeInitial);

  const d = derive(state);
  const running = d.scheduled;
  const activeCpuUse = running ? state.cpuUse : 0;
  const activeMemUse = running ? state.memUse : 0;

  const applyChange = (patch: Partial<ResVals>) => {
    setState((prev) => {
      const vals: ResVals = {
        cpuReq: prev.cpuReq,
        memReq: prev.memReq,
        cpuLimit: prev.cpuLimit,
        memLimit: prev.memLimit,
        cpuUse: prev.cpuUse,
        memUse: prev.memUse,
        ...patch,
      };
      // Kubernetes rejects limits below requests; keep the pair consistent while dragging.
      if (vals.cpuLimit > 0 && vals.cpuReq > vals.cpuLimit + EPS) {
        if (patch.cpuReq !== undefined) vals.cpuLimit = vals.cpuReq;
        else vals.cpuReq = vals.cpuLimit;
      }
      if (vals.memLimit > 0 && vals.memReq > vals.memLimit + EPS) {
        if (patch.memReq !== undefined) vals.memLimit = vals.memReq;
        else vals.memReq = vals.memLimit;
      }

      const oldD = derive(prev);
      const newD = derive(vals);
      const logs = [...prev.logs];
      let seq = prev.seq;
      const log = (text: string, bad = false) => {
        seq += 1;
        logs.push({ id: seq, text, bad });
      };

      if (oldD.scheduled && !newD.scheduled) {
        log(
          `Unschedulable: requests ${fmt(newD.effCpuReq)} CPU / ${fmt(newD.effMemReq)} GiB exceed remaining allocatable ${fmt(
            REM_CPU,
          )} CPU / ${fmt(REM_MEM)} GiB. Pod stays Pending.`,
          true,
        );
      } else if (!oldD.scheduled && newD.scheduled) {
        log(
          `Scheduled on node-1: requests ${fmt(newD.effCpuReq)} CPU / ${fmt(newD.effMemReq)} GiB fit remaining ${fmt(
            REM_CPU,
          )} CPU / ${fmt(REM_MEM)} GiB.`,
        );
      }

      let restarts = prev.restarts;
      if (!oldD.oom && newD.oom) {
        restarts += 1;
        log(
          `OOMKilled: memory usage ${fmt(vals.memUse)} GiB exceeds limit ${fmt(
            vals.memLimit,
          )} GiB → container restarted (restart #${restarts}).`,
          true,
        );
      } else if (oldD.oom && !newD.oom) {
        log(`Memory usage is back within the limit; container keeps running (restart count ${restarts}).`);
      }

      if (oldD.throttlePct === 0 && newD.throttlePct > 0) {
        log(
          `CPU throttled: usage ${fmt(vals.cpuUse)} cores exceeds limit ${fmt(vals.cpuLimit)} cores → about ${
            newD.throttlePct
          }% of CPU cycles blocked.`,
        );
      } else if (oldD.throttlePct > 0 && newD.throttlePct === 0 && newD.scheduled) {
        log(`CPU no longer throttled (limit ${vals.cpuLimit > 0 ? `${fmt(vals.cpuLimit)} cores` : 'unset'}).`);
      } else if (oldD.scheduled && !newD.scheduled && oldD.throttlePct > 0) {
        // pending pods consume nothing, no extra log needed
      }

      return {
        ...prev,
        ...vals,
        restarts,
        logs: logs.slice(-40),
        seq,
      };
    });
  };

  const applyPreset = (kind: Qos) => applyChange(QOS_PRESETS[kind].vals);

  const reset = () => setState(makeInitial());

  const cpuBgW = (BG_CPU / NODE_CPU) * 100;
  const cpuAppW = Math.min(d.effCpuReq, REM_CPU) / NODE_CPU * 100;
  const cpuOver = d.effCpuReq > REM_CPU + EPS;
  const memBgW = (BG_MEM / NODE_MEM) * 100;
  const memAppW = Math.min(d.effMemReq, REM_MEM) / NODE_MEM * 100;
  const memOver = d.effMemReq > REM_MEM + EPS;

  const qosDesc =
    d.qos === 'Guaranteed'
      ? 'Requests equal limits for both CPU and memory (or only limits are set, which defaults requests to limits). Highest protection: evicted last under node pressure.'
      : d.qos === 'Burstable'
        ? 'At least one request or limit is set, but requests and limits differ (or only one resource is bounded). Middle protection: evicted after BestEffort pods.'
        : 'No requests and no limits: the scheduler reserves nothing and the container can use whatever is free. Evicted first under node pressure.';

  const svgLabel = running
    ? `CPU usage ${fmt(state.cpuUse)} of ${NODE_CPU} cores, request ${fmt(
        d.effCpuReq,
      )}, limit ${state.cpuLimit > 0 ? fmt(state.cpuLimit) : 'unset'}. Memory usage ${fmt(
        state.memUse,
      )} of ${NODE_MEM} GiB, request ${fmt(d.effMemReq)}, limit ${
        state.memLimit > 0 ? fmt(state.memLimit) : 'unset'
      }. ${d.oom ? 'Memory limit exceeded: OOMKilled.' : ''} ${
        d.throttlePct > 0 ? `CPU throttled about ${d.throttlePct}%.` : ''
      }`
    : 'Pod is Pending and consumes no resources because requests exceed remaining allocatable capacity.';

  const statusLabel = running ? (d.oom ? 'OOMKilled' : 'Running') : 'Pending';

  return (
    <div className="lab-shell lab-res">
      <div className="lab-head">
        <span className="lab-title">Resources &amp; QoS Lab</span>
        <span className="anno anno-weak">requests · limits · throttle · OOM</span>
      </div>
      <p className="lab-note">
        <strong>Requests</strong> are what the scheduler reserves on the node. <strong>Limits</strong> are the runtime
        ceiling: exceeding the CPU limit causes throttling, while exceeding the memory limit kills the container
        (OOMKilled). One workload pod shares an 8 CPU / 16 GiB node with fixed background pods that already reserve{' '}
        {fmt(BG_CPU)} CPU and {fmt(BG_MEM)} GiB. Setting 0 means the field is unset; a limit without a request
        defaults the request to the limit.
      </p>

      <div className="lab-grid-2 lab-res-top">
        <div className="lab-res-left">
          <div className="lab-res-node">
            <div className="lab-row lab-res-node-head">
              <span className="mono">node-1 · 8 CPU / 16 GiB allocatable</span>
              <span className={`badge ${running ? 'status-ok' : 'status-warn'}`}>pod {statusLabel}</span>
            </div>
            <div className="lab-res-bglist">
              {BG_PODS.map((p) => (
                <span className="lab-res-bg" key={p.name}>
                  {p.name} <span className="muted">{fmt(p.cpu)}c / {fmt(p.mem)}G</span>
                </span>
              ))}
            </div>

            <div className="lab-res-alloc">
              <div className="lab-res-alloc-head">
                <span>CPU allocation</span>
                <strong className={cpuOver ? 'status-bad' : undefined}>
                  {fmt(BG_CPU + d.effCpuReq)} / {NODE_CPU} cores requested
                </strong>
              </div>
              <div
                className={`lab-res-stack${cpuOver ? ' is-over' : ''}`}
                role="img"
                aria-label={`CPU: background ${fmt(BG_CPU)} cores, app request ${fmt(d.effCpuReq)} cores, free ${fmt(
                  Math.max(0, REM_CPU - d.effCpuReq),
                )} cores.`}
              >
                <i className="is-bg" style={{ width: `${cpuBgW}%` }} />
                <i className="is-app" style={{ width: `${cpuAppW}%` }} />
              </div>
              <span className="lab-res-alloc-note">
                {cpuOver
                  ? `Request ${fmt(d.effCpuReq)} cores exceeds remaining ${fmt(REM_CPU)} cores → Pending.`
                  : `Remaining free: ${fmt(REM_CPU - d.effCpuReq)} cores of ${fmt(REM_CPU)} (after background).`}
              </span>
            </div>

            <div className="lab-res-alloc">
              <div className="lab-res-alloc-head">
                <span>Memory allocation</span>
                <strong className={memOver ? 'status-bad' : undefined}>
                  {fmt(BG_MEM + d.effMemReq)} / {NODE_MEM} GiB requested
                </strong>
              </div>
              <div
                className={`lab-res-stack${memOver ? ' is-over' : ''}`}
                role="img"
                aria-label={`Memory: background ${fmt(BG_MEM)} GiB, app request ${fmt(
                  d.effMemReq,
                )} GiB, free ${fmt(Math.max(0, REM_MEM - d.effMemReq))} GiB.`}
              >
                <i className="is-bg" style={{ width: `${memBgW}%` }} />
                <i className="is-app" style={{ width: `${memAppW}%` }} />
              </div>
              <span className="lab-res-alloc-note">
                {memOver
                  ? `Request ${fmt(d.effMemReq)} GiB exceeds remaining ${fmt(REM_MEM)} GiB → Pending.`
                  : `Remaining free: ${fmt(REM_MEM - d.effMemReq)} GiB of ${fmt(REM_MEM)} (after background).`}
              </span>
            </div>
            <div className="legend lab-res-legend">
              <span className="legend-item">
                <i className="swatch-dot lab-res-sw-bg" /> background requests
              </span>
              <span className="legend-item">
                <i className="swatch-dot lab-res-sw-app" /> app request
              </span>
            </div>
          </div>

          <div className="lab-res-svgwrap">
            <svg viewBox="0 0 640 190" role="img" aria-label={svgLabel} preserveAspectRatio="xMidYMid meet">
              <ScaleRow
                kind="CPU"
                scale={NODE_CPU}
                usage={activeCpuUse}
                request={d.effCpuReq}
                limit={state.cpuLimit}
                y={46}
                bad={false}
                warn={d.throttlePct > 0}
                muted={!running}
              />
              <ScaleRow
                kind="Memory"
                scale={NODE_MEM}
                usage={activeMemUse}
                request={d.effMemReq}
                limit={state.memLimit}
                y={132}
                bad={d.oom}
                warn={false}
                muted={!running}
              />
            </svg>
          </div>
        </div>

        <div className="lab-controls lab-res-controls">
          <div className="lab-row lab-res-presets">
            <span className="anno anno-weak">qos presets</span>
            <button type="button" className="lab-btn" onClick={() => applyPreset('Guaranteed')}>
              Guaranteed
            </button>
            <button type="button" className="lab-btn" onClick={() => applyPreset('Burstable')}>
              Burstable
            </button>
            <button type="button" className="lab-btn" onClick={() => applyPreset('BestEffort')}>
              BestEffort
            </button>
            <button type="button" className="lab-btn" onClick={reset}>
              Reset
            </button>
          </div>

          <div className="lab-res-sliders-grid">
            <div className="lab-res-slider-group">
              <span className="anno anno-weak">pod requests (scheduling)</span>
              <label className="lab-field">
                <span>
                  CPU request{' '}
                  <strong>{state.cpuReq === 0 ? `unset → ${fmt(d.effCpuReq)} cores (from limit)` : `${fmt(state.cpuReq)} cores`}</strong>
                </span>
                <input
                  className="lab-slider"
                  type="range"
                  min={0}
                  max={8}
                  step={0.25}
                  value={state.cpuReq}
                  onChange={(e) => applyChange({ cpuReq: Number(e.target.value) })}
                  aria-label="CPU request in cores"
                />
              </label>
              <label className="lab-field">
                <span>
                  memory request{' '}
                  <strong>{state.memReq === 0 ? `unset → ${fmt(d.effMemReq)} GiB (from limit)` : `${fmt(state.memReq)} GiB`}</strong>
                </span>
                <input
                  className="lab-slider"
                  type="range"
                  min={0}
                  max={16}
                  step={0.5}
                  value={state.memReq}
                  onChange={(e) => applyChange({ memReq: Number(e.target.value) })}
                  aria-label="Memory request in GiB"
                />
              </label>
            </div>

            <div className="lab-res-slider-group">
              <span className="anno anno-weak">pod limits (runtime ceiling)</span>
              <label className="lab-field">
                <span>
                  CPU limit <strong>{state.cpuLimit === 0 ? 'unset (no ceiling)' : `${fmt(state.cpuLimit)} cores`}</strong>
                </span>
                <input
                  className="lab-slider"
                  type="range"
                  min={0}
                  max={8}
                  step={0.25}
                  value={state.cpuLimit}
                  onChange={(e) => applyChange({ cpuLimit: Number(e.target.value) })}
                  aria-label="CPU limit in cores"
                />
              </label>
              <label className="lab-field">
                <span>
                  memory limit <strong>{state.memLimit === 0 ? 'unset (no ceiling)' : `${fmt(state.memLimit)} GiB`}</strong>
                </span>
                <input
                  className="lab-slider"
                  type="range"
                  min={0}
                  max={16}
                  step={0.5}
                  value={state.memLimit}
                  onChange={(e) => applyChange({ memLimit: Number(e.target.value) })}
                  aria-label="Memory limit in GiB"
                />
              </label>
            </div>
          </div>

          <div className="lab-res-slider-group lab-res-load">
            <span className="anno anno-weak">actual workload load</span>
            <label className="lab-field">
              <span>
                CPU usage <strong>{fmt(state.cpuUse)} cores</strong>
              </span>
              <input
                className="lab-slider"
                type="range"
                min={0}
                max={8}
                step={0.25}
                value={state.cpuUse}
                onChange={(e) => applyChange({ cpuUse: Number(e.target.value) })}
                aria-label="Actual CPU usage in cores"
              />
            </label>
            <label className="lab-field">
              <span>
                memory usage <strong>{fmt(state.memUse)} GiB</strong>
              </span>
              <input
                className="lab-slider"
                type="range"
                min={0}
                max={16}
                step={0.5}
                value={state.memUse}
                onChange={(e) => applyChange({ memUse: Number(e.target.value) })}
                aria-label="Actual memory usage in GiB"
              />
            </label>
          </div>
          <span className="lab-note">
            Limits cannot be lower than requests: dragging a request above its limit raises the limit, and dragging a
            limit below its request lowers the request.
          </span>
        </div>
      </div>

      <div className="lab-res-stats">
        <div className="lab-stat">
          <span className="anno anno-weak">qos class</span>
          <strong className={d.qos === 'Guaranteed' ? 'status-ok' : d.qos === 'BestEffort' ? 'status-warn' : undefined}>
            {d.qos}
          </strong>
        </div>
        <div className="lab-stat">
          <span className="anno anno-weak">scheduling</span>
          <strong className={running ? 'status-ok' : 'status-bad'}>{running ? 'Scheduled' : 'Pending'}</strong>
        </div>
        <div className="lab-stat">
          <span className="anno anno-weak">cpu outcome</span>
          <strong className={!running ? 'muted' : d.throttlePct > 0 ? 'status-warn' : 'status-ok'}>
            {!running
              ? 'not running'
              : d.throttlePct > 0
                ? `throttled ~${d.throttlePct}%`
                : state.cpuLimit === 0
                  ? 'no limit'
                  : 'within limit'}
          </strong>
        </div>
        <div className="lab-stat">
          <span className="anno anno-weak">memory outcome</span>
          <strong className={!running ? 'muted' : d.oom ? 'status-bad' : 'status-ok'}>
            {!running
              ? 'not running'
              : d.oom
                ? `OOMKilled (restarts ${state.restarts})`
                : state.memLimit === 0
                  ? 'no limit'
                  : 'within limit'}
          </strong>
        </div>
      </div>

      <div role="status" aria-live="polite" className="lab-readout lab-res-readout">
        {!running ? (
          <>
            <span className="status-bad">PENDING</span> — requests of {fmt(d.effCpuReq)} CPU / {fmt(d.effMemReq)} GiB
            do not fit the remaining allocatable {fmt(REM_CPU)} CPU / {fmt(REM_MEM)} GiB, so no usage or limits are
            active. Lower the requests to schedule the pod.
          </>
        ) : d.oom ? (
          <>
            <span className="status-bad">OOMKilled</span> — memory usage {fmt(state.memUse)} GiB exceeded the limit{' '}
            {fmt(state.memLimit)} GiB, so the kernel killed the container and kubelet restarted it (restart count{' '}
            {state.restarts}). {d.throttlePct > 0 && `CPU is also throttled by about ${d.throttlePct}%.`}
          </>
        ) : d.throttlePct > 0 ? (
          <>
            <span className="status-warn">CPU throttled</span> — usage {fmt(state.cpuUse)} cores is above the{' '}
            {fmt(state.cpuLimit)}-core limit, so about {d.throttlePct}% of CPU cycles are blocked. The container is not
            restarted; memory usage {fmt(state.memUse)} GiB is within its ceiling.
          </>
        ) : (
          <>
            <span className="status-ok">RUNNING</span> — QoS {d.qos}. Usage {fmt(state.cpuUse)} CPU / {fmt(state.memUse)}{' '}
            GiB
            {state.cpuLimit === 0 && state.memLimit === 0
              ? ' with no limits set: both resources are uncapped and can burst up to node capacity.'
              : state.cpuLimit === 0
                ? ' — CPU has no limit and can burst; memory is within its ceiling.'
                : state.memLimit === 0
                  ? ' — memory has no limit and can grow up to node capacity; CPU is within its ceiling.'
                  : ' is within both limits.'}
          </>
        )}
      </div>

      <div className="lab-grid-2 lab-res-bottom">
        <div>
          <div className="anno anno-weak lab-res-logtitle">events</div>
          <ul className="lab-log lab-res-log" aria-label="Resources event log">
            {[...state.logs].reverse().map((line) => (
              <li key={line.id} className={line.bad ? 'status-bad' : undefined}>
                {line.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="lab-readout lab-res-qos">
          <div className="row">
            <span className={`badge${d.qos === 'Guaranteed' ? ' status-ok' : ''}`}>{d.qos}</span>
            <span className="anno anno-weak">current QoS class</span>
          </div>
          <p>{qosDesc}</p>
          <p className="muted">
            Eviction order under node memory pressure: BestEffort first, then Burstable pods that exceed their
            requests, then Guaranteed last. Requests are reserved at scheduling time; limits are enforced at runtime.
          </p>
        </div>
      </div>
    </div>
  );
}
