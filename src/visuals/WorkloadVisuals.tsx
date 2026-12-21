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
  chipWidth,
  stageIndex,
  type VisualProps,
} from './kit';

/* ── 1. labels ─────────────────────────────────────────────────── */

const LB_STAGES = [
  'LABELS: KEY=VALUE METADATA ON PODS',
  'EQUALITY SELECTOR: app=web',
  'SET-BASED: env in (prod, stage), tier!=cache',
  'SERVICE SELECTS PODS → ENDPOINTS',
  'REPLICASET COUNTS OWNED PODS BY SELECTOR',
];

interface LabelPod {
  name: string;
  app: string;
  env: string;
  tier: string;
  ip: string;
  x: number;
  y: number;
}

const SHOP_PODS: LabelPod[] = [
  { name: 'web-1', app: 'web', env: 'prod', tier: 'front', ip: '10.1.0.11', x: 32, y: 92 },
  { name: 'web-2', app: 'web', env: 'stage', tier: 'front', ip: '10.1.0.12', x: 180, y: 92 },
  { name: 'api-1', app: 'api', env: 'prod', tier: 'back', ip: '10.1.0.13', x: 328, y: 92 },
  { name: 'web-3', app: 'web', env: 'dev', tier: 'front', ip: '10.1.0.14', x: 32, y: 188 },
  { name: 'cache-1', app: 'cache', env: 'prod', tier: 'cache', ip: '10.1.0.15', x: 180, y: 188 },
  { name: 'worker-1', app: 'worker', env: 'stage', tier: 'back', ip: '10.1.0.16', x: 328, y: 188 },
];

