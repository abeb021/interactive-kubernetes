import {
  ActiveRing,
  Block,
  COLORS,
  CellRow,
  FloorFrame,
  HexNode,
  Label,
  Machine,
  MiniLabel,
  PodNode,
  SlabStack,
  Stage,
  Store,
  Wire,
  Zone,
  type LabelTone,
  type V3,
} from '../engine';
import type { VisualProps } from '../registry';

const clamp = (step: number, max: number) => Math.max(0, Math.min(max, step));

type PodStatus = 'idle' | 'ok' | 'warn' | 'bad' | 'active';

function statusColor(status: PodStatus, accent: string): string {
  switch (status) {
    case 'ok':
      return COLORS.ok;
    case 'warn':
      return COLORS.warn;
    case 'bad':
      return COLORS.bad;
    case 'active':
      return accent;
    default:
      return '#555555';
  }
}

/* ───────────────────────── Pod anatomy ───────────────────────── */

export function PodAnatomyVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'A pod is the atomic scheduling unit — containers land on one node under one shared lifecycle',
    'The pause container holds the network namespace; app containers join it and share one pod IP on localhost',
    'Pod phase moves Pending to Running to Ready while containers restart in place and replaced pods get a new IP',
    'Init containers run one at a time to completion, then app containers start and the sidecar joins for the pod lifetime',
    'The manifest binds ports, labels and an emptyDir volume — inspect with describe, logs -c and exec',
  ][s];

  const pauseVisible = s >= 1;
  const initVisible = s >= 3;
  const sidecarVisible = s >= 3;

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'pause sandbox', tone: 'blue' },
        { label: 'containers', tone: 'accent' },
        { label: 'shared volume', tone: 'ok' },
      ]}
      camera={{ pos: [10.4, 9.4, 10.4], target: [-0.1, 0.5, 0.3], zoom: 49 }}
    >
      <Zone
        pos={[-0.3, -0.12, 0.35]}
        size={[5.9, 4.4]}
        label="pod web"
        active={s === 0 || s === 4}
      />
      <FloorFrame
        center={[-0.3, 0.35]}
        size={[6.3, 4.8]}
        active={s === 1 || s === 3}
      />

      {/* shared network namespace ring */}
      <ActiveRing
        pos={[-0.35, 0, 0.25]}
        radius={1.65}
        color={COLORS.blue}
        visible={s <= 1 || s === 4}
      />

      {/* pause container */}
      <Block
        pos={[-0.35, 0, 0.25]}
        size={[0.95, 0.85, 0.95]}
        visible={pauseVisible}
        active={s === 1}
        color={COLORS.bodyAlt}
        radius={0.08}
      >
        <mesh position={[0, 0.862, 0]}>
          <boxGeometry args={[0.62, 0.02, 0.07]} />
          <meshBasicMaterial color={COLORS.blue} />
        </mesh>
        <mesh position={[0.32, 0.88, 0.32]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial color={s === 1 ? accent : COLORS.blue} />
        </mesh>
      </Block>
      <Label
        pos={[-0.35, 1.54, 0.25]}
        text="pause"
        sub={s === 1 ? 'holds netns' : 'sandbox'}
        tone={s === 1 ? 'accent' : 'default'}
        visible={pauseVisible}
      />
      <MiniLabel
        pos={[-0.35, 1.18, 0.25]}
        text="10.4.0.12"
        tone="accent"
        visible={s === 1}
      />

      {/* app container */}
      <Block
        pos={[1.35, 0, -0.75]}
        size={[1.3, 1.2, 1.05]}
        active={s === 0 || s === 4}
        dim={s === 3}
        color={COLORS.body}
        radius={0.085}
      >
        <mesh position={[0, 1.212, 0]}>
          <boxGeometry args={[0.84, 0.022, 0.08]} />
          <meshBasicMaterial color={s >= 2 ? COLORS.ok : accent} />
        </mesh>
        <mesh position={[0.45, 1.28, 0.36]}>
          <sphereGeometry args={[0.06, 10, 10]} />
          <meshBasicMaterial color={s >= 2 ? COLORS.ok : '#555555'} />
        </mesh>
      </Block>
      <Label
        pos={[1.35, 1.98, -0.75]}
        text="nginx"
        sub={s === 4 ? 'logs · exec' : 'app :80'}
        tone={s === 0 || s === 4 ? 'accent' : s >= 2 ? 'ok' : 'default'}
      />
      <MiniLabel
        pos={[1.35, 1.56, -0.75]}
        text="app=web"
        tone="accent"
        visible={s === 4}
      />

      {/* init container */}
      <Block
        pos={[1.55, 0, 1.55]}
        size={[1.2, 0.82, 1.0]}
        visible={initVisible}
        active={s === 3}
        dim={s === 4}
        color={COLORS.bodyAlt}
        radius={0.08}
      >
        <mesh position={[0, 0.832, 0]}>
          <boxGeometry args={[0.76, 0.02, 0.075]} />
          <meshBasicMaterial color={s === 3 ? accent : COLORS.edge} />
        </mesh>
        <mesh position={[0.42, 0.88, 0.34]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial color={s === 3 ? accent : COLORS.ok} />
        </mesh>
      </Block>
      <Label
        pos={[1.55, 1.78, 1.55]}
        text="init-content"
        sub={s === 3 ? 'runs first' : 'completed'}
        tone={s === 3 ? 'accent' : 'muted'}
        visible={initVisible}
      />

      {/* sidecar */}
      <Block
        pos={[-2.25, 0, -0.85]}
        size={[1.1, 0.95, 1.0]}
        visible={sidecarVisible}
        active={s === 3}
        color={COLORS.bodyAlt}
        radius={0.08}
      >
        <mesh position={[0, 0.962, 0]}>
          <boxGeometry args={[0.68, 0.02, 0.07]} />
          <meshBasicMaterial color={s === 3 ? accent : COLORS.ok} />
        </mesh>
        <mesh position={[0.37, 0.99, 0.34]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial color={s === 3 ? accent : COLORS.ok} />
        </mesh>
      </Block>
      <Label
        pos={[-2.25, 1.86, -0.85]}
        text="sidecar"
        sub="proxy · logs"
        tone={s === 3 ? 'accent' : 'default'}
        visible={sidecarVisible}
      />

      {/* shared volume slab */}
      <Block
        pos={[-2.2, 0, 1.5]}
        size={[1.3, 0.4, 0.9]}
        active={s === 4}
        color={COLORS.bodyAlt}
        radius={0.07}
      >
        <mesh position={[0, 0.41, 0]}>
          <boxGeometry args={[0.86, 0.02, 0.08]} />
          <meshBasicMaterial color={COLORS.ok} />
        </mesh>
      </Block>
      <Label
        pos={[-2.2, 1.04, 1.5]}
        text="emptyDir"
        sub="shared volume"
        tone={s === 4 ? 'accent' : 'ok'}
      />

      {/* lifecycle phases */}
      <SlabStack
        pos={[3.25, 0, -0.2]}
        slabSize={[1.15, 0.13, 0.55]}
        gap={0.45}
        visible={s === 2}
        items={[
          { label: 'Pending', tone: 'blue' },
          { label: 'Running', active: true, tone: 'ok' },
          { label: 'Ready', tone: 'ok' },
        ]}
      />

      {/* pause netns wires */}
      <Wire
        from={[-0.1, 0.72, 0.18]}
        to={[0.72, 0.92, -0.4]}
        active={s === 1}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.28}
        visible={s === 1 || s >= 3}
        label={s === 1 ? 'localhost' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[-0.35, 0.86, 0.25]}
        to={[1.25, 0.55, 1.25]}
        active={s === 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.3}
        visible={s === 3}
      />
      <Wire
        from={[-0.85, 0.7, 0.05]}
        to={[-1.75, 0.82, -0.5]}
        active={s === 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.24}
        visible={s === 3}
      />

      {/* init then app */}
      <Wire
        from={[1.35, 0.72, 1.25]}
        to={[1.1, 1.0, -0.35]}
        active={s === 3}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.34}
        visible={s === 3}
        label={s === 3 ? 'init then app' : undefined}
        labelTone="accent"
      />

      {/* shared volume mount */}
      <Wire
        from={[-1.65, 0.32, 1.15]}
        to={[0.95, 0.35, -0.35]}
        active={s === 0 || s === 4}
        color="#555555"
        packets={1}
        speed={0.45}
        bend={0.22}
        visible={s === 0 || s === 4}
        label={s === 0 ? 'mount' : s === 4 ? '/work' : undefined}
        labelTone="ok"
      />
    </Stage>
  );
}

