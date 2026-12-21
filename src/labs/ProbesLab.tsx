import { useEffect, useState } from 'react';

type PresetId = 'healthy' | 'slow-start' | 'becomes-unhealthy' | 'unhealthy-start';
type ProbeName = 'liveness' | 'readiness' | 'startup';
type ProbeResult = 'ok' | 'fail' | 'skip';

interface ProbeCfg {
  enabled: boolean;
  initialDelay: number;
  period: number;
  failureThreshold: number;
}

type ProbesCfg = Record<ProbeName, ProbeCfg>;

interface ProbeRuntime {
  fails: number;
  nextDue: number | null;
}

interface TimelineCol {
  t: number;
  results: Partial<Record<ProbeName, ProbeResult>>;
}

interface LogLine {
  id: number;
  text: string;
  kind?: 'ok' | 'bad' | 'warn';
}

interface SimState {
  t: number;
  processStart: number;
  startupDone: boolean;
  restarts: number;
  ready: boolean;
  probes: Record<ProbeName, ProbeRuntime>;
  timeline: TimelineCol[];
  logs: LogLine[];
  seq: number;
}

const PRESETS: Record<PresetId, { label: string; desc: string }> = {
  healthy: { label: 'Healthy', desc: 'App answers every probe from the first second.' },
  'slow-start': {
    label: 'Slow startup',
    desc: 'App warms up for 8 seconds and fails every probe until then.',
  },
  'becomes-unhealthy': {
    label: 'Becomes unhealthy',
    desc: 'App answers for 6 seconds after process start, then hangs until restarted.',
  },
  'unhealthy-start': { label: 'Unhealthy from start', desc: 'App never answers a probe successfully.' },
};

const PRESET_ORDER: PresetId[] = ['healthy', 'slow-start', 'becomes-unhealthy', 'unhealthy-start'];
const PROBE_ORDER: ProbeName[] = ['liveness', 'readiness', 'startup'];
const MAX_T = 40;

const DEFAULT_CFG: ProbesCfg = {
  liveness: { enabled: true, initialDelay: 3, period: 2, failureThreshold: 3 },
  readiness: { enabled: true, initialDelay: 1, period: 1, failureThreshold: 2 },
  startup: { enabled: false, initialDelay: 0, period: 2, failureThreshold: 5 },
};

function isHealthy(preset: PresetId, age: number): boolean {
  switch (preset) {
    case 'healthy':
      return true;
    case 'slow-start':
      return age >= 8;
    case 'becomes-unhealthy':
      return age < 6;
    case 'unhealthy-start':
      return false;
  }
}

function freshProbes(cfg: ProbesCfg): Record<ProbeName, ProbeRuntime> {
  const base: Record<ProbeName, ProbeRuntime> = {
    liveness: { fails: 0, nextDue: null },
    readiness: { fails: 0, nextDue: null },
    startup: { fails: 0, nextDue: null },
  };
  if (cfg.startup.enabled) {
    base.startup.nextDue = cfg.startup.initialDelay;
  } else {
    if (cfg.liveness.enabled) base.liveness.nextDue = cfg.liveness.initialDelay;
    if (cfg.readiness.enabled) base.readiness.nextDue = cfg.readiness.initialDelay;
  }
  return base;
}

function freshSim(preset: PresetId, cfg: ProbesCfg): SimState {
  return {
    t: 0,
    processStart: 0,
    startupDone: !cfg.startup.enabled,
    restarts: 0,
    ready: !cfg.readiness.enabled,
    probes: freshProbes(cfg),
    timeline: [],
    logs: [
      {
        id: 1,
        text: `t=0: container started (${PRESETS[preset].label}). ${
          cfg.startup.enabled
            ? 'Startup probe gating liveness and readiness.'
            : cfg.readiness.enabled
              ? 'Pod starts NotReady until the readiness probe succeeds.'
              : 'No readiness probe: pod is Ready immediately.'
        }`,
      },
    ],
    seq: 1,
  };
}

