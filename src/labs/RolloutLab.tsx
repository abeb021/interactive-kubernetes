import { useEffect, useMemo, useState } from 'react';

type Version = 'v1' | 'v2';
type PodPhase = 'creating' | 'ready' | 'terminating';

interface RPod {
  id: string;
  name: string;
  version: Version;
  phase: PodPhase;
}

interface LogLine {
  id: number;
  text: string;
}

interface RollState {
  replicas: number;
  maxSurge: number;
  maxUnavailable: number;
  target: Version;
  phase: 'idle' | 'rolling' | 'done';
  mode: 'deploy' | 'rollback';
  pods: RPod[];
  nextId: number;
  tick: number;
  seq: number;
  logs: LogLine[];
  error: string | null;
  notice: { text: string; bad?: boolean } | null;
}

function makeInitial(): RollState {
  const replicas = 4;
  const pods: RPod[] = [];
  for (let i = 1; i <= replicas; i += 1) {
    pods.push({ id: `v1-${i}`, name: `web-v1-${i}`, version: 'v1', phase: 'ready' });
  }
  return {
    replicas,
    maxSurge: 1,
    maxUnavailable: 0,
    target: 'v1',
    phase: 'idle',
    mode: 'deploy',
    pods,
    nextId: replicas + 1,
    tick: 0,
    seq: 1,
    logs: [{ id: 1, text: 'Deployment web: replicas=4, image=v1, strategy RollingUpdate (maxSurge=1, maxUnavailable=0).' }],
    error: null,
    notice: null,
  };
}

function advance(prev: RollState): RollState {
  if (prev.phase !== 'rolling') return prev;
  const D = prev.target;
  const O: Version = D === 'v2' ? 'v1' : 'v2';
  const nextTick = prev.tick + 1;
  const cap = prev.replicas + prev.maxSurge;
  const minAvail = prev.replicas - prev.maxUnavailable;

  let pods = prev.pods.map((p) => ({ ...p }));
  const logs = [...prev.logs];
  let seq = prev.seq;
  const log = (text: string) => {
    seq += 1;
    logs.push({ id: seq, text });
  };

  // 1. Pods created on the previous tick finish their readiness delay.
  for (const pod of pods) {
    if (pod.phase === 'creating') {
      pod.phase = 'ready';
      log(`Pod ${pod.name} passed readiness and is Ready.`);
    }
  }

  // 2. Remove pods that finished terminating during the previous tick.
  pods = pods.filter((p) => p.phase !== 'terminating');

  // 3. Completion check.
  if (pods.length === prev.replicas && pods.every((p) => p.version === D && p.phase === 'ready')) {
    const msg =
      prev.mode === 'rollback'
        ? `Rollback complete: web is fully on ${D} (${prev.replicas} Ready pods).`
        : `Rollout complete: web is fully on ${D} (${prev.replicas} Ready pods).`;
    log(msg);
    return {
      ...prev,
      pods,
      tick: nextTick,
      logs: logs.slice(-40),
      seq,
      phase: 'done',
      notice: { text: `Tick ${nextTick}: ${msg}` },
      error: null,
    };
  }

  const actions: string[] = [];

  // 4. Scale up the desired ReplicaSet, one pod per tick, within replicas + maxSurge.
  const desiredNow = pods.filter((p) => p.version === D).length;
  if (desiredNow < prev.replicas && pods.length < cap) {
    const id = prev.nextId;
    const name = `web-${D}-${id}`;
    pods.push({ id: `${D}-${id}`, name, version: D, phase: 'creating' });
    const rsCount = pods.filter((p) => p.version === D && p.phase !== 'terminating').length;
    log(`Scaled up replicaset web-${D} to ${rsCount}; created pod ${name} (creating, readiness delayed one tick).`);
    actions.push(`created ${name}`);
  }

  // 5. Scale down the old ReplicaSet only while keeping enough ready pods available.
  const oldReady = pods.filter((p) => p.version === O && p.phase === 'ready');
  const readyCount = pods.filter((p) => p.phase === 'ready').length;
  if (oldReady.length > 0 && readyCount - 1 >= minAvail) {
    const victim = oldReady[0];
    victim.phase = 'terminating';
    const rsOldCount = pods.filter((p) => p.version === O && p.phase !== 'terminating').length;
    log(`Scaled down replicaset web-${O} to ${rsOldCount}; terminating pod ${victim.name}.`);
    actions.push(`terminating ${victim.name}`);
  }

  const readyAfter = pods.filter((p) => p.phase === 'ready').length;
  const totalAfter = pods.length;
  const msg = actions.length
    ? `Tick ${nextTick}: ${actions.join(' · ')}. Ready ${readyAfter}, pods ${totalAfter}/${cap}.`
    : `Tick ${nextTick}: no change possible this tick. Ready ${readyAfter}, pods ${totalAfter}/${cap}.`;

  return {
    ...prev,
    pods,
    nextId: prev.nextId + (actions.some((a) => a.startsWith('created')) ? 1 : 0),
    tick: nextTick,
    logs: logs.slice(-40),
    seq,
    notice: { text: msg },
    error: null,
  };
}