/* ───────────────────────── Labels and selectors ───────────────────────── */

export function LabelsVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'Labels are selectable key/value pairs on every object — annotations store metadata but cannot be selected',
    'Selectors AND comma-separated terms: app=web matches two pods while app=api is excluded from the filter',
    'A Service and a ReplicaSet consume the same selector, tracking only matching ready pods in their namespace',
    'Namespaces scope names, RBAC and ResourceQuota; Nodes and PersistentVolumes stay cluster-scoped',
    'Namespaces do not isolate traffic by default, but a Service selector only matches pods in its own namespace',
  ][s];

  const defaultPods: {
    name: string;
    pos: V3;
    chips: [string, string];
    active: boolean;
    chipTone: LabelTone;
  }[] = [
    {
      name: 'web-a',
      pos: [-2.6, 0, -0.8] as V3,
      chips: ['app=web', 'env=prod'],
      active: s === 0 || s === 1 || s === 2 || s === 4,
      chipTone: s === 0 || s === 1 || s === 2 || s === 4 ? 'accent' : 'default',
    },
    {
      name: 'web-b',
      pos: [-0.5, 0, -1.0] as V3,
      chips: ['app=web', 'env=staging'],
      active: s === 1 || s === 2 || s === 4,
      chipTone: s === 1 || s === 2 || s === 4 ? 'accent' : 'default',
    },
    {
      name: 'api-c',
      pos: [-2.4, 0, 1.35] as V3,
      chips: ['app=api', 'env=prod'],
      active: false,
      chipTone: s === 1 || s === 2 || s === 4 ? 'muted' : 'default',
    },
  ];

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'matched', tone: 'accent' },
        { label: 'excluded', tone: 'default' },
        { label: 'namespace', tone: 'blue' },
      ]}
      camera={{ pos: [10.4, 9.4, 10.4], target: [0.2, 0.45, 0], zoom: 48 }}
    >
      <FloorFrame
        center={[-0.9, 0.3]}
        size={[5.8, 4.6]}
        label="ns/default"
        active={s === 3 || s === 4}
      />
      <FloorFrame
        center={[3.15, -1.7]}
        size={[2.5, 2.8]}
        label="ns/staging"
        active={s === 3 || s === 4}
      />

      {/* default namespace pods */}
      {defaultPods.map((pod) => (
        <group key={pod.name}>
          <PodNode
            pos={pod.pos}
            size={[0.68, 0.62, 0.68]}
            label={pod.name}
            active={pod.active}
            dim={s === 3 || (pod.name === 'api-c' && (s === 1 || s === 2 || s === 4))}
            status={pod.active ? 'ok' : 'idle'}
            labelVisible={s !== 3}
          />
          <MiniLabel
            pos={[pod.pos[0], 1.68, pod.pos[2]]}
            text={pod.chips[0]}
            tone={s === 3 ? 'muted' : pod.chipTone}
            visible={s !== 3}
          />
          <MiniLabel
            pos={[pod.pos[0], 2.14, pod.pos[2]]}
            text={pod.chips[1]}
            tone={s === 3 ? 'muted' : pod.chipTone}
            visible={s !== 3 && s <= 1}
          />
        </group>
      ))}

      {/* staging namespace pod with identical labels */}
      <PodNode
        pos={[3.1, 0, -1.9]}
        size={[0.68, 0.62, 0.68]}
        label="web-s"
        active={false}
        dim={s === 1 || s === 2 || s === 3}
        status={s === 4 ? 'warn' : 'idle'}
        tone={s === 4 ? 'warn' : 'default'}
        labelTone={s === 4 ? 'warn' : undefined}
        labelVisible={s !== 3}
      />
      <MiniLabel
        pos={[3.1, 1.68, -1.9]}
        text="app=web"
        tone={s === 3 ? 'muted' : s === 4 ? 'warn' : s === 1 || s === 2 ? 'muted' : 'default'}
        visible={s !== 3}
      />
      <MiniLabel
        pos={[3.1, 2.14, -1.9]}
        text="env=prod"
        tone={s === 3 ? 'muted' : s === 4 ? 'warn' : s === 1 || s === 2 ? 'muted' : 'default'}
        visible={s !== 3 && s <= 1}
      />

      {/* selector filter */}
      <HexNode
        pos={[3.5, 0, 1.6]}
        radius={0.55}
        height={0.45}
        label="selector"
        sub="app=web"
        active={s === 1}
        visible={s === 1}
        tone="accent"
        labelTone="accent"
      />
      <Wire
        from={[3.35, 0.55, 1.45]}
        to={[-2.2, 0.78, -0.55]}
        active={s === 1}
        color="#555555"
        packets={1}
        speed={0.52}
        bend={0.52}
        visible={s === 1}
        label={s === 1 ? 'match' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[3.35, 0.55, 1.55]}
        to={[-0.2, 0.78, -0.75]}
        active={s === 1}
        color="#555555"
        packets={1}
        speed={0.58}
        bend={0.38}
        visible={s === 1}
      />

      {/* Service consuming selector */}
      <HexNode
        pos={[0.9, 0, 0.9]}
        radius={0.62}
        height={0.56}
        label="svc/web"
        sub={s === 4 ? 'default ns' : 'ClusterIP'}
        active={s === 2 || s === 4}
        visible={s === 2 || s === 4}
        tone={s === 2 || s === 4 ? 'ok' : 'default'}
        labelTone={s === 2 || s === 4 ? 'ok' : 'default'}
      />
      <Wire
        from={[0.5, 0.6, 0.6]}
        to={[-2.2, 0.8, -0.55]}
        active={s === 2 || s === 4}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.4}
        visible={s === 2 || s === 4}
        label={s === 2 ? 'endpoints' : undefined}
        labelTone="ok"
      />
      <Wire
        from={[0.55, 0.6, 0.8]}
        to={[-0.2, 0.8, -0.75]}
        active={s === 2 || s === 4}
        color="#555555"
        packets={1}
        speed={0.6}
        bend={0.26}
        visible={s === 2 || s === 4}
      />
      <Wire
        from={[1.3, 0.5, 0.7]}
        to={[2.85, 0.75, -1.55]}
        active={false}
        color={COLORS.bad}
        packets={0}
        bend={0.24}
        visible={s === 4}
        label={s === 4 ? 'other ns' : undefined}
        labelTone="bad"
      />
      <Wire
        from={[2.75, 0.82, -1.65]}
        to={[-2.2, 0.82, -0.65]}
        active={s === 4}
        color={COLORS.blue}
        packets={1}
        speed={0.45}
        bend={0.72}
        visible={s === 4}
        label={s === 4 ? 'cross-ns' : undefined}
        labelTone="accent"
      />

      {/* ReplicaSet consuming selector */}
      <Machine
        pos={[1.2, 0, -1.2]}
        size={[1.15, 0.7, 0.92]}
        label="rs/web"
        sub="selector app=web"
        active={s === 2}
        visible={s === 2}
        status={s === 2 ? 'active' : 'idle'}
      />
      <Wire
        from={[0.75, 0.55, -1.05]}
        to={[-2.15, 0.78, -0.6]}
        active={s === 2}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.36}
        visible={s === 2}
      />
      <Wire
        from={[0.8, 0.5, -1.0]}
        to={[-0.15, 0.78, -0.8]}
        active={s === 2}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.22}
        visible={s === 2}
      />

      {/* namespace quota */}
      <Machine
        pos={[0.9, 0, 0.9]}
        size={[1.15, 0.75, 0.95]}
        label="quota"
        sub="6 / 10 CPU"
        active={s === 3}
        visible={s === 3}
        status={s === 3 ? 'active' : 'idle'}
      />

      {/* cluster-scoped resources outside namespaces */}
      <Store
        pos={[3.5, 0, 1.6]}
        radius={0.48}
        height={0.7}
        label="node / pv"
        sub="cluster-scoped"
        active={s === 3}
        visible={s === 3}
        tone="blue"
        labelTone={s === 3 ? 'accent' : 'default'}
      />
    </Stage>
  );
}

