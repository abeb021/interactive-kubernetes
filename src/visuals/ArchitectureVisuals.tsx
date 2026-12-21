import {
  Box,
  Chip,
  Defs,
  G,
  KvSvg,
  SectionLabel,
  Txt,
  VizFrame,
  Wire,
  stageIndex,
  type VisualProps,
} from './kit';

/* ── 1. request-flow ───────────────────────────────────────────── */

const RF_STAGES = [
  'OVERVIEW: CONTROL PLANE + WORKER NODES',
  'KUBECTL APPLY → API SERVER (AUTHN/ADMISSION)',
  'ETCD: PERSIST DESIRED OBJECT',
  'CONTROLLERS: WATCH → RECONCILE → PODS',
  'SCHEDULER: FILTER, SCORE, BIND POD → NODE',
  'KUBELET: RUN POD, REPORT STATUS',
];

const RF_TRACE: string[][] = [
  ['control plane:', 'api · etcd · controllers', 'scheduler', 'worker: kubelet + CRI'],
  ['POST /apis/apps/v1', 'authn → authz → admission', 'deployment web', 'bearer token'],
  ['key: /registry/deploy', 'resourceVersion 1042', 'raft commit 2/3', 'watch event fan-out'],
  ['deploy → ReplicaSet', 'rs → pods x3', 'pod.spec.nodeName empty', 'enqueue pod'],
  ['filter: resources fit', 'score: bin-pack', 'bind pod → node-a', 'write binding'],
  ['pull image · run CRI', 'probe ready', 'status.phase=Running', 'condition Available'],
];

export function RequestFlowVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, RF_STAGES.length);
  const p = 'rf';
  const overview = i === 0;
  const clientOn = overview || i === 1;
  const apiOn = overview || i === 1 || i === 2;
  const gateOn = i === 1;
  const etcdOn = overview || i === 2;
  const ctrlOn = overview || i === 3;
  const schedOn = overview || i === 4;
  const kubeOn = overview || i === 5;
  const runtimeOn = overview || i === 5;

  return (
    <VizFrame
      title="Request flow from kubectl apply to a running pod"
      stage={RF_STAGES[i]}
      index={i}
      count={RF_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>REQUEST PATH · APPLY TO RUNNING</SectionLabel>

        {/* client */}
        <Box x={16} y={60} w={104} h={78} accent={accent} on={clientOn}>
          <Txt x={28} y={78} tone="ink" size={10} bold>KUBECTL</Txt>
          <Txt x={28} y={94} tone={i === 1 ? 'accent' : 'weak'} accent={accent}>apply -f</Txt>
          <Txt x={28} y={108} tone="faint" size={8.5}>deployment.yaml</Txt>
          <Txt x={28} y={124} tone="faint" size={8.5}>→ HTTPS :6443</Txt>
        </Box>

        {/* api server */}
        <Box x={158} y={36} w={212} h={160} accent={accent} on={apiOn}>
          <Txt x={172} y={56} tone="ink" size={10.5} bold>API SERVER · :6443</Txt>
          <Txt x={356} y={56} tone="faint" size={8} anchor="end">STATELESS</Txt>
          {['AUTHN', 'AUTHZ · RBAC', 'ADMISSION', 'VALIDATION'].map((label, idx) => (
            <g key={label}>
              <rect
                x={170}
                y={68 + idx * 28}
                width={188}
                height={22}
                rx={0}
                className="kv-box"
                fill={
                  gateOn
                    ? `color-mix(in srgb, ${accent} 14%, transparent)`
                    : 'transparent'
                }
                stroke={gateOn ? accent : 'var(--hair)'}
              />
              <Txt
                x={180}
                y={83 + idx * 28}
                size={8.5}
                tone={gateOn ? 'accent' : 'weak'}
                accent={accent}
              >
                {`${idx + 1}  ${label}`}
              </Txt>
            </g>
          ))}
        </Box>

        {/* etcd */}
        <Box x={432} y={62} w={108} h={74} accent={accent} on={etcdOn}>
          <Txt x={444} y={82} tone="ink" size={10.5} bold>ETCD</Txt>
          <Txt x={444} y={98} tone="faint" size={8.5}>/registry</Txt>
          <Txt x={444} y={112} tone="faint" size={8.5}>raft · mvcc</Txt>
          <Txt x={444} y={126} tone={etcdOn ? 'accent' : 'faint'} accent={accent} size={8.5}>
            desired state
          </Txt>
        </Box>

        {/* trace panel */}
        <Box x={424} y={148} w={192} h={78} accent={accent} on={gateOn || i === 5}>
          <Txt x={436} y={163} tone="faint" size={8} bold>TRACE · STAGE {String(i + 1).padStart(2, '0')}</Txt>
          {RF_TRACE[i].map((line, idx) => (
            <Txt
              key={line}
              x={436}
              y={179 + idx * 14}
              size={8.5}
              tone={idx === 0 ? 'accent' : 'weak'}
              accent={accent}
            >
              {line}
            </Txt>
          ))}
        </Box>

        {/* bottom row */}
        <Box x={16} y={250} w={132} h={86} accent={accent} on={ctrlOn}>
          <Txt x={28} y={268} tone="ink" size={10} bold>CONTROLLERS</Txt>
          <Txt x={28} y={284} tone="faint" size={8.5}>deploy / rs / job</Txt>
          <Txt x={28} y={298} tone={ctrlOn ? 'accent' : 'weak'} accent={accent} size={8.5}>
            watch → queue
          </Txt>
          <Txt x={28} y={314} tone="weak" size={8.5}>create pods</Txt>
        </Box>
        <Box x={166} y={250} w={132} h={86} accent={accent} on={schedOn}>
          <Txt x={178} y={268} tone="ink" size={10} bold>SCHEDULER</Txt>
          <Txt x={178} y={284} tone="faint" size={8.5}>filter → score</Txt>
          <Txt x={178} y={300} tone={schedOn ? 'accent' : 'weak'} accent={accent} size={8.5}>
            bind pod → node
          </Txt>
          <Txt x={178} y={316} tone="faint" size={8.5}>unscheduled only</Txt>
        </Box>
        <Box x={316} y={250} w={146} h={86} accent={accent} on={kubeOn}>
          <Txt x={328} y={268} tone="ink" size={10} bold>KUBELET</Txt>
          <Txt x={328} y={284} tone="faint" size={8.5}>sync pod spec</Txt>
          <Txt x={328} y={299} tone={kubeOn ? 'accent' : 'weak'} accent={accent} size={8.5}>
            pull · run · probe
          </Txt>
          <Txt x={328} y={316} tone={i === 5 ? 'accent' : 'weak'} accent={accent} size={8.5}>post status → API</Txt>
        </Box>
        <Box x={478} y={250} w={146} h={86} accent={accent} on={runtimeOn}>
          <Txt x={490} y={268} tone="ink" size={10} bold>CONTAINER RUNTIME</Txt>
          <Txt x={490} y={284} tone="faint" size={8.5}>containerd · CRI</Txt>
          <Txt x={490} y={300} tone={runtimeOn ? 'accent' : 'weak'} accent={accent} size={8.5}>
            sandbox + app
          </Txt>
          <Txt x={490} y={316} tone="faint" size={8.5}>pods running</Txt>
        </Box>

        {/* wires */}
        <Wire d="M 120 99 H 158" prefix={p} accent={accent} on={i === 1} />
        <Wire d="M 370 96 H 432" prefix={p} accent={accent} on={i === 2} both />
        <Txt x={401} y={88} size={7.5} tone={i === 2 ? 'accent' : 'faint'} accent={accent} anchor="middle">
          WRITE / WATCH
        </Txt>
        <Wire d="M 214 196 V 220 H 82 V 250" prefix={p} accent={accent} on={i === 3} both />
        <Wire d="M 264 196 V 250" prefix={p} accent={accent} on={i === 4} both />
        <Wire d="M 389 196 V 250" prefix={p} accent={accent} on={i === 5} both />
        <Txt x={401} y={216} size={7.5} tone={i === 5 ? 'accent' : 'faint'} accent={accent}>
          STATUS
        </Txt>
        <Wire d="M 462 293 H 478" prefix={p} accent={accent} on={i === 5} />
      </KvSvg>
    </VizFrame>
  );
}