export function RolloutLab() {
  const [state, setState] = useState<RollState>(makeInitial);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    const id = window.setInterval(() => {
      setState((prev) => (prev.phase === 'rolling' ? advance(prev) : prev));
    }, 700);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (playing && state.phase !== 'rolling') setPlaying(false);
  }, [playing, state.phase]);

  const rolling = state.phase === 'rolling';
  const strategyInvalid = state.maxSurge === 0 && state.maxUnavailable === 0;
  const cap = state.replicas + state.maxSurge;
  const minAvail = state.replicas - state.maxUnavailable;
  const readyCount = state.pods.filter((p) => p.phase === 'ready').length;
  const totalPods = state.pods.length;
  const v1Pods = state.pods.filter((p) => p.version === 'v1');
  const v2Pods = state.pods.filter((p) => p.version === 'v2');
  const hasV2 = v2Pods.length > 0;
  const allV2Ready =
    state.pods.length === state.replicas && state.pods.every((p) => p.version === 'v2' && p.phase === 'ready');

  const canDeploy = !rolling && (state.target !== 'v2' || state.pods.some((p) => p.version === 'v1'));
  const canRollback = hasV2 && !(rolling && state.mode === 'rollback');
  const canStep = rolling;

  const pushError = (text: string) => {
    setState((prev) => ({ ...prev, error: text, notice: { text, bad: true } }));
  };

  const deploy = () => {
    if (state.maxSurge === 0 && state.maxUnavailable === 0) {
      pushError('Invalid strategy: maxSurge=0 and maxUnavailable=0 cannot both be zero — no pod can be created or removed, so the rollout would deadlock.');
      return;
    }
    if (!canDeploy) return;
    setPlaying(false);
    setState((prev) => {
      const seq = prev.seq + 1;
      return {
        ...prev,
        target: 'v2',
        phase: 'rolling',
        mode: 'deploy',
        error: null,
        seq,
        logs: [
          ...prev.logs,
          {
            id: seq,
            text: `Deployment web image updated v1 → v2. RollingUpdate: maxSurge=${prev.maxSurge}, maxUnavailable=${prev.maxUnavailable}.`,
          },
        ].slice(-40),
        notice: { text: 'Rollout started: press Step or Play to run the controller.' },
      };
    });
  };

  const rollback = () => {
    if (state.maxSurge === 0 && state.maxUnavailable === 0) {
      pushError('Invalid strategy: maxSurge=0 and maxUnavailable=0 cannot both be zero — rollback cannot make progress either.');
      return;
    }
    if (!canRollback) return;
    setPlaying(false);
    setState((prev) => {
      const seq = prev.seq + 1;
      return {
        ...prev,
        target: 'v1',
        phase: 'rolling',
        mode: 'rollback',
        error: null,
        seq,
        logs: [
          ...prev.logs,
          {
            id: seq,
            text: `Rollback: Deployment web image reverted v2 → v1. Rolling back with maxSurge=${prev.maxSurge}, maxUnavailable=${prev.maxUnavailable}.`,
          },
        ].slice(-40),
        notice: { text: 'Rollback started: press Step or Play to run the controller.' },
      };
    });
  };

  const step = () => {
    if (!rolling) return;
    setState((prev) => advance(prev));
  };

  const reset = () => {
    setPlaying(false);
    setState(makeInitial());
  };

  const changeReplicas = (n: number) => {
    setState((prev) => {
      if (prev.phase === 'rolling') return prev;
      let nextId = prev.nextId;
      let pods = prev.pods.slice();
      if (n > pods.length) {
        while (pods.length < n) {
          const id = nextId;
          nextId += 1;
          pods.push({ id: `${prev.target}-${id}`, name: `web-${prev.target}-${id}`, version: prev.target, phase: 'ready' });
        }
      } else if (n < pods.length) {
        pods = pods.slice(0, n);
      }
      const seq = prev.seq + 1;
      return {
        ...prev,
        replicas: n,
        pods,
        nextId,
        seq,
        logs: [...prev.logs, { id: seq, text: `Desired replicas set to ${n}; ${prev.target} pods adjusted.` }].slice(-40),
        error: null,
        notice: { text: `Replicas set to ${n}.` },
      };
    });
  };

  const setMaxSurge = (n: number) => {
    setState((prev) => (prev.phase === 'rolling' ? prev : { ...prev, maxSurge: n, error: null }));
  };
  const setMaxUnavailable = (n: number) => {
    setState((prev) => (prev.phase === 'rolling' ? prev : { ...prev, maxUnavailable: n, error: null }));
  };

  const statusLabel =
    state.phase === 'rolling'
      ? state.mode === 'rollback'
        ? 'rollback in progress'
        : 'rollout in progress'
      : state.phase === 'done'
        ? state.mode === 'rollback'
          ? 'rolled back'
          : 'rollout complete'
        : allV2Ready
          ? 'v2 active'
          : 'steady state';

  const railLabel = useMemo(
    () =>
      `Capacity rail: ${readyCount} ready pods, ${totalPods} total pods shown against surge cap ${cap} (replicas ${state.replicas} + maxSurge ${state.maxSurge}); minimum available is ${minAvail}. ${
        v1Pods.length ? `${v1Pods.length} v1 pods, ` : ''
      }${v2Pods.length ? `${v2Pods.length} v2 pods.` : 'no v2 pods.'}`,
    [readyCount, totalPods, cap, state.replicas, state.maxSurge, minAvail, v1Pods.length, v2Pods.length],
  );

  const slotW = 608 / Math.max(1, cap);
  const markerX = (count: number) => 16 + slotW * Math.min(count, cap);
  const minX = markerX(minAvail);
  const desiredX = markerX(state.replicas);
  const capX = markerX(cap);

  return (
    <div className="lab-shell lab-roll">
      <div className="lab-head">
        <span className="lab-title">Rollout Lab</span>
        <span className="anno anno-weak">rolling update · surge · availability</span>
      </div>
      <p className="lab-note">
        A Deployment replaces old pods in waves. Each tick the controller can create one new pod (never exceeding{' '}
        <strong>replicas + maxSurge</strong> total pods) and can mark one old pod for termination (keeping at least{' '}
        <strong>replicas - maxUnavailable</strong> ready). New pods take one tick to pass readiness. Step through a
        v2 rollout, roll it back, or try illegal strategies.
      </p>

      <div className="lab-grid-2 lab-roll-top">
        <div className="lab-controls">
          <div className="lab-row lab-roll-statusrow">
            <span className={`badge ${rolling ? 'status-warn' : state.phase === 'done' ? 'status-ok' : ''}`}>
              {statusLabel}
            </span>
            <span className="anno anno-weak">tick {state.tick}</span>
          </div>

          <label className="lab-field">
            <span>
              replicas <strong>{state.replicas}</strong>
            </span>
            <input
              className="lab-slider"
              type="range"
              min={1}
              max={8}
              step={1}
              value={state.replicas}
              disabled={rolling}
              onChange={(e) => changeReplicas(Number(e.target.value))}
              aria-label="Desired replicas"
            />
          </label>

          <div className="lab-roll-strategy">
            <label className="lab-field">
              <span>
                maxSurge <strong>{state.maxSurge}</strong>
              </span>
              <input
                className="lab-slider"
                type="range"
                min={0}
                max={3}
                step={1}
                value={state.maxSurge}
                disabled={rolling}
                onChange={(e) => setMaxSurge(Number(e.target.value))}
                aria-label="maxSurge"
              />
            </label>
            <label className="lab-field">
              <span>
                maxUnavailable <strong>{state.maxUnavailable}</strong>
              </span>
              <input
                className="lab-slider"
                type="range"
                min={0}
                max={2}
                step={1}
                value={state.maxUnavailable}
                disabled={rolling}
                onChange={(e) => setMaxUnavailable(Number(e.target.value))}
                aria-label="maxUnavailable"
              />
            </label>
          </div>
          {rolling && <span className="lab-note">Strategy and replicas are locked while a rollout is in progress.</span>}
          {strategyInvalid && (
            <p className="lab-roll-error" role="alert">
              Invalid strategy: maxSurge=0 and maxUnavailable=0 cannot both be zero. The controller has no room to
              create a new pod and is not allowed to remove an old one, so nothing can move.
            </p>
          )}
          {state.error && (
            <p className="lab-roll-error" role="alert">
              {state.error}
            </p>
          )}

          <div className="lab-row lab-roll-buttons">
            <button type="button" className="lab-btn is-primary" onClick={deploy} disabled={!canDeploy}>
              Deploy v2
            </button>
            <button type="button" className="lab-btn" onClick={step} disabled={!canStep}>
              Step
            </button>
            <button
              type="button"
              className={`lab-btn${playing ? ' is-active' : ''}`}
              onClick={() => setPlaying((p) => !p)}
              disabled={!rolling}
              aria-pressed={playing}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="lab-btn" onClick={rollback} disabled={!canRollback}>
              Rollback to v1
            </button>
            <button type="button" className="lab-btn" onClick={reset}>
              Reset
            </button>
          </div>
          <div role="status" aria-live="polite" className="lab-readout">
            {state.notice ? (
              <span className={state.notice.bad ? 'status-warn' : undefined}>{state.notice.text}</span>
            ) : (
              <span className="muted">
                Ready to deploy. Current state: {state.replicas} v1 pods Ready, no surge pods.
              </span>
            )}
          </div>
        </div>

        <div className="lab-roll-visual">
          <div className="lab-roll-stats">
            <div className="lab-stat">
              <span className="anno anno-weak">ready / desired</span>
              <strong>
                {readyCount} / {state.replicas}
              </strong>
            </div>
            <div className="lab-stat">
              <span className="anno anno-weak">pods / surge cap</span>
              <strong>
                {totalPods} / {cap}
              </strong>
            </div>
            <div className="lab-stat">
              <span className="anno anno-weak">min available</span>
              <strong>{minAvail}</strong>
            </div>
            <div className="lab-stat">
              <span className="anno anno-weak">available now</span>
              <strong className={readyCount < minAvail ? 'status-bad' : 'status-ok'}>{readyCount}</strong>
            </div>
          </div>

          <div className="lab-roll-rail">
            <svg viewBox="0 0 640 150" role="img" aria-label={railLabel} preserveAspectRatio="xMidYMid meet">
              <text x="16" y="16" className="lab-roll-svg-label">
                POD SLOTS · READY {readyCount} · TOTAL {totalPods} · CAP {cap}
              </text>
              {Array.from({ length: cap }, (_, i) => (
                <rect
                  key={`slot-${i}`}
                  x={16 + i * slotW + 2}
                  y="30"
                  width={Math.max(4, slotW - 4)}
                  height="38"
                  className="lab-roll-slot"
                />
              ))}
              {state.pods.map((pod, i) => (
                <g key={pod.id} className={`lab-roll-svg-pod is-${pod.version} is-${pod.phase}`}>
                  <rect
                    x={16 + i * slotW + 2}
                    y="30"
                    width={Math.max(4, slotW - 4)}
                    height="38"
                    className="lab-roll-svg-rect"
                  />
                  <text
                    x={16 + i * slotW + slotW / 2}
                    y="53"
                    textAnchor="middle"
                    className="lab-roll-svg-podtext"
                  >
                    {pod.version}
                  </text>
                </g>
              ))}
              <line x1="16" y1="92" x2="624" y2="92" className="lab-roll-axis" />
              {[
                { x: minX, label: `min available ${minAvail}`, anchor: 'start' as const },
                { x: desiredX, label: `desired ${state.replicas}`, anchor: 'middle' as const },
                { x: capX, label: `surge cap ${cap}`, anchor: 'end' as const },
              ].map((m) => (
                <g key={m.label} className="lab-roll-tick">
                  <line x1={m.x} y1="84" x2={m.x} y2="100" />
                  <text x={m.x} y="118" textAnchor={m.anchor} className="lab-roll-svg-label">
                    {m.label}
                  </text>
                </g>
              ))}
              <text x="16" y="140" className="lab-roll-svg-foot">
                v1 = stable (outline) · v2 = new (accent) · dashed = creating · fading = terminating
              </text>
            </svg>
          </div>

          <div className="lab-roll-rs">
            <div className={`lab-roll-rs-card${state.target === 'v1' ? ' is-target' : ''}`}>
              <div className="lab-row lab-roll-rs-head">
                <span className="mono">ReplicaSet web-v1</span>
                <span className="badge">{state.target === 'v1' ? 'desired' : v1Pods.length ? 'scaling down' : 'drained'}</span>
              </div>
              <div className="lab-roll-rs-nums">
                <span>
                  pods <strong>{v1Pods.length}</strong>
                </span>
                <span>
                  ready <strong>{v1Pods.filter((p) => p.phase === 'ready').length}</strong>
                </span>
                <span>
                  desired <strong>{state.target === 'v1' ? state.replicas : 0}</strong>
                </span>
              </div>
            </div>
            <div className={`lab-roll-rs-card${state.target === 'v2' ? ' is-target' : ''}`}>
              <div className="lab-row lab-roll-rs-head">
                <span className="mono">ReplicaSet web-v2</span>
                <span className="badge">{state.target === 'v2' ? 'desired' : v2Pods.length ? 'scaling down' : 'not created'}</span>
              </div>
              <div className="lab-roll-rs-nums">
                <span>
                  pods <strong>{v2Pods.length}</strong>
                </span>
                <span>
                  ready <strong>{v2Pods.filter((p) => p.phase === 'ready').length}</strong>
                </span>
                <span>
                  desired <strong>{state.target === 'v2' ? state.replicas : 0}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lab-roll-pods-wrap">
        <div className="lab-row lab-roll-section-head">
          <span className="anno anno-weak">pods</span>
          <span className="legend">
            <span className="legend-item">
              <i className="swatch-dot lab-roll-sw-v1" /> v1
            </span>
            <span className="legend-item">
              <i className="swatch-dot lab-roll-sw-v2" /> v2
            </span>
            <span className="legend-item">
              <i className="swatch-dot lab-roll-sw-creating" /> creating
            </span>
            <span className="legend-item">
              <i className="swatch-dot lab-roll-sw-term" /> terminating
            </span>
          </span>
        </div>
        <div className="lab-roll-pods" aria-label="Pods in the Deployment">
          {state.pods.length === 0 ? (
            <span className="lab-note">No pods exist right now. Step or roll back to create pods.</span>
          ) : (
            state.pods.map((pod) => (
              <div
                key={pod.id}
                className={`lab-roll-pod is-${pod.version} is-${pod.phase}`}
                aria-label={`${pod.name}: ${pod.version}, ${pod.phase}`}
              >
                <span className="lab-roll-pod-ver">{pod.version}</span>
                <span className="lab-roll-pod-name">{pod.name}</span>
                <span className="lab-roll-pod-state">{pod.phase}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="lab-grid-2 lab-roll-bottom">
        <div>
          <div className="anno anno-weak lab-roll-logtitle">deployment events</div>
          <ul className="lab-log lab-roll-log" aria-label="Deployment event log">
            {[...state.logs].reverse().map((line) => (
              <li key={line.id}>{line.text}</li>
            ))}
          </ul>
        </div>
        <div className="lab-readout lab-roll-explain">
          <strong>How each tick works.</strong> First, pods created on the previous tick pass readiness. Terminating
          pods from the previous tick disappear. Next, if the new ReplicaSet has fewer than {state.replicas} pods and
          total pods are below {cap} (replicas + maxSurge), one new pod is created. Finally, one old pod is marked for
          termination only if at least {minAvail} ready pods remain (replicas - maxUnavailable).{' '}
          {strategyInvalid
            ? 'With both values at 0 the two conditions contradict each other: creation is capped at replicas and removal is forbidden.'
            : minAvail <= 0
              ? 'Because maxUnavailable covers all replicas, old pods may be removed before any replacement is ready.'
              : 'A larger maxSurge speeds replacement by adding temporary pods; a larger maxUnavailable allows capacity to dip during the swap.'}
        </div>
      </div>
    </div>
  );
}