/* ───────────────────────── Rollout ───────────────────────── */

function PodSlot({
  pos,
  state,
  active = false,
  visible = true,
  accent,
}: {
  pos: V3;
  state: 'ok' | 'warn' | 'bad' | 'idle';
  active?: boolean;
  visible?: boolean;
  accent: string;
}) {
  const led =
    state === 'ok'
      ? COLORS.ok
      : state === 'warn'
        ? COLORS.warn
        : state === 'bad'
          ? COLORS.bad
          : COLORS.edge;
  return (
    <Block
      pos={pos}
      size={[0.56, 0.5, 0.56]}
      color={state === 'bad' ? '#3a2525' : COLORS.body}
      active={active}
      visible={visible}
      dim={state === 'idle'}
      radius={0.06}
    >
      <mesh position={[0, 0.512, 0]}>
        <boxGeometry args={[0.32, 0.02, 0.07]} />
        <meshBasicMaterial color={state === 'idle' ? accent : led} />
      </mesh>
      <mesh position={[0.17, 0.46, 0.17]}>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshBasicMaterial color={led} />
      </mesh>
    </Block>
  );
}

export function RolloutVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'A Deployment owns a ReplicaSet per template revision; each ReplicaSet keeps four interchangeable pods running',
    'RollingUpdate with maxSurge 1 and maxUnavailable 0 adds one new pod before removing any old capacity',
    'Old pods scale down only after new pods pass readiness — an unready pod stalls the rollout',
    'Old ReplicaSets are kept for fast rollback; rollout undo scales revision 1 back up and v2 to zero',
    'A stuck rollout leaves new pods unready while old pods hold full capacity until the deadline or an undo',
  ][s];

  const v1Center: V3 = [2.0, 0, -1.55];
  const v2Center: V3 = [2.0, 0, 1.55];
  const slotOffsets: V3[] = [
    [-0.55, 0, -0.5],
    [0.55, 0, -0.5],
    [-0.55, 0, 0.5],
    [0.55, 0, 0.5],
  ];
  const v1States: ('ok' | 'warn' | 'bad' | 'idle')[] = [
    'ok',
    'ok',
    'ok',
    s === 2 ? 'idle' : 'ok',
  ];
  const v1Visible = [true, true, true, s !== 2];
  const v2States: ('ok' | 'warn' | 'bad' | 'idle')[] = [
    s === 1 ? 'warn' : s === 2 ? 'ok' : s === 4 ? 'bad' : 'idle',
    s === 2 ? 'warn' : s === 4 ? 'bad' : 'idle',
    'idle',
    'idle',
  ];
  const v2Visible = [
    s === 1 || s === 2 || s === 4,
    s === 2,
    false,
    false,
  ];

  const v1Sub = s === 2 ? '3/4 ready' : '4/4 ready';
  const v2Sub =
    s === 1
      ? '1/4 · unready'
      : s === 2
        ? '1 ready · 1 new'
        : s === 3
          ? 'scaled to 0'
          : s === 4
            ? '1/4 · failing'
            : '4/4 ready';

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'old revision', tone: 'blue' },
        { label: 'new revision', tone: 'accent' },
        { label: 'ready', tone: 'ok' },
        { label: 'unready', tone: 'warn' },
      ]}
      camera={{ pos: [10.4, 9.4, 10.4], target: [0, 0.5, 0], zoom: 48 }}
    >
      <Zone
        pos={[v1Center[0], -0.12, v1Center[2]]}
        size={[1.95, 1.95]}
        active={s === 0 || s === 3}
      />
      <Zone
        pos={[v2Center[0], -0.12, v2Center[2]]}
        size={[1.95, 1.95]}
        active={s === 1 || s === 2 || s === 4}
      />

      <Machine
        pos={[-3.25, 0, 0.55]}
        size={[1.35, 1.0, 1.15]}
        label="deployment"
        sub={
          s === 0
            ? 'web · v1'
            : s === 1
              ? 'RollingUpdate'
              : s === 2
                ? 'awaiting ready'
                : s === 3
                  ? 'undo to rev 1'
                  : 'stalled'
        }
        active={s === 0 || s === 1 || s === 3}
        status={s === 4 ? 'warn' : s === 3 || s === 0 ? 'active' : 'ok'}
        tone={s === 4 ? 'warn' : 'default'}
      />

      <Machine
        pos={[-0.75, 0, -1.55]}
        size={[1.2, 0.78, 1.0]}
        label="rs v1"
        sub={v1Sub}
        active={s === 0 || s === 3}
        status={s === 0 || s === 3 ? 'active' : 'ok'}
        tone="blue"
      />
      <Machine
        pos={[-0.75, 0, 1.55]}
        size={[1.2, 0.78, 1.0]}
        label="rs v2"
        sub={v2Sub}
        active={s === 1 || s === 2 || s === 4}
        visible={s >= 1}
        dim={s === 3}
        status={s === 4 ? 'bad' : s === 1 || s === 2 ? 'warn' : s === 3 ? 'idle' : 'ok'}
        tone={s === 4 ? 'bad' : s === 3 ? 'default' : 'accent'}
      />

      {/* old revision pods */}
      {slotOffsets.map((offset, i) => (
        <PodSlot
          key={`v1-${i}`}
          pos={[v1Center[0] + offset[0], 0, v1Center[2] + offset[2]]}
          state={v1States[i]}
          active={s === 0 || s === 3}
          visible={v1Visible[i]}
          accent={accent}
        />
      ))}

      {/* new revision pods */}
      {slotOffsets.map((offset, i) => (
        <PodSlot
          key={`v2-${i}`}
          pos={[v2Center[0] + offset[0], 0, v2Center[2] + offset[2]]}
          state={v2States[i]}
          active={(s === 1 && i === 0) || (s === 2 && i === 1) || (s === 4 && i === 0)}
          visible={v2Visible[i]}
          accent={accent}
        />
      ))}

      {/* ownership wires */}
      <Wire
        from={[-2.55, 0.62, 0.45]}
        to={[-1.35, 0.52, -1.15]}
        active={s === 0 || s === 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.34}
        label={s === 0 ? 'owns' : s === 3 ? 'undo' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[-2.5, 0.7, 0.72]}
        to={[-1.35, 0.52, 1.2]}
        active={s === 1 || s === 2 || s === 4}
        color="#555555"
        packets={1}
        speed={0.52}
        bend={0.42}
        visible={s >= 1}
        label={s === 1 ? 'rollout' : s === 4 ? 'stalled' : undefined}
        labelTone={s === 4 ? 'warn' : 'accent'}
      />
      <Wire
        from={[-0.15, 0.5, -1.55]}
        to={[1.4, 0.32, -1.55]}
        active={s === 0 || s === 3}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.2}
      />
      <Wire
        from={[-0.15, 0.5, 1.55]}
        to={[1.4, 0.32, 1.55]}
        active={s === 1 || s === 2 || s === 4}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.2}
        visible={s >= 1 && s !== 3}
        label={s === 1 ? 'surge +1' : s === 2 ? 'ready gate' : s === 4 ? 'unready' : undefined}
        labelTone={s === 4 ? 'bad' : 'accent'}
      />

      {/* surge budget + failure chips */}
      <MiniLabel
        pos={[2.0, 1.05, -1.55]}
        text="maxUnavailable 0"
        tone="muted"
        visible={s === 1}
      />
      <MiniLabel
        pos={[2.0, 1.05, 1.55]}
        text="maxSurge 1"
        tone="accent"
        visible={s === 1}
      />
      <MiniLabel
        pos={[2.0, 1.22, 1.55]}
        text="CrashLoopBackOff"
        tone="bad"
        visible={s === 4}
      />
    </Stage>
  );
}