function advance(prev: SimState, preset: PresetId, cfg: ProbesCfg): SimState {
  const t = prev.t + 1;
  let processStart = prev.processStart;
  let startupDone = prev.startupDone;
  let restarts = prev.restarts;
  let ready = prev.ready;
  let probes: Record<ProbeName, ProbeRuntime> = {
    liveness: { ...prev.probes.liveness },
    readiness: { ...prev.probes.readiness },
    startup: { ...prev.probes.startup },
  };
  const logs = [...prev.logs];
  let seq = prev.seq;
  const log = (text: string, kind?: LogLine['kind']) => {
    seq += 1;
    logs.push({ id: seq, text, kind });
  };
  const results: Partial<Record<ProbeName, ProbeResult>> = {};
  const healthyNow = () => isHealthy(preset, t - processStart);

  const restart = (reason: string) => {
    restarts += 1;
    processStart = t;
    startupDone = !cfg.startup.enabled;
    ready = !cfg.readiness.enabled;
    probes = {
      liveness: { fails: 0, nextDue: null },
      readiness: { fails: 0, nextDue: null },
      startup: { fails: 0, nextDue: null },
    };
    if (cfg.startup.enabled) {
      probes.startup.nextDue = t + Math.max(cfg.startup.initialDelay, 1);
    } else {
      if (cfg.liveness.enabled) probes.liveness.nextDue = t + Math.max(cfg.liveness.initialDelay, 1);
      if (cfg.readiness.enabled) probes.readiness.nextDue = t + Math.max(cfg.readiness.initialDelay, 1);
    }
    log(`t=${t}: ${reason} → container restarted (restart #${restarts}). Probe counters reset.`, 'bad');
  };

  const dueTime = (rt: ProbeRuntime): number | null => {
    if (rt.nextDue === null) return null;
    return rt.nextDue <= t ? t : null;
  };

  for (let guard = 0; guard < 12; guard += 1) {
    const ok = healthyNow();
    // Startup gates the other probes; process startup first when both are due.
    const startupDue =
      cfg.startup.enabled && !startupDone && dueTime(probes.startup) !== null;
    const livenessDue =
      cfg.liveness.enabled && (startupDone || !cfg.startup.enabled) && dueTime(probes.liveness) !== null;
    const readinessDue =
      cfg.readiness.enabled && (startupDone || !cfg.startup.enabled) && dueTime(probes.readiness) !== null;
    if (!startupDue && !livenessDue && !readinessDue) break;

    if (startupDue) {
      const rt = probes.startup;
      if (ok) {
        rt.fails = 0;
        startupDone = true;
        results.startup = 'ok';
        log(`t=${t}: Startup probe succeeded. Liveness and readiness probes are now active.`, 'ok');
        if (cfg.liveness.enabled) probes.liveness.nextDue = t + cfg.liveness.initialDelay;
        if (cfg.readiness.enabled) probes.readiness.nextDue = t + cfg.readiness.initialDelay;
      } else {
        rt.fails += 1;
        results.startup = 'fail';
        if (rt.fails >= cfg.startup.failureThreshold) {
          restart(
            `Startup probe failed ${rt.fails} times (failureThreshold ${cfg.startup.failureThreshold})`,
          );
          break;
        }
        log(
          `t=${t}: Startup probe failed (${rt.fails}/${cfg.startup.failureThreshold}). Container is still starting; no restart yet.`,
          'warn',
        );
        rt.nextDue = t + cfg.startup.period;
      }
      continue;
    }

    if (readinessDue) {
      const rt = probes.readiness;
      if (ok) {
        rt.fails = 0;
        results.readiness = 'ok';
        if (!ready) {
          ready = true;
          log(`t=${t}: Readiness probe succeeded → pod is Ready and added to Service endpoints.`, 'ok');
        }
      } else {
        rt.fails += 1;
        results.readiness = 'fail';
        if (rt.fails >= cfg.readiness.failureThreshold) {
          if (ready) {
            ready = false;
            log(
              `t=${t}: Readiness probe failed ${rt.fails} times (failureThreshold ${cfg.readiness.failureThreshold}) → pod NotReady, removed from Service endpoints.`,
              'bad',
            );
          } else if (rt.fails === cfg.readiness.failureThreshold) {
            log(
              `t=${t}: Readiness probe failed ${rt.fails} times (failureThreshold ${cfg.readiness.failureThreshold}); pod stays NotReady and out of endpoints.`,
              'warn',
            );
          }
        } else if (rt.fails === 1) {
          log(
            `t=${t}: Readiness probe failed (1/${cfg.readiness.failureThreshold}); ${
              ready ? 'pod stays Ready until the threshold is reached.' : 'pod is NotReady and out of endpoints.'
            }`,
            'warn',
          );
        }
      }
      rt.nextDue = t + cfg.readiness.period;
      continue;
    }

    // liveness
    const rt = probes.liveness;
    if (ok) {
      rt.fails = 0;
      results.liveness = 'ok';
    } else {
      rt.fails += 1;
      results.liveness = 'fail';
      if (rt.fails >= cfg.liveness.failureThreshold) {
        restart(`Liveness probe failed ${rt.fails} times (failureThreshold ${cfg.liveness.failureThreshold})`);
        break;
      }
      log(
        `t=${t}: Liveness probe failed (${rt.fails}/${cfg.liveness.failureThreshold}). Container keeps running for now.`,
        'warn',
      );
    }
    rt.nextDue = t + cfg.liveness.period;
  }

  return {
    t,
    processStart,
    startupDone,
    restarts,
    ready,
    probes,
    timeline: [...prev.timeline, { t, results }].slice(-60),
    logs: logs.slice(-40),
    seq,
  };
}