/* ── 2. reconcile ──────────────────────────────────────────────── */

const RC_STAGES = [
  'DRIFT: DESIRED 3 ≠ OBSERVED 2',
  'WATCH / INFORMER → WORK QUEUE',
  'CONTROLLER DIFFS SPEC VS STATUS',
  'RECONCILE: PATCH → GENERATION MATCHES',
  'DRIFT AGAIN: POD DELETED → REQUEUE',
];

export function ReconcileVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, RC_STAGES.length);
  const p = 'rc';
  const converged = i === 3;
  const replicas = converged ? '3' : '2';
  const observedGen = i >= 3 ? '4' : '3';
  const loopSteps = ['1 OBSERVE', '2 DIFF', '3 ACT', '4 REQUEUE'];
  const activeLoop = [1, 0, 1, 2, 3][i];
  const notes = [
    'SPEC.GENERATION 4  ≠  STATUS.OBSERVEDGENERATION 3  →  DRIFT',
    'INFORMER WATCH EVENT → ENQUEUE KEY (RATE-LIMITED)',
    'DIFF: DESIRED replicas=3 · OBSERVED replicas=2 → NEED +1 POD',
    'GENERATION 4 == OBSERVEDGENERATION 4 → IN SYNC · 3/3 READY',
    'POD DELETED: DESIRED 3 · OBSERVED 2 → REQUEUE + RECONCILE',
  ];

  return (
    <VizFrame
      title="Controller reconciliation loop between desired and observed state"
      stage={RC_STAGES[i]}
      index={i}
      count={RC_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>CONTROL LOOP · DESIRED VS OBSERVED</SectionLabel>

        {/* desired */}
        <Box x={32} y={50} w={184} h={136} accent={accent} on={i === 0 || i === 2 || i === 4}>
          <Txt x={46} y={70} tone="ink" size={10.5} bold>DESIRED · SPEC</Txt>
          <Txt x={46} y={85} tone="faint" size={8.5}>Deployment web</Txt>
          <Txt x={46} y={110} tone={converged ? 'ink' : 'accent'} accent={accent} size={9.5}>replicas: 3</Txt>
          <Txt x={46} y={130} tone="weak" size={9.5}>image: web:v2</Txt>
          <Txt x={46} y={150} tone="weak" size={9.5}>generation: 4</Txt>
          <Txt x={46} y={170} tone="faint" size={9}>selector: app=web</Txt>
        </Box>

        {/* observed */}
        <Box x={424} y={50} w={184} h={136} accent={accent} on={i === 0 || i === 2 || i === 4}>
          <Txt x={438} y={70} tone="ink" size={10.5} bold>OBSERVED · STATUS</Txt>
          <Txt x={438} y={85} tone="faint" size={8.5}>from kubelet + controllers</Txt>
          <Txt x={438} y={110} tone={converged ? 'ink' : 'accent'} accent={accent} size={9.5}>
            replicas: {replicas}
          </Txt>
          <Txt x={438} y={130} tone={i >= 3 ? 'ink' : 'accent'} accent={accent} size={9.5}>
            observedGeneration: {observedGen}
          </Txt>
          <Txt x={438} y={150} tone="weak" size={9.5}>
            conditions: {converged ? 'Available' : 'Progressing'}
          </Txt>
          <Txt x={438} y={170} tone="faint" size={9}>
            readyReplicas: {replicas}
          </Txt>
        </Box>

        {/* controller */}
        <Box x={252} y={70} w={140} h={96} accent={accent} on={i >= 1 && i <= 3}>
          <Txt x={322} y={90} tone="ink" size={10} bold anchor="middle">CONTROLLER</Txt>
          <Txt x={322} y={104} tone="faint" size={8.5} anchor="middle">reconcile loop</Txt>
          <Txt x={266} y={126} tone={i === 1 ? 'accent' : 'weak'} accent={accent} size={8.5}>1 OBSERVE</Txt>
          <Txt x={266} y={140} tone={i === 2 ? 'accent' : 'weak'} accent={accent} size={8.5}>2 DIFF</Txt>
          <Txt x={266} y={154} tone={i === 3 ? 'accent' : 'weak'} accent={accent} size={8.5}>3 ACT</Txt>
        </Box>

        {/* wires */}
        <Wire d="M 216 98 H 252" prefix={p} accent={accent} on={i === 0 || i === 2} />
        <Txt x={234} y={91} size={7.5} anchor="middle" tone={i === 0 || i === 2 ? 'accent' : 'faint'} accent={accent}>
          READ
        </Txt>
        <Wire d="M 392 98 H 424" prefix={p} accent={accent} on={i === 3} />
        <Txt x={408} y={91} size={7.5} anchor="middle" tone={i === 3 ? 'accent' : 'faint'} accent={accent}>
          ACT
        </Txt>
        <Wire d="M 424 144 H 392" prefix={p} accent={accent} on={i >= 1 && i <= 3} />
        <Txt x={408} y={158} size={7.5} anchor="middle" tone={i >= 1 && i <= 3 ? 'accent' : 'faint'} accent={accent}>
          WATCH
        </Txt>

        {/* queue */}
        <Box x={32} y={226} w={184} h={100} accent={accent} on={i === 1 || i === 4}>
          <Txt x={46} y={244} tone="ink" size={10} bold>WORK QUEUE</Txt>
          <Txt x={46} y={262} tone={i === 1 || i === 4 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            key: default/web
          </Txt>
          <Txt x={46} y={278} tone="faint" size={8.5}>default/web-rs</Txt>
          <Txt x={46} y={294} tone="faint" size={8.5}>retry: 0 · deduped</Txt>
          <Txt x={46} y={312} tone="faint" size={8}>workqueue · rate limited</Txt>
        </Box>

        {/* loop steps */}
        {loopSteps.map((label, idx) => (
          <g key={label}>
            <Box
              x={240 + idx * 92}
              y={244}
              w={84}
              h={48}
              accent={accent}
              on={activeLoop === idx}
            >
              <Txt
                x={282 + idx * 92}
                y={264}
                size={8.5}
                anchor="middle"
                tone={activeLoop === idx ? 'accent' : 'weak'}
                accent={accent}
              >
                {label}
              </Txt>
              <Txt x={282 + idx * 92} y={280} size={7.5} anchor="middle" tone="faint">
                {['list/watch', 'spec ≠ status', 'create/patch', 'requeue'][idx]}
              </Txt>
            </Box>
            {idx < 3 ? (
              <Wire
                d={`M ${324 + idx * 92} 268 H ${332 + idx * 92}`}
                prefix={p}
                accent={accent}
                on={activeLoop === idx || activeLoop === idx + 1}
              />
            ) : null}
          </g>
        ))}

        {/* bottom convergence strip */}
        <Box x={32} y={344} w={576} h={38} accent={accent} on={i === 3 || i === 4}>
          <Txt
            x={320}
            y={367}
            size={9}
            anchor="middle"
            tone={i === 3 ? 'accent' : i === 4 ? 'accent' : 'weak'}
            accent={accent}
          >
            {notes[i]}
          </Txt>
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 3. pod-anatomy ────────────────────────────────────────────── */

const PA_STAGES = [
  'POD BOUNDARY: SHARED NETNS + VOLUMES',
  'SCHEDULER BINDS POD → NODE',
  'KUBELET PULLS IMAGE, RUNS INIT',
  'APP CONTAINER STARTS (SHARED NETNS)',
  'PROBES PASS → READY · SIDECAR',
];

export function PodAnatomyVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, PA_STAGES.length);
  const p = 'pa';
  const pauseOn = i === 0 || i === 3 || i === 4;
  const initOn = i === 2;
  const appOn = i === 3 || i === 4;
  const sideOn = i === 4;
  const volOn = i === 3 || i === 4;
  const stepActive = (n: number) => {
    if (i === 2) return n === 2 || n === 3;
    if (i === 3) return n === 4;
    if (i === 4) return n === 5;
    return false;
  };
  const kubeSteps = [
    ['1', 'ADMIT POD'],
    ['2', 'PULL IMAGE'],
    ['3', 'INIT CONTAINERS'],
    ['4', 'START CONTAINERS'],
    ['5', 'PROBE READY'],
  ];
  const phase = i <= 1 ? 'Pending' : i === 2 ? 'Init' : i === 3 ? 'Running' : 'Running · Ready';

  return (
    <VizFrame
      title="Pod anatomy on a node with pause container, app, sidecar, volumes and kubelet steps"
      stage={PA_STAGES[i]}
      index={i}
      count={PA_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>POD ANATOMY · ONE SANDBOX, SHARED NETWORK</SectionLabel>

        {/* node */}
        <Box x={20} y={40} w={600} h={312} accent={accent} on={i === 1} dashed={false} strong>
          <Txt x={34} y={60} tone="ink" size={9.5}>NODE worker-1 · kubelet + containerd</Txt>
          {i === 1 ? (
            <Txt x={606} y={60} tone="accent" accent={accent} size={8.5} anchor="end" bold>
              BOUND BY SCHEDULER
            </Txt>
          ) : (
            <Txt x={606} y={60} tone="faint" size={8.5} anchor="end">10.0.1.10</Txt>
          )}

          {/* pod */}
          <Box x={40} y={78} w={404} h={250} accent={accent} on={i === 0}>
            <Txt x={54} y={98} tone="ink" size={10.5} bold>POD web-7f9c · 10.1.0.7</Txt>
            <Txt x={54} y={113} tone="faint" size={8.5}>sandbox (pause) owns namespaces + IP</Txt>

            {/* pause */}
            <Box x={54} y={136} w={86} h={112} accent={accent} on={pauseOn}>
              <Txt x={64} y={155} tone="ink" size={9.5} bold>PAUSE</Txt>
              <Txt x={64} y={171} tone="faint" size={8.5}>netns</Txt>
              <Txt x={64} y={186} tone="faint" size={8.5}>ip 10.1.0.7</Txt>
              <Txt x={64} y={201} tone="faint" size={8.5}>holds :80</Txt>
              <Txt x={64} y={224} tone={pauseOn ? 'accent' : 'faint'} accent={accent} size={8}>
                PID 1 of pod
              </Txt>
              <Txt x={64} y={238} tone="faint" size={8}>tiny image</Txt>
            </Box>

            {/* init */}
            <Box x={156} y={132} w={128} h={48} accent={accent} on={initOn} dashed={i < 2}>
              <Txt x={166} y={150} tone="ink" size={9}>INIT migrate</Txt>
              <Txt
                x={166}
                y={166}
                tone={initOn ? 'accent' : 'faint'}
                accent={accent}
                size={8}
              >
                {i < 2 ? 'not started' : i === 2 ? 'running → done' : 'completed (exit 0)'}
              </Txt>
            </Box>

            {/* app */}
            <Box x={156} y={190} w={128} h={58} accent={accent} on={appOn}>
              <Txt x={166} y={208} tone="ink" size={9.5} bold>APP web</Txt>
              <Txt x={166} y={223} tone="faint" size={8.5}>:8080 · /data</Txt>
              <Txt
                x={166}
                y={238}
                tone={appOn ? 'accent' : 'faint'}
                accent={accent}
                size={8}
              >
                {i < 3 ? 'waiting' : i === 3 ? 'running' : 'ready 1/1'}
              </Txt>
            </Box>

            {/* sidecar */}
            <Box x={300} y={190} w={128} h={58} accent={accent} on={sideOn} dashed={!sideOn}>
              <Txt x={310} y={208} tone={sideOn ? 'ink' : 'faint'} size={9.5} bold>SIDECAR proxy</Txt>
              <Txt x={310} y={223} tone="faint" size={8.5}>:15001 · /data</Txt>
              <Txt x={310} y={238} tone={sideOn ? 'accent' : 'faint'} accent={accent} size={8}>
                {sideOn ? 'ready · shares netns' : 'optional pattern'}
              </Txt>
            </Box>

            {/* netns chip */}
            <Box x={300} y={132} w={128} h={48} accent={accent} on={pauseOn}>
              <Txt x={310} y={150} tone="ink" size={9}>SHARED NETNS</Txt>
              <Txt x={310} y={166} tone={pauseOn ? 'accent' : 'faint'} accent={accent} size={8}>
                localhost · pod IP
              </Txt>
            </Box>

            {/* volume */}
            <Box x={156} y={260} w={272} h={50} accent={accent} on={volOn}>
              <Txt x={168} y={278} tone="ink" size={9.5} bold>VOLUME /data · emptyDir</Txt>
              <Txt x={168} y={294} tone="faint" size={8.5}>
                mounted in app + sidecar · survives restarts
              </Txt>
            </Box>

            {/* in-pod links */}
            <Wire d="M 140 220 H 156" prefix={p} accent={accent} on={pauseOn} />
            <Wire d="M 364 180 V 190" prefix={p} accent={accent} on={pauseOn} />
            <Wire d="M 180 260 V 248" prefix={p} accent={accent} on={volOn} />
            <Wire d="M 364 260 V 248" prefix={p} accent={accent} on={volOn} />
            <Txt x={148} y={214} size={7} tone="faint" anchor="middle">NETNS</Txt>
          </Box>

          {/* kubelet panel */}
          <Box x={458} y={78} w={148} h={172} accent={accent} on={i >= 2}>
            <Txt x={470} y={96} tone="ink" size={9.5} bold>KUBELET SYNC</Txt>
            {kubeSteps.map(([n, label], idx) => (
              <Txt
                key={label}
                x={470}
                y={118 + idx * 20}
                size={8.5}
                tone={stepActive(idx + 1) ? 'accent' : 'weak'}
                accent={accent}
              >
                {`${n}  ${label}`}
              </Txt>
            ))}
            <Txt x={470} y={232} tone="faint" size={8}>PHASE: {phase}</Txt>
          </Box>

          <Box x={458} y={260} w={148} h={68} accent={accent} on={i >= 2}>
            <Txt x={470} y={278} tone="ink" size={9.5} bold>RUNTIME</Txt>
            <Txt x={470} y={294} tone="faint" size={8.5}>containerd · CRI</Txt>
            <Txt x={470} y={309} tone={i >= 3 ? 'accent' : 'faint'} accent={accent} size={8.5}>
              sandbox + containers
            </Txt>
            <Txt x={470} y={321} tone="faint" size={8}>cgroups · mounts</Txt>
          </Box>

          <Wire
            d="M 444 160 H 452 V 200 H 458"
            prefix={p}
            accent={accent}
            on={i >= 2}
            dashed
          />
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 4. workflow ───────────────────────────────────────────────── */

const WF_STAGES = [
  'MANIFEST IN GIT (SOURCE OF TRUTH)',
  'DRY-RUN: SCHEMA + SERVER VALIDATION',
  'APPLY → API SERVER → ETCD',
  'WATCH STATUS: KUBECTL GET -W',
  'GIT REVERT → RE-APPLY (ROLLBACK)',
];

export function WorkflowVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, WF_STAGES.length);
  const p = 'wf';

  return (
    <VizFrame
      title="Declarative manifest workflow from git through validation, apply, watch and rollback"
      stage={WF_STAGES[i]}
      index={i}
      count={WF_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>MANIFEST WORKFLOW · DECLARATIVE DELIVERY</SectionLabel>
        <Txt x={306} y={34} size={7.5} tone="faint" anchor="end">LOCAL + GIT</Txt>
        <Txt x={322} y={34} size={7.5} tone="faint">CLUSTER</Txt>
        <line x1={312} y1={44} x2={312} y2={226} stroke="var(--hair-strong)" strokeDasharray="3 4" />

        {/* manifest */}
        <Box x={20} y={54} w={132} h={158} accent={accent} on={i === 0 || i === 4}>
          <Txt x={32} y={72} tone="ink" size={10} bold>web.yaml</Txt>
          <Txt x={32} y={90} tone="faint" size={8}>apiVersion: apps/v1</Txt>
          <Txt x={32} y={105} tone="weak" size={8}>kind: Deployment</Txt>
          <Txt x={32} y={120} tone="weak" size={8}>metadata:</Txt>
          <Txt x={32} y={134} tone="weak" size={8}>  name: web</Txt>
          <Txt x={32} y={149} tone="weak" size={8}>spec:</Txt>
          <Txt x={32} y={164} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8}>
            {'  replicas: 3'}
          </Txt>
          <Txt x={32} y={178} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8}>
            {'  image: web:v1'}
          </Txt>
          <Txt x={32} y={196} tone="faint" size={7.5}>reviewed · versioned</Txt>
        </Box>

        {/* validate */}
        <Box x={168} y={74} w={120} h={98} accent={accent} on={i === 1}>
          <Txt x={180} y={92} tone="ink" size={10} bold>DRY-RUN</Txt>
          <Txt x={180} y={110} tone="faint" size={8.5}>schema: ok</Txt>
          <Txt x={180} y={125} tone="faint" size={8.5}>kubectl diff</Txt>
          <Txt x={180} y={140} tone={i === 1 ? 'accent' : 'weak'} accent={accent} size={8}>
            --dry-run=server
          </Txt>
          <Txt x={180} y={156} tone="faint" size={8}>policy: pass</Txt>
        </Box>

        {/* api server */}
        <Box x={336} y={62} w={128} h={138} accent={accent} on={i === 2}>
          <Txt x={348} y={80} tone="ink" size={10} bold>API SERVER</Txt>
          <Txt x={348} y={96} tone="faint" size={8.5}>authn + authz</Txt>
          <Txt x={348} y={110} tone="faint" size={8.5}>admission</Txt>
          <Txt x={348} y={124} tone="faint" size={8.5}>validate</Txt>
          <Box x={348} y={140} w={104} h={46} accent={accent} on={i === 2}>
            <Txt x={358} y={158} tone="ink" size={9} bold>ETCD</Txt>
            <Txt x={358} y={174} tone={i === 2 ? 'accent' : 'faint'} accent={accent} size={8}>
              persist object
            </Txt>
          </Box>
        </Box>

        {/* status */}
        <Box x={486} y={74} w={134} h={120} accent={accent} on={i === 3}>
          <Txt x={498} y={92} tone="ink" size={10} bold>WATCH / STATUS</Txt>
          <Txt x={498} y={110} tone={i === 3 ? 'accent' : 'weak'} accent={accent} size={8}>kubectl get -w</Txt>
          <Txt x={498} y={126} tone="faint" size={8}>deploy 3/3</Txt>
          <Txt x={498} y={141} tone="faint" size={8}>rs 2 revisions</Txt>
          <Txt x={498} y={156} tone="faint" size={8}>pods Running</Txt>
          <Txt x={498} y={178} tone="faint" size={7.5}>observed status catches up</Txt>
        </Box>

        {/* wires top */}
        <Wire d="M 152 112 H 168" prefix={p} accent={accent} on={i === 1} />
        <Wire d="M 288 120 H 336" prefix={p} accent={accent} on={i === 1 || i === 2} />
        <Txt x={312} y={112} size={7} anchor="middle" tone={i === 2 ? 'accent' : 'faint'} accent={accent}>
          APPLY
        </Txt>
        <Wire d="M 464 120 H 486" prefix={p} accent={accent} on={i === 3} />
        <Txt x={475} y={112} size={6.5} anchor="middle" tone={i === 3 ? 'accent' : 'faint'} accent={accent}>
          WATCH
        </Txt>

        {/* git history */}
        <Box x={20} y={250} w={600} h={112} accent={accent} on={i === 4}>
          <Txt x={34} y={268} tone="ink" size={9.5} bold>GIT HISTORY · REVERT = ROLLBACK</Txt>
          <line x1={48} y1={304} x2={596} y2={304} stroke="var(--hair-strong)" />
          {[
            { x: 96, top: 'c1 · web:v1', bottom: 'init', on: i === 4 },
            { x: 236, top: 'c2 · replicas 3', bottom: 'scale', on: i === 4 },
            { x: 386, top: 'c3 · bad config', bottom: 'broken', on: false },
            { x: 536, top: 'c4 · revert c3', bottom: 'restore', on: i === 4 },
          ].map((c) => (
            <g key={c.top}>
              <rect
                x={c.x - 4}
                y={300}
                width={8}
                height={8}
                fill={c.on ? accent : 'var(--ink)'}
                stroke={c.on ? accent : 'var(--hair-strong)'}
              />
              <Txt x={c.x} y={288} size={8.5} anchor="middle" tone={c.on ? 'accent' : c.top.includes('bad') ? 'faint' : 'weak'} accent={accent}>
                {c.top}
              </Txt>
              <Txt x={c.x} y={326} size={7.5} anchor="middle" tone="faint">
                {c.bottom}
              </Txt>
            </g>
          ))}
          <Txt x={320} y={348} size={8} anchor="middle" tone={i === 4 ? 'accent' : 'faint'} accent={accent}>
            {i === 4 ? 'REVERT COMMIT → NEW HEAD → RE-APPLY VIA PIPELINE' : 'COMMIT HISTORY · ROLL FORWARD OR REVERT'}
          </Txt>
          <Wire d="M 536 304 C 500 332, 140 332, 96 304" prefix={p} accent={accent} on={i === 4} dashed />
        </Box>

        {/* re-apply loop on stage 4 */}
        <Wire d="M 520 250 V 232 H 86 V 212" prefix={p} accent={accent} on={i === 4} />
        <Txt x={303} y={226} size={7.5} anchor="middle" tone={i === 4 ? 'accent' : 'faint'} accent={accent}>
          RE-APPLY
        </Txt>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 5. observability ──────────────────────────────────────────── */

const OB_STAGES = [
  'SIGNALS EMITTED BY WORKLOADS + NODES',
  'COLLECTORS SHIP TO STORES',
  'DASHBOARDS + ALERTS FROM STORES',
  'DEBUG A FAILING POD: DESCRIBE, LOGS, EVENTS',
  'FIX ROOT CAUSE → VERIFY SIGNALS HEALTHY',
];

const OB_STATUS = [
  'SIGNALS → STORAGE → QUERY → ACTION',
  'DAEMONSET AGENTS COLLECT ON EVERY NODE',
  'ALERT: web error rate 8% > 5% SLO',
  'CRASHLOOPBACKOFF · EXIT 137 · OOMKILLED',
  'FIXED: memory limit 256Mi → 512Mi · READY',
];

export function ObservabilityVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, OB_STAGES.length);
  const p = 'ob';
  const stores = [
    ['EVENTS', 'apiserver → etcd (1h TTL)'],
    ['LOGS', 'node agent → Loki / ES'],
    ['METRICS', 'cAdvisor + kube-state → Prometheus'],
    ['TRACES', 'OTel spans → Tempo / Jaeger'],
  ];
  const debugSteps = [
    ['DESCRIBE', 'last state · events'],
    ['LOGS --PREVIOUS', 'crashed container'],
    ['GET EVENTS', 'sort-by timestamp'],
    ['FIX + WATCH', 'patch · rollout status'],
  ];

  return (
    <VizFrame
      title="Observability signal pipelines and the debugging flow for a failing pod"
      stage={OB_STAGES[i]}
      index={i}
      count={OB_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>OBSERVABILITY · SIGNALS → STORES → ACTION</SectionLabel>

        {/* sources */}
        <Box x={20} y={40} w={140} h={156} accent={accent} on={i === 0}>
          <Txt x={32} y={58} tone="ink" size={10} bold>WORKLOADS</Txt>
          <Txt x={32} y={72} tone="faint" size={8}>pods · nodes · events</Txt>
          {[
            ['STDOUT/STDERR', 100],
            ['CONTAINER METRICS', 122],
            ['K8S EVENTS', 144],
            ['REQUEST TRACES', 166],
          ].map(([label, y]) => (
            <Txt key={label as string} x={32} y={y as number} size={8.5} tone="weak">
              {label}
            </Txt>
          ))}
          <Txt
            x={32}
            y={188}
            size={8}
            tone={i === 3 || i === 4 ? 'accent' : 'faint'}
            accent={accent}
          >
            {i === 3 ? 'web: CrashLoopBackOff' : i === 4 ? 'web: Running 1/1' : 'web: Running'}
          </Txt>
        </Box>

        {/* collectors */}
        <Box x={178} y={40} w={136} h={156} accent={accent} on={i === 1}>
          <Txt x={190} y={58} tone="ink" size={10} bold>COLLECTORS</Txt>
          <Txt x={190} y={78} tone="faint" size={8.5}>node agent (DS)</Txt>
          <Txt x={190} y={96} tone="faint" size={8.5}>kubelet / cAdvisor</Txt>
          <Txt x={190} y={114} tone="faint" size={8.5}>kube-state-metrics</Txt>
          <Txt x={190} y={132} tone="faint" size={8.5}>OTel SDK + collector</Txt>
          <Txt x={190} y={156} tone="faint" size={8}>buffered + retry</Txt>
          <Txt x={190} y={178} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8}>
            local buffer + retry
          </Txt>
        </Box>

        {/* stores */}
        {stores.map(([title, desc], idx) => (
          <Box
            key={title}
            x={370}
            y={40 + idx * 48}
            w={250}
            h={41}
            accent={accent}
            on={i === 1}
          >
            <Txt x={382} y={56 + idx * 48} tone="ink" size={9.5} bold>{title}</Txt>
            <Txt x={382} y={70 + idx * 48} tone="faint" size={8}>{desc}</Txt>
          </Box>
        ))}

        {/* dashboard */}
        <Box x={370} y={242} w={250} h={54} accent={accent} on={i === 2}>
          <Txt x={382} y={260} tone="ink" size={9.5} bold>DASHBOARDS + ALERTS</Txt>
          <Txt x={382} y={275} tone="faint" size={8}>Grafana · Alertmanager · SLO burn</Txt>
          <Txt x={382} y={288} tone={i === 2 ? 'accent' : 'faint'} accent={accent} size={8}>
            {i === 2 ? 'alert firing → page on-call' : 'queries stores · alert rules'}
          </Txt>
        </Box>

        {/* status */}
        <Box x={20} y={242} w={332} h={54} accent={accent} on={i >= 2}>
          <Txt x={32} y={260} tone="faint" size={8} bold>SIGNAL STATUS</Txt>
          <Txt x={32} y={276} tone={i >= 2 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            {OB_STATUS[i]}
          </Txt>
          <Txt x={32} y={289} tone="faint" size={7.5}>
            {i === 3 ? 'describe → logs --previous → get events' : i === 4 ? 'kubectl rollout status deployment/web' : 'signal → store → query'}
          </Txt>
        </Box>

        {/* wires */}
        <Wire d="M 160 86 H 178" prefix={p} accent={accent} on={i === 0 || i === 1} />
        <Wire d="M 160 120 H 178" prefix={p} accent={accent} on={i === 0 || i === 1} />
        <Wire d="M 160 154 H 178" prefix={p} accent={accent} on={i === 0 || i === 1} />
        <Wire d="M 314 120 H 330" prefix={p} accent={accent} on={i === 0 || i === 1} />
        <line x1={330} y1={60} x2={330} y2={222} stroke={i === 1 ? accent : 'var(--hair-strong)'} strokeWidth={i === 1 ? 1.6 : 1} />
        {[60, 108, 156, 204].map((y) => (
          <Wire key={y} d={`M 330 ${y} H 370`} prefix={p} accent={accent} on={i === 1} />
        ))}
        <Wire d="M 495 234 V 242" prefix={p} accent={accent} on={i === 2} />

        {/* debug flow */}
        <Box x={20} y={308} w={600} h={64} accent={accent} on={i >= 3}>
          <Txt x={32} y={324} tone="faint" size={8} bold>DEBUG FLOW</Txt>
          {debugSteps.map(([title, sub], idx) => {
            const on = i === 3 ? idx < 3 : i === 4 ? idx === 3 : false;
            return (
              <g key={title}>
                <Box
                  x={32 + idx * 144}
                  y={330}
                  w={132}
                  h={32}
                  accent={accent}
                  on={on}
                >
                  <Txt
                    x={42 + idx * 144}
                    y={344}
                    size={8.5}
                    bold
                    tone={on ? 'accent' : 'weak'}
                    accent={accent}
                  >
                    {`0${idx + 1} ${title}`}
                  </Txt>
                  <Txt x={42 + idx * 144} y={356} size={7.5} tone="faint">
                    {sub}
                  </Txt>
                </Box>
                {idx < 3 ? (
                  <Wire
                    d={`M ${164 + idx * 144} 346 H ${176 + idx * 144}`}
                    prefix={p}
                    accent={accent}
                    on={i === 3 || (i === 4 && idx < 3)}
                  />
                ) : null}
              </g>
            );
          })}
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 6. gitops ─────────────────────────────────────────────────── */

const GO_STAGES = [
  'GIT REPO IS THE SOURCE OF TRUTH',
  'CI VALIDATES + RENDERS ARTIFACTS',
  'GITOPS CONTROLLER: DIFF → SYNC',
  'DRIFT DETECTED → SELF-HEAL REVERT',
  'PROGRESSIVE DELIVERY: CANARY → METRICS → ROLLBACK',
];

const GO_PANEL: { title: string; lines: string[] }[] = [
  { title: 'SOURCE OF TRUTH', lines: ['all changes via git', 'reviewed + versioned', 'cluster is replaceable', 'no manual kubectl in prod'] },
  { title: 'CI GATES', lines: ['render manifests', 'validate schema + tests', 'scan + policy checks', 'build / sign image'] },
  { title: 'SYNC LOOP', lines: ['diff live vs git HEAD', 'apply via API server', 'prune removed objects', 'status: Synced'] },
  { title: 'DRIFT DETECTED', lines: ['manual edit: web:v9', 'live ≠ git HEAD', 'controller reverts pod', 'alert + audit trail'] },
  { title: 'PROGRESSIVE DELIVERY', lines: ['canary 10% traffic', 'analyse metrics 5m', 'SLO breach → rollback', 'revert commit → v1 100%'] },
];

export function GitOpsVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, GO_STAGES.length);
  const p = 'go';
  const showCanary = i === 4;
  const stateText =
    i <= 1
      ? 'STATE: WATCHING REPO'
      : i === 2
        ? 'STATE: SYNCED · DIFF 0'
        : i === 3
          ? 'STATE: OUTOFSYNC → SELF-HEAL'
          : 'STATE: ROLLOUT v2 → ROLLBACK';

  return (
    <VizFrame
      title="GitOps flow from git commit and CI to controller sync, drift healing and progressive delivery"
      stage={GO_STAGES[i]}
      index={i}
      count={GO_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>GITOPS · GIT → CI → CONTROLLER → CLUSTER</SectionLabel>

        {/* git repo */}
        <Box x={16} y={42} w={158} h={144} accent={accent} on={i === 0}>
          <Txt x={28} y={60} tone="ink" size={10} bold>GIT REPO</Txt>
          <Txt x={28} y={76} tone={i === 0 ? 'accent' : 'faint'} accent={accent} size={8}>origin/main @ a1b2c3d</Txt>
          <Txt x={28} y={98} tone="weak" size={8.5}>deploy/web.yaml</Txt>
          <Txt x={28} y={113} tone="weak" size={8.5}>deploy/api.yaml</Txt>
          <Txt x={28} y={128} tone="weak" size={8.5}>kustomization.yaml</Txt>
          <Txt x={28} y={146} tone="faint" size={8}>commits: c1 c2 c3</Txt>
          <Txt x={28} y={160} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8}>
            HEAD: web:v1
          </Txt>
          <Txt x={28} y={176} tone="faint" size={7.5}>signed + reviewed</Txt>
        </Box>

        {/* ci */}
        <Box x={190} y={42} w={136} h={104} accent={accent} on={i === 1}>
          <Txt x={202} y={60} tone="ink" size={10} bold>CI PIPELINE</Txt>
          <Txt x={202} y={82} tone="faint" size={8.5}>1 render kustomize</Txt>
          <Txt x={202} y={97} tone="faint" size={8.5}>2 schema + tests</Txt>
          <Txt x={202} y={112} tone="faint" size={8.5}>3 scan / policy</Txt>
          <Txt x={202} y={127} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8.5}>
            4 build + sign image
          </Txt>
        </Box>

        {/* controller */}
        <Box x={354} y={42} w={268} h={108} accent={accent} on={i === 2 || i === 3 || i === 4}>
          <Txt x={366} y={60} tone="ink" size={10} bold>GITOPS CONTROLLER</Txt>
          <Txt x={610} y={60} tone="faint" size={7.5} anchor="end">PULL-BASED</Txt>
          <Txt x={366} y={78} tone="faint" size={8.5}>desired = git HEAD · live = cluster API</Txt>
          <Txt x={366} y={96} tone={i >= 2 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            {stateText}
          </Txt>
          <Txt x={366} y={114} tone="faint" size={8}>watch / poll · diff · apply · prune</Txt>
          <Txt x={366} y={132} tone="faint" size={8}>self-heal on drift · status back on resource</Txt>
        </Box>

        {/* top arrows */}
        <Wire d="M 174 94 H 190" prefix={p} accent={accent} on={i === 1} />
        <Wire d="M 95 42 V 28 H 488 V 42" prefix={p} accent={accent} on={i === 0 || i === 2 || i === 3} />
        <Txt x={292} y={22} size={7.5} anchor="middle" tone={i === 2 ? 'accent' : 'faint'} accent={accent}>
          POLL / WEBHOOK
        </Txt>

        {/* normal bottom: cluster + stage panel */}
        <g style={{ opacity: showCanary ? 0 : 1, transition: 'opacity .25s' }}>
          {/* controller to api */}
          <Wire d="M 410 150 V 186 H 107 V 236" prefix={p} accent={accent} on={i === 2 || i === 3} />
          <Txt x={300} y={180} size={7.5} anchor="middle" tone={i === 2 ? 'accent' : 'faint'} accent={accent}>
            APPLY / PATCH / PRUNE
          </Txt>

          <Box x={16} y={204} w={360} h={164} accent={accent} on={i === 2 || i === 3}>
            <Txt x={362} y={222} tone="faint" size={8.5} anchor="end">CLUSTER · LIVE STATE</Txt>
            <Box x={32} y={236} w={150} h={40} accent={accent} on={i === 2 || i === 3}>
              <Txt x={44} y={253} tone="ink" size={9} bold>API SERVER</Txt>
              <Txt x={44} y={267} tone="faint" size={7.5}>kubernetes.default:6443</Txt>
            </Box>
            <Txt x={32} y={294} tone="faint" size={8}>DEPLOYMENT web · 3 PODS</Txt>
            {[0, 1, 2].map((idx) => {
              const drift = i === 3 && idx === 2;
              return (
                <Box
                  key={idx}
                  x={32 + idx * 108}
                  y={304}
                  w={100}
                  h={50}
                  accent={accent}
                  on={drift}
                  dashed={drift}
                >
                  <Txt x={44 + idx * 108} y={320} tone="faint" size={7.5}>POD web-{idx + 1}</Txt>
                  <Txt
                    x={44 + idx * 108}
                    y={335}
                    tone={drift ? 'accent' : 'ink'}
                    accent={accent}
                    size={9}
                  >
                    {drift ? 'v9 · DRIFT' : 'web:v1'}
                  </Txt>
                  <Txt x={44 + idx * 108} y={347} tone={drift ? 'accent' : 'faint'} accent={accent} size={7.5}>
                    {drift ? 'REVERT → v1' : 'RUNNING'}
                  </Txt>
                </Box>
              );
            })}
          </Box>

          <Box x={392} y={204} w={232} h={164} accent={accent} on={i === 0 || i === 1 || i === 2 || i === 3}>
            <Txt x={406} y={224} tone={i === 3 ? 'accent' : 'ink'} accent={accent} size={9.5} bold>
              {GO_PANEL[i].title}
            </Txt>
            {GO_PANEL[i].lines.map((line, idx) => (
              <Txt
                key={line}
                x={406}
                y={248 + idx * 21}
                size={8.5}
                tone={idx === 0 && i === 3 ? 'accent' : 'weak'}
                accent={accent}
              >
                {line}
              </Txt>
            ))}
            {i === 3 ? (
              <Txt x={406} y={348} tone="accent" accent={accent} size={8}>
                git HEAD is restored automatically
              </Txt>
            ) : null}
          </Box>
        </g>

        {/* progressive delivery panel (stage 4) */}
        <g style={{ opacity: showCanary ? 1 : 0, transition: 'opacity .25s' }}>
          <Box x={16} y={204} w={600} h={164} accent={accent} on={showCanary}>
            <Txt x={30} y={222} tone="faint" size={8} bold>PROGRESSIVE DELIVERY · CANARY</Txt>
            <Box x={30} y={238} w={108} h={68} accent={accent} on>
              <Txt x={42} y={256} tone="ink" size={9} bold>CLIENTS</Txt>
              <Txt x={42} y={272} tone="faint" size={8}>web.shop.test</Txt>
              <Txt x={42} y={288} tone="faint" size={8}>100% requests</Txt>
            </Box>
            <Box x={166} y={232} w={152} h={62} accent={accent}>
              <Txt x={178} y={250} tone="ink" size={9} bold>STABLE web:v1</Txt>
              <Txt x={178} y={266} tone="accent" accent={accent} size={8}>90% · 9/10 pods</Txt>
              <Txt x={178} y={281} tone="faint" size={8}>RUNNING</Txt>
            </Box>
            <Box x={166} y={302} w={152} h={54} accent={accent} on>
              <Txt x={178} y={319} tone="ink" size={9} bold>CANARY web:v2</Txt>
              <Txt x={178} y={334} tone="accent" accent={accent} size={8}>10% · 1/10 pods</Txt>
              <Txt x={178} y={347} tone="faint" size={8}>ANALYZING</Txt>
            </Box>

            {/* traffic split */}
            <Wire d="M 138 266 H 150 V 258 H 166" prefix={p} accent={accent} on width={4} />
            <Wire d="M 138 286 H 150 V 326 H 166" prefix={p} accent={accent} on width={1.4} />

            {/* analysis */}
            <Box x={340} y={232} w={140} h={124} accent={accent} on>
              <Txt x={352} y={250} tone="ink" size={9} bold>METRICS ANALYSIS</Txt>
              <Txt x={352} y={266} tone="faint" size={8}>window: 5 min</Txt>
              <Txt x={352} y={288} tone="accent" accent={accent} size={9}>error rate 8.0%</Txt>
              <Txt x={352} y={304} tone="weak" size={8.5}>p99 latency 410ms</Txt>
              <Txt x={352} y={324} tone="accent" accent={accent} size={8}>SLO breach {'>'} 5%</Txt>
              <Txt x={352} y={342} tone="faint" size={7.5}>auto-rollback armed</Txt>
            </Box>
            <Wire d="M 480 294 H 506" prefix={p} accent={accent} on />

            {/* decision */}
            <Box x={506} y={232} w={100} h={124} accent={accent} on>
              <Txt x={518} y={250} tone="ink" size={9} bold>DECISION</Txt>
              <Txt x={518} y={276} tone="accent" accent={accent} size={11} bold>ROLLBACK</Txt>
              <Txt x={518} y={296} tone="weak" size={8}>revert commit</Txt>
              <Txt x={518} y={312} tone="weak" size={8}>v2 scaled 0</Txt>
              <Txt x={518} y={328} tone="accent" accent={accent} size={8}>v1 = 100%</Txt>
              <Txt x={518} y={346} tone="faint" size={7.5}>no human touch</Txt>
            </Box>
          </Box>
          <Txt x={320} y={386} size={8} anchor="middle" tone="accent" accent={accent}>
            CANARY 10% → 5M ANALYSIS → PROMOTE 100% OR AUTO-ROLLBACK TO GIT
          </Txt>
        </g>
      </KvSvg>
    </VizFrame>
  );
}