/* ───────────────────────── ConfigMap / Secret ───────────────────────── */

export function ConfigVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'ConfigMaps and Secrets are namespaced key/value objects — base64 inside a Secret is encoding, not encryption',
    'Env vars are snapshotted at container start; volume files are refreshed by kubelet on its sync interval',
    'Secrets are protected by RBAC and encryption at rest with a KMS or local provider — not by base64 alone',
    'A projected volume merges ConfigMap, Secret and service account token files into one read-only directory',
    'When config drives env vars, change the pod template (checksum) so a new ReplicaSet rolls fresh pods',
  ][s];

  const podPos: V3 = [0.6, 0, -0.75];
  const newPodPos: V3 = [2.45, 0, -2.0];
  const volPos: V3 = [2.55, 0, 0.45];
  const cmPos: V3 = [-2.9, 0, -1.25];
  const secPos: V3 = [-2.9, 0, 1.0];
  const kubeletPos: V3 = [0.9, 0, 2.35];

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'ConfigMap', tone: 'accent' },
        { label: 'Secret', tone: 'violet' },
        { label: 'frozen env', tone: 'warn' },
        { label: 'live file', tone: 'ok' },
      ]}
      camera={{ pos: [10.2, 9.2, 10.2], target: [0.1, 0.45, 0.2], zoom: 48 }}
    >
      <FloorFrame center={[0.0, 0.1]} size={[7.4, 4.4]} active={s === 3} />

      {/* ConfigMap */}
      <Store
        pos={cmPos}
        radius={0.6}
        height={1.0}
        label="ConfigMap"
        sub={
          s === 0
            ? 'non-sensitive'
            : s === 1
              ? 'data v2'
              : s === 3
                ? 'projected src'
                : s === 4
                  ? 'checksum v2'
                  : 'web-config'
        }
        active={s === 0 || s === 1 || s === 3 || s === 4}
        status={s === 0 || s === 1 || s === 3 || s === 4 ? 'active' : 'ok'}
        tone={s === 0 || s === 1 || s === 3 || s === 4 ? 'accent' : 'default'}
      />

      {/* Secret */}
      <HexNode
        pos={secPos}
        radius={0.58}
        height={0.56}
        label="Secret"
        sub={s === 0 ? 'base64 data' : s === 2 ? 'KMS · RBAC' : 'web-tls'}
        active={s === 2}
        tone="violet"
        labelTone={s === 2 ? 'accent' : 'default'}
      />
      <ActiveRing pos={secPos} radius={1.05} color={COLORS.ok} visible={s === 2} />
      <MiniLabel
        pos={[secPos[0], 1.66, secPos[2]]}
        text="encrypted at rest"
        tone="ok"
        visible={s === 2}
      />

      {/* pod */}
      <Machine
        pos={podPos}
        size={[1.5, 1.05, 1.25]}
        label="pod/web"
        sub={
          s === 0
            ? 'mounts config'
            : s === 1
              ? 'env snapshot'
              : s === 2
                ? 'reads secret'
                : s === 3
                  ? 'projected files'
                  : 'terminating'
        }
        active={s === 1}
        dim={s === 4}
        status={s === 4 ? 'warn' : s === 1 || s === 3 ? 'active' : 'ok'}
        tone={s === 4 ? 'warn' : 'default'}
      />

      {/* replacement pod for rollout step */}
      <Machine
        pos={newPodPos}
        size={[1.35, 0.95, 1.15]}
        label="web-new"
        sub="restarted"
        active={s === 4}
        visible={s === 4}
        status={s === 4 ? 'ok' : 'idle'}
        tone="ok"
      />

      {/* env var chip */}
      <MiniLabel
        pos={[podPos[0], 1.4, podPos[2]]}
        text="env v1 · frozen"
        tone="warn"
        visible={s === 1}
      />
      <MiniLabel
        pos={[newPodPos[0], 1.38, newPodPos[2]]}
        text="env v2"
        tone="ok"
        visible={s === 4}
      />

      {/* mounted volume block */}
      <Block
        pos={volPos}
        size={[1.05, 0.72, 0.9]}
        visible={s !== 3}
        active={s === 1}
        color={COLORS.bodyAlt}
        radius={0.08}
      >
        <mesh position={[0, 0.732, 0]}>
          <boxGeometry args={[0.7, 0.02, 0.07]} />
          <meshBasicMaterial color={COLORS.ok} />
        </mesh>
      </Block>
      <Label
        pos={[volPos[0], 1.62, volPos[2]]}
        text="volume"
        sub="/etc/web"
        tone={s === 1 ? 'accent' : 'default'}
        visible={s !== 3}
      />
      <MiniLabel
        pos={[volPos[0], 1.02, volPos[2]]}
        text="app.conf v2"
        tone="ok"
        visible={s === 1}
      />

      {/* projected volume layers */}
      <SlabStack
        pos={volPos}
        slabSize={[1.3, 0.15, 0.92]}
        gap={0.32}
        visible={s === 3}
        items={[
          { label: 'ConfigMap', active: true, tone: 'accent' },
          { label: 'Secret', tone: 'violet' },
          { label: 'token', tone: 'blue' },
        ]}
      />
      <Label
        pos={[volPos[0], 1.95, volPos[2]]}
        text="projected"
        sub="read only"
        tone="accent"
        visible={s === 3}
      />

      {/* kubelet */}
      <Machine
        pos={kubeletPos}
        size={[1.25, 0.75, 1.0]}
        label="kubelet"
        sub={s === 3 ? 'sync projected' : 'sync every 60s'}
        active={s === 1 || s === 3}
        status={s === 1 || s === 3 ? 'active' : 'idle'}
      />

      {/* object wires */}
      <Wire
        from={[-2.35, 0.72, -1.15]}
        to={[0.15, 0.88, -0.55]}
        active={s === 1}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.38}
        visible={s === 0 || s === 1}
        label={s === 1 ? 'envFrom' : undefined}
        labelTone="warn"
      />
      <Wire
        from={[-2.35, 0.8, 1.0]}
        to={[0.1, 0.86, -0.35]}
        active={false}
        color="#555555"
        packets={0}
        bend={0.34}
        visible={s === 0}
      />
      <Wire
        from={[-2.35, 0.66, -1.05]}
        to={[2.05, 0.5, 0.25]}
        active={s === 1 || s === 3}
        color="#555555"
        packets={1}
        speed={0.48}
        bend={0.42}
        visible={s === 1 || s === 3}
      />
      <Wire
        from={[-2.4, 0.62, 1.05]}
        to={[2.05, 0.42, 0.65]}
        active={s === 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.46}
        visible={s === 3}
      />
      <Wire
        from={[2.0, 0.42, 0.15]}
        to={[0.95, 0.72, -0.45]}
        active={s === 1 || s === 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.18}
        visible={s === 1 || s === 3}
      />
      <Wire
        from={[0.85, 0.68, 2.15]}
        to={[2.35, 0.45, 0.7]}
        active={s === 1 || s === 3}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.3}
        visible={s === 1 || s === 3}
        label={s === 1 ? 'sync' : undefined}
        labelTone="ok"
      />
      <Wire
        from={[-2.35, 0.72, -1.1]}
        to={[2.1, 0.8, -1.85]}
        active={s === 4}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.5}
        visible={s === 4}
        label={s === 4 ? 'checksum' : undefined}
        labelTone="accent"
      />
    </Stage>
  );
}