export function LabelsVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, LB_STAGES.length);
  const p = 'lb';
  const matched = (pod: LabelPod): boolean => {
    if (i === 1 || i === 3 || i === 4) return pod.app === 'web';
    if (i === 2) return (pod.env === 'prod' || pod.env === 'stage') && pod.tier !== 'cache';
    return false;
  };
  const activeKeys = i === 1 || i === 3 || i === 4 ? ['app'] : i === 2 ? ['env', 'tier'] : [];
  const count = SHOP_PODS.filter(matched).length;
  const selectorText =
    i === 0
      ? 'selector: —   (labels are passive metadata)'
      : i === 1
        ? 'selector: app=web'
        : i === 2
          ? 'selector: env in (prod, stage), tier!=cache'
          : i === 3
            ? 'service selector: app=web'
            : 'replicaset selector: app=web · desired 3';
  const selectorRight =
    i === 0 ? '6 PODS' : i === 3 ? '3 ENDPOINTS' : i === 4 ? 'OWNED 3/3' : `MATCH ${count}/6`;
  const bottomLines: [string, string][] = [
    ['KEY=VALUE PAIRS · NO SEMANTICS FOR THE CORE', 'SELECTORS ARE QUERIES OVER LABELS'],
    ['EQUALITY: app=web MATCHES EXACT KEY/VALUE', 'MISSING OR DIFFERENT LABEL → NOT MATCHED'],
    ['SET-BASED: in (…) · notin (…) · exists', 'MULTIPLE REQUIREMENTS ARE ANDed'],
    ['SERVICE web · CLUSTERIP 10.96.0.42', 'READY MATCHING PODS → ENDPOINTSLICE'],
    ['REPLICASET web-v2 · SELECTOR app=web · 3 OWNED', 'SELECTORS SCOPED TO NAMESPACE shop'],
  ];

  return (
    <VizFrame
      title="Labels and selectors filtering pods inside a namespace"
      stage={LB_STAGES[i]}
      index={i}
      count={LB_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>LABELS + SELECTORS · NAMESPACE SCOPED</SectionLabel>

        <Box x={20} y={32} w={472} h={332} accent={accent} strong>
          <Txt x={32} y={50} tone="ink" size={9} bold>NAMESPACE: SHOP</Txt>
          <Box x={32} y={58} w={448} h={30} accent={accent} on={i > 0}>
            <Txt
              x={42}
              y={77}
              size={8.5}
              tone={i > 0 ? 'accent' : 'weak'}
              accent={accent}
              bold={i > 0}
            >
              {selectorText}
            </Txt>
            <Txt x={470} y={77} size={8.5} anchor="end" tone={i > 0 ? 'accent' : 'faint'} accent={accent}>
              {selectorRight}
            </Txt>
          </Box>

          {SHOP_PODS.map((pod) => {
            const isMatch = matched(pod);
            const filtered = i > 0;
            const dim = filtered && !isMatch;
            const podOn = filtered && isMatch;
            const appW = chipWidth(`app=${pod.app}`);
            return (
              <Box
                key={pod.name}
                x={pod.x}
                y={pod.y}
                w={138}
                h={84}
                accent={accent}
                on={podOn}
                dim={dim}
              >
                <Txt x={pod.x + 9} y={pod.y + 15} tone="ink" size={9.5} bold>{pod.name}</Txt>
                <Txt x={pod.x + 129} y={pod.y + 15} tone={i === 3 ? 'accent' : 'faint'} accent={accent} size={7.5} anchor="end">
                  {pod.ip}
                </Txt>
                <Chip
                  x={pod.x + 8}
                  y={pod.y + 22}
                  text={`app=${pod.app}`}
                  accent={accent}
                  on={isMatch && activeKeys.includes('app')}
                />
                <Chip
                  x={pod.x + 8 + appW + 4}
                  y={pod.y + 22}
                  text={`env=${pod.env}`}
                  accent={accent}
                  on={isMatch && activeKeys.includes('env')}
                />
                <Chip
                  x={pod.x + 8}
                  y={pod.y + 42}
                  text={`tier=${pod.tier}`}
                  accent={accent}
                  on={isMatch && activeKeys.includes('tier')}
                />
                <Txt
                  x={pod.x + 9}
                  y={pod.y + 73}
                  size={7.5}
                  tone={isMatch && filtered ? 'accent' : 'faint'}
                  accent={accent}
                >
                  {i === 0
                    ? '3 LABELS'
                    : i === 3 && isMatch
                      ? 'ENDPOINT :8080'
                      : i === 4 && isMatch
                        ? 'OWNED BY RS web'
                        : filtered
                          ? isMatch
                            ? 'MATCH'
                            : 'NO MATCH'
                          : 'LABELS'}
                </Txt>
              </Box>
            );
          })}

          <Box x={32} y={282} w={448} h={64} accent={accent} on={i === 3 || i === 4}>
            <Txt x={44} y={302} size={8.5} tone={i >= 3 ? 'accent' : 'weak'} accent={accent} bold>
              {bottomLines[i][0]}
            </Txt>
            <Txt x={44} y={320} size={8.5} tone="faint">{bottomLines[i][1]}</Txt>
            <Txt x={44} y={335} size={7.5} tone="faint">
              {i === 3
                ? 'endpoints: 10.1.0.11 · 10.1.0.12 · 10.1.0.14 (ready only)'
                : 'label keys and values are case-sensitive strings'}
            </Txt>
          </Box>
        </Box>

        {/* other namespace */}
        <Box x={504} y={32} w={116} h={332} accent={accent} dashed>
          <Txt x={514} y={50} tone="faint" size={8} bold>NS: DEFAULT</Txt>
          {['web-x', 'web-y'].map((name, idx) => (
            <Box key={name} x={514} y={80 + idx * 92} w={96} h={72} accent={accent} dim>
              <Txt x={522} y={94 + idx * 92} tone="ink" size={8.5}>{name}</Txt>
              <Chip x={521} y={101 + idx * 92} h={15} text="app=web" accent={accent} />
              <Chip x={521} y={120 + idx * 92} h={15} text="env=prod" accent={accent} />
            </Box>
          ))}
          <Txt x={562} y={286} size={7.5} anchor="middle" tone={i === 4 ? 'accent' : 'faint'} accent={accent}>
            {i === 4 ? 'EXCLUDED' : 'OUT OF SCOPE'}
          </Txt>
          <Txt x={562} y={300} size={7.5} anchor="middle" tone="faint">
            {i === 4 ? 'NS BOUNDARY' : 'SELECTORS ARE'}
          </Txt>
          <Txt x={562} y={312} size={7.5} anchor="middle" tone="faint">
            {i === 4 ? '' : 'PER-NAMESPACE'}
          </Txt>
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 2. rollout ────────────────────────────────────────────────── */

const RO_STAGES = [
  'DEPLOYMENT OWNS REPLICASETS (v1 · v2)',
  'SURGE: NEW POD CREATED · READINESS GATE',
  'WAVE: NEW READY, OLD SCALING DOWN',
  'COMPLETE: v2 3/3 · v1 RETAINED AT 0',
  'ROLLBACK: ROLLOUT UNDO → v1 3/3',
];

type PodState = 'ready' | 'pending' | 'terminating' | 'gone';

const V1_STATES: PodState[][] = [
  ['ready', 'ready', 'ready'],
  ['ready', 'ready', 'ready'],
  ['ready', 'terminating', 'gone'],
  ['gone', 'gone', 'gone'],
  ['ready', 'ready', 'ready'],
];

const V2_STATES: PodState[][] = [
  ['gone', 'gone', 'gone'],
  ['pending', 'gone', 'gone'],
  ['ready', 'ready', 'gone'],
  ['ready', 'ready', 'ready'],
  ['gone', 'gone', 'gone'],
];

const RO_INFO: [string, string, string][] = [
  ['CHANGE CAUSE', 'image web:v1 → v2', 'new RS created'],
  ['SURGE +1', 'total pods 4 · maxSurge 1', 'new pod 0/1 pending'],
  ['READINESS GATE', 'wait ready before next', 'maxUnavailable 0'],
  ['ROLLOUT COMPLETE', '3/3 updated pods', 'old RS kept for undo'],
  ['ROLLBACK', 'kubectl rollout undo', 'old RS scaled to 3'],
];

const V1_COUNTS = [
  '3/3 READY',
  '3/3 READY · SURGE OK',
  '1/3 READY · 1 TERMINATING',
  '0/3 READY',
  '3/3 READY · RESTORED',
];

const V2_COUNTS = [
  '0/3 · SCALED TO 0',
  '0/3 READY · 1 PENDING',
  '2/3 READY',
  '3/3 READY',
  '0/3 READY',
];

function RolloutPod({
  x,
  y,
  version,
  state,
  accent,
  strongHighlight,
}: {
  x: number;
  y: number;
  version: 'v1' | 'v2';
  state: PodState;
  accent: string;
  strongHighlight: boolean;
}) {
  if (state === 'gone') {
    return (
      <g>
        <rect
          x={x}
          y={y}
          width={70}
          height={68}
          rx={0}
          className="kv-box"
          fill="none"
          stroke="var(--hair)"
          strokeDasharray="3 4"
          opacity={0.45}
        />
        <Txt x={x + 35} y={y + 30} size={8} anchor="middle" tone="faint" opacity={0.6}>
          SCALED
        </Txt>
        <Txt x={x + 35} y={y + 42} size={8} anchor="middle" tone="faint" opacity={0.6}>
          TO 0
        </Txt>
      </g>
    );
  }
  const pending = state === 'pending';
  const term = state === 'terminating';
  const on = state === 'ready' && strongHighlight;
  const statusText = pending ? 'PENDING' : term ? 'TERM' : 'READY';
  return (
    <Box
      x={x}
      y={y}
      w={70}
      h={68}
      accent={accent}
      on={on}
      dashed={pending || term}
      dim={term}
    >
      <Txt x={x + 8} y={y + 15} tone="faint" size={7.5}>POD</Txt>
      <Txt x={x + 8} y={y + 32} tone="ink" size={11} bold>{version}</Txt>
      <Txt
        x={x + 8}
        y={y + 51}
        size={8}
        tone={pending ? 'accent' : term ? 'faint' : on ? 'accent' : 'weak'}
        accent={accent}
      >
        {statusText}
      </Txt>
      <Txt x={x + 8} y={y + 62} tone="faint" size={7}>
        {pending ? '0/1' : term ? 'draining' : '1/1'}
      </Txt>
    </Box>
  );
}

export function RolloutVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, RO_STAGES.length);
  const p = 'ro';
  const v1States = V1_STATES[i];
  const v2States = V2_STATES[i];
  const depOn = i === 0 || i === 1 || i === 4;
  const v1On = i === 0 || i === 2 || i === 3 || i === 4;
  const v2On = i === 0 || i === 1 || i === 2 || i === 3;

  return (
    <VizFrame
      title="Deployment rolling update with surge, readiness gating and rollback"
      stage={RO_STAGES[i]}
      index={i}
      count={RO_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>ROLLOUT · DEPLOYMENT → REPLICASET → PODS</SectionLabel>

        <Box x={20} y={36} w={178} h={78} accent={accent}>
          <Txt x={32} y={52} tone="faint" size={8} bold>STRATEGY</Txt>
          <Txt x={32} y={67} tone="ink" size={9}>ROLLINGUPDATE</Txt>
          <Txt x={32} y={82} tone="weak" size={8.5}>maxSurge: 1</Txt>
          <Txt x={32} y={97} tone="weak" size={8.5}>maxUnavailable: 0</Txt>
        </Box>

        <Box x={216} y={30} w={208} h={96} accent={accent} on={depOn}>
          <Txt x={230} y={50} tone="ink" size={10.5} bold>DEPLOYMENT web</Txt>
          <Txt x={230} y={65} tone="faint" size={8.5}>selector: app=web</Txt>
          <Txt x={230} y={83} tone="weak" size={8.5}>replicas: 3</Txt>
          <Txt x={230} y={98} tone="weak" size={8.5}>image: web:v2</Txt>
          <Txt x={230} y={115} tone={i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            revision: {i === 4 ? '3 → rollback to 1' : '2'}
          </Txt>
        </Box>

        <Box x={442} y={36} w={178} h={78} accent={accent} on={i >= 1}>
          <Txt x={454} y={52} tone={i >= 1 ? 'accent' : 'faint'} accent={accent} size={8} bold>{RO_INFO[i][0]}</Txt>
          <Txt x={454} y={67} tone="ink" size={8.5}>{RO_INFO[i][1]}</Txt>
          <Txt x={454} y={82} tone="weak" size={8.5}>{RO_INFO[i][2]}</Txt>
          <Txt x={454} y={98} tone="faint" size={7.5}>
            {i === 4 ? 'old revision restored' : 'pods gated by readiness'}
          </Txt>
        </Box>

        {/* ownership arrows */}
        <Wire d="M 300 126 V 142 H 165 V 160" prefix={p} accent={accent} on={i === 0 || i === 4} />
        <Wire d="M 340 126 V 142 H 475 V 160" prefix={p} accent={accent} on={i === 0 || i >= 1} />
        <Txt x={232} y={138} size={7} tone={i === 0 ? 'accent' : 'faint'} accent={accent} anchor="middle">
          OWNS
        </Txt>
        <Txt x={406} y={138} size={7} tone={i === 0 ? 'accent' : 'faint'} accent={accent} anchor="middle">
          OWNS
        </Txt>

        {/* RS v1 */}
        <Box x={40} y={160} w={250} h={190} accent={accent} on={v1On}>
          <Txt x={54} y={180} tone="ink" size={10} bold>REPLICASET web-v1</Txt>
          <Txt x={54} y={195} tone="faint" size={8.5}>rev 1 · image web:v1</Txt>
          <Txt x={54} y={212} tone={V1_COUNTS[i].includes('0/3') ? 'faint' : 'weak'} size={8.5}>
            {V1_COUNTS[i]}
          </Txt>
          {v1States.map((state, idx) => (
            <RolloutPod
              key={idx}
              x={50 + idx * 80}
              y={228}
              version="v1"
              state={state}
              accent={accent}
              strongHighlight={i === 4 || i === 0}
            />
          ))}
          <Txt
            x={54}
            y={330}
            size={8}
            tone={i === 4 ? 'accent' : 'faint'}
            accent={accent}
          >
            {i === 4 ? 'REV 1 ACTIVE · RESTORED' : i === 3 ? 'REV 1 RETAINED FOR UNDO' : 'REV 1 · OLD'}
          </Txt>
        </Box>

        {/* RS v2 */}
        <Box x={350} y={160} w={250} h={190} accent={accent} on={v2On}>
          <Txt x={364} y={180} tone="ink" size={10} bold>REPLICASET web-v2</Txt>
          <Txt x={364} y={195} tone="faint" size={8.5}>rev 2 · image web:v2</Txt>
          <Txt x={364} y={212} tone={i === 1 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            {V2_COUNTS[i]}
          </Txt>
          {v2States.map((state, idx) => (
            <RolloutPod
              key={idx}
              x={360 + idx * 80}
              y={228}
              version="v2"
              state={state}
              accent={accent}
              strongHighlight={i >= 1 && i <= 3}
            />
          ))}
          <Txt
            x={364}
            y={330}
            size={8}
            tone={i === 3 ? 'accent' : 'faint'}
            accent={accent}
          >
            {i === 3 ? 'REV 2 ACTIVE · 3/3 UPDATED' : i === 4 ? 'REV 2 SCALED TO 0 · KEPT' : 'REV 2 · NEW'}
          </Txt>
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 3. config ─────────────────────────────────────────────────── */

const CF_STAGES = [
  'CONFIGMAP + SECRET OBJECTS (ENCRYPTION AT REST)',
  'ENV VARS INJECTED AT START · FROZEN',
  'VOLUME MOUNT: PROJECTED FILES',
  'KUBELET SYNC: LIVE FILE UPDATE (~60S)',
  'SECRET ROTATION · ENV NEEDS RESTART',
];

export function ConfigVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, CF_STAGES.length);
  const p = 'cf';
  const updated = i >= 3;
  const rotated = i === 4;
  const notes: [string, string][] = [
    ['etcd at rest: encrypt', 'base64 is not encryption'],
    ['env copied at start', 'restart to re-read env'],
    ['files from projected', 'configMap / secret volume'],
    ['kubelet syncs ~60s', 'atomic symlink swap'],
    ['volume updates live', 'env needs pod restart'],
  ];

  return (
    <VizFrame
      title="ConfigMap and Secret delivery through env vars and projected volumes"
      stage={CF_STAGES[i]}
      index={i}
      count={CF_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>CONFIG · ENV (FROZEN) VS VOLUME (LIVE)</SectionLabel>

        {/* configmap */}
        <Box x={20} y={48} w={154} h={104} accent={accent} on={i === 0 || i === 3}>
          <Txt x={32} y={66} tone="ink" size={9.5} bold>CONFIGMAP app-config</Txt>
          <Txt x={32} y={86} tone={updated ? 'accent' : 'weak'} accent={accent} size={8.5}>
            LOG_LEVEL={updated ? 'debug' : 'info'}
          </Txt>
          <Txt x={32} y={101} tone={updated ? 'accent' : 'weak'} accent={accent} size={8.5}>
            FEATURE_X={updated ? 'true' : 'false'}
          </Txt>
          <Txt x={32} y={116} tone={updated ? 'accent' : 'weak'} accent={accent} size={8.5}>
            app.yaml: {updated ? 'v2' : 'v1'}
          </Txt>
          <Txt x={32} y={136} tone="faint" size={7.5}>namespace default · keys → files/env</Txt>
        </Box>

        {/* secret */}
        <Box x={20} y={166} w={154} h={118} accent={accent} on={i === 0 || rotated}>
          <Txt x={32} y={184} tone="ink" size={9.5} bold>SECRET db-creds</Txt>
          <Txt x={32} y={206} tone={rotated ? 'accent' : 'weak'} accent={accent} size={8.5}>
            password: •••••• {rotated ? 'v2' : 'v1'}
          </Txt>
          <Txt x={32} y={222} tone="weak" size={8.5}>tls.crt</Txt>
          <Txt x={32} y={244} tone="faint" size={7.5}>base64 ≠ encryption</Txt>
          <Txt x={32} y={262} tone={i === 0 ? 'accent' : 'faint'} accent={accent} size={7.5}>
            encrypted at rest in etcd
          </Txt>
          <Txt x={32} y={275} tone="faint" size={7.5}>RBAC restricts read access</Txt>
        </Box>

        {/* note box */}
        <Box x={20} y={298} w={154} h={64} accent={accent}>
          <Txt x={32} y={315} tone="faint" size={7.5} bold>NOTE · STAGE {String(i + 1).padStart(2, '0')}</Txt>
          <Txt x={32} y={333} tone="accent" accent={accent} size={8.5}>{notes[i][0]}</Txt>
          <Txt x={32} y={348} tone="weak" size={8.5}>{notes[i][1]}</Txt>
        </Box>

        {/* kubelet */}
        <Box x={198} y={232} w={150} h={104} accent={accent} on={i === 2 || i === 3}>
          <Txt x={210} y={250} tone="ink" size={9.5} bold>KUBELET</Txt>
          <Txt x={210} y={268} tone="faint" size={8.5}>watch configmaps</Txt>
          <Txt x={210} y={283} tone="faint" size={8.5}>watch secrets</Txt>
          <Txt x={210} y={298} tone={i === 2 || i === 3 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            project files
          </Txt>
          <Txt x={210} y={314} tone="faint" size={8.5}>atomic symlink swap</Txt>
          <Txt x={210} y={328} tone="faint" size={7.5}>sync period ~60s</Txt>
        </Box>

        {/* pod */}
        <Box x={382} y={44} w={238} h={320} accent={accent} on={i === 4}>
          <Txt x={396} y={64} tone="ink" size={10} bold>POD web-7f9c</Txt>
          <Txt x={606} y={64} size={8} anchor="end" tone={i === 4 ? 'accent' : 'faint'} accent={accent}>
            {i === 4 ? 'RESTART REQUIRED' : i === 1 ? 'ENV FROZEN' : 'PROCESS'}
          </Txt>

          <Box x={398} y={80} w={206} h={112} accent={accent} on={i === 1 || i === 4}>
            <Txt x={410} y={98} tone="ink" size={9} bold>ENV · PROCESS START</Txt>
            <Txt x={410} y={120} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8.5}>
              LOG_LEVEL=info {i === 4 ? '(STALE)' : ''}
            </Txt>
            <Txt x={410} y={137} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8.5}>
              DB_PASS=•••• v1 {i === 4 ? '(STALE)' : ''}
            </Txt>
            <Txt x={410} y={154} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8.5}>
              FEATURE_X=false {i === 4 ? '(STALE)' : ''}
            </Txt>
            <Txt x={410} y={176} tone={i === 4 ? 'accent' : 'faint'} accent={accent} size={7.5}>
              {i === 4 ? 'COPIES DO NOT CHANGE IN PLACE' : 'FROZEN FOR CONTAINER LIFETIME'}
            </Txt>
          </Box>

          <Box x={398} y={224} w={206} h={112} accent={accent} on={i === 2 || i === 3 || i === 4}>
            <Txt x={410} y={242} tone="ink" size={9} bold>VOLUME /etc/config</Txt>
            <Txt x={410} y={264} tone={updated ? 'accent' : 'weak'} accent={accent} size={8.5}>
              app.yaml {updated ? 'v2 (debug)' : 'v1 (info)'}
            </Txt>
            <Txt x={410} y={281} tone={updated ? 'accent' : 'weak'} accent={accent} size={8.5}>
              feature.flag {updated ? 'true' : 'false'}
            </Txt>
            <Txt x={410} y={298} tone="faint" size={8}>
              ..data → ..{updated ? 'v2' : 'v1'}/
            </Txt>
            <Txt x={410} y={320} tone={i >= 3 ? 'accent' : 'faint'} accent={accent} size={7.5}>
              {i === 4 ? 'LIVE · NO RESTART NEEDED' : updated ? 'SYMLINK SWAPPED ATOMICALLY' : 'READ-ONLY PROJECTION'}
            </Txt>
          </Box>

          <Txt x={398} y={352} tone={i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            {i === 4 ? 'kubectl rollout restart deployment/web' : 'volumes mounted per container spec'}
          </Txt>
        </Box>

        {/* env wires */}
        <Wire d="M 174 84 H 290 V 116 H 398" prefix={p} accent={accent} on={i === 1} />
        <Wire d="M 174 204 H 264 V 152 H 398" prefix={p} accent={accent} on={i === 1} />
        <Txt x={252} y={78} size={7} tone={i === 1 ? 'accent' : 'faint'} accent={accent}>
          ENV INJECT
        </Txt>
        <Txt x={238} y={198} size={7} tone={i === 1 ? 'accent' : 'faint'} accent={accent}>
          ENV / KEYREF
        </Txt>

        {/* volume wires */}
        <Wire d="M 174 132 H 186 V 240 H 198" prefix={p} accent={accent} on={i === 2 || i === 3} />
        <Wire d="M 174 220 H 186" prefix={p} accent={accent} on={i === 2 || i === 3} />
        <Wire d="M 348 284 H 398" prefix={p} accent={accent} on={i === 2 || i === 3} />
        <Txt x={373} y={278} size={7} anchor="middle" tone={i === 2 || i === 3 ? 'accent' : 'faint'} accent={accent}>
          MOUNT
        </Txt>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 4. probes ─────────────────────────────────────────────────── */

const PR_STAGES = [
  'POD STARTING: PROBES NOT YET PASSING',
  'STARTUP PROBE GATES LIVENESS + READINESS',
  'LIVENESS FAILS → KUBELET RESTARTS CONTAINER',
  'READINESS FAILS → REMOVED FROM ENDPOINTS',
  'RECOVERED: READY · ENDPOINT RESTORED',
];

type Tick = 'ok' | 'fail' | 'wait';

export function ProbesVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, PR_STAGES.length);
  const p = 'pr';

  const appState =
    i <= 1
      ? ['STARTING', 'warming cache']
      : i === 2
        ? ['HUNG', 'deadlock → restart']
        : i === 3
          ? ['SLOW', 'alive, not ready']
          : ['HEALTHY', 'serving traffic'];
  const ready = i === 4;
  const inSlice = i === 4;
  const restarts = i >= 2 ? 1 : 0;
  const sliceState =
    i === 4
      ? 'READY · IN SLICE'
      : i === 3
        ? 'REMOVED · NOT READY'
        : i === 2
          ? 'RESTARTING · OUT'
          : 'NOT READY · OUT';

  const startupTicks: Tick[] =
    i === 0 ? ['wait', 'wait', 'wait', 'wait', 'wait'] : ['ok', 'ok', 'ok', 'ok', 'ok'];
  const livenessTicks: Tick[] =
    i <= 1
      ? ['wait', 'wait', 'wait', 'wait', 'wait']
      : i === 2
        ? ['fail', 'fail', 'fail', 'wait', 'wait']
        : ['ok', 'ok', 'ok', 'ok', 'ok'];
  const readinessTicks: Tick[] =
    i <= 1
      ? ['wait', 'wait', 'wait', 'wait', 'wait']
      : i === 2
        ? ['wait', 'wait', 'wait', 'wait', 'wait']
        : i === 3
          ? ['ok', 'fail', 'fail', 'fail', 'fail']
          : ['ok', 'ok', 'ok', 'ok', 'ok'];

  const startupOut = i === 0 ? 'WAITING' : i === 1 ? 'PASS' : 'PASSED';
  const livenessOut =
    i <= 1 ? 'PAUSED' : i === 2 ? '3 FAIL → RESTART' : 'OK';
  const readinessOut =
    i <= 1 ? 'PAUSED' : i === 2 ? 'PENDING' : i === 3 ? 'FAIL → REMOVE' : 'OK · IN SLICE';

  const lanes: { label: string; ticks: Tick[]; out: string; y: number; active: boolean }[] = [
    { label: 'STARTUP', ticks: startupTicks, out: startupOut, y: 326, active: i === 1 },
    { label: 'LIVENESS', ticks: livenessTicks, out: livenessOut, y: 344, active: i === 2 },
    { label: 'READINESS', ticks: readinessTicks, out: readinessOut, y: 362, active: i === 3 },
  ];

  return (
    <VizFrame
      title="Startup, liveness and readiness probes with restarts and endpoint removal"
      stage={PR_STAGES[i]}
      index={i}
      count={PR_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>PROBES · LIVENESS RESTARTS · READINESS ROUTES</SectionLabel>

        {/* probe cards */}
        <Box x={20} y={46} w={178} h={70} accent={accent} on={i === 1 || i === 4}>
          <Txt x={32} y={64} tone="ink" size={9.5} bold>STARTUP PROBE</Txt>
          <Txt x={32} y={80} tone="faint" size={8}>period 5s · fail threshold 30</Txt>
          <Txt x={32} y={96} tone={i === 1 || i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            PASS → ENABLE OTHER PROBES
          </Txt>
          <Txt x={32} y={109} tone="faint" size={7.5}>slow-booting apps only</Txt>
        </Box>
        <Box x={20} y={126} w={178} h={70} accent={accent} on={i === 2 || i === 4}>
          <Txt x={32} y={144} tone="ink" size={9.5} bold>LIVENESS PROBE</Txt>
          <Txt x={32} y={160} tone="faint" size={8}>period 10s · fail threshold 3</Txt>
          <Txt x={32} y={176} tone={i === 2 || i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            FAIL → RESTART CONTAINER
          </Txt>
          <Txt x={32} y={189} tone="faint" size={7.5}>checks process is alive</Txt>
        </Box>
        <Box x={20} y={206} w={178} h={70} accent={accent} on={i === 3 || i === 4}>
          <Txt x={32} y={224} tone="ink" size={9.5} bold>READINESS PROBE</Txt>
          <Txt x={32} y={240} tone="faint" size={8}>period 5s · fail threshold 1</Txt>
          <Txt x={32} y={256} tone={i === 3 || i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            FAIL → REMOVE FROM ENDPOINTS
          </Txt>
          <Txt x={32} y={269} tone="faint" size={7.5}>checks app can serve</Txt>
        </Box>

        {/* pod */}
        <Box x={220} y={46} w={204} h={244} accent={accent} on={i === 2 || i === 3 || i === 4}>
          <Txt x={234} y={66} tone="ink" size={10} bold>POD web-7f9c</Txt>
          <Txt x={410} y={66} size={8.5} anchor="end" tone={ready ? 'accent' : 'faint'} accent={accent} bold>
            READY {ready ? '1/1' : '0/1'}
          </Txt>
          <Txt x={234} y={81} tone="faint" size={8}>container web · :8080</Txt>

          <Box x={236} y={94} w={172} h={104} accent={accent} on={i === 2 || i === 3}>
            <Txt x={248} y={112} tone="faint" size={7.5}>APP STATE</Txt>
            <Txt
              x={248}
              y={136}
              size={13}
              bold
              tone={i === 2 || i === 3 ? 'accent' : i === 4 ? 'ink' : 'weak'}
              accent={accent}
            >
              {appState[0]}
            </Txt>
            <Txt x={248} y={154} tone="weak" size={8.5}>{appState[1]}</Txt>
            <Txt x={248} y={174} tone="faint" size={8}>
              {i <= 1
                ? 'startup gate active'
                : i === 2
                  ? 'kubelet kills + restarts'
                  : i === 3
                    ? 'process alive · slow responses'
                    : 'liveness OK · readiness OK'}
            </Txt>
            <Txt x={248} y={188} tone="faint" size={7.5}>endpoint: {inSlice ? '10.1.0.11:8080' : 'not routable'}</Txt>
          </Box>

          <Box x={236} y={210} w={172} h={64} accent={accent} on={i === 1 || i === 2 || i === 3}>
            <Txt x={248} y={228} tone="ink" size={8.5} bold>KUBELET</Txt>
            <Txt x={248} y={243} tone="faint" size={8}>GET :8080/healthz</Txt>
            <Txt x={248} y={257} tone={i === 2 ? 'accent' : 'faint'} accent={accent} size={8}>
              {i === 2 ? 'RESTART CONTAINER (backoff)' : 'probe + restart policy'}
            </Txt>
            <Txt x={248} y={268} tone="faint" size={7.5}>restartPolicy: Always</Txt>
          </Box>
        </Box>

        {/* endpoint slice */}
        <Box x={444} y={46} w={176} h={104} accent={accent} on={i === 3 || i === 4}>
          <Txt x={456} y={64} tone="ink" size={9.5} bold>ENDPOINTSLICE web</Txt>
          <rect
            x={456}
            y={76}
            width={152}
            height={26}
            fill={inSlice ? `color-mix(in srgb, ${accent} 14%, transparent)` : 'transparent'}
            stroke={inSlice ? accent : 'var(--hair)'}
            strokeDasharray={inSlice ? undefined : '3 4'}
            className="kv-box"
          />
          <Txt x={464} y={93} size={8.5} tone={inSlice ? 'accent' : 'faint'} accent={accent}>
            10.1.0.11:8080
          </Txt>
          <Txt x={600} y={93} size={7.5} anchor="end" tone={inSlice ? 'accent' : 'faint'} accent={accent}>
            {inSlice ? 'READY' : 'OUT'}
          </Txt>
          <Txt x={456} y={120} size={8} tone={i === 3 ? 'accent' : 'weak'} accent={accent}>
            {sliceState}
          </Txt>
          <Txt x={456} y={136} tone="faint" size={7.5}>
            TRAFFIC: {inSlice ? '100%' : '0%'} · matched labels
          </Txt>
        </Box>

        <Box x={444} y={164} w={176} h={126} accent={accent} on={i === 2 || i === 4}>
          <Txt x={456} y={182} tone="ink" size={9.5} bold>KUBELET STATUS</Txt>
          <Txt x={456} y={204} tone="weak" size={8.5}>PHASE: Running</Txt>
          <Txt x={456} y={222} tone={i === 2 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            RESTARTS: {restarts}
          </Txt>
          <Txt x={456} y={240} tone={ready ? 'accent' : 'weak'} accent={accent} size={8.5}>
            READY: {ready ? 'True' : 'False'}
          </Txt>
          <Txt x={456} y={258} tone="faint" size={8}>
            {i === 2 ? 'LAST: liveness failed' : i === 3 ? 'LAST: readiness failed' : i === 4 ? 'LAST: recovered' : 'LAST: startup waiting'}
          </Txt>
          <Txt x={456} y={276} tone="faint" size={7.5}>events visible in describe</Txt>
        </Box>

        {/* timeline */}
        <Box x={20} y={304} w={600} h={70} accent={accent}>
          <Txt x={32} y={320} tone="faint" size={7.5} bold>PROBE TIMELINE</Txt>
          {lanes.map((lane) => (
            <g key={lane.label}>
              <Txt
                x={32}
                y={lane.y + 3}
                size={8}
                tone={lane.active ? 'accent' : 'weak'}
                accent={accent}
              >
                {lane.label}
              </Txt>
              <line
                x1={104}
                y1={lane.y}
                x2={324}
                y2={lane.y}
                stroke={lane.active ? accent : 'var(--hair)'}
                strokeWidth={1}
              />
              {lane.ticks.map((tick, idx) => {
                const tx = 110 + idx * 44;
                const stroke =
                  tick === 'ok' ? (lane.active ? accent : 'var(--ink)') : tick === 'fail' ? accent : 'var(--hair-strong)';
                return (
                  <g key={idx}>
                    <rect
                      x={tx}
                      y={lane.y - 6}
                      width={9}
                      height={9}
                      fill={
                        tick === 'ok'
                          ? lane.active
                            ? accent
                            : 'var(--weak)'
                          : 'transparent'
                      }
                      stroke={stroke}
                      strokeWidth={1}
                      strokeDasharray={tick === 'wait' ? '2 2' : undefined}
                      className="kv-box"
                    />
                    {tick === 'fail' ? (
                      <>
                        <line x1={tx + 1} y1={lane.y - 5} x2={tx + 8} y2={lane.y + 2} stroke={accent} strokeWidth={1.2} />
                        <line x1={tx + 8} y1={lane.y - 5} x2={tx + 1} y2={lane.y + 2} stroke={accent} strokeWidth={1.2} />
                      </>
                    ) : null}
                  </g>
                );
              })}
              <Txt
                x={340}
                y={lane.y + 3}
                size={8}
                tone={lane.active ? 'accent' : 'faint'}
                accent={accent}
              >
                {lane.out}
              </Txt>
            </g>
          ))}
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 5. resources ──────────────────────────────────────────────── */

const RS_STAGES = [
  'NODE CAPACITY: CPU + MEMORY BUDGET',
  'SCHEDULER: FILTER + SCORE POD → NODE-B',
  'REQUESTS RESERVE · LIMITS CAP · QOS',
  'CPU OVER LIMIT → CFS THROTTLED',
  'MEMORY OVER LIMIT → OOMKILLED (137)',
];

interface PodSpec {
  key: string;
  label: string;
  cpuReq: number;
  cpuLim: number;
  memReq: number;
  memLim: number;
}

const POD_SPECS: PodSpec[] = [
  { key: 'sys', label: 'SYS', cpuReq: 0.3, cpuLim: 0.5, memReq: 0.5, memLim: 0.5 },
  { key: 'cache', label: 'CACHE', cpuReq: 0.4, cpuLim: 1, memReq: 1.5, memLim: 2.5 },
  { key: 'web', label: 'WEB', cpuReq: 0.5, cpuLim: 1, memReq: 1, memLim: 1.5 },
  { key: 'api', label: 'API', cpuReq: 0.6, cpuLim: 1, memReq: 1, memLim: 1.5 },
];

interface Seg {
  key: string;
  label: string;
  x: number;
  w: number;
  frac: number;
  free?: boolean;
}

function buildBar(pods: PodSpec[], cap: number, x: number, w: number, mem: boolean): { segs: Seg[]; req: number; lim: number } {
  let cursor = x;
  let reqSum = 0;
  let limSum = 0;
  const segs: Seg[] = [];
  for (const pod of pods) {
    const lim = mem ? pod.memLim : pod.cpuLim;
    const req = mem ? pod.memReq : pod.cpuReq;
    const sw = (lim / cap) * w;
    segs.push({ key: pod.key, label: pod.label.toLowerCase(), x: cursor, w: sw, frac: req / lim });
    cursor += sw;
    reqSum += req;
    limSum += lim;
  }
  const freeW = Math.max(0, x + w - cursor);
  if (freeW > 1) {
    segs.push({ key: 'free', label: 'free', x: cursor, w: freeW, frac: 1, free: true });
  }
  return { segs, req: reqSum, lim: limSum };
}

function ResourceBar({
  x,
  y,
  w,
  h,
  segs,
  accent,
  onKey,
  overflow,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  segs: Seg[];
  accent: string;
  onKey: string | null;
  overflow?: boolean;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="var(--hair-strong)" strokeWidth={1} className="kv-box" />
      {segs.map((seg) => {
        const on = seg.key === onKey;
        if (seg.free) {
          return (
            <g key={seg.key}>
              <rect
                x={seg.x + 2}
                y={y + 3}
                width={Math.max(0, seg.w - 4)}
                height={h - 6}
                fill="none"
                stroke="var(--hair)"
                strokeDasharray="2 3"
              />
              <Txt x={seg.x + seg.w / 2} y={y + h + 14} size={7.5} anchor="middle" tone="faint">
                free
              </Txt>
            </g>
          );
        }
        const isOverflow = overflow && seg.key === 'api';
        return (
          <g key={seg.key}>
            <rect
              x={seg.x + 2}
              y={y + 3}
              width={Math.max(0, seg.w - 4)}
              height={h - 6}
              fill={
                on
                  ? `color-mix(in srgb, ${accent} 16%, transparent)`
                  : 'transparent'
              }
              stroke={on || isOverflow ? accent : 'var(--hair-strong)'}
              strokeWidth={1}
              strokeDasharray={isOverflow ? '3 3' : undefined}
              className="kv-box"
            />
            <rect
              x={seg.x + 2}
              y={y + 3}
              width={Math.max(0, (seg.w - 4) * (isOverflow ? 1 : seg.frac))}
              height={h - 6}
              fill={
                on || isOverflow
                  ? `color-mix(in srgb, ${accent} 34%, transparent)`
                  : `color-mix(in srgb, var(--ink) 20%, transparent)`
              }
              className="kv-box"
            />
            <Txt
              x={seg.x + seg.w / 2}
              y={y + h + 14}
              size={7.5}
              anchor="middle"
              tone={on || isOverflow ? 'accent' : 'weak'}
              accent={accent}
            >
              {seg.label}
            </Txt>
            {isOverflow ? (
              <g>
                <rect
                  x={seg.x + seg.w - 2}
                  y={y + 5}
                  width={22}
                  height={h - 10}
                  fill="none"
                  stroke={accent}
                  strokeDasharray="3 3"
                />
                <Txt x={seg.x + seg.w + 9} y={y - 4} size={7.5} anchor="middle" tone="accent" accent={accent} bold>
                  OOM
                </Txt>
              </g>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

export function ResourcesVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, RS_STAGES.length);
  const p = 'rs';
  const scheduled = i >= 2;
  const included = POD_SPECS.filter((pod) => pod.key !== 'api' || scheduled);
  const barX = 254;
  const barW = 352;
  const cpu = buildBar(included, 4, barX, barW, false);
  const mem = buildBar(included, 8, barX, barW, true);
  const cpuOnKey = i === 2 ? 'api' : i === 3 ? 'web' : null;
  const memOnKey = i === 2 ? 'api' : i === 4 ? 'api' : null;
  const note =
    i === 4
      ? 'API: MEMORY LIMIT EXCEEDED → OOMKILLED (EXIT 137, INCOMPRESSIBLE)'
      : i === 3
        ? 'WEB: CPU THROTTLED BY CFS (COMPRESSIBLE · SLOWED, NOT KILLED)'
        : i === 2
          ? 'API SCHEDULED: QOS BURSTABLE (REQUESTS < LIMITS)'
          : 'ALLOCATABLE = CAPACITY − SYSTEM RESERVED · REQUESTS ARE THE SCHEDULING UNIT';

  return (
    <VizFrame
      title="Node resources: capacity, scheduler filter, requests, limits, QoS and OOM kill"
      stage={RS_STAGES[i]}
      index={i}
      count={RS_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>RESOURCES · REQUESTS RESERVE · LIMITS CAP</SectionLabel>

        {/* scheduler */}
        <Box x={20} y={44} w={164} h={76} accent={accent} on={i === 0 || i === 1}>
          <Txt x={32} y={62} tone="ink" size={9.5} bold>SCHEDULER</Txt>
          <Txt x={32} y={78} tone="faint" size={8.5}>filter: fit requests</Txt>
          <Txt x={32} y={93} tone="faint" size={8.5}>score: bin-pack</Txt>
          <Txt x={32} y={108} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8}>
            {i === 1 ? 'bind → node-b' : 'bind pod → node'}
          </Txt>
        </Box>

        {/* pending pod */}
        <Box x={20} y={134} w={164} h={92} accent={accent} on={i === 0 || i === 1}>
          <Txt x={32} y={152} tone="ink" size={9.5} bold>POD api</Txt>
          <Txt x={32} y={170} tone="faint" size={8.5}>requests 600m · 1Gi</Txt>
          <Txt x={32} y={186} tone="faint" size={8.5}>limits 1 cpu · 1.5Gi</Txt>
          <Txt x={32} y={206} tone={scheduled ? 'accent' : 'weak'} accent={accent} size={8.5}>
            {scheduled ? 'SCHEDULED → node-b' : 'PENDING · waiting for fit'}
          </Txt>
        </Box>

        {/* QoS */}
        <Box x={20} y={240} w={164} h={124} accent={accent} on={scheduled}>
          <Txt x={32} y={258} tone="ink" size={9.5} bold>QOS CLASS</Txt>
          {[
            ['BestEffort', 'no requests/limits', false],
            ['Burstable', 'requests < limits', true],
            ['Guaranteed', 'requests == limits', false],
          ].map(([name, sub, hit], idx) => (
            <g key={name as string}>
              <Txt
                x={32}
                y={282 + idx * 28}
                size={8.5}
                tone={scheduled && hit ? 'accent' : 'weak'}
                accent={accent}
              >
                {name}
              </Txt>
              <Txt x={32} y={294 + idx * 28} size={7.5} tone="faint">{sub}</Txt>
            </g>
          ))}
          <Txt x={32} y={352} tone="faint" size={7.5}>OOM score: BestEffort first</Txt>
        </Box>

        {/* node candidates */}
        <Box x={204} y={44} w={194} h={76} accent={accent} on={i === 0 || i === 1} dim={i >= 2}>
          <Txt x={216} y={62} tone="ink" size={9}>NODE-A · cpu 4 · mem 8Gi</Txt>
          <Txt x={216} y={80} tone="faint" size={8}>free: 200m cpu · insufficient</Txt>
          <Txt x={216} y={97} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8}>
            {i === 1 ? 'FILTERED: CPU 200m < 600m' : 'candidate 1'}
          </Txt>
          <Txt x={216} y={110} tone="faint" size={7.5}>reason: Insufficient cpu</Txt>
        </Box>
        <Box x={412} y={44} w={208} h={76} accent={accent} on={i === 0 || i === 1}>
          <Txt x={424} y={62} tone="ink" size={9}>NODE-B · cpu 4 · mem 8Gi</Txt>
          <Txt x={424} y={80} tone="faint" size={8}>free: 2.8 cpu · 5Gi</Txt>
          <Txt x={424} y={97} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8}>
            {i === 1 ? 'CHOSEN: fits + best score' : 'candidate 2'}
          </Txt>
          <Txt x={424} y={110} tone="faint" size={7.5}>score: bin-pack</Txt>
        </Box>

        {/* scheduler wires */}
        <Wire d="M 184 82 H 204" prefix={p} accent={accent} on={i === 1} />
        <Wire d="M 102 44 V 28 H 500 V 44" prefix={p} accent={accent} on={i === 1} />
        <Txt x={308} y={23} size={7} anchor="middle" tone={i === 1 ? 'accent' : 'faint'} accent={accent}>
          BIND
        </Txt>
        <Wire d="M 102 134 V 120" prefix={p} accent={accent} on={i === 1} both />

        {/* node-b allocation */}
        <Box x={204} y={132} w={416} h={234} accent={accent} on={i >= 2}>
          <Txt x={218} y={150} tone="ink" size={9.5} bold>NODE-B · ALLOCATION</Txt>
          <Txt x={606} y={150} tone="faint" size={7.5} anchor="end">fill = requests · outline = limits</Txt>

          <Txt x={218} y={168} tone="weak" size={8}>CPU</Txt>
          <Txt x={256} y={168} tone={i >= 2 ? 'accent' : 'faint'} accent={accent} size={7.5}>
            {`req ${cpu.req.toFixed(1)} / lim ${cpu.lim.toFixed(1)} / cap 4.0`}
          </Txt>
          <ResourceBar x={barX} y={174} w={barW} h={24} segs={cpu.segs} accent={accent} onKey={cpuOnKey} />

          <Txt x={218} y={228} tone="weak" size={8}>MEM</Txt>
          <Txt x={256} y={228} tone={i >= 2 ? 'accent' : 'faint'} accent={accent} size={7.5}>
            {`req ${mem.req.toFixed(1)} / lim ${mem.lim.toFixed(1)} / cap 8.0`}
          </Txt>
          <ResourceBar
            x={barX}
            y={234}
            w={barW}
            h={24}
            segs={mem.segs}
            accent={accent}
            onKey={memOnKey}
            overflow={i === 4}
          />

          {/* pod chips */}
          {POD_SPECS.map((pod, idx) => {
            const isApi = pod.key === 'api';
            const pending = isApi && !scheduled;
            const on =
              (isApi && i === 2) ||
              (pod.key === 'web' && i === 3) ||
              (isApi && i === 4);
            return (
              <Box
                key={pod.key}
                x={216 + idx * 97}
                y={282}
                w={89}
                h={56}
                accent={accent}
                on={on}
                dashed={pending}
                dim={pending}
              >
                <Txt x={224 + idx * 97} y={298} tone="ink" size={8.5} bold>
                  {pod.label}
                </Txt>
                <Txt x={224 + idx * 97} y={314} tone="faint" size={7.5}>
                  {`${Math.round(pod.cpuReq * 1000)}m/${pod.cpuLim}cpu`}
                </Txt>
                <Txt x={224 + idx * 97} y={328} tone="faint" size={7.5}>
                  {`${pod.memReq}/${pod.memLim}Gi`}
                </Txt>
              </Box>
            );
          })}

          <Txt
            x={218}
            y={357}
            size={8}
            tone={i >= 2 ? 'accent' : 'faint'}
            accent={accent}
            bold={i >= 3}
          >
            {note}
          </Txt>
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 6. stateful ───────────────────────────────────────────────── */

const ST_STAGES = [
  'STATEFULSET: STABLE ORDINAL IDENTITY',
  'ORDERED CREATION: db-0 → db-1 → db-2',
  'DEDICATED PVC PER POD · PV BINDING',
  'HEADLESS SERVICE: STABLE PER-POD DNS',
  'SCALING DOWN: HIGHEST ORDINAL FIRST · PVC RETAINED',
];

const ST_STRIP = [
  'IDENTITY: NAME + DNS STABLE ACROSS RESCHEDULES',
  'ORDERED READY: CREATE db-0 → WAIT READY → db-1 → db-2',
  '1 PVC PER POD · PV BOUND · WaitForFirstConsumer',
  'HEADLESS SERVICE: clusterIP None → POD DNS db-0.db.svc',
  'SCALE DOWN 3→2: DELETE db-2 FIRST · PVC + PV RETAINED',
];

export function StatefulVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, ST_STAGES.length);
  const p = 'st';
  const cols = [24, 232, 440];
  const centers = [112, 320, 528];
  const serviceActive = i === 3;
  const stsActive = i === 0 || i === 1;

  const podStatus = (idx: number): string => {
    if (i === 0) return 'stable identity';
    if (i === 1) return idx === 0 ? 'RUNNING · READY' : idx === 1 ? 'waiting for db-0' : 'waiting for db-1';
    if (i === 4) return idx === 2 ? 'TERMINATING · SCALE DOWN' : 'RUNNING · READY';
    return 'RUNNING · READY';
  };
  const pvcStatus = (idx: number): string => {
    if (i === 0) return 'not bound yet';
    if (i === 1) return idx === 0 ? 'Bound · 1Gi' : 'Waiting for pod';
    if (i === 4) return idx === 2 ? 'Bound · retained' : 'Bound · 1Gi';
    return 'Bound · 1Gi';
  };
  const pvStatus = (idx: number): string => {
    if (i === 0) return 'Pending';
    if (i === 1) return idx === 0 ? 'pv-0 bound' : 'Pending';
    if (i === 4) return idx === 2 ? 'RETAINED' : '1Gi RWO';
    return '1Gi RWO';
  };

  return (
    <VizFrame
      title="StatefulSet stable identity, ordered pods, PVCs, PVs and headless Service DNS"
      stage={ST_STAGES[i]}
      index={i}
      count={ST_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>STATEFUL · IDENTITY + PER-POD STORAGE</SectionLabel>

        <Box x={20} y={36} w={194} h={96} accent={accent} on={stsActive || i === 4}>
          <Txt x={32} y={54} tone="ink" size={9.5} bold>STATEFULSET db</Txt>
          <Txt x={32} y={72} tone="faint" size={8.5}>serviceName: db</Txt>
          <Txt x={32} y={86} tone="faint" size={8.5}>replicas: 3</Txt>
          <Txt x={32} y={101} tone="faint" size={8.5}>podManagement: OrderedReady</Txt>
          <Txt x={32} y={116} tone={i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            updateStrategy: RollingUpdate
          </Txt>
        </Box>

        <Box x={228} y={36} w={176} h={96} accent={accent} on={serviceActive}>
          <Txt x={240} y={54} tone="ink" size={9.5} bold>SERVICE db · HEADLESS</Txt>
          <Txt x={240} y={72} tone={serviceActive ? 'accent' : 'faint'} accent={accent} size={8.5}>clusterIP: None</Txt>
          <Txt x={240} y={86} tone="faint" size={8.5}>publishNotReady: true</Txt>
          <Txt x={240} y={101} tone="faint" size={8.5}>DNS: db-0.db / db-1.db</Txt>
          <Txt x={240} y={116} tone="faint" size={8}>no VIP · pod A records only</Txt>
        </Box>

        <Box x={418} y={36} w={202} h={96} accent={accent} on={i === 2}>
          <Txt x={430} y={54} tone="ink" size={9.5} bold>STORAGECLASS fast</Txt>
          <Txt x={430} y={72} tone="faint" size={8.5}>volumeBindingMode:</Txt>
          <Txt x={430} y={86} tone={i === 2 ? 'accent' : 'faint'} accent={accent} size={8.5}>WaitForFirstConsumer</Txt>
          <Txt x={430} y={101} tone="faint" size={8.5}>provisioner: csi</Txt>
          <Txt x={430} y={116} tone="faint" size={8}>reclaimPolicy: Retain</Txt>
        </Box>

        {/* top bus */}
        <g style={{ opacity: serviceActive ? 0 : 1, transition: 'opacity .25s' }}>
          <line x1={117} y1={132} x2={117} y2={141} stroke={stsActive || i === 4 ? accent : 'var(--hair-strong)'} />
          <line x1={112} y1={141} x2={528} y2={141} stroke={stsActive || i === 4 ? accent : 'var(--hair-strong)'} />
          {centers.map((cx, idx) => (
            <Wire
              key={cx}
              d={`M ${idx === 0 ? 112 : cx} 141 V 150`}
              prefix={p}
              accent={accent}
              on={i === 0 || i === 1}
            />
          ))}
        </g>
        <g style={{ opacity: serviceActive ? 1 : 0, transition: 'opacity .25s' }}>
          <line x1={316} y1={132} x2={316} y2={139} stroke={accent} strokeDasharray="3 3" />
          <line x1={112} y1={139} x2={528} y2={139} stroke={accent} strokeDasharray="3 3" />
          {centers.map((cx) => (
            <Wire key={cx} d={`M ${cx} 139 V 150`} prefix={p} accent={accent} on dashed />
          ))}
        </g>

        {cols.map((cx, idx) => {
          const center = centers[idx];
          const pending = i === 1 && idx > 0;
          const podOn = (i === 1 && idx === 0) || (i === 4 && idx === 2);
          const retained = i === 4 && idx === 2;
          const podDim = pending;
          const dns = `db-${idx}.db.svc`;
          return (
            <g key={idx}>
              {/* pod */}
              <Box
                x={cx}
                y={150}
                w={176}
                h={68}
                accent={accent}
                on={podOn}
                dashed={pending || (i === 4 && idx === 2)}
                dim={podDim}
              >
                <Txt
                  x={cx + 12}
                  y={168}
                  tone={i === 0 || i === 3 ? 'accent' : 'ink'}
                  accent={accent}
                  size={10}
                  bold
                >
                  POD db-{idx}
                </Txt>
                <Txt
                  x={cx + 12}
                  y={185}
                  tone={i === 1 && idx === 0 ? 'accent' : i === 4 && idx === 2 ? 'accent' : 'weak'}
                  accent={accent}
                  size={8.5}
                >
                  {podStatus(idx)}
                </Txt>
                <Txt
                  x={cx + 12}
                  y={202}
                  tone={i === 3 ? 'accent' : 'faint'}
                  accent={accent}
                  size={8}
                >
                  {i === 3 ? dns : `ip 10.244.0.${5 + idx} · ordinal ${idx}`}
                </Txt>
              </Box>

              {/* gate arrows between pods */}
              {idx < 2 ? (
                <Wire
                  d={`M ${cx + 176} 184 H ${cols[idx + 1]}`}
                  prefix={p}
                  accent={accent}
                  on={i === 1 && idx === 0}
                  dashed={idx === 1}
                  dim={i === 1 && idx === 1}
                />
              ) : null}

              {/* pvc */}
              <Box
                x={cx}
                y={232}
                w={176}
                h={46}
                accent={accent}
                on={i === 2 || (retained && idx === 2 && false)}
                dashed={pending}
                dim={pending}
              >
                <Txt x={cx + 12} y={249} tone="ink" size={9} bold>PVC data-db-{idx}</Txt>
                <Txt
                  x={cx + 12}
                  y={262}
                  tone={retained ? 'accent' : i === 1 && idx > 0 ? 'faint' : 'weak'}
                  accent={accent}
                  size={8}
                >
                  {pvcStatus(idx)}
                </Txt>
                <Txt x={cx + 12} y={273} tone="faint" size={7.5}>SC: fast · RWO</Txt>
              </Box>

              {/* pv */}
              <Box
                x={cx}
                y={294}
                w={176}
                h={46}
                accent={accent}
                on={(i === 2 && !pending) || retained}
                dashed={pending}
                dim={pending}
              >
                <Txt x={cx + 12} y={311} tone="ink" size={9} bold>PV pv-{idx}</Txt>
                <Txt
                  x={cx + 12}
                  y={326}
                  tone={retained ? 'accent' : pending ? 'faint' : 'weak'}
                  accent={accent}
                  size={8}
                >
                  {pvStatus(idx)}
                </Txt>
                <Txt x={cx + 12} y={337} tone="faint" size={7.5}>1Gi · hostPath/CSI volume</Txt>
              </Box>

              {/* vertical links */}
              <Wire
                d={`M ${center} 218 V 232`}
                prefix={p}
                accent={accent}
                on={i === 2 || retained}
                dim={pending}
              />
              <Wire
                d={`M ${center} 278 V 294`}
                prefix={p}
                accent={accent}
                on={i === 2 || retained}
                dim={pending}
              />
            </g>
          );
        })}

        <Box x={20} y={350} w={600} h={34} accent={accent} on={i >= 1}>
          <Txt x={320} y={371} size={8.5} anchor="middle" tone={i >= 1 ? 'accent' : 'weak'} accent={accent}>
            {ST_STRIP[i]}
          </Txt>
        </Box>
      </KvSvg>
    </VizFrame>
  );
}