function appStatus(sim: SimState, preset: PresetId): 'Starting' | 'Healthy' | 'Unhealthy' {
  const age = sim.t - sim.processStart;
  if (isHealthy(preset, age)) return 'Healthy';
  if (preset === 'slow-start' && age < 8) return 'Starting';
  return 'Unhealthy';
}

function probeStatusText(name: ProbeName, rt: ProbeRuntime, cfg: ProbesCfg, sim: SimState): string {
  const c = cfg[name];
  if (!c.enabled) return 'disabled';
  if (name === 'startup' && sim.startupDone && cfg.startup.enabled) return 'passed · inactive';
  if (name !== 'startup' && cfg.startup.enabled && !sim.startupDone) return 'gated by startup';
  if (rt.nextDue === null) return 'not scheduled';
  const due = Math.max(0, rt.nextDue - sim.t);
  return `fails ${rt.fails}/${c.failureThreshold} · next in ${due}s`;
}

export function ProbesLab() {
  const [preset, setPreset] = useState<PresetId>('healthy');
  const [cfg, setCfg] = useState<ProbesCfg>(DEFAULT_CFG);
  const [sim, setSim] = useState<SimState>(() => freshSim('healthy', DEFAULT_CFG));
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    const id = window.setInterval(() => {
      setSim((prev) => (prev.t >= MAX_T ? prev : advance(prev, preset, cfg)));
    }, 850);
    return () => window.clearInterval(id);
  }, [playing, preset, cfg]);

  useEffect(() => {
    if (playing && sim.t >= MAX_T) setPlaying(false);
  }, [playing, sim.t]);

  const changePreset = (next: PresetId) => {
    setPlaying(false);
    setPreset(next);
    setSim(freshSim(next, cfg));
  };

  const patchProbe = (name: ProbeName, patch: Partial<ProbeCfg>) => {
    setPlaying(false);
    const nextCfg: ProbesCfg = { ...cfg, [name]: { ...cfg[name], ...patch } };
    setCfg(nextCfg);
    setSim(freshSim(preset, nextCfg));
  };

  const step = () => {
    if (sim.t >= MAX_T) return;
    setSim((prev) => advance(prev, preset, cfg));
  };

  const reset = () => {
    setPlaying(false);
    setSim(freshSim(preset, cfg));
  };

  const app = appStatus(sim, preset);
  const startupGated = cfg.startup.enabled && !sim.startupDone;
  const podCondition = sim.ready ? 'Ready' : startupGated ? 'Starting' : 'NotReady';
  const endpoints = sim.ready ? 'IN endpoints' : 'OUT of endpoints';
  const recentTimeline = sim.timeline.slice(-18);
  const activeProbes = PROBE_ORDER.filter((n) => cfg[n].enabled).length;

  const diagramLabel = `Pod app-0 at t=${sim.t}s: app ${app}; pod condition ${podCondition}; ${endpoints}. Liveness ${
    cfg.liveness.enabled ? `fails ${sim.probes.liveness.fails}` : 'disabled'
  }; readiness ${cfg.readiness.enabled ? `fails ${sim.probes.readiness.fails}` : 'disabled'}; startup ${
    cfg.startup.enabled ? (sim.startupDone ? 'passed' : `fails ${sim.probes.startup.fails}`) : 'disabled'
  }; container restarts ${sim.restarts}.`;

  return (
    <div className="lab-shell lab-probe">
      <div className="lab-head">
        <span className="lab-title">Probe Lab</span>
        <span className="anno anno-weak">liveness ≠ readiness ≠ startup</span>
      </div>
      <p className="lab-note">
        kubelet runs probes against the container on a schedule. <strong>Readiness</strong> controls whether the pod
        receives traffic (Ready → in Service endpoints, NotReady → removed). <strong>Liveness</strong> restarts a
        stuck container after enough consecutive failures. <strong>Startup</strong> protects slow apps by gating the
        other two until the app has booted. Change the app preset or probe settings, then step time (changing any
        setting resets the clock to 0).
      </p>

      <div className="lab-probe-presets">
        <span className="anno anno-weak">app preset</span>
        <div className="seg lab-probe-seg" role="group" aria-label="App condition preset">
          {PRESET_ORDER.map((p) => (
            <button
              key={p}
              type="button"
              className={`seg-btn${preset === p ? ' is-active' : ''}`}
              aria-pressed={preset === p}
              onClick={() => changePreset(p)}
            >
              {PRESETS[p].label}
            </button>
          ))}
        </div>
        <span className="lab-note">{PRESETS[preset].desc}</span>
      </div>

      <div className="lab-grid-2 lab-probe-main">
        <div className="lab-probe-left">
          <div className="lab-probe-controls-row">
            <button
              type="button"
              className="lab-btn is-primary"
              onClick={step}
              disabled={sim.t >= MAX_T}
            >
              Step +1s
            </button>
            <button
              type="button"
              className={`lab-btn${playing ? ' is-active' : ''}`}
              onClick={() => setPlaying((p) => !p)}
              disabled={sim.t >= MAX_T && !playing}
              aria-pressed={playing}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="lab-btn" onClick={reset}>
              Reset
            </button>
            <span className="anno anno-weak">
              t = {sim.t}s{sim.t >= MAX_T ? ' · auto-play limit reached' : ''}
            </span>
          </div>

          <div className="lab-probe-stats">
            <div className="lab-stat">
              <span className="anno anno-weak">app state</span>
              <strong
                className={
                  app === 'Healthy' ? 'status-ok' : app === 'Starting' ? 'status-warn' : 'status-bad'
                }
              >
                {app}
              </strong>
            </div>
            <div className="lab-stat">
              <span className="anno anno-weak">pod condition</span>
              <strong className={sim.ready ? 'status-ok' : 'status-warn'}>{podCondition}</strong>
            </div>
            <div className="lab-stat">
              <span className="anno anno-weak">service traffic</span>
              <strong className={sim.ready ? 'status-ok' : 'status-bad'}>{endpoints}</strong>
            </div>
            <div className="lab-stat">
              <span className="anno anno-weak">restarts</span>
              <strong className={sim.restarts > 0 ? 'status-bad' : undefined}>{sim.restarts}</strong>
            </div>
          </div>

          <div role="status" aria-live="polite" className="lab-readout lab-probe-readout">
            {sim.restarts === 0 && sim.ready && activeProbes > 0
              ? `Healthy and serving. ${PROBE_ORDER.filter((n) => cfg[n].enabled)
                  .map((n) => `${n[0].toUpperCase()}${n.slice(1)} probe active`)
                  .join(' · ')}.`
              : sim.restarts === 0 && !sim.ready
                ? `Pod is not receiving traffic yet. ${
                    startupGated
                      ? 'Startup probe has not succeeded, so liveness and readiness are gated.'
                      : cfg.readiness.enabled
                        ? 'Waiting for the readiness probe to succeed.'
                        : 'Readiness probe is disabled.'
                  }`
                : sim.restarts > 0
                  ? `Container has restarted ${sim.restarts} time${sim.restarts === 1 ? '' : 's'}. Process uptime is ${
                      sim.t - sim.processStart
                    }s. Probe failure counters reset on every restart.`
                  : 'No probes enabled: kubelet cannot observe the app, so the pod never becomes Ready.'}
          </div>

          <div className="lab-probe-diagram">
            <svg viewBox="0 0 640 170" role="img" aria-label={diagramLabel} preserveAspectRatio="xMidYMid meet">
              <defs>
                <marker id="lab-probe-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="currentColor" />
                </marker>
              </defs>

              <g className="lab-probe-svgbox">
                <rect x="6" y="8" width="214" height="152" />
                <text x="18" y="28" className="lab-probe-svg-title">
                  POD app-0
                </text>
                <text x="18" y="50" className="lab-probe-svg-line">
                  app: {app}
                </text>
                <text x="18" y="68" className="lab-probe-svg-line">
                  readiness: {podCondition}
                </text>
                <text x="18" y="86" className="lab-probe-svg-line">
                  traffic: {endpoints}
                </text>
                <text x="18" y="110" className="lab-probe-svg-line lab-probe-svg-dim">
                  process uptime {sim.t - sim.processStart}s
                </text>
                <text x="18" y="128" className="lab-probe-svg-line lab-probe-svg-dim">
                  restart count {sim.restarts}
                </text>
                <text x="18" y="146" className="lab-probe-svg-line lab-probe-svg-dim">
                  t={sim.t}s
                </text>
              </g>

              {PROBE_ORDER.map((name, i) => {
                const y = 8 + i * 54;
                const c = cfg[name];
                const rt = sim.probes[name];
                const state = probeStatusText(name, rt, cfg, sim);
                const failed = c.enabled && rt.fails > 0;
                const passed = c.enabled && name === 'startup' && sim.startupDone;
                const cls = !c.enabled
                  ? ' is-off'
                  : failed
                    ? ' is-fail'
                    : passed
                      ? ' is-ok'
                      : '';
                return (
                  <g key={name} className={`lab-probe-svgbox is-probe${cls}`}>
                    <rect x="270" y={y} width="186" height="44" />
                    <text x="280" y={y + 18} className="lab-probe-svg-title">
                      {name.toUpperCase()} {c.enabled ? 'ON' : 'OFF'}
                    </text>
                    <text x="280" y={y + 34} className="lab-probe-svg-line">
                      {state}
                    </text>
                  </g>
                );
              })}

              <line x1="220" y1="84" x2="266" y2="84" className="lab-probe-svg-link" markerEnd="url(#lab-probe-arrow)" />
              <line x1="456" y1="30" x2="500" y2="30" className="lab-probe-svg-link" markerEnd="url(#lab-probe-arrow)" />
              <line x1="456" y1="84" x2="500" y2="84" className="lab-probe-svg-link" markerEnd="url(#lab-probe-arrow)" />
              <line x1="456" y1="138" x2="500" y2="138" className="lab-probe-svg-link" markerEnd="url(#lab-probe-arrow)" />

              <g className={`lab-probe-svgbox is-out${sim.ready ? ' is-ok' : ' is-fail'}`}>
                <rect x="502" y="8" width="132" height="44" />
                <text x="512" y="26" className="lab-probe-svg-title">
                  SERVICE ENDPOINTS
                </text>
                <text x="512" y="42" className="lab-probe-svg-line">
                  {sim.ready ? 'traffic allowed' : 'traffic blocked'}
                </text>
              </g>
              <g className={`lab-probe-svgbox is-out${sim.restarts > 0 ? ' is-fail' : ''}`}>
                <rect x="502" y="62" width="132" height="44" />
                <text x="512" y="80" className="lab-probe-svg-title">
                  RESTART
                </text>
                <text x="512" y="96" className="lab-probe-svg-line">
                  restarts: {sim.restarts}
                </text>
              </g>
              <g className="lab-probe-svgbox is-out">
                <rect x="502" y="116" width="132" height="44" />
                <text x="512" y="134" className="lab-probe-svg-title">
                  STARTUP GATE
                </text>
                <text x="512" y="150" className="lab-probe-svg-line">
                  {cfg.startup.enabled ? (sim.startupDone ? 'passed' : 'holding L + R') : 'not enabled'}
                </text>
              </g>
            </svg>
          </div>
        </div>

        <div className="lab-controls lab-probe-config">
          <span className="anno anno-weak">probe configuration</span>
          {PROBE_ORDER.map((name) => {
            const c = cfg[name];
            return (
              <fieldset className={`lab-probe-card${c.enabled ? '' : ' is-off'}`} key={name}>
                <legend className="sr-only">{name} probe settings</legend>
                <label className="lab-probe-check">
                  <input
                    type="checkbox"
                    checked={c.enabled}
                    onChange={(e) => patchProbe(name, { enabled: e.target.checked })}
                  />
                  <span className="mono">{name} probe</span>
                </label>
                <div className="lab-probe-sliders">
                  <label className="lab-field">
                    <span>
                      initialDelay <strong>{c.initialDelay}s</strong>
                    </span>
                    <input
                      className="lab-slider"
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={c.initialDelay}
                      aria-label={`${name} initialDelay seconds`}
                      onChange={(e) => patchProbe(name, { initialDelay: Number(e.target.value) })}
                    />
                  </label>
                  <label className="lab-field">
                    <span>
                      period <strong>{c.period}s</strong>
                    </span>
                    <input
                      className="lab-slider"
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={c.period}
                      aria-label={`${name} period seconds`}
                      onChange={(e) => patchProbe(name, { period: Number(e.target.value) })}
                    />
                  </label>
                  <label className="lab-field">
                    <span>
                      failureThreshold <strong>{c.failureThreshold}</strong>
                    </span>
                    <input
                      className="lab-slider"
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={c.failureThreshold}
                      aria-label={`${name} failureThreshold`}
                      onChange={(e) => patchProbe(name, { failureThreshold: Number(e.target.value) })}
                    />
                  </label>
                </div>
              </fieldset>
            );
          })}
          <p className="lab-note">
            Startup probe can fail up to failureThreshold times (spaced by period) before restarting. Once it succeeds,
            liveness and readiness start checking after their own initialDelay. Readiness failures only remove the pod
            from endpoints; liveness failures restart the container.
          </p>
        </div>
      </div>

      <div className="lab-probe-timeline-wrap">
        <div className="lab-row lab-probe-timeline-head">
          <span className="anno anno-weak">probe timeline (last 18 ticks)</span>
          <span className="legend">
            <span className="legend-item">
              <i className="swatch-dot lab-probe-sw-ok" /> probe ok
            </span>
            <span className="legend-item">
              <i className="swatch-dot lab-probe-sw-fail" /> probe failed
            </span>
            <span className="legend-item">
              <i className="swatch-dot lab-probe-sw-none" /> no probe ran
            </span>
          </span>
        </div>
        {recentTimeline.length === 0 ? (
          <p className="lab-note">No ticks yet. Press Step +1s or Play to run the kubelet probes.</p>
        ) : (
          <div className="lab-probe-grid" role="list" aria-label="Probe results per tick">
            {recentTimeline.map((col) => (
              <div
                className="lab-probe-col"
                role="listitem"
                key={col.t}
                aria-label={`t=${col.t}: ${PROBE_ORDER.map((n) => {
                  if (!cfg[n].enabled) return `${n} disabled`;
                  const r = col.results[n];
                  return `${n} ${r ?? 'not run'}`;
                }).join(', ')}`}
              >
                <span className="lab-probe-col-t">{col.t}</span>
                {PROBE_ORDER.map((name) => {
                  const r = col.results[name];
                  return (
                    <span
                      key={name}
                      className={`lab-probe-cell ${
                        r === 'ok' ? 'is-ok' : r === 'fail' ? 'is-fail' : 'is-none'
                      }${!cfg[name].enabled ? ' is-off' : ''}`}
                      title={`${name}: ${cfg[name].enabled ? r ?? 'not run' : 'disabled'}`}
                    >
                      {name[0].toUpperCase()}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="lab-grid-2 lab-probe-bottom">
        <div>
          <div className="anno anno-weak lab-probe-logtitle">events</div>
          <ul className="lab-log lab-probe-log" aria-label="Probe event log">
            {[...sim.logs].reverse().map((line) => (
              <li
                key={line.id}
                className={
                  line.kind === 'bad'
                    ? 'status-bad'
                    : line.kind === 'ok'
                      ? 'status-ok'
                      : line.kind === 'warn'
                        ? 'status-warn'
                        : undefined
                }
              >
                {line.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="lab-readout lab-probe-explain">
          <strong>Readiness ≠ liveness.</strong> Readiness answers “should this pod receive traffic right now?” — a
          failed readiness probe removes the pod from Service endpoints without restarting anything, and it can flip
          back as soon as the app recovers. Liveness answers “is this container stuck?” — failed liveness checks
          restart the container, which also drops readiness and resets probe counters.{' '}
          <strong>Why startup probes exist.</strong> A slow app can fail liveness checks before it ever finishes
          booting, causing a restart loop. A startup probe gives it a longer failure budget (failureThreshold ×
          period) and suppresses liveness and readiness until the first success. Try “Slow startup” with liveness
          enabled and startup disabled, then enable the startup probe.
        </div>
      </div>
    </div>
  );
}