/* ───────────────────────── Probes ───────────────────────── */

export function ProbesVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'Readiness gates traffic without restarting; liveness restarts a failed container in place; startup delays both',
    'Kubelet runs HTTP, TCP, exec or gRPC probes on timing — startup probes gate liveness and readiness until boot',
    'After failureThreshold liveness failures kubelet restarts the container inside the same pod and keeps its IP',
    'A readiness failure removes the pod from EndpointSlices — no restart, just traffic drained until it passes again',
    'On deletion the pod leaves endpoints, preStop runs, then SIGTERM and a 30s grace period end in SIGKILL',
  ][s];

  const podPos: V3 = [-0.5, 0, 0.0];
  const kubeletPos: V3 = [-3.3, 0, -1.35];
  const endpointPos: V3 = [2.8, 0, -1.25];
  const startupPos: V3 = [-2.1, 0, 2.0];
  const livenessPos: V3 = [-0.45, 0, 2.35];
  const readinessPos: V3 = [1.2, 0, 2.45];

  const podStatus: PodStatus = s === 0 ? 'ok' : s === 2 ? 'bad' : s === 4 ? 'warn' : 'warn';
  const podSub = ['healthy', 'starting', 'restarting', 'unready', 'terminating'][s];
  const podTone = s === 0 ? 'ok' : s === 2 ? 'bad' : 'warn';
  const podLabelTone = s === 0 ? 'ok' : s === 2 ? 'bad' : 'warn';

  const probeState = (which: 'startup' | 'liveness' | 'readiness'): PodStatus => {
    if (s === 0) return 'ok';
    if (s === 1) return which === 'startup' ? 'active' : 'idle';
    if (s === 2) return which === 'liveness' ? 'bad' : 'idle';
    if (s === 3) return which === 'readiness' ? 'bad' : 'idle';
    return 'idle';
  };
  const accentProbe = (which: 'startup' | 'liveness' | 'readiness') =>
    (s === 1 && which === 'startup') || (s === 2 && which === 'liveness') || (s === 3 && which === 'readiness');
  const dimProbe = (which: 'startup' | 'liveness' | 'readiness') =>
    s === 4 || (s >= 1 && s <= 3 && !accentProbe(which));

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'startup', tone: 'blue' },
        { label: 'liveness', tone: 'warn' },
        { label: 'readiness', tone: 'ok' },
        { label: 'endpoints', tone: 'accent' },
      ]}
      camera={{ pos: [10.2, 9.2, 10.2], target: [0, 0.45, 0.1], zoom: 48 }}
    >
      <PodNode
        pos={podPos}
        size={[1.25, 1.05, 1.15]}
        label="api"
        sub={podSub}
        active={s === 0 || s === 2}
        dim={s === 4}
        status={podStatus}
        tone={podTone}
        labelTone={podLabelTone}
      />

      <Machine
        pos={kubeletPos}
        size={[1.3, 0.82, 1.05]}
        label="kubelet"
        sub="runs probes"
        active={s >= 1}
        status={s >= 1 ? 'active' : 'idle'}
      />

      <HexNode
        pos={endpointPos}
        radius={0.62}
        height={0.56}
        label="endpoints"
        sub={
          s === 0
            ? '1 ready'
            : s === 4
              ? 'draining'
              : '0 ready'
        }
        active={s === 0}
        tone={s === 0 ? 'ok' : 'warn'}
        labelTone={s === 0 ? 'ok' : 'warn'}
      />

      {/* probe blocks */}
      <Machine
        pos={startupPos}
        size={[0.95, 0.55, 0.8]}
        label="startup"
        sub={s === 1 ? '2s × 30' : 'boot gate'}
        active={s === 1}
        dim={dimProbe('startup')}
        status={probeState('startup')}
        tone="blue"
      />
      <Machine
        pos={livenessPos}
        size={[0.95, 0.55, 0.8]}
        label="liveness"
        sub={s === 1 || s === 2 ? '10s × 3' : 'restart'}
        active={s === 2}
        dim={dimProbe('liveness')}
        status={probeState('liveness')}
        tone="warn"
      />
      <Machine
        pos={readinessPos}
        size={[0.95, 0.55, 0.8]}
        label="readiness"
        sub={s === 1 || s === 3 ? '5s × 2' : 'traffic'}
        active={s === 3}
        dim={dimProbe('readiness')}
        status={probeState('readiness')}
        tone="ok"
      />

      {/* probe paths through each probe mechanism */}
      <Wire
        from={[-2.8, 0.72, -1.0]}
        to={[-0.85, 0.82, -0.05]}
        via={[-2.1, 1.35, 2.0]}
        active={s === 1}
        color="#555555"
        packets={1}
        speed={0.58}
        visible={s === 1}
        label={s === 1 ? 'startup gate' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[-2.8, 0.72, -1.0]}
        to={[-0.85, 0.82, 0.05]}
        via={[-0.45, 1.35, 2.35]}
        active={s === 2}
        color="#555555"
        packets={1}
        speed={0.58}
        visible={s === 2}
        label={s === 2 ? 'fail ×3' : undefined}
        labelTone="bad"
      />
      <Wire
        from={[-2.8, 0.72, -1.0]}
        to={[-0.75, 0.82, 0.1]}
        via={[1.2, 1.35, 2.45]}
        active={s === 3}
        color="#555555"
        packets={1}
        speed={0.58}
        visible={s === 3}
        label={s === 3 ? 'readiness fail' : undefined}
        labelTone="bad"
      />
      <Wire
        from={[-2.8, 0.72, -1.0]}
        to={[-0.85, 0.88, 0.05]}
        via={[-1.4, 1.5, 1.4]}
        active={s === 4}
        color="#555555"
        packets={1}
        speed={0.58}
        visible={s === 4}
        label={s === 4 ? 'SIGTERM' : undefined}
        labelTone="warn"
      />

      {/* pod -> endpoints */}
      <Wire
        from={[0.0, 0.85, -0.2]}
        to={[2.25, 0.62, -0.95]}
        active={s === 0}
        color={s === 3 || s === 4 ? COLORS.bad : '#555555'}
        packets={s === 0 ? 1 : 0}
        speed={0.5}
        bend={0.3}
        label={
          s === 0
            ? 'routed'
            : s === 3
              ? 'removed'
              : s === 4
                ? 'drained'
                : undefined
        }
        labelTone={s === 0 ? 'ok' : s === 3 ? 'bad' : s === 4 ? 'warn' : 'muted'}
      />

      <MiniLabel
        pos={[0.3, 1.5, -0.8]}
        text={s === 2 ? 'restarts 1' : s === 3 ? 'restarts 0' : 'grace 30s'}
        tone={s === 2 ? 'bad' : s === 3 ? 'ok' : 'warn'}
        visible={s === 2 || s === 3 || s === 4}
      />
    </Stage>
  );
}

/* ───────────────────────── Resources, QoS, scheduling ───────────────────────── */

export function ResourcesVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 5);
  const caption = [
    'Requests reserve capacity for the scheduler; limits cap runtime — CPU overage throttles, memory overage is OOMKilled',
    'QoS follows from requests vs limits: Guaranteed equals limits, Burstable partially set, BestEffort evicted first',
    'The scheduler filters nodes by free requests — api, db and cache fill 4/4 CPU so web stays Pending',
    'Affinity and topology spread place replicas across failure domains — zone-a and zone-b each get an api pod',
    'Taints repel pods without a matching toleration; pairing a toleration with affinity pins a workload to node-2',
    'A high-priority pod can preempt lower-priority victims on a node, marking them for deletion so it can bind',
  ][s];

  const cpuUsed = [2, 2, 4, 2, 2, 2][s];
  const memUsed = [1, 2, 3, 1, 1, 1][s];
  const cpuActive = Array.from({ length: cpuUsed }, (_, i) => i);
  const cpuGhost = Array.from({ length: 4 - cpuUsed }, (_, i) => i + cpuUsed);
  const memActive = Array.from({ length: memUsed }, (_, i) => i);
  const memGhost = Array.from({ length: 4 - memUsed }, (_, i) => i + memUsed);

  const node2Visible = s === 3 || s === 4;
  const schedulerPos: V3 = [-3.6, 0, -1.1];

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'requests', tone: 'accent' },
        { label: 'memory', tone: 'ok' },
        { label: 'Pending', tone: 'warn' },
        { label: 'OOM / preempt', tone: 'bad' },
      ]}
      camera={{ pos: [10.4, 9.4, 10.4], target: [0, 0.45, 0.1], zoom: 47 }}
    >
      <Zone
        pos={[-0.4, -0.12, 0.35]}
        size={[5.1, 4.0]}
        label={s >= 3 && s <= 4 ? 'node-1 · zone-a' : 'node-1'}
        active={s === 2 || s === 3 || s === 5}
      />
      <Zone
        pos={[3.3, -0.12, -1.3]}
        size={[2.1, 2.2]}
        label="node-2 · zone-b"
        active={s === 3 || s === 4}
        visible={node2Visible}
      />

      {/* capacity bars */}
      <CellRow
        start={[-2.55, 0, -1.15]}
        count={4}
        size={[0.34, 0.28, 0.36]}
        gap={0.06}
        axis="x"
        active={cpuActive}
        ghost={cpuGhost}
        showIndices={false}
        showValues={false}
        activeTone="accent"
      />
      <MiniLabel
        pos={[-2.55, 0.7, -1.15]}
        text={`CPU ${cpuUsed}/4`}
        tone={cpuUsed === 4 ? 'warn' : 'accent'}
      />
      <CellRow
        start={[-2.55, 0, 0.15]}
        count={4}
        size={[0.34, 0.28, 0.36]}
        gap={0.06}
        axis="x"
        active={memActive}
        ghost={memGhost}
        showIndices={false}
        showValues={false}
        activeTone="ok"
      />
      <MiniLabel
        pos={[-1.35, 0.7, 0.15]}
        text={`MEM ${memUsed * 2}/8Gi`}
        tone="ok"
      />

      <Machine
        pos={schedulerPos}
        size={[1.25, 0.82, 1.05]}
        label="scheduler"
        sub={s === 2 ? 'filter · score' : s === 5 ? 'preempt' : 'requests only'}
        active={s === 2 || s === 5}
        dim={s === 3 || s === 4}
        status={s === 2 || s === 5 ? 'active' : 'idle'}
      />

      {/* step 0: requests vs limits, throttled CPU + OOMKilled memory */}
      <PodNode
        pos={[0.85, 0, 0.1]}
        label="api"
        sub={s === 0 ? 'CPU throttled' : s === 1 ? 'Burstable' : s === 2 ? '2 CPU' : s === 3 ? 'zone-a' : 'running'}
        active={s === 0 || s === 3}
        visible={s <= 4}
        status={s === 0 ? 'warn' : s === 3 ? 'active' : 'ok'}
        tone={s === 0 ? 'warn' : 'default'}
        labelTone={s === 0 ? 'warn' : s === 3 ? 'accent' : 'default'}
        size={s >= 2 ? [0.68, 0.58, 0.68] : [0.72, 0.62, 0.72]}
      />
      <PodNode
        pos={[1.75, 0, 1.45]}
        label="mem-hog"
        sub="OOMKilled 137"
        visible={s === 0}
        dim
        status="bad"
        tone="bad"
        labelTone="bad"
      />
      <SlabStack
        pos={[0.1, 0, 1.45]}
        slabSize={[1.35, 0.15, 0.78]}
        gap={0.38}
        visible={s === 0}
        items={[
          { label: 'req 2c · 2Gi', active: true, tone: 'accent' },
          { label: 'lim 3c · 4Gi', tone: 'warn' },
        ]}
      />

      {/* step 1: QoS classes */}
      <PodNode
        pos={[0.1, 0, 1.4]}
        label="db"
        sub={s === 1 ? 'Guaranteed' : s === 2 ? '1 CPU' : 'running'}
        visible={s === 1 || s === 2}
        active={s === 1}
        status={s === 1 ? 'active' : 'ok'}
        tone="ok"
        labelTone={s === 1 ? 'accent' : 'ok'}
      />
      <PodNode
        pos={[1.75, 0, 1.45]}
        label="batch"
        sub={s === 1 ? 'BestEffort' : 'preempted'}
        visible={s === 1 || s === 5}
        active={false}
        dim={s === 5}
        status={s === 1 ? 'warn' : s === 5 ? 'bad' : 'idle'}
        tone={s === 1 ? 'warn' : 'bad'}
        labelTone={s === 1 ? 'warn' : 'bad'}
      />
      <MiniLabel
        pos={[2.1, 1.32, 0.7]}
        text="evict 1st"
        tone="warn"
        visible={s === 1}
      />

      {/* step 2: cache fills the node, web stays Pending */}
      <PodNode
        pos={[1.75, 0, 1.45]}
        label="cache"
        sub="1 CPU"
        visible={s === 2}
        status="ok"
      />
      <PodNode
        pos={[-1.9, 0, 2.7]}
        label="web"
        sub="Pending"
        visible={s === 2}
        active
        status="warn"
        tone="warn"
        labelTone="warn"
      />
      <Wire
        from={[-2.9, 0.78, -1.0]}
        to={[-2.2, 0.55, 0.9]}
        via={[-3.1, 1.55, 0.15]}
        active={s === 2}
        color="#555555"
        packets={1}
        speed={0.55}
        visible={s === 2}
        label={s === 2 ? 'Insufficient cpu' : undefined}
        labelTone="bad"
      />

      {/* step 3: spread across zones */}
      <PodNode
        pos={[3.3, 0, -1.3]}
        label="api-b"
        sub="zone-b"
        visible={s === 3}
        active
        status="ok"
        tone="ok"
        labelTone="accent"
      />
      <MiniLabel
        pos={[3.95, 1.42, -1.95]}
        text="maxSkew 1"
        tone="accent"
        visible={s === 3}
      />

      {/* step 4: taint and toleration */}
      <PodNode
        pos={[3.3, 0, -1.3]}
        label="gpu"
        sub="tolerates gpu"
        visible={s === 4}
        active
        status="ok"
        tone="ok"
        labelTone="accent"
      />
      <MiniLabel
        pos={[3.95, 1.42, -1.95]}
        text="gpu:NoSchedule"
        tone="warn"
        visible={s === 4}
      />

      {/* step 5: preemption */}
      <PodNode
        pos={[0.85, 0, 0.1]}
        label="critical"
        sub="priority 1M"
        visible={s === 5}
        active
        status="ok"
        tone="ok"
        labelTone="accent"
      />
      <Wire
        from={[-2.85, 0.78, -0.95]}
        to={[-0.2, 0.6, 0.2]}
        via={[-2.0, 1.55, -0.5]}
        active={s === 5}
        color="#555555"
        packets={1}
        speed={0.58}
        visible={s === 5}
        label={s === 5 ? 'preempt' : undefined}
        labelTone="accent"
      />
    </Stage>
  );
}

/* ───────────────────────── StatefulSets and storage ───────────────────────── */

function StatefulPod({
  pos,
  name,
  sub,
  accent,
  active = false,
  visible = true,
  dim = false,
  status = 'ok',
  pvcTone = 'ok',
}: {
  pos: V3;
  name: string;
  sub: string;
  accent: string;
  active?: boolean;
  visible?: boolean;
  dim?: boolean;
  status?: PodStatus;
  pvcTone?: 'ok' | 'warn' | 'bad';
}) {
  const led = statusColor(status, accent);
  const pvcEdge =
    pvcTone === 'warn' ? COLORS.warn : pvcTone === 'bad' ? COLORS.bad : COLORS.blue;
  const pvcColor =
    pvcTone === 'warn' ? '#3a3424' : pvcTone === 'bad' ? '#3a2424' : '#222c3c';
  const labelTone =
    status === 'bad'
      ? 'bad'
      : status === 'warn'
        ? 'warn'
        : active
          ? 'accent'
          : status === 'ok'
            ? 'ok'
            : 'default';
  return (
    <>
      <Block
        pos={[pos[0], 0, pos[2]]}
        size={[1.35, 0.22, 1.15]}
        visible={visible}
        color={pvcColor}
        edgeColor={pvcEdge}
        radius={0.05}
        lift={0}
      >
        <mesh position={[0, 0.228, 0]}>
          <boxGeometry args={[0.86, 0.016, 0.075]} />
          <meshBasicMaterial color={pvcEdge} />
        </mesh>
      </Block>
      <Block
        pos={[pos[0], 0.22, pos[2]]}
        size={[0.92, 1.05, 0.92]}
        visible={visible}
        active={active}
        dim={dim}
        color={COLORS.body}
        radius={0.085}
      >
        <mesh position={[0, 1.062, 0]}>
          <boxGeometry args={[0.6, 0.02, 0.07]} />
          <meshBasicMaterial color={led} />
        </mesh>
        <mesh position={[0.31, 1.02, 0.31]}>
          <sphereGeometry args={[0.06, 10, 10]} />
          <meshBasicMaterial color={led} />
        </mesh>
      </Block>
      <Label
        pos={[pos[0], 1.82, pos[2]]}
        text={name}
        sub={sub}
        tone={labelTone}
        visible={visible}
      />
    </>
  );
}

export function StatefulVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'A StatefulSet gives every replica a stable ordinal name, its own PersistentVolumeClaim and a durable role',
    'OrderedReady starts pods in ordinal order and waits for readiness; the headless Service gives each a stable DNS name',
    'Each PVC binds to a cluster-scoped PV — StorageClasses provision them dynamically for each claim template',
    'Pick the controller by lifecycle: StatefulSet for identity, Deployment for stateless, DaemonSet per node, Job to completion',
    'A PVC stuck Pending leaves its pod waiting on volumes — inspect claims, PVs, StorageClass and RWO attachments',
  ][s];

  const pods: { name: string; pos: V3; sub: string; status: PodStatus; active: boolean; visible: boolean; pvc: 'ok' | 'warn' | 'bad' }[] = [
    {
      name: 'db-0',
      pos: [-2.0, 0, 1.3],
      sub: s === 1 ? 'ready · dns' : s === 2 ? 'bound 20Gi' : 'pvc data-db-0',
      status: 'ok',
      active: s === 0 || s === 1 || s === 3 || s === 4,
      visible: true,
      pvc: 'ok',
    },
    {
      name: 'db-1',
      pos: [-0.1, 0, 0.55],
      sub: s === 1 ? 'ready' : s === 2 ? 'bound 20Gi' : s === 4 ? 'pvc pending' : 'pvc data-db-1',
      status: s === 4 ? 'warn' : 'ok',
      active: s === 0 || s === 1 || s === 3,
      visible: true,
      pvc: s === 4 ? 'warn' : 'ok',
    },
    {
      name: 'db-2',
      pos: [1.8, 0, -0.2],
      sub: s === 1 ? 'starting' : s === 2 ? 'bound 20Gi' : 'pvc data-db-2',
      status: s === 1 ? 'warn' : 'ok',
      active: s === 0 || s === 3,
      visible: s !== 4,
      pvc: s === 1 ? 'warn' : 'ok',
    },
  ];

  const pvPositions: V3[] = [
    [-2.2, 0, -2.2],
    [0.4, 0, -2.4],
    [2.3, 0, -2.3],
  ];
  const pvVisible = s === 2 || s === 4;
  const pvSubs = [
    '20Gi',
    s === 4 ? 'unbound' : '20Gi',
    s === 4 ? 'unused' : '20Gi',
  ];
  const pvBoundActive = [s === 2 || s === 4, s === 2, s === 2];
  const pvWiresVisible = [pvVisible, pvVisible, pvVisible && s === 2];

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'pod ordinal', tone: 'accent' },
        { label: 'PVC / PV', tone: 'blue' },
        { label: 'headless DNS', tone: 'ok' },
      ]}
      camera={{ pos: [10.4, 9.4, 10.4], target: [0.15, 0.5, -0.1], zoom: 47 }}
    >
      <FloorFrame
        center={[-0.1, 0.2]}
        size={[6.7, 4.1]}
        label="ns/default"
        active={s === 0 || s === 1 || s === 2}
      />

      <Machine
        pos={[-3.55, 0, 0.5]}
        size={[1.35, 0.88, 1.1]}
        label="statefulset"
        sub={s === 3 ? 'ordered · state' : 'db'}
        active={s === 0 || s === 3 || s === 4}
        status={s === 4 ? 'warn' : s === 0 || s === 3 ? 'active' : 'ok'}
        tone={s === 4 ? 'warn' : 'default'}
      />

      <HexNode
        pos={[0.3, 0, -1.25]}
        radius={0.58}
        height={0.52}
        label="headless svc"
        sub="clusterIP: None"
        active={s === 1}
        tone="ok"
        labelTone={s === 1 ? 'accent' : 'ok'}
      />

      {pods.map((pod) => (
        <StatefulPod
          key={pod.name}
          pos={pod.pos}
          name={pod.name}
          sub={pod.sub}
          accent={accent}
          active={pod.active}
          visible={pod.visible}
          status={pod.status}
          pvcTone={pod.pvc}
        />
      ))}

      {/* controller creates ordinals */}
      {pods.map((pod, i) => (
        <Wire
          key={`own-${pod.name}`}
          from={[-2.75, 0.78, 0.5]}
          to={[pod.pos[0], 0.85, pod.pos[2]]}
          active={s === 0}
          color="#555555"
          packets={1}
          speed={0.5}
          bend={0.34 + i * 0.08}
          visible={s === 0}
          label={s === 0 && i === 0 ? 'creates' : undefined}
          labelTone="accent"
        />
      ))}

      {/* headless DNS wires */}
      {pods.map((pod, i) => (
        <Wire
          key={`dns-${pod.name}`}
          from={[0.3, 0.55, -1.25]}
          to={[pod.pos[0], 1.35, pod.pos[2]]}
          active={s === 1 && pod.visible}
          color="#555555"
          packets={1}
          speed={0.55}
          bend={0.36 + i * 0.06}
          visible={s === 1}
          label={s === 1 && i === 0 ? 'db-0.web' : undefined}
          labelTone="ok"
        />
      ))}

      {/* PersistentVolumes outside the namespace */}
      {pvPositions.map((pos, i) => (
        <Store
          key={`pv-${i}`}
          pos={pos}
          radius={0.38}
          height={0.5}
          label={`pv-${i}`}
          sub={pvSubs[i]}
          visible={pvVisible}
          active={pvBoundActive[i]}
          dim={s === 4 && i > 0}
          status={s === 4 && i === 1 ? 'warn' : pvBoundActive[i] ? 'ok' : 'idle'}
          tone={s === 4 && i === 1 ? 'warn' : 'blue'}
          labelTone={s === 4 && i === 1 ? 'warn' : pvBoundActive[i] ? 'accent' : 'default'}
        />
      ))}

      {/* PVC -> PV binding wires */}
      {pods.map((pod, i) => (
        <Wire
          key={`bind-${pod.name}`}
          from={[pod.pos[0], 0.28, pod.pos[2]]}
          to={[pvPositions[i][0], 0.55, pvPositions[i][2]]}
          active={pvBoundActive[i] && pod.visible}
          color={s === 4 && i === 1 ? COLORS.bad : '#555555'}
          packets={pvBoundActive[i] && pod.visible ? 1 : 0}
          speed={0.5}
          bend={0.45}
          visible={pvWiresVisible[i] && pod.visible}
          label={
            i === 0 && s === 2
              ? 'bound'
              : i === 1 && s === 4
                ? 'Pending'
                : undefined
          }
          labelTone={i === 1 && s === 4 ? 'bad' : 'accent'}
        />
      ))}

      <MiniLabel
        pos={[0.4, 1.66, -2.4]}
        text="sc fast-ssd"
        tone="default"
        visible={s === 2}
      />
      <MiniLabel
        pos={[2.3, 1.66, -2.3]}
        text="RWO · Retain"
        tone="warn"
        visible={s === 4}
      />

      {/* workload controller comparison */}
      <SlabStack
        pos={[1.3, 0, 1.8]}
        slabSize={[1.35, 0.14, 0.72]}
        gap={0.42}
        visible={s === 3}
        items={[
          { label: 'Deployment', tone: 'blue' },
          { label: 'StatefulSet', active: true, tone: 'accent' },
          { label: 'DaemonSet', tone: 'blue' },
          { label: 'Job', tone: 'blue' },
        ]}
      />
    </Stage>
  );
}
